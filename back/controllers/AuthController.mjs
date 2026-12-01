import {createAccessToken, createRefreshToken, verifyRefreshToken, hashToken} from '../utils/SecretToken.mjs';
import { findUserByEmail, registerUser, verifyPassword } from "../services/authService.mjs";
import {User} from "../models/UserModel.mjs";
import { asyncHandler } from "../utils/asyncHandler.mjs";
import {
    accessTokenCookieOptions,
    refreshTokenCookieOptions,
    clearAccessTokenCookieOptions,
    clearRefreshTokenCookieOptions,
    clearLegacyRefreshTokenCookieOptions,
} from "../utils/cookies.mjs";

// Les champs (email, username, password) sont validés en amont par Zod
// (signupSchema / loginSchema) via le middleware `validate`.

// Pose les cookies de session et efface l'éventuel refresh cookie posé sous
// l'ancien path (/auth/refresh).
const setAuthCookies = (res, accessToken, refreshToken) => {
    res.clearCookie("refreshToken", clearLegacyRefreshTokenCookieOptions());
    res.cookie("accessToken", accessToken, accessTokenCookieOptions());
    res.cookie("refreshToken", refreshToken, refreshTokenCookieOptions());
};

export const Signup = asyncHandler(async (req, res) => {
    const { email, password, username } = req.body;

    const user = await registerUser(email, password, username);

    const accessToken = createAccessToken(user._id);
    const refreshToken = createRefreshToken(user._id);

    // Sauvegarde du refresh token (haché) en DB
    user.refreshToken = hashToken(refreshToken);
    await user.save({ validateBeforeSave: false });

    setAuthCookies(res, accessToken, refreshToken);

    res.status(201).json({
        message: "User signed in successfully",
        success: true,
        user: {
            id: user._id,
            username: user.username,
            email: user.email,
        },
    });
});

export const Login = asyncHandler(async (req, res) => {
    const { email, password } = req.body;

    const user = await findUserByEmail(email);
    await verifyPassword(user, password);

    const accessToken = createAccessToken(user._id);
    const refreshToken = createRefreshToken(user._id);

    // Sauvegarde du refresh token (haché) en DB
    user.refreshToken = hashToken(refreshToken);
    await user.save({ validateBeforeSave: false });

    setAuthCookies(res, accessToken, refreshToken);

    res.status(200).json({
        message: "Successfully logged in",
        success: true,
        user: {
            id: user._id,
            username: user.username,
            email: user.email,
        },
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
    const newAccessToken = createAccessToken(user._id);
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
