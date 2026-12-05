// Migration vers les comptes par pseudo, sans e-mail.
//
//   node back/scripts/migrate-accounts.mjs [--dry-run]
//
// 1. Vérifie que chaque pseudo respecte les nouvelles règles et qu'aucun
//    n'existe en double sans tenir compte de la casse. Au moindre problème :
//    liste les comptes concernés et s'arrête SANS RIEN ÉCRIRE. On corrige
//    avec `users.mjs rename`, puis on relance.
// 2. Supprime l'index unique sur l'e-mail, puis le champ e-mail de tous les
//    comptes ($unset) : l'adresse est effacée de la base, pas seulement
//    ignorée par le code.
// 3. Renseigne passwordChangedAt (date de création) sur les comptes inscrits
//    avant la console : leur mot de passe, ils l'ont choisi eux-mêmes.
// 4. Crée l'index unique sur le pseudo (insensible à la casse).
//
// Aucun compte n'est supprimé, et les mots de passe actuels restent valables :
// personne n'est forcé à en changer. Idempotente : peut être relancée.

import { connect, disconnect } from "./db.mjs";
import { User } from "../models/UserModel.mjs";
import { isValidUsername, USERNAME_RULE_MESSAGE, USERNAME_COLLATION } from "../utils/username.mjs";

const dryRun = process.argv.includes("--dry-run");

const findProblems = (users) => {
    const invalid = users.filter((user) => !isValidUsername(user.username));

    const byLowercase = new Map();
    for (const user of users) {
        const key = String(user.username ?? "").toLowerCase();
        byLowercase.set(key, [...(byLowercase.get(key) ?? []), user]);
    }
    const duplicates = [...byLowercase.values()].filter((group) => group.length > 1);

    return { invalid, duplicates };
};

async function main() {
    await connect();
    try {
        const collection = User.collection;
        const users = await collection
            .find({}, { projection: { username: 1, email: 1, passwordChangedAt: 1 } })
            .toArray();
        console.log(`${users.length} compte(s) trouvé(s).`);

        const { invalid, duplicates } = findProblems(users);
        if (invalid.length > 0 || duplicates.length > 0) {
            if (invalid.length > 0) {
                console.error(`\nPseudos non conformes (${USERNAME_RULE_MESSAGE}) :`);
                for (const user of invalid) console.error(`  - « ${user.username} » (id ${user._id})`);
            }
            if (duplicates.length > 0) {
                console.error("\nPseudos en double (sans tenir compte de la casse) :");
                for (const group of duplicates) {
                    console.error(`  - ${group.map((user) => `« ${user.username} » (id ${user._id})`).join(", ")}`);
                }
            }
            console.error('\nAucune modification faite. Corrige avec :');
            console.error('  node back/scripts/users.mjs rename "<ancien>" <nouveau>');
            console.error("puis relance la migration.");
            process.exitCode = 1;
            return;
        }

        const withEmail = users.filter((user) => user.email !== undefined).length;
        // Comptes antérieurs à la création en console : le champ n'existe pas
        // encore (un compte créé par users.mjs l'a, à null).
        const withoutPasswordDate = users.filter((user) => !("passwordChangedAt" in user)).length;
        const indexes = await collection.indexes();
        const emailIndexes = indexes.filter((index) => index.key?.email !== undefined);
        const usernameIndex = indexes.find((index) => index.name === "username_1");
        const usernameIndexOk =
            usernameIndex?.unique === true && usernameIndex?.collation?.strength === USERNAME_COLLATION.strength;

        console.log(`Pseudos conformes et uniques.`);
        console.log(`E-mails à effacer : ${withEmail}.`);
        console.log(`Comptes inscrits avant la console (mot de passe choisi à l'inscription) : ${withoutPasswordDate}.`);
        console.log(`Index e-mail à supprimer : ${emailIndexes.map((index) => index.name).join(", ") || "aucun"}.`);
        console.log(`Index unique sur le pseudo : ${usernameIndexOk ? "déjà en place" : "à créer"}.`);

        if (dryRun) {
            console.log("\n--dry-run : rien n'a été modifié.");
            return;
        }

        // L'index d'abord : un compte sans e-mail y compte comme `null`, et
        // l'index unique refuserait le deuxième.
        for (const index of emailIndexes) {
            await collection.dropIndex(index.name);
            console.log(`Index « ${index.name} » supprimé.`);
        }
        if (withEmail > 0) {
            const result = await collection.updateMany({ email: { $exists: true } }, { $unset: { email: "" } });
            console.log(`E-mail effacé de ${result.modifiedCount} compte(s).`);
        }
        // Ces comptes ont choisi leur mot de passe eux-mêmes, à l'inscription :
        // la date de création en tient lieu, pour que `users.mjs list` ne les
        // range pas parmi ceux qui utilisent un mot de passe transmis.
        if (withoutPasswordDate > 0) {
            const result = await collection.updateMany({ passwordChangedAt: { $exists: false } }, [
                { $set: { passwordChangedAt: { $ifNull: ["$createdAt", { $toDate: "$_id" }] } } },
            ]);
            console.log(`Date du mot de passe renseignée pour ${result.modifiedCount} compte(s).`);
        }
        if (!usernameIndexOk) {
            if (usernameIndex) await collection.dropIndex(usernameIndex.name);
            await collection.createIndex(
                { username: 1 },
                { name: "username_1", unique: true, collation: USERNAME_COLLATION }
            );
            console.log("Index unique sur le pseudo créé.");
        }

        console.log("\nMigration terminée. Chacun se connecte désormais avec son pseudo (sensible à la casse) et son mot de passe actuel.");
    } finally {
        await disconnect();
    }
}

await main();
