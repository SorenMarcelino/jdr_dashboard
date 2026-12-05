import { User } from '../models/UserModel.mjs';
import { verifyAccessToken, verifyRefreshToken, hashToken, isTokenVersionStale } from "../utils/SecretToken.mjs";
import logger from "../utils/logger.mjs";

async function userFromAccessToken(token) {
    if (!token) return null;
    let decoded;
    try {
        decoded = verifyAccessToken(token);
    } catch {
        return null; // TOKEN_EXPIRED
    }
    if (!decoded) return null;
    const user = await User.findById(decoded.id).select('-password -refreshToken');
    if (!user || isTokenVersionStale(decoded, user)) return null;
    return user;
}

// Session encore valide côté refresh token (signature, expiration, et
// correspondance avec le hash stocké en DB, donc non révoqué). Lecture seule :
// pas de rotation ici, pour ne pas entrer en concurrence avec le /auth/refresh
// que l'intercepteur axios lance au même moment.
async function userFromRefreshToken(token) {
    if (!token) return null;
    let decoded;
    try {
        decoded = verifyRefreshToken(token);
    } catch {
        return null; // REFRESH_TOKEN_EXPIRED
    }
    if (!decoded) return null;
    const user = await User.findById(decoded.id).select('-password');
    if (!user || user.refreshToken !== hashToken(token)) return null;
    return user;
}

// État de session pour l'UI (navbar, page d'accueil). Après 30 min sans
// requête, le cookie accessToken a disparu alors que la session (refresh
// token, 14 j) est intacte : on la considère donc toujours connectée. Le
// prochain appel API rafraîchira l'access token via l'intercepteur.
export const userVerification = async (req, res) => {
    try {
        const user =
            (await userFromAccessToken(req.cookies.accessToken)) ??
            (await userFromRefreshToken(req.cookies.refreshToken));
        if (!user) {
            return res.status(401).json({ status: false, message: 'Not authenticated' });
        }

        return res.json({
            status: true,
            user: {
                id: user._id,
                username: user.username,
                mustChangePassword: Boolean(user.mustChangePassword),
            },
        });
    } catch (error) {
        logger.error({ err: error }, 'Error in userVerification');
        return res.status(500).json({ status: false, message: 'Internal server error' });
    }
};

// Middleware pour protéger les routes. Un compte au mot de passe provisoire
// n'accède à rien d'autre qu'au changement d'identifiants (403
// PASSWORD_CHANGE_REQUIRED, que le front redirige vers /account).
const authenticateRequest = ({ allowPendingPasswordChange }) => async (req, res, next) => {
    try {
        const { accessToken } = req.cookies;

        if (!accessToken) {
            return res.status(401).json({
                message: 'Access token required',
                success: false
            });
        }

        const decoded = verifyAccessToken(accessToken);
        if (!decoded) {
            return res.status(401).json({
                message: 'Invalid or expired access token',
                success: false,
                code: 'TOKEN_EXPIRED'
            });
        }

        const user = await User.findById(decoded.id).select('-password -refreshToken');
        if (!user) {
            return res.status(401).json({
                message: 'User not found',
                success: false
            });
        }

        // Mot de passe changé ou réinitialisé depuis l'émission du token.
        if (isTokenVersionStale(decoded, user)) {
            return res.status(401).json({
                message: 'Session revoked',
                success: false,
                code: 'SESSION_REVOKED'
            });
        }

        if (user.mustChangePassword && !allowPendingPasswordChange) {
            return res.status(403).json({
                message: 'Password change required',
                success: false,
                code: 'PASSWORD_CHANGE_REQUIRED'
            });
        }

        req.user = user;
        next();
    } catch (error) {
        if (error.code === 'TOKEN_EXPIRED') {
            return res.status(401).json({
                message: 'Invalid or expired access token',
                success: false,
                code: 'TOKEN_EXPIRED'
            });
        }

        logger.error({ err: error }, 'Error in requireAuth');
        return res.status(500).json({
            message: 'Internal server error',
            success: false
        });
    }
};

export const requireAuth = authenticateRequest({ allowPendingPasswordChange: false });

// Réservé au changement d'identifiants : seule route ouverte à un compte qui
// doit encore remplacer son mot de passe provisoire.
export const requireAuthAllowingPasswordChange = authenticateRequest({ allowPendingPasswordChange: true });
