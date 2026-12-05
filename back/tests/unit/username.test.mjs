import { test } from "node:test";
import assert from "node:assert/strict";
import { isValidUsername } from "../../utils/username.mjs";

test("accepts ASCII letters, digits, dot, dash and underscore", () => {
    for (const u of ["Soren", "soren", "Jean-Paul", "mj_42", "a.b", "abc"]) {
        assert.ok(isValidUsername(u), u);
    }
});

test("rejects too short or too long usernames", () => {
    assert.ok(!isValidUsername("ab"));
    assert.ok(!isValidUsername("a".repeat(31)));
});

test("rejects spaces, accents, homoglyphs and emails", () => {
    for (const u of ["Jean Paul", "Sörën", "sоren", "u@example.com", ""]) {
        assert.ok(!isValidUsername(u), u);
    }
    assert.ok(!isValidUsername(undefined));
});
