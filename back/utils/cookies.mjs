// Options de cookies centralisées pour l'authentification.
//
// Déploiement same-origin (frontend et API derrière le même hôte via Caddy),
// donc `sameSite: 'lax'` suffit (CSRF couvert pour les requêtes cross-site, et
// les cookies suivent les navigations de premier niveau, contrairement à
// 'strict'). En production `secure: true` impose HTTPS.

const isProd = () => process.env.NODE_ENV === 'production';

const ACCESS_TOKEN_MAX_AGE = 30 * 60 * 1000;            // 30 minutes
const REFRESH_TOKEN_MAX_AGE = 14 * 24 * 60 * 60 * 1000; // 14 jours

const baseOptions = () => ({
    httpOnly: true,            // Protection XSS : inaccessible au JS client
    secure: isProd(),          // HTTPS uniquement en production
    sameSite: 'lax',           // Protection CSRF
});

export const accessTokenCookieOptions = () => ({
    ...baseOptions(),
    maxAge: ACCESS_TOKEN_MAX_AGE,
});

// Le refresh token n'est envoyé qu'aux routes /auth/* : /auth/refresh pour la
// rotation, mais aussi /auth/logout (révocation en DB) et /auth/verify (état
// de session même quand l'access token a expiré).
const REFRESH_TOKEN_PATH = '/auth';
// Ancien path : un cookie posé avant le changement doit être effacé, sinon le
// navigateur enverrait les deux cookies à /auth/refresh — l'ancien en premier
// (path plus spécifique) — et le refresh échouerait.
const LEGACY_REFRESH_TOKEN_PATH = '/auth/refresh';

export const refreshTokenCookieOptions = () => ({
    ...baseOptions(),
    maxAge: REFRESH_TOKEN_MAX_AGE,
    path: REFRESH_TOKEN_PATH,
});

// Options de suppression : mêmes attributs que la pose (hors maxAge) pour que
// le navigateur retrouve et efface bien le cookie.
export const clearAccessTokenCookieOptions = () => baseOptions();

export const clearRefreshTokenCookieOptions = () => ({
    ...baseOptions(),
    path: REFRESH_TOKEN_PATH,
});

export const clearLegacyRefreshTokenCookieOptions = () => ({
    ...baseOptions(),
    path: LEGACY_REFRESH_TOKEN_PATH,
});
