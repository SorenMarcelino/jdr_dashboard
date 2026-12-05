import bcrypt from "bcryptjs";
import { User } from '../models/UserModel.mjs';
import { checkPasswordPolicy } from "../utils/passwordPolicy.mjs";
import { isValidUsername, USERNAME_RULE_MESSAGE, USERNAME_COLLATION } from "../utils/username.mjs";

const httpError = (status, message, extra = {}) =>
    Object.assign(new Error(message), { status, ...extra });

// Erreur de validation rattachée à un champ du formulaire.
const fieldError = (path, message, code) =>
    httpError(400, message, { code, errors: [{ path, message, code }] });

// Hash factice comparé quand le pseudo n'existe pas : la réponse prend alors
// le même temps qu'un mauvais mot de passe, et ne révèle pas quels pseudos
// existent. Calculé une fois, au premier login.
let dummyHashPromise = null;
const dummyHash = () => {
    dummyHashPromise ??= bcrypt.hash("dummy-password-for-timing", 12);
    return dummyHashPromise;
};

const isTempPasswordExpired = (user) =>
    user.mustChangePassword &&
    user.tempPasswordExpiresAt != null &&
    user.tempPasswordExpiresAt.getTime() < Date.now();

/**
 * Vérifie les identifiants de connexion. Le pseudo est comparé tel quel
 * (sensible à la casse). Message unique pour pseudo inconnu et mauvais mot de
 * passe.
 */
export const authenticate = async (username, password) => {
    const user = await User.findOne({ username });
    if (!user) {
        await bcrypt.compare(String(password), await dummyHash());
        throw httpError(401, 'Invalid credentials');
    }
    if (!(await user.comparePassword(password))) {
        throw httpError(401, 'Invalid credentials');
    }
    // Vérifié après le mot de passe : seul le titulaire apprend que son mot
    // de passe provisoire a expiré.
    if (isTempPasswordExpired(user)) {
        throw httpError(401, 'Temporary password expired', { code: 'TEMP_PASSWORD_EXPIRED' });
    }
    return user;
};

/**
 * Pseudo déjà pris, sans tenir compte de la casse (voir utils/username.mjs).
 */
export const isUsernameTaken = async (username, exceptUserId = null) => {
    const query = { username };
    if (exceptUserId) query._id = { $ne: exceptUserId };
    const existing = await User.findOne(query).collation(USERNAME_COLLATION).select('_id');
    return existing !== null;
};

/**
 * Change le pseudo et/ou le mot de passe. Le mot de passe actuel est toujours
 * exigé. Un compte au mot de passe provisoire doit choisir un nouveau mot de
 * passe.
 *
 * @returns {{ user, passwordChanged: boolean }}
 */
export const changeCredentials = async (userId, { currentPassword, newUsername, newPassword }) => {
    const user = await User.findById(userId);
    if (!user) throw httpError(401, 'User not found');

    // 400 et non 401 : un 401 déclencherait l'intercepteur de refresh du
    // front, qui rejouerait la requête.
    if (!(await user.comparePassword(currentPassword))) {
        throw fieldError('currentPassword', 'Mot de passe actuel incorrect.', 'CURRENT_PASSWORD_INVALID');
    }
    if (isTempPasswordExpired(user)) {
        throw fieldError(
            'currentPassword',
            'Ton mot de passe provisoire a expiré. Demande une réinitialisation.',
            'TEMP_PASSWORD_EXPIRED'
        );
    }

    const usernameChanged = newUsername !== undefined && newUsername !== user.username;
    const passwordChanged = newPassword !== undefined;

    if (user.mustChangePassword && !passwordChanged) {
        throw fieldError('newPassword', 'Choisis un nouveau mot de passe.', 'PASSWORD_CHANGE_REQUIRED');
    }
    if (!usernameChanged && !passwordChanged) {
        throw fieldError('newUsername', 'Aucune modification.', 'NOTHING_TO_CHANGE');
    }

    // Compte antérieur aux règles de pseudo (espace, accent…) : l'enregistrement
    // revaliderait le pseudo et échouerait. On le dit plutôt qu'une erreur
    // générique : il suffit d'en choisir un nouveau.
    if (!usernameChanged && !isValidUsername(user.username)) {
        throw fieldError(
            'newUsername',
            'Ton pseudo actuel ne respecte pas les règles : choisis-en un nouveau pour enregistrer.',
            'USERNAME_MUST_CHANGE'
        );
    }

    const finalUsername = usernameChanged ? newUsername : user.username;

    if (usernameChanged) {
        if (!isValidUsername(newUsername)) {
            throw fieldError('newUsername', USERNAME_RULE_MESSAGE, 'USERNAME_INVALID');
        }
        if (await isUsernameTaken(newUsername, user._id)) {
            throw fieldError('newUsername', 'Ce pseudo est déjà pris.', 'USERNAME_TAKEN');
        }
    }

    if (passwordChanged) {
        const policy = checkPasswordPolicy(newPassword, { username: finalUsername });
        if (!policy.ok) throw fieldError('newPassword', policy.message, policy.code);
        // Le secret provisoire ne peut pas devenir le mot de passe définitif,
        // et un « changement » vers le même mot de passe n'en est pas un.
        if (await user.comparePassword(newPassword)) {
            throw fieldError(
                'newPassword',
                "Le nouveau mot de passe doit être différent de l'actuel.",
                'PASSWORD_UNCHANGED'
            );
        }
    }

    if (usernameChanged) user.username = newUsername;
    if (passwordChanged) {
        user.password = newPassword; // haché par le hook pre-save
        user.mustChangePassword = false;
        user.tempPasswordExpiresAt = null;
        user.passwordChangedAt = new Date();
        user.tokenVersion = (user.tokenVersion ?? 0) + 1;
    }

    try {
        await user.save();
    } catch (err) {
        // Course entre la vérification et l'écriture : l'index unique tranche.
        if (err?.code === 11000) {
            throw fieldError('newUsername', 'Ce pseudo est déjà pris.', 'USERNAME_TAKEN');
        }
        throw err;
    }
    return { user, passwordChanged };
};
