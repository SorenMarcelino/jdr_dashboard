// Gestion des comptes en console : seul chemin de création d'un compte,
// l'inscription publique ayant été retirée. Aucun e-mail n'est stocké ni
// envoyé : le mot de passe provisoire se transmet de la main à la main.
//
//   node back/scripts/users.mjs create <pseudo>
//   node back/scripts/users.mjs reset-password <pseudo>
//   node back/scripts/users.mjs rename <ancien-pseudo> <nouveau-pseudo>
//   node back/scripts/users.mjs list
//
// En Docker : docker compose exec backend node back/scripts/users.mjs …
// (en prod : docker compose -f docker-compose.prod.yml exec backend …)

import { connect, disconnect } from "./db.mjs";
import { User } from "../models/UserModel.mjs";
import { isUsernameTaken } from "../services/authService.mjs";
import { generateTemporaryPassword, TEMP_PASSWORD_TTL_MS } from "../utils/passwordPolicy.mjs";
import { isValidUsername, USERNAME_RULE_MESSAGE, USERNAME_COLLATION } from "../utils/username.mjs";

const USAGE = `Usage :
  users.mjs create <pseudo>                    crée un compte, affiche son mot de passe provisoire
  users.mjs reset-password <pseudo>            nouveau mot de passe provisoire, ferme ses sessions
  users.mjs rename <ancien> <nouveau>          renomme un compte
  users.mjs list                               liste les comptes et leur état`;

class CliError extends Error {}

const formatDate = (date) =>
    date ? date.toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) : "—";

const printTemporaryPassword = (password, expiresAt) => {
    console.log(`Mot de passe provisoire : ${password}`);
    console.log(`Valable jusqu'au ${formatDate(expiresAt)}, à changer à la première connexion.`);
    console.log("Il ne sera plus jamais affiché : transmets-le maintenant.");
};

// La migration (migrate-accounts.mjs) retire l'ancien index unique sur
// l'e-mail. Tant qu'il existe, un second compte sans e-mail entrerait en
// collision avec le premier.
const assertMigrated = async () => {
    const indexes = await User.collection.indexes().catch(() => []);
    if (indexes.some((index) => index.key?.email !== undefined)) {
        throw new CliError(
            "La base n'est pas migrée (index sur l'e-mail présent). Lance d'abord : node back/scripts/migrate-accounts.mjs"
        );
    }
};

// Pseudo exact d'abord ; à défaut, sans tenir compte de la casse s'il n'y a
// qu'un seul compte correspondant (confort de l'administrateur).
const findUser = async (username) => {
    const exact = await User.findOne({ username });
    if (exact) return exact;
    const matches = await User.find({ username }).collation(USERNAME_COLLATION).limit(2);
    if (matches.length === 1) return matches[0];
    if (matches.length > 1) {
        throw new CliError(`Plusieurs comptes correspondent à « ${username} » : donne le pseudo exact.`);
    }
    throw new CliError(`Aucun compte ne porte le pseudo « ${username} ».`);
};

const checkNewUsername = async (username, exceptUserId = null) => {
    if (!isValidUsername(username)) throw new CliError(USERNAME_RULE_MESSAGE);
    if (await isUsernameTaken(username, exceptUserId)) {
        throw new CliError(`Le pseudo « ${username} » est déjà pris (la casse n'est pas prise en compte).`);
    }
};

async function create(username) {
    await assertMigrated();
    await checkNewUsername(username);

    const password = generateTemporaryPassword();
    const expiresAt = new Date(Date.now() + TEMP_PASSWORD_TTL_MS);
    await User.create({
        username,
        password,
        mustChangePassword: true,
        tempPasswordExpiresAt: expiresAt,
    });

    console.log(`Compte « ${username} » créé.`);
    printTemporaryPassword(password, expiresAt);
}

async function resetPassword(username) {
    const user = await findUser(username);
    const password = generateTemporaryPassword();
    const expiresAt = new Date(Date.now() + TEMP_PASSWORD_TTL_MS);

    user.password = password; // haché par le hook pre-save
    user.mustChangePassword = true;
    user.tempPasswordExpiresAt = expiresAt;
    user.passwordChangedAt = null;
    // Ferme toutes les sessions ouvertes : access tokens refusés, refresh
    // token révoqué.
    user.tokenVersion = (user.tokenVersion ?? 0) + 1;
    user.refreshToken = null;
    // Sans validation : un compte antérieur aux règles de pseudo doit
    // pouvoir être réinitialisé avant d'être renommé.
    await user.save({ validateBeforeSave: false });

    console.log(`Mot de passe de « ${user.username} » réinitialisé, sessions fermées.`);
    printTemporaryPassword(password, expiresAt);
}

async function rename(oldUsername, newUsername) {
    const user = await findUser(oldUsername);
    await checkNewUsername(newUsername, user._id);
    const previous = user.username;
    user.username = newUsername;
    await user.save();
    console.log(`« ${previous} » s'appelle désormais « ${newUsername} ».`);
    console.log("Préviens la personne : son pseudo de connexion a changé.");
}

const accountState = (user) => {
    if (!user.mustChangePassword) return "actif";
    if (user.tempPasswordExpiresAt && user.tempPasswordExpiresAt.getTime() < Date.now()) {
        return "provisoire expiré";
    }
    return `provisoire → ${formatDate(user.tempPasswordExpiresAt)}`;
};

async function list() {
    const users = await User.find({}).sort({ createdAt: 1 });
    if (users.length === 0) {
        console.log("Aucun compte. Utilise « users.mjs create <pseudo> » pour en créer un.");
        return;
    }
    console.table(
        users.map((user) => ({
            Pseudo: user.username,
            "Créé le": formatDate(user.createdAt),
            "Mot de passe personnalisé": user.passwordChangedAt ? formatDate(user.passwordChangedAt) : "non",
            État: accountState(user),
        }))
    );
}

const COMMANDS = {
    create: { args: 1, run: create },
    "reset-password": { args: 1, run: resetPassword },
    rename: { args: 2, run: rename },
    list: { args: 0, run: list },
};

async function main() {
    const [name, ...args] = process.argv.slice(2);
    const command = COMMANDS[name];
    if (!command || args.length !== command.args) {
        console.error(USAGE);
        process.exitCode = 1;
        return;
    }

    await connect();
    try {
        await command.run(...args);
    } catch (err) {
        if (err instanceof CliError) {
            console.error(`Erreur : ${err.message}`);
        } else if (err?.name === "ValidationError") {
            console.error(`Erreur : ${Object.values(err.errors).map((e) => e.message).join(" ")}`);
        } else if (err?.code === 11000) {
            console.error("Erreur : ce pseudo est déjà pris.");
        } else {
            throw err;
        }
        process.exitCode = 1;
    } finally {
        await disconnect();
    }
}

await main();
