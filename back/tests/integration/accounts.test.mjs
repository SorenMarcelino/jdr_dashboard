// Test d'intégration des comptes : création en console, connexion par pseudo,
// changement de mot de passe obligatoire, révocation des sessions, migration.
//
//   npm run test:accounts
//
// Autonome : démarre son propre serveur (port libre) sur des bases jetables,
// passe par les vrais scripts console, et supprime tout à la fin. Seule
// condition : un MongoDB joignable (TEST_MONGODB_URI, par défaut le Mongo du
// docker-compose de dev exposé sur 127.0.0.1:27017).

import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, execFile } from "node:child_process";
import { createServer } from "node:net";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import { io as ioClient } from "socket.io-client";

const execFileAsync = promisify(execFile);
const ROOT = fileURLToPath(new URL("../../..", import.meta.url));
const MONGO_BASE = (process.env.TEST_MONGODB_URI ?? "mongodb://127.0.0.1:27017").replace(/\/$/, "");
const RUN_ID = Date.now();

const NEW_PASSWORD = "la lanterne verte du marais";
const OTHER_PASSWORD = "le dragon dort sous la colline";

// Environnement minimal exigé par back/utils/loadEnvironment.mjs.
const envFor = (dbName, port = 0) => ({
    ...process.env,
    NODE_ENV: "test",
    LOG_LEVEL: "silent",
    PORT: String(port),
    MONGODB_URI: `${MONGO_BASE}/${dbName}`,
    TOKEN_KEY: "integration-token-key-0123456789abcdef",
    REFRESH_TOKEN_KEY: "integration-refresh-key-0123456789abcdef",
});

const freePort = () =>
    new Promise((resolve, reject) => {
        const srv = createServer();
        srv.unref();
        srv.on("error", reject);
        srv.listen(0, "127.0.0.1", () => {
            const { port } = srv.address();
            srv.close(() => resolve(port));
        });
    });

// Lance un script console ; ne lève pas sur un code de sortie non nul.
const runScript = async (dbName, script, ...args) => {
    try {
        const { stdout, stderr } = await execFileAsync(
            process.execPath,
            [`back/scripts/${script}`, ...args],
            { cwd: ROOT, env: envFor(dbName) }
        );
        return { code: 0, out: stdout + stderr };
    } catch (err) {
        return { code: err.code ?? 1, out: (err.stdout ?? "") + (err.stderr ?? "") };
    }
};

const tempPasswordFrom = (out) => {
    const match = out.match(/Mot de passe provisoire : (\S+)/);
    assert.ok(match, `pas de mot de passe provisoire dans :\n${out}`);
    return match[1];
};

// ── Client HTTP minimal avec cookies ────────────────────────────────────
const cookiesOf = (res) =>
    Object.fromEntries(
        res.headers
            .getSetCookie()
            .map((c) => c.split(";")[0].split("="))
            .filter(([, value]) => value)
    );
const cookieHeader = (jar) => Object.entries(jar).map(([k, v]) => `${k}=${v}`).join("; ");

let baseUrl;
const http = async (method, path, body, jar = {}) => {
    const res = await fetch(baseUrl + path, {
        method,
        headers: { "Content-Type": "application/json", Cookie: cookieHeader(jar) },
        body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    let json = null;
    try {
        json = JSON.parse(text);
    } catch {
        // réponse texte (ex. authLimiter)
    }
    return { status: res.status, json, text, cookies: cookiesOf(res) };
};
const login = (username, password) => http("POST", "/auth/login", { username, password });

const connectSocket = (jar) =>
    new Promise((resolve) => {
        const socket = ioClient(baseUrl, {
            extraHeaders: { Cookie: cookieHeader(jar) },
            transports: ["websocket"],
            reconnection: false,
        });
        socket.on("connect", () => resolve({ socket, error: null }));
        socket.on("connect_error", (error) => resolve({ socket, error }));
    });

// ── Préparation : connexion Mongo du test ───────────────────────────────
let conn;
const createdDbs = [];
const db = (name) => {
    if (!createdDbs.includes(name)) createdDbs.push(name);
    return conn.useDb(name, { useCache: true }).db;
};

before(async () => {
    try {
        conn = await mongoose
            .createConnection(MONGO_BASE, { serverSelectionTimeoutMS: 3000 })
            .asPromise();
    } catch (err) {
        throw new Error(`MongoDB injoignable sur ${MONGO_BASE} (TEST_MONGODB_URI) : ${err.message}`);
    }
});

after(async () => {
    for (const name of createdDbs) await db(name).dropDatabase().catch(() => {});
    await conn?.close();
});

// ════════════════════════════════════════════════════════════════════════
describe("migration d'une base avec e-mails", () => {
    const DB = `jdr_test_migration_${RUN_ID}`;

    before(async () => {
        const users = db(DB).collection("users");
        await users.createIndex({ email: 1 }, { unique: true });
        await users.insertMany([
            { email: "a@x.io", username: "Soren", password: "x", createdAt: new Date("2025-01-01T10:00:00Z") },
            { email: "b@x.io", username: "soren", password: "x", createdAt: new Date("2025-02-01T10:00:00Z") },
            { email: "c@x.io", username: "Maître du jeu", password: "x", createdAt: new Date("2025-03-01T10:00:00Z") },
        ]);
    });

    test("bloque sans rien écrire si des pseudos sont non conformes ou en double", async () => {
        const { code, out } = await runScript(DB, "migrate-accounts.mjs");
        assert.equal(code, 1);
        assert.match(out, /Pseudos non conformes/);
        assert.match(out, /« Maître du jeu »/);
        assert.match(out, /Pseudos en double/);
        assert.equal(await db(DB).collection("users").countDocuments({ email: { $exists: true } }), 3);
    });

    test("users.mjs create refuse tant que la base n'est pas migrée", async () => {
        const { code, out } = await runScript(DB, "users.mjs", "create", "Bob");
        assert.equal(code, 1);
        assert.match(out, /pas migrée/);
    });

    test("users.mjs rename vérifie le format et l'unicité sans tenir compte de la casse", async () => {
        assert.equal((await runScript(DB, "users.mjs", "rename", "Maître du jeu", "MJ")).code, 1); // trop court
        assert.equal((await runScript(DB, "users.mjs", "rename", "Maître du jeu", "SOREN")).code, 1); // pris
        assert.equal((await runScript(DB, "users.mjs", "rename", "soren", "Soren2")).code, 0);
        assert.equal((await runScript(DB, "users.mjs", "rename", "Maître du jeu", "MJ-1")).code, 0);
    });

    test("--dry-run n'écrit rien", async () => {
        const { code, out } = await runScript(DB, "migrate-accounts.mjs", "--dry-run");
        assert.equal(code, 0);
        assert.match(out, /rien n'a été modifié/);
        assert.equal(await db(DB).collection("users").countDocuments({ email: { $exists: true } }), 3);
    });

    test("efface les e-mails, remplace l'index, date les mots de passe choisis à l'inscription", async () => {
        const { code, out } = await runScript(DB, "migrate-accounts.mjs");
        assert.equal(code, 0, out);

        const users = db(DB).collection("users");
        assert.equal(await users.countDocuments({ email: { $exists: true } }), 0);

        const indexes = await users.indexes();
        assert.ok(!indexes.some((i) => i.key.email !== undefined), "index e-mail encore présent");
        const usernameIndex = indexes.find((i) => i.name === "username_1");
        assert.equal(usernameIndex?.unique, true);
        assert.equal(usernameIndex?.collation?.strength, 2);

        const soren = await users.findOne({ username: "Soren" });
        assert.deepEqual(soren.passwordChangedAt, soren.createdAt);
        assert.equal(await users.countDocuments({ passwordChangedAt: { $exists: false } }), 0);
    });

    test("est idempotente, puis la création en console fonctionne", async () => {
        const again = await runScript(DB, "migrate-accounts.mjs");
        assert.equal(again.code, 0);
        assert.match(again.out, /E-mails à effacer : 0/);

        const created = await runScript(DB, "users.mjs", "create", "Bob");
        assert.equal(created.code, 0, created.out);
        const bob = await db(DB).collection("users").findOne({ username: "Bob" });
        assert.equal(bob.passwordChangedAt, null); // mot de passe transmis, pas choisi
        assert.equal(bob.mustChangePassword, true);
    });
});

// ════════════════════════════════════════════════════════════════════════
describe("connexion et changement d'identifiants (HTTP + Socket.IO)", () => {
    const DB = `jdr_test_accounts_${RUN_ID}`;
    let server;
    let serverLog = "";
    let tempPassword;
    let jarA; // premier appareil, connecté avec le mot de passe provisoire
    let jarCurrent; // session ouverte par le dernier changement de mot de passe
    // Budget : authLimiter (server.mjs) plafonne /auth/login à 20 requêtes
    // par IP et par 15 min. Ce bloc en fait exactement 20, dont les 11 du
    // dernier test : ne pas ajouter de login sans en retirer un.

    before(async () => {
        db(DB);
        const port = await freePort();
        baseUrl = `http://127.0.0.1:${port}`;
        server = spawn(process.execPath, ["back/server.mjs"], { cwd: ROOT, env: envFor(DB, port) });
        server.stdout.on("data", (d) => (serverLog += d));
        server.stderr.on("data", (d) => (serverLog += d));

        for (let i = 0; i < 60; i++) {
            try {
                if ((await fetch(`${baseUrl}/health`)).ok) break;
            } catch {
                // pas encore prêt
            }
            if (server.exitCode !== null) throw new Error(`serveur arrêté :\n${serverLog}`);
            await new Promise((r) => setTimeout(r, 250));
        }

        const created = await runScript(DB, "users.mjs", "create", "Bob");
        assert.equal(created.code, 0, created.out);
        tempPassword = tempPasswordFrom(created.out);
        assert.equal((await runScript(DB, "users.mjs", "create", "Alice")).code, 0);
    });

    after(() => server?.kill());

    test("l'inscription n'existe plus", async () => {
        const r = await http("POST", "/auth/signup", { email: "e@x.io", username: "Eve", password: OTHER_PASSWORD });
        assert.equal(r.status, 404);
    });

    test("users.mjs refuse un pseudo déjà pris avec une autre casse", async () => {
        const r = await runScript(DB, "users.mjs", "create", "bob");
        assert.equal(r.code, 1);
        assert.match(r.out, /déjà pris/);
    });

    test("la connexion est sensible à la casse et ne révèle pas si le pseudo existe", async () => {
        const wrongCase = await login("bob", tempPassword);
        const unknown = await login("Personne", tempPassword);
        assert.equal(wrongCase.status, 401);
        assert.equal(unknown.status, 401);
        assert.equal(wrongCase.json.message, unknown.json.message);
    });

    test("la connexion par e-mail est refusée", async () => {
        const r = await http("POST", "/auth/login", { email: "a@x.io", password: tempPassword });
        assert.equal(r.status, 400);
    });

    test("le mot de passe provisoire connecte, mais tout le reste est bloqué", async () => {
        const r = await login("Bob", tempPassword);
        assert.equal(r.status, 200);
        assert.equal(r.json.user.mustChangePassword, true);
        assert.ok(!("email" in r.json.user));
        jarA = r.cookies;

        const verify = await http("POST", "/auth/verify", undefined, jarA);
        assert.equal(verify.json.user.mustChangePassword, true);

        const profile = await http("GET", "/api/profile", undefined, jarA);
        assert.equal(profile.status, 403);
        assert.equal(profile.json.code, "PASSWORD_CHANGE_REQUIRED");

        const { socket, error } = await connectSocket(jarA);
        socket.close();
        assert.match(error?.message ?? "", /Password change required/);
    });

    test("les erreurs de changement sont rattachées au bon champ", async () => {
        const cases = [
            [{ currentPassword: "faux", newPassword: NEW_PASSWORD }, "currentPassword", "CURRENT_PASSWORD_INVALID"],
            [{ currentPassword: tempPassword, newUsername: "Bobby" }, "newPassword", "PASSWORD_CHANGE_REQUIRED"],
            [{ currentPassword: tempPassword, newPassword: "trop court" }, "newPassword", "PASSWORD_TOO_SHORT"],
            [{ currentPassword: tempPassword, newPassword: "passwordpassword" }, "newPassword", "PASSWORD_COMMON"],
            [{ currentPassword: tempPassword, newPassword: tempPassword }, "newPassword", "PASSWORD_UNCHANGED"],
            [{ currentPassword: tempPassword, newPassword: "le compte de bob est super" }, "newPassword", "PASSWORD_CONTAINS_USERNAME"],
            [{ currentPassword: tempPassword, newPassword: NEW_PASSWORD, newUsername: "alice" }, "newUsername", "USERNAME_TAKEN"],
            [{ currentPassword: tempPassword, newPassword: NEW_PASSWORD, newUsername: "Bob Le Brave" }, "newUsername", "USERNAME_INVALID"],
        ];
        for (const [body, path, code] of cases) {
            const r = await http("PATCH", "/auth/credentials", body, jarA);
            // 400 et non 401 : un 401 déclencherait le refresh du front.
            assert.equal(r.status, 400, `${code} : statut ${r.status}`);
            assert.equal(r.json.code, code);
            assert.equal(r.json.errors[0].path, path);
        }
        const unknownField = await http("PATCH", "/auth/credentials", { currentPassword: tempPassword, email: "a@x.io" }, jarA);
        assert.equal(unknownField.status, 400);
    });

    test("changer de mot de passe ferme les sessions des autres appareils", async () => {
        const jarB = (await login("Bob", tempPassword)).cookies;

        const changed = await http("PATCH", "/auth/credentials", { currentPassword: tempPassword, newPassword: NEW_PASSWORD }, jarB);
        assert.equal(changed.status, 200);
        assert.equal(changed.json.user.mustChangePassword, false);
        assert.ok(changed.cookies.accessToken && changed.cookies.refreshToken, "nouveaux cookies attendus");
        const jarBNew = { ...jarB, ...changed.cookies };

        const profile = await http("GET", "/api/profile", undefined, jarBNew);
        assert.equal(profile.status, 200);
        for (const field of ["email", "password", "refreshToken", "tokenVersion", "mustChangePassword"]) {
            assert.ok(!(field in profile.json.user), `${field} ne doit pas sortir dans le profil`);
        }

        const oldAccess = await http("GET", "/api/profile", undefined, jarA);
        assert.equal(oldAccess.status, 401);
        assert.equal(oldAccess.json.code, "SESSION_REVOKED");
        assert.equal((await http("POST", "/auth/refresh", undefined, jarA)).status, 401);
        assert.equal((await http("POST", "/auth/verify", undefined, jarA)).status, 401);

        assert.equal((await login("Bob", tempPassword)).status, 401);
    });

    test("changer de mot de passe coupe les sockets ouverts du compte", async () => {
        const jarX = (await login("Bob", NEW_PASSWORD)).cookies;
        const jarY = (await login("Bob", NEW_PASSWORD)).cookies;
        const { socket, error } = await connectSocket(jarX);
        assert.equal(error, null);

        const disconnected = new Promise((resolve) => socket.on("disconnect", resolve));
        const changed = await http("PATCH", "/auth/credentials", { currentPassword: NEW_PASSWORD, newPassword: OTHER_PASSWORD }, jarY);
        assert.equal(changed.status, 200);
        assert.equal(await disconnected, "io server disconnect");
        jarCurrent = { ...jarY, ...changed.cookies };
    });

    test("changer de pseudo garde la session, y compris pour changer sa propre casse", async () => {
        const jar = jarCurrent;
        const renamed = await http("PATCH", "/auth/credentials", { currentPassword: OTHER_PASSWORD, newUsername: "Bobby" }, jar);
        assert.equal(renamed.status, 200);
        assert.equal(renamed.json.user.username, "Bobby");
        assert.equal((await http("GET", "/api/profile", undefined, jar)).status, 200);

        const recased = await http("PATCH", "/auth/credentials", { currentPassword: OTHER_PASSWORD, newUsername: "bobby" }, jar);
        assert.equal(recased.status, 200);
        assert.equal(recased.json.user.username, "bobby");
    });

    test("un mot de passe provisoire expiré est refusé", async () => {
        const reset = await runScript(DB, "users.mjs", "reset-password", "Alice");
        assert.equal(reset.code, 0, reset.out);
        const password = tempPasswordFrom(reset.out);
        await db(DB).collection("users").updateOne(
            { username: "Alice" },
            { $set: { tempPasswordExpiresAt: new Date(Date.now() - 1000) } }
        );
        const r = await login("Alice", password);
        assert.equal(r.status, 401);
        assert.equal(r.json.code, "TEMP_PASSWORD_EXPIRED");
    });

    test("les échecs répétés sur un même pseudo sont freinés (IP + pseudo)", async () => {
        // Pseudo jamais utilisé ici : son compteur part de zéro (10 échecs
        // tolérés, le 11e est refusé).
        let last;
        for (let i = 0; i < 11; i++) last = await login("Carole", `mauvais-${i}`);
        assert.equal(last.status, 429);
        // Le limiteur par compte, et non le plafond global par IP.
        assert.match(last.json?.message ?? last.text, /Too many login attempts/);
    });
});
