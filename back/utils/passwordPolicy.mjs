import crypto from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

// Politique de mot de passe alignée sur NIST SP 800-63B-4 et OWASP ASVS 5.0.
//
// - 15 caractères minimum : le mot de passe est le seul facteur
//   d'authentification (pas de MFA), c'est le plancher NIST dans ce cas.
// - 64 caractères maximum, et 72 octets UTF-8 : bcrypt ignore silencieusement
//   tout ce qui dépasse 72 octets, deux mots de passe différents au-delà
//   seraient donc acceptés l'un pour l'autre.
// - Aucune règle de composition (majuscule, chiffre…) ni d'expiration
//   périodique : NIST les proscrit, elles poussent vers des mots de passe
//   prévisibles. On refuse en revanche les mots de passe connus.
// - Normalisation Unicode NFKC avant hachage, pour qu'un « é » saisi sur deux
//   claviers différents donne le même mot de passe.

export const PASSWORD_MIN_LENGTH = 15;
export const PASSWORD_MAX_LENGTH = 64;
export const PASSWORD_MAX_BYTES = 72;

export const normalizePassword = (password) => String(password).normalize("NFKC");

// Liste noire : mots de passe courants et compromis de 15 à 64 caractères,
// en minuscules NFKC. Sources, licence et régénération :
// back/config/common-passwords.README.md. Chargée une fois, à la demande.
let commonPasswords = null;
const loadCommonPasswords = () => {
    if (!commonPasswords) {
        const here = dirname(fileURLToPath(import.meta.url));
        const raw = readFileSync(join(here, "..", "config", "common-passwords.txt"), "utf8");
        commonPasswords = new Set(raw.split("\n").filter(Boolean));
    }
    return commonPasswords;
};

// Mots propres à l'application : un mot de passe qui les contient se devine
// en premier par quiconque sait sur quel site il se trouve.
const CONTEXT_WORDS = ["whatdoyoudo", "jdrdashboard", "jdr-dashboard", "jdr_dashboard"];

// Un seul caractère répété, ou un motif court répété jusqu'au bout
// (« abcabcabcabcabc », « 121212121212121 »).
const isRepetitive = (password) => /^(.{1,4})\1+.{0,3}$/su.test(password);

// Suite de caractères consécutifs (« 123456789012345 », « abcdefghijklmno »),
// dans un sens ou dans l'autre, les chiffres bouclant de 9 à 0.
const isSequential = (password) => {
    const chars = [...password.toLowerCase()];
    const step = (a, b) => {
        if (/\d/.test(a) && /\d/.test(b)) return (Number(b) - Number(a) + 10) % 10;
        return b.codePointAt(0) - a.codePointAt(0);
    };
    const first = step(chars[0], chars[1]);
    if (first !== 1 && first !== -1 && first !== 9) return false;
    for (let i = 1; i < chars.length - 1; i++) {
        if (step(chars[i], chars[i + 1]) !== first) return false;
    }
    return true;
};

/**
 * Vérifie un nouveau mot de passe.
 * @param {string} password mot de passe saisi (non normalisé)
 * @param {{ username?: string }} context
 * @returns {{ ok: true } | { ok: false, code: string, message: string }}
 */
export const checkPasswordPolicy = (password, { username } = {}) => {
    if (typeof password !== "string") {
        return { ok: false, code: "PASSWORD_REQUIRED", message: "Mot de passe requis." };
    }
    const normalized = normalizePassword(password);
    const length = [...normalized].length;

    if (length < PASSWORD_MIN_LENGTH) {
        return {
            ok: false,
            code: "PASSWORD_TOO_SHORT",
            message: `Le mot de passe doit contenir au moins ${PASSWORD_MIN_LENGTH} caractères.`,
        };
    }
    if (length > PASSWORD_MAX_LENGTH || Buffer.byteLength(normalized, "utf8") > PASSWORD_MAX_BYTES) {
        return {
            ok: false,
            code: "PASSWORD_TOO_LONG",
            message: `Le mot de passe ne doit pas dépasser ${PASSWORD_MAX_LENGTH} caractères.`,
        };
    }

    const lower = normalized.toLowerCase();
    if (
        loadCommonPasswords().has(lower) ||
        CONTEXT_WORDS.some((w) => lower.includes(w)) ||
        isRepetitive(normalized) ||
        isSequential(normalized)
    ) {
        return {
            ok: false,
            code: "PASSWORD_COMMON",
            message: "Ce mot de passe est trop courant ou trop prévisible.",
        };
    }
    if (username && username.length >= 3 && lower.includes(username.toLowerCase())) {
        return {
            ok: false,
            code: "PASSWORD_CONTAINS_USERNAME",
            message: "Le mot de passe ne doit pas contenir le pseudo.",
        };
    }
    return { ok: true };
};

// ── Mot de passe provisoire ─────────────────────────────────────────────
// Destiné à être dicté ou recopié à la main (SMS, de vive voix) : l'alphabet
// exclut les caractères qu'on confond (0/O, 1/l/I, 8/B). 55 symboles × 16
// caractères ≈ 92 bits d'entropie, tirés par le générateur cryptographique.
const TEMP_ALPHABET = "abcdefghijkmnopqrstuvwxyzACDEFGHJKLMNPQRSTUVWXYZ2345679";
export const TEMP_PASSWORD_LENGTH = 16;
// Durée de validité d'un mot de passe provisoire (ASVS : un secret initial
// expire rapidement et ne peut pas devenir le mot de passe définitif).
export const TEMP_PASSWORD_TTL_MS = 72 * 60 * 60 * 1000;

export const generateTemporaryPassword = () => {
    let password = "";
    for (let i = 0; i < TEMP_PASSWORD_LENGTH; i++) {
        password += TEMP_ALPHABET[crypto.randomInt(TEMP_ALPHABET.length)];
    }
    return password;
};
