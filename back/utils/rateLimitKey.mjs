import jwt from 'jsonwebtoken';
import { ipKeyGenerator } from 'express-rate-limit';

// Identité utilisée par le rate-limiter global.
//
// Compter par IP pénalisait les joueurs d'une même table : derrière le même
// wifi (même IP publique), ils se partageaient un seul quota et prenaient des
// 429 en pleine session. On compte donc par utilisateur dès qu'un accessToken
// signé est présent, et par IP uniquement pour le trafic anonyme.
//
// La signature est vérifiée (sinon un client pourrait forger un id différent
// à chaque requête pour contourner la limite) mais l'expiration est ignorée :
// un token tout juste expiré identifie toujours son porteur pendant le cycle
// 401 → refresh.
export function userIdFromAccessToken(token) {
    const key = process.env.TOKEN_KEY;
    if (!token || !key) return null;
    try {
        const decoded = jwt.verify(token, key, { ignoreExpiration: true });
        return decoded?.id ? String(decoded.id) : null;
    } catch {
        return null;
    }
}

// Mémoïsé sur la requête : keyGenerator et limit l'appellent tous les deux.
export function rateLimitIdentity(req) {
    if (req.rateLimitIdentity === undefined) {
        const userId = userIdFromAccessToken(req.cookies?.accessToken);
        req.rateLimitIdentity = userId
            ? { kind: 'user', key: `user:${userId}` }
            : { kind: 'ip', key: `ip:${ipKeyGenerator(req.ip)}` };
    }
    return req.rateLimitIdentity;
}
