// Régénère back/config/common-passwords.txt, la liste noire de la politique de
// mot de passe (back/utils/passwordPolicy.mjs).
//
//   node back/scripts/build-common-passwords.mjs [--ref <commit SecLists>]
//
// Outil de développement : à lancer sur le poste, le résultat se commite.
// Sources et licence : back/config/common-passwords.README.md.
//
// Ne garde que les entrées que la politique accepterait sans liste noire
// (15 à 64 caractères, 72 octets au plus) : les plus courtes sont déjà
// refusées par la longueur minimale. Comme la politique, compare en NFKC et
// en minuscules.

import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PASSWORD_MIN_LENGTH, PASSWORD_MAX_LENGTH, PASSWORD_MAX_BYTES } from "../utils/passwordPolicy.mjs";

// Commit SecLists épinglé : même entrée, même sortie. À changer (et à
// reporter dans le README) pour mettre la liste à jour.
const DEFAULT_REF = "66fffe1c4a2cd5318d6dd33259762717e9e2a09a";

const SOURCES = [
    "Passwords/Common-Credentials/Pwdb_top-1000000.txt",
    "Passwords/Common-Credentials/xato-net-10-million-passwords-1000000.txt",
    "Passwords/Common-Credentials/100k-most-used-passwords-NCSC.txt",
];

const OUTPUT = fileURLToPath(new URL("../config/common-passwords.txt", import.meta.url));

const refIndex = process.argv.indexOf("--ref");
const ref = refIndex !== -1 ? process.argv[refIndex + 1] : DEFAULT_REF;
if (!ref) {
    console.error("Usage : build-common-passwords.mjs [--ref <commit SecLists>]");
    process.exit(1);
}

// Artefacts des listes brutes, qui ne sont pas des mots de passe :
const JUNK = [
    /^\$HEX\[/i,                // encodage hashcat des entrées non imprimables
    /[\p{Cc}\uFFFD]/u,          // caractères de contrôle, caractère de remplacement
    /пїЅ/,                     // U+FFFD décodé en CP1251 (mojibake)
    /^Найдено;/,                // « Trouvé ; n » : sortie d'outil de scraping
    // Empreintes (MD5, SHA…) et fragments : hexadécimal mêlant chiffres et
    // lettres. Une longue suite de chiffres seuls est, elle, un vrai mot de
    // passe courant (« 123456789012345678901234567890 ») : on la garde.
    /^\*?(?=[0-9a-f]*[a-f])(?=[0-9a-f]*\d)[0-9a-f]{24,}$/i,
];

const keep = (line) => {
    if (line !== line.trim() || JUNK.some((re) => re.test(line))) return null;
    const normalized = line.normalize("NFKC").toLowerCase();
    const length = [...normalized].length;
    if (length < PASSWORD_MIN_LENGTH || length > PASSWORD_MAX_LENGTH) return null;
    if (Buffer.byteLength(normalized, "utf8") > PASSWORD_MAX_BYTES) return null;
    return normalized;
};

const entries = new Set();
for (const source of SOURCES) {
    const url = `https://raw.githubusercontent.com/danielmiessler/SecLists/${ref}/${source}`;
    const res = await fetch(url);
    if (!res.ok) {
        console.error(`Échec du téléchargement (${res.status}) : ${url}`);
        process.exit(1);
    }
    const lines = (await res.text()).split(/\r?\n/);
    let kept = 0;
    for (const line of lines) {
        const entry = keep(line);
        if (entry && !entries.has(entry)) {
            entries.add(entry);
            kept++;
        }
    }
    console.log(`${source} : ${lines.length} lignes, ${kept} nouvelles entrées retenues`);
}

// Tri par code point : sortie stable, diff lisible d'une génération à l'autre.
const sorted = [...entries].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
writeFileSync(OUTPUT, sorted.join("\n") + "\n");
console.log(`\n${sorted.length} entrées écrites dans back/config/common-passwords.txt (SecLists @ ${ref.slice(0, 12)})`);
console.log("Pense à reporter le commit et la date dans back/config/common-passwords.README.md.");
