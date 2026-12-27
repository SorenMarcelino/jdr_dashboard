import { test } from "node:test";
import assert from "node:assert/strict";
import {
    loginSchema,
    updateCredentialsSchema,
    createGameSchema,
    joinGameSchema,
    reorderScenariosSchema,
    reorderPagesSchema,
    updateScenarioSchema,
    createKnowledgeEntrySchema,
    updateKnowledgeEntrySchema,
    reorderKnowledgeEntriesSchema,
    savedColorsSchema,
    readingPreferencesSchema,
    createNpcSheetSchema,
    updateNpcSheetSchema,
} from "../../validation/schemas.mjs";

test("loginSchema requires username and password", () => {
    assert.ok(loginSchema.safeParse({ username: "Soren", password: "x" }).success);
    assert.ok(!loginSchema.safeParse({ username: "Soren" }).success);
    assert.ok(!loginSchema.safeParse({ username: "", password: "x" }).success);
});

test("loginSchema keeps the username as typed (case-sensitive login)", () => {
    const r = loginSchema.safeParse({ username: "Soren", password: "x" });
    assert.equal(r.data.username, "Soren");
});

test("loginSchema no longer accepts an email-only payload", () => {
    assert.ok(!loginSchema.safeParse({ email: "u@e.com", password: "x" }).success);
});

test("updateCredentialsSchema requires the current password", () => {
    assert.ok(updateCredentialsSchema.safeParse({ currentPassword: "x", newPassword: "y" }).success);
    assert.ok(!updateCredentialsSchema.safeParse({ newPassword: "y" }).success);
});

test("updateCredentialsSchema rejects unknown fields", () => {
    assert.ok(!updateCredentialsSchema.safeParse({ currentPassword: "x", email: "u@e.com" }).success);
});

test("createGameSchema requires name and characterSheet", () => {
    assert.ok(createGameSchema.safeParse({ name: "Partie", characterSheet: "cypher" }).success);
    assert.ok(!createGameSchema.safeParse({ name: "Partie" }).success);
    assert.ok(!createGameSchema.safeParse({ name: "", characterSheet: "cypher" }).success);
});

test("joinGameSchema bounds invite code length", () => {
    assert.ok(joinGameSchema.safeParse({ inviteCode: "ABC123" }).success);
    assert.ok(!joinGameSchema.safeParse({ inviteCode: "AB" }).success);
});

test("reorderScenariosSchema accepts a list of scenarioId/order pairs", () => {
    const r = reorderScenariosSchema.safeParse({
        orders: [
            { scenarioId: "abc123", order: 0 },
            { scenarioId: "def456", order: 1 },
        ],
    });
    assert.ok(r.success);
});

test("reorderScenariosSchema rejects an empty list", () => {
    assert.ok(!reorderScenariosSchema.safeParse({ orders: [] }).success);
});

test("reorderScenariosSchema rejects a missing order", () => {
    assert.ok(!reorderScenariosSchema.safeParse({ orders: [{ scenarioId: "abc123" }] }).success);
});

test("updateScenarioSchema keeps the theme order, which stays optional", () => {
    const r = updateScenarioSchema.safeParse({ themeOrder: ["Paris", "Lyon"] });
    assert.deepEqual(r.data?.themeOrder, ["Paris", "Lyon"]);
    assert.ok(updateScenarioSchema.safeParse({ title: "x" }).success);
    assert.ok(!updateScenarioSchema.safeParse({ themeOrder: "Paris" }).success);
});

test("reorderPagesSchema accepts a list of pageId/order pairs", () => {
    const r = reorderPagesSchema.safeParse({
        orders: [
            { pageId: "abc123", order: 0 },
            { pageId: "def456", order: 1 },
        ],
    });
    assert.ok(r.success);
});

test("reorderPagesSchema rejects an empty list", () => {
    assert.ok(!reorderPagesSchema.safeParse({ orders: [] }).success);
});

test("createKnowledgeEntrySchema requires type and title", () => {
    assert.ok(createKnowledgeEntrySchema.safeParse({ type: "rule", title: "Combat" }).success);
    assert.ok(createKnowledgeEntrySchema.safeParse({ type: "lore", title: "La Cité engloutie", category: "Lieu" }).success);
    assert.ok(!createKnowledgeEntrySchema.safeParse({ type: "rule", title: "" }).success);
    assert.ok(!createKnowledgeEntrySchema.safeParse({ type: "spell", title: "Combat" }).success);
    assert.ok(!createKnowledgeEntrySchema.safeParse({ title: "Combat" }).success);
});

test("updateKnowledgeEntrySchema accepts partial updates", () => {
    assert.ok(updateKnowledgeEntrySchema.safeParse({ title: "Combat rapproché" }).success);
    assert.ok(updateKnowledgeEntrySchema.safeParse({ visibleToPlayers: true }).success);
    assert.ok(updateKnowledgeEntrySchema.safeParse({ category: "Monstre" }).success);
    assert.ok(updateKnowledgeEntrySchema.safeParse({ content: { type: "doc", content: [] } }).success);
    assert.ok(updateKnowledgeEntrySchema.safeParse({}).success);
});

test("reorderKnowledgeEntriesSchema requires a type and a non-empty order list", () => {
    const r = reorderKnowledgeEntriesSchema.safeParse({
        type: "lore",
        orders: [{ entryId: "abc123", order: 0 }],
    });
    assert.ok(r.success);
    assert.ok(!reorderKnowledgeEntriesSchema.safeParse({ type: "lore", orders: [] }).success);
    assert.ok(!reorderKnowledgeEntriesSchema.safeParse({ orders: [{ entryId: "abc123", order: 0 }] }).success);
});

test("savedColorsSchema accepts #rgb and #rrggbb in any case", () => {
    assert.equal(savedColorsSchema.safeParse({ colors: ["#abc", "#A1B2C3"] }).success, true);
});

test("savedColorsSchema accepts an empty list", () => {
    assert.equal(savedColorsSchema.safeParse({ colors: [] }).success, true);
});

test("savedColorsSchema rejects non-hex values", () => {
    for (const bad of ["red", "#12", "#1234", "#ggg000", "rgb(0,0,0)", "#abc;color:red"]) {
        assert.equal(savedColorsSchema.safeParse({ colors: [bad] }).success, false, bad);
    }
});

test("savedColorsSchema rejects more than 24 colors", () => {
    const colors = Array.from({ length: 25 }, (_, i) => `#0000${i.toString(16).padStart(2, "0")}`);
    assert.equal(savedColorsSchema.safeParse({ colors }).success, false);
});

test("savedColorsSchema rejects a missing colors field", () => {
    assert.equal(savedColorsSchema.safeParse({}).success, false);
});

const validReadingPreferences = {
    fontSize: 18,
    fontFamily: "atkinson",
    lineWidth: "narrow",
    lineHeight: "relaxed",
    highContrast: true,
};

test("readingPreferencesSchema accepts a complete set of known values", () => {
    assert.ok(readingPreferencesSchema.safeParse(validReadingPreferences).success);
});

test("readingPreferencesSchema rejects font sizes outside the offered list", () => {
    assert.ok(!readingPreferencesSchema.safeParse({ ...validReadingPreferences, fontSize: 17 }).success);
    assert.ok(!readingPreferencesSchema.safeParse({ ...validReadingPreferences, fontSize: 200 }).success);
});

test("readingPreferencesSchema rejects unknown options and fields", () => {
    assert.ok(!readingPreferencesSchema.safeParse({ ...validReadingPreferences, fontFamily: "comic-sans" }).success);
    assert.ok(!readingPreferencesSchema.safeParse({ ...validReadingPreferences, lineWidth: "huge" }).success);
    assert.ok(!readingPreferencesSchema.safeParse({ ...validReadingPreferences, color: "#fff" }).success);
});

test("readingPreferencesSchema requires every field", () => {
    const { highContrast, ...partial } = validReadingPreferences;
    assert.ok(!readingPreferencesSchema.safeParse(partial).success);
});

test("NPC sheet schemas accept an optional trimmed category", () => {
    for (const [schema, base] of [
        [createNpcSheetSchema, { npcName: "Grumsh" }],
        [updateNpcSheetSchema, {}],
    ]) {
        assert.equal(schema.parse({ ...base, npcCategory: " Troll " }).npcCategory, "Troll");
        assert.equal(schema.parse({ ...base, npcCategory: "" }).npcCategory, "");
        assert.equal(schema.parse(base).npcCategory, undefined);
        assert.ok(schema.safeParse({ ...base, npcCategory: "x".repeat(80) }).success);
        assert.ok(!schema.safeParse({ ...base, npcCategory: "x".repeat(81) }).success);
    }
});
