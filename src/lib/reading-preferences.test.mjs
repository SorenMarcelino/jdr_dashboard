import { test } from "node:test";
import assert from "node:assert/strict";
// Node exécute directement le TypeScript (type stripping).
import {
    DEFAULT_READING_PREFERENCES,
    READING_FONT_FAMILIES,
    READING_FONT_SIZES,
    READING_FONT_STACKS,
    READING_LINE_HEIGHTS,
    READING_LINE_WIDTHS,
    normalizeReadingPreferences,
    readingRootStyle,
    stepFontSize,
} from "./reading-preferences.ts";
import * as backend from "../../back/config/readingPreferences.mjs";

test("frontend and backend offer the same reading options", () => {
    assert.deepEqual([...READING_FONT_SIZES], backend.READING_FONT_SIZES);
    assert.deepEqual([...READING_FONT_FAMILIES], backend.READING_FONT_FAMILIES);
    assert.deepEqual([...READING_LINE_WIDTHS], backend.READING_LINE_WIDTHS);
    assert.deepEqual([...READING_LINE_HEIGHTS], backend.READING_LINE_HEIGHTS);
    assert.deepEqual(DEFAULT_READING_PREFERENCES, { ...backend.DEFAULT_READING_PREFERENCES });
});

test("every font family has a stack, except the theme font", () => {
    for (const family of READING_FONT_FAMILIES) {
        if (family === "theme") assert.equal(READING_FONT_STACKS[family], null);
        else assert.equal(typeof READING_FONT_STACKS[family], "string");
    }
});

test("normalizeReadingPreferences fills defaults and drops unknown values", () => {
    assert.deepEqual(normalizeReadingPreferences(null), DEFAULT_READING_PREFERENCES);
    assert.deepEqual(
        normalizeReadingPreferences({ fontSize: 22, fontFamily: "papyrus", highContrast: true }),
        { ...DEFAULT_READING_PREFERENCES, fontSize: 22, highContrast: true }
    );
});

test("stepFontSize moves through the list and stops at its ends", () => {
    assert.equal(stepFontSize(16, 1), 18);
    assert.equal(stepFontSize(16, -1), 14);
    assert.equal(stepFontSize(14, -1), 14);
    assert.equal(stepFontSize(24, 1), 24);
});

test("readingRootStyle keeps the theme font and a bounded column by default", () => {
    const { vars, attrs } = readingRootStyle(DEFAULT_READING_PREFERENCES);
    assert.equal(vars["--reading-font-size"], "16px");
    assert.equal(vars["--reading-line-height"], "1.75");
    assert.equal(vars["--reading-font-family"], null);
    assert.equal(vars["--reading-measure"], "36");
    assert.deepEqual(attrs, { "data-reading-font": null, "data-reading-width": null, "data-reading-contrast": null });
});

test("readingRootStyle exposes the chosen font, full width and high contrast", () => {
    const { vars, attrs } = readingRootStyle({
        ...DEFAULT_READING_PREFERENCES,
        fontFamily: "arial",
        lineWidth: "full",
        highContrast: true,
    });
    assert.equal(vars["--reading-font-family"], READING_FONT_STACKS.arial);
    assert.equal(vars["--reading-measure"], null);
    assert.deepEqual(attrs, { "data-reading-font": "arial", "data-reading-width": "full", "data-reading-contrast": "high" });
});
