import {createAccessToken, createRefreshToken, verifyRefreshToken, hashToken} from '../utils/SecretToken.mjs';
import { authenticate, changeCredentials } from "../services/authService.mjs";
import {User} from "../models/UserModel.mjs";
import { asyncHandler } from "../utils/asyncHandler.mjs";
import { disconnectUserSockets } from "../socket/socketHandler.mjs";
import logger from "../utils/logger.mjs";
import {
    accessTokenCookieOptions,
    refreshTokenCookieOptions,
    clearAccessTokenCookieOptions,
    clearRefreshTokenCookieOptions,
    clearLegacyRefreshTokenCookieOptions,
} from "../utils/cookies.mjs";

// Pas d'inscription : les comptes se créent en console (back/scripts/users.mjs).
// Les corps de requête sont validés en amont par Zod (middleware `validate`).

// Pose les cookies de session et efface l'éventuel refresh cookie posé sous
// l'ancien path (/auth/refresh).
const setAuthCookies = (res, accessToken, refreshToken) => {
    res.clearCookie("refreshToken", clearLegacyRefreshTokenCookieOptions());
    res.cookie("accessToken", accessToken, accessTokenCookieOptions());
    res.cookie("refreshToken", refreshToken, refreshTokenCookieOptions());
};

// Ouvre une session : nouveaux tokens, refresh token (haché) en DB. Un seul
// refresh token par compte, donc ouvrir une session révoque les autres.
const startSession = async (res, user) => {
    const accessToken = createAccessToken(user._id, user.tokenVersion ?? 0);
    const refreshToken = createRefreshToken(user._id);

    user.refreshToken = hashToken(refreshToken);
    await user.save({ validateBeforeSave: false });

    setAuthCookies(res, accessToken, refreshToken);
};

export const publicUser = (user) => ({
    id: user._id,
    username: user.username,
    mustChangePassword: Boolean(user.mustChangePassword),
});

export const Login = asyncHandler(async (req, res) => {
    const { username, password } = req.body;

    const user = await authenticate(username, password);
    await startSession(res, user);

    res.status(200).json({
        message: "Successfully logged in",
        success: true,
        user: publicUser(user),
    });
});

// Changement de pseudo et/ou de mot de passe. Après un changement de mot de
// passe, tokenVersion a été incrémenté : les access tokens des autres
// appareils sont refusés, et la nouvelle session révoque leur refresh token.
// Celle-ci continue avec des tokens neufs.
export const UpdateCredentials = asyncHandler(async (req, res) => {
    const { user, passwordChanged } = await changeCredentials(req.user._id, req.body);
    if (passwordChanged) {
        await startSession(res, user);
        const io = req.app.get('io');
        if (io) {
            await disconnectUserSockets(io, user._id).catch((err) =>
                logger.error({ err }, 'Failed to disconnect user sockets')
            );
        }
    }

    res.status(200).json({
        message: "Credentials updated",
        success: true,
        user: publicUser(user),
    });
});

export const RefreshToken = asyncHandler(async (req, res) => {
    const { refreshToken } = req.cookies;

    if (!refreshToken) {
        return res.status(401).json({ message: 'Refresh token not found', success: false });
    }

    // Vérifie le JWT refresh token
    const decoded = verifyRefreshToken(refreshToken);
    if (!decoded) {
        return res.status(401).json({ message: 'Invalid or expired refresh token', success: false });
    }

    // Vérifie que le refresh token correspond bien à celui stocké en DB (haché)
    const user = await User.findById(decoded.id);
    if (!user || user.refreshToken !== hashToken(refreshToken)) {
        return res.status(401).json({ message: 'Invalid refresh token', success: false });
    }

    // Rotation du refresh token
    const newAccessToken = createAccessToken(user._id, user.tokenVersion ?? 0);
    const newRefreshToken = createRefreshToken(user._id);

    user.refreshToken = hashToken(newRefreshToken);
    await user.save({ validateBeforeSave: false });

    setAuthCookies(res, newAccessToken, newRefreshToken);

    res.status(200).json({ message: "Token refreshed successfully", success: true });
});

export const Logout = asyncHandler(async (req, res) => {
    // Révoque le refresh token en DB. Un token expiré ou invalide n'a rien à
    // révoquer : on ne doit pas pour autant faire échouer la déconnexion.
    const { refreshToken } = req.cookies;
    if (refreshToken) {
        let decoded = null;
        try {
            decoded = verifyRefreshToken(refreshToken);
        } catch {
            // REFRESH_TOKEN_EXPIRED
        }
        if (decoded) {
            await User.updateOne(
                { _id: decoded.id, refreshToken: hashToken(refreshToken) },
                { refreshToken: null }
            );
        }
    }

    // Supprime les cookies
    res.clearCookie('accessToken', clearAccessTokenCookieOptions());
    res.clearCookie('refreshToken', clearRefreshTokenCookieOptions());
    res.clearCookie('refreshToken', clearLegacyRefreshTokenCookieOptions());

    res.status(200).json({ message: "Logged out successfully", success: true });
});
