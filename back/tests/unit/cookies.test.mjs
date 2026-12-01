import { test } from "node:test";
import assert from "node:assert/strict";
import {
    refreshTokenCookieOptions,
    clearRefreshTokenCookieOptions,
    clearLegacyRefreshTokenCookieOptions,
} from "../../utils/cookies.mjs";

// Le refresh cookie doit atteindre /auth/logout (révocation) et /auth/verify,
// pas seulement /auth/refresh.
test("refresh cookie is scoped to /auth", () => {
    assert.equal(refreshTokenCookieOptions().path, "/auth");
    assert.equal(clearRefreshTokenCookieOptions().path, "/auth");
});

test("legacy refresh cookie path is cleared separately", () => {
    assert.equal(clearLegacyRefreshTokenCookieOptions().path, "/auth/refresh");
});
