import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';

// Hash du refresh token avant stockage en DB. Le token étant un JWT à haute
// entropie (pas un mot de passe), un SHA-256 sans sel suffit : en cas de fuite
// de la base, les tokens stockés ne sont pas rejouables.
export const hashToken = (token) =>
    crypto.createHash('sha256').update(token).digest('hex');

const getTokenKey = () => {
    const key = process.env.TOKEN_KEY;
    if (!key) {
        throw new Error('TOKEN_KEY is required');
    }
    return key;
};

const getRefreshTokenKey = () => {
    const key = process.env.REFRESH_TOKEN_KEY;
    if (!key) {
        throw new Error('REFRESH_TOKEN_KEY is required');
    }
    return key;
};

// Access token (durée configurable). `v` = tokenVersion du compte au moment
// de l'émission : requireAuth refuse un token dont la version est dépassée
// (mot de passe changé ou réinitialisé depuis).
export const createAccessToken = (id, version = 0) => {
    if (!id) throw new Error('User ID is required');

    return jwt.sign({ id, v: version }, getTokenKey(), { expiresIn: parseInt(process.env.ACCESS_TOKEN_EXPIRY) || 1800 });
}

// Check Access Token
export const verifyAccessToken = (token) => {
    try {
        return jwt.verify(token, getTokenKey());
    } catch (err) {
        if (err.name === 'TokenExpiredError') {
            const error = new Error('Access token expired');
            error.code = 'TOKEN_EXPIRED';  // ← Le test vérifie ce code!
            error.status = 401;
            throw error;
        }
        return null;
    }
}

// Refresh token (14 days)
export const createRefreshToken = (id) => {
    if (!id) throw new Error('User ID is required');

    return jwt.sign({ id }, getRefreshTokenKey(), { expiresIn: parseInt(process.env.REFRESH_TOKEN_EXPIRY) || 1209600 });
}

export const verifyRefreshToken = (token) => {
    try {
        return jwt.verify(token, getRefreshTokenKey());
    } catch (err) {
        if (err.name === 'TokenExpiredError') {
            const error = new Error('Refresh token expired');
            error.code = 'REFRESH_TOKEN_EXPIRED';
            error.status = 401;
            throw error;
        }

        return null;
    }
}

// Le token a-t-il été émis avant le dernier changement de mot de passe ?
// Les tokens antérieurs à l'introduction de `v` valent version 0.
export const isTokenVersionStale = (decoded, user) =>
    (decoded?.v ?? 0) !== (user?.tokenVersion ?? 0);
