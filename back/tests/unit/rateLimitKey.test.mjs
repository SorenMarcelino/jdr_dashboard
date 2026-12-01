import { test } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";

process.env.TOKEN_KEY = process.env.TOKEN_KEY || "test-token-key";

const { rateLimitIdentity, userIdFromAccessToken } = await import("../../utils/rateLimitKey.mjs");

const reqWith = (accessToken, ip = "203.0.113.7") => ({
    cookies: accessToken ? { accessToken } : {},
    ip,
});

test("a signed access token keys the limiter by user", () => {
    const token = jwt.sign({ id: "user-42" }, process.env.TOKEN_KEY, { expiresIn: 60 });
    assert.deepEqual(rateLimitIdentity(reqWith(token)), { kind: "user", key: "user:user-42" });
});

test("an expired but genuine access token still identifies the user", () => {
    const token = jwt.sign({ id: "user-42", exp: Math.floor(Date.now() / 1000) - 60 }, process.env.TOKEN_KEY);
    assert.equal(userIdFromAccessToken(token), "user-42");
});

test("a forged access token falls back to the IP", () => {
    const forged = jwt.sign({ id: "user-42" }, "not-the-server-key");
    assert.deepEqual(rateLimitIdentity(reqWith(forged)), { kind: "ip", key: "ip:203.0.113.7" });
});

test("no cookie falls back to the IP", () => {
    assert.deepEqual(rateLimitIdentity(reqWith(null)), { kind: "ip", key: "ip:203.0.113.7" });
});

test("two users behind the same IP get separate buckets", () => {
    const a = jwt.sign({ id: "alice" }, process.env.TOKEN_KEY);
    const b = jwt.sign({ id: "bob" }, process.env.TOKEN_KEY);
    assert.notEqual(rateLimitIdentity(reqWith(a)).key, rateLimitIdentity(reqWith(b)).key);
});
