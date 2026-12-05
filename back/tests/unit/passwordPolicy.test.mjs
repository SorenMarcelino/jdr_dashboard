import { test } from "node:test";
import assert from "node:assert/strict";
import {
    checkPasswordPolicy,
    generateTemporaryPassword,
    normalizePassword,
    PASSWORD_MIN_LENGTH,
    TEMP_PASSWORD_LENGTH,
} from "../../utils/passwordPolicy.mjs";

const code = (pw, ctx) => {
    const r = checkPasswordPolicy(pw, ctx);
    return r.ok ? "OK" : r.code;
};

test("accepts a long passphrase without composition rules", () => {
    assert.equal(code("le dragon dort sous la colline"), "OK");
    assert.equal(code("toutenminusculessansrien"), "OK");
});

test("rejects passwords shorter than 15 characters", () => {
    assert.equal(PASSWORD_MIN_LENGTH, 15);
    assert.equal(code("Abcdef1!Xyz9"), "PASSWORD_TOO_SHORT");
    assert.equal(code("a".repeat(14)), "PASSWORD_TOO_SHORT");
});

test("counts characters, not bytes, for the minimum length", () => {
    // 15 caractères accentués = 30 octets : accepté.
    assert.equal(code("éàùèçâêîôûëïüÿœ"), "OK");
});

test("rejects passwords above 64 characters or 72 bytes (bcrypt limit)", () => {
    assert.equal(code("x".repeat(30) + "y".repeat(35)), "PASSWORD_TOO_LONG");
    // 40 caractères mais 80 octets : bcrypt tronquerait.
    assert.equal(code("é".repeat(40)), "PASSWORD_TOO_LONG");
});

test("rejects known compromised passwords, case-insensitively", () => {
    assert.equal(code("passwordpassword"), "PASSWORD_COMMON");
    assert.equal(code("PasswordPassword"), "PASSWORD_COMMON");
});

test("rejects repetitive and sequential passwords", () => {
    assert.equal(code("aaaaaaaaaaaaaaaa"), "PASSWORD_COMMON");
    assert.equal(code("abcabcabcabcabcab"), "PASSWORD_COMMON");
    assert.equal(code("123456789012345678"), "PASSWORD_COMMON");
    assert.equal(code("abcdefghijklmnop"), "PASSWORD_COMMON");
    assert.equal(code("zyxwvutsrqponmlk"), "PASSWORD_COMMON");
});

test("rejects passwords containing the app name", () => {
    assert.equal(code("mon-compte-whatdoyoudo"), "PASSWORD_COMMON");
});

test("rejects passwords containing the username, whatever the case", () => {
    assert.equal(code("le compte de soren a moi", { username: "Soren" }), "PASSWORD_CONTAINS_USERNAME");
    assert.equal(code("le dragon dort sous la colline", { username: "Soren" }), "OK");
});

test("normalizes Unicode (NFKC) so equivalent inputs match", () => {
    const composed = "é";      // é précomposé
    const decomposed = "é";   // e + accent combinant
    assert.equal(normalizePassword(decomposed), normalizePassword(composed));
});

test("temporary password: length, unambiguous alphabet, passes the policy", () => {
    for (let i = 0; i < 200; i++) {
        const pw = generateTemporaryPassword();
        assert.equal(pw.length, TEMP_PASSWORD_LENGTH);
        assert.match(pw, /^[a-km-zA-HJ-NP-Z2-79]+$/);
        assert.doesNotMatch(pw, /[0O1lI8B]/);
    }
    assert.equal(code(generateTemporaryPassword()), "OK");
});

test("temporary passwords are not repeated", () => {
    const seen = new Set(Array.from({ length: 500 }, generateTemporaryPassword));
    assert.equal(seen.size, 500);
});
