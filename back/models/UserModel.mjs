import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { normalizePassword } from "../utils/passwordPolicy.mjs";
import { USERNAME_REGEX, USERNAME_RULE_MESSAGE, USERNAME_COLLATION } from "../utils/username.mjs";
import {
    DEFAULT_READING_PREFERENCES,
    READING_FONT_FAMILIES,
    READING_FONT_SIZES,
    READING_LINE_HEIGHTS,
    READING_LINE_WIDTHS,
} from "../config/readingPreferences.mjs";

// Aucun e-mail : le pseudo est l'identifiant de connexion, et les comptes ne
// se créent qu'en console (back/scripts/users.mjs).
const userSchema = new mongoose.Schema({
    username: {
        type: String,
        required: [true, "Your username is required"],
        trim: true,
        match: [USERNAME_REGEX, USERNAME_RULE_MESSAGE],
    },
    password: {
        type: String,
        required: [true, "Your password is required"],
    },
    refreshToken: {
        type: String,
        default: null
    },
    // Le mot de passe actuel est un mot de passe provisoire (création ou
    // réinitialisation en console) : il doit être remplacé avant tout usage
    // de l'application.
    mustChangePassword: {
        type: Boolean,
        default: false,
    },
    // Au-delà, le mot de passe provisoire est refusé : il faut une nouvelle
    // réinitialisation en console.
    tempPasswordExpiresAt: {
        type: Date,
        default: null,
    },
    // Dernier mot de passe choisi par la personne elle-même. null = elle
    // utilise encore le mot de passe transmis à la main (colonne de
    // `users.mjs list`).
    passwordChangedAt: {
        type: Date,
        default: null,
    },
    // Incrémenté à chaque changement ou réinitialisation de mot de passe, et
    // porté par les access tokens : un token d'une version antérieure est
    // refusé, ce qui ferme les sessions des autres appareils sans attendre
    // l'expiration de leur access token.
    tokenVersion: {
        type: Number,
        default: 0,
    },
    savedColors: {
        type: [String],
        default: [],
    },
    // Réglages d'affichage des scénarios, règles et lore (taille et police du
    // texte, largeur de colonne…). Liés au compte pour suivre l'utilisateur
    // d'un appareil à l'autre.
    readingPreferences: {
        type: new mongoose.Schema({
            fontSize: {
                type: Number,
                enum: READING_FONT_SIZES,
                default: DEFAULT_READING_PREFERENCES.fontSize,
            },
            fontFamily: {
                type: String,
                enum: READING_FONT_FAMILIES,
                default: DEFAULT_READING_PREFERENCES.fontFamily,
            },
            lineWidth: {
                type: String,
                enum: READING_LINE_WIDTHS,
                default: DEFAULT_READING_PREFERENCES.lineWidth,
            },
            lineHeight: {
                type: String,
                enum: READING_LINE_HEIGHTS,
                default: DEFAULT_READING_PREFERENCES.lineHeight,
            },
            highContrast: {
                type: Boolean,
                default: DEFAULT_READING_PREFERENCES.highContrast,
            },
        }, { _id: false }),
        default: () => ({}),
    },
}, {
    timestamps: true // Ajoute automatiquement createdAt et updatedAt
});

// Unicité insensible à la casse (voir utils/username.mjs). La connexion, elle,
// interroge sans collation, donc compare la valeur exacte.
userSchema.index({ username: 1 }, { unique: true, collation: USERNAME_COLLATION });

// Hash du mot de passe avant la sauvegarde
userSchema.pre("save", async function (next) {
    // Ne hasher que si le mot de passe a été modifié
    if (!this.isModified("password")) {
        return next();
    }

    try {
        const salt = await bcrypt.genSalt(12);
        this.password = await bcrypt.hash(normalizePassword(this.password), salt);
        next();
    } catch (error) {
        next(error);
    }
});

// Méthode pour comparer les mots de passe. Les comptes antérieurs à la
// normalisation NFKC ont pu être hachés sur la forme brute : on retente avec
// elle si elle diffère.
userSchema.methods.comparePassword = async function (candidatePassword) {
    const raw = String(candidatePassword);
    const normalized = normalizePassword(raw);
    if (await bcrypt.compare(normalized, this.password)) return true;
    return normalized !== raw && bcrypt.compare(raw, this.password);
};

// Ne jamais retourner les secrets ni l'état de sécurité du compte dans les
// réponses JSON (la liste des utilisateurs passe aussi par là).
userSchema.methods.toJSON = function () {
    const obj = this.toObject();
    delete obj.password;
    delete obj.refreshToken;
    delete obj.tokenVersion;
    delete obj.mustChangePassword;
    delete obj.tempPasswordExpiresAt;
    delete obj.passwordChangedAt;
    return obj;
};

export const User =  mongoose.model('User', userSchema);
