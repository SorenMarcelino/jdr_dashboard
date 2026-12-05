import {User} from '../models/UserModel.mjs';
import {
    DEFAULT_READING_PREFERENCES,
    READING_FONT_FAMILIES,
    READING_FONT_SIZES,
    READING_LINE_HEIGHTS,
    READING_LINE_WIDTHS,
} from '../config/readingPreferences.mjs';

/**
 * Récupérer tous les utilisateurs (sans mots de passe)
 */
export const getAllUsers = async () => {
    return User.find({}).select('-password');
};

/**
 * Récupérer un utilisateur par son ID
 */
export const getUserById = async (userId) => {
    const user = await User.findById(userId).select('-password');

    if (!user) {
        const error = new Error('User not found');
        error.status = 404;
        throw error;
    }

    return user;
}

/**
 * Supprimer un utilisateur
 */
export const deleteUser = async (userId) => {
    const user = await User.findByIdAndDelete(userId);

    if (!user) {
        const error = new Error('User not found');
        error.status = 404;
        throw error;
    }

    return user;
};

// Échappe les métacaractères regex pour éviter l'injection de motif / ReDoS
const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Rechercher les utilisateurs par critères
 */
export const searchUsers = async (searchTerm) => {
    const safe = escapeRegex(String(searchTerm).trim());
    if (!safe) return [];
    return await User.find({
        username: {$regex: safe, $options: 'i'}
    }).select('-password').limit(20);
};

export const MAX_SAVED_COLORS = 24;

/**
 * Normalise les couleurs de la palette : minuscules, #rgb → #rrggbb,
 * valeurs invalides ignorées, doublons retirés (la première occurrence
 * gagne), 24 au plus.
 */
export const normalizeSavedColors = (colors) => {
    const unique = new Set();
    for (const raw of colors) {
        let hex = String(raw).trim().toLowerCase();
        if (/^#[0-9a-f]{3}$/.test(hex)) {
            hex = "#" + [...hex.slice(1)].map((c) => c + c).join("");
        }
        if (/^#[0-9a-f]{6}$/.test(hex)) unique.add(hex);
    }
    return [...unique].slice(0, MAX_SAVED_COLORS);
};

/**
 * Couleurs sauvegardées de l'utilisateur
 */
export const getSavedColors = async (userId) => {
    const user = await User.findById(userId).select('savedColors');

    if (!user) {
        const error = new Error('User not found');
        error.status = 404;
        throw error;
    }

    return [...user.savedColors];
};

/**
 * Remplace les couleurs sauvegardées de l'utilisateur
 */
export const setSavedColors = async (userId, colors) => {
    const user = await User.findByIdAndUpdate(
        userId,
        { savedColors: normalizeSavedColors(colors) },
        { new: true, runValidators: true }
    ).select('savedColors');

    if (!user) {
        const error = new Error('User not found');
        error.status = 404;
        throw error;
    }

    return [...user.savedColors];
};


/**
 * Complète les préférences de lecture avec les valeurs par défaut et écarte
 * les valeurs inconnues (compte antérieur au réglage, option retirée…).
 */
export const normalizeReadingPreferences = (raw) => {
    const prefs = raw && typeof raw === "object" ? raw : {};
    const pick = (value, allowed, fallback) => (allowed.includes(value) ? value : fallback);
    return {
        fontSize: pick(prefs.fontSize, READING_FONT_SIZES, DEFAULT_READING_PREFERENCES.fontSize),
        fontFamily: pick(prefs.fontFamily, READING_FONT_FAMILIES, DEFAULT_READING_PREFERENCES.fontFamily),
        lineWidth: pick(prefs.lineWidth, READING_LINE_WIDTHS, DEFAULT_READING_PREFERENCES.lineWidth),
        lineHeight: pick(prefs.lineHeight, READING_LINE_HEIGHTS, DEFAULT_READING_PREFERENCES.lineHeight),
        highContrast: typeof prefs.highContrast === "boolean" ? prefs.highContrast : DEFAULT_READING_PREFERENCES.highContrast,
    };
};

/**
 * Préférences de lecture de l'utilisateur
 */
export const getReadingPreferences = async (userId) => {
    const user = await User.findById(userId).select('readingPreferences').lean();

    if (!user) {
        const error = new Error('User not found');
        error.status = 404;
        throw error;
    }

    return normalizeReadingPreferences(user.readingPreferences);
};

/**
 * Remplace les préférences de lecture de l'utilisateur
 */
export const setReadingPreferences = async (userId, preferences) => {
    const user = await User.findByIdAndUpdate(
        userId,
        { readingPreferences: normalizeReadingPreferences(preferences) },
        { new: true, runValidators: true }
    ).select('readingPreferences').lean();

    if (!user) {
        const error = new Error('User not found');
        error.status = 404;
        throw error;
    }

    return normalizeReadingPreferences(user.readingPreferences);
};
