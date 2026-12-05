import {Login, Logout, RefreshToken, UpdateCredentials} from "../controllers/AuthController.mjs";
import express from 'express';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { userVerification, requireAuthAllowingPasswordChange } from "../middlewares/AuthMiddleware.mjs";
import { validate } from "../middlewares/validate.mjs";
import { loginSchema, updateCredentialsSchema } from "../validation/schemas.mjs";
import { rateLimitIdentity } from "../utils/rateLimitKey.mjs";

const router = express.Router();

// Pas de route d'inscription : les comptes se créent en console
// (back/scripts/users.mjs).

// En plus du plafond par IP (authLimiter, server.mjs) : échecs comptés par
// couple IP + pseudo, pour freiner le ciblage d'un compte précis sans bloquer
// les autres joueurs derrière la même IP. Placé après la validation, qui
// garantit que req.body.username est une chaîne.
const loginAccountLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    keyGenerator: (req) => `${ipKeyGenerator(req.ip)}:${req.body.username}`,
    message: { success: false, message: 'Too many login attempts, please try again later.' },
});

// Changement d'identifiants : vérifie le mot de passe actuel, donc à freiner
// face à une session volée qui tenterait de le deviner.
const credentialsLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    keyGenerator: (req) => rateLimitIdentity(req).key,
    message: { success: false, message: 'Too many attempts, please try again later.' },
});

router.post("/login", validate(loginSchema), loginAccountLimiter, Login);
router.post("/logout", Logout);
router.post("/verify", userVerification);
router.post("/refresh", RefreshToken);
router.patch(
    "/credentials",
    requireAuthAllowingPasswordChange,
    credentialsLimiter,
    validate(updateCredentialsSchema),
    UpdateCredentials
);

export default router;
