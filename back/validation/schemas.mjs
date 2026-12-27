import { z } from "zod";
import {
    READING_FONT_FAMILIES,
    READING_FONT_SIZES,
    READING_LINE_HEIGHTS,
    READING_LINE_WIDTHS,
} from "../config/readingPreferences.mjs";

// Objet libre (données de jeu : valeurs de fiche, contenu TipTap, etc.)
const freeObject = z.record(z.any());

// ── Auth ────────────────────────────────────────────────────────────────
// Pas de schéma d'inscription : les comptes se créent en console.
// Le pseudo de connexion n'est pas mis en forme : il est comparé tel quel
// (sensible à la casse). La politique de mot de passe s'applique au
// changement, pas à la connexion (les anciens comptes la précèdent).
export const loginSchema = z.object({
    username: z.string().min(1, "Username is required").max(100),
    password: z.string().min(1, "Password is required").max(1024),
});

// Les règles fines (format du pseudo, politique de mot de passe) sont
// vérifiées par le service, qui renvoie des erreurs par champ.
export const updateCredentialsSchema = z.object({
    currentPassword: z.string().min(1, "Current password is required").max(1024),
    newUsername: z.string().trim().max(100).optional(),
    newPassword: z.string().max(1024).optional(),
}).strict();

// ── Parties ─────────────────────────────────────────────────────────────
// La miniature est envoyée par le front sous forme de data URL base64
// (FileReader.readAsDataURL), donc potentiellement volumineuse. On autorise
// ~5 Mo (≈ image de 3,7 Mo après inflation base64), bien sous la limite de
// 16 Mo d'un document MongoDB.
const THUMBNAIL_MAX = 5_000_000;

export const createGameSchema = z.object({
    name: z.string().trim().min(1, "Name is required").max(120),
    characterSheet: z.string().trim().min(1, "Character sheet is required"),
    description: z.string().max(2000).optional(),
    thumbnail: z.string().max(THUMBNAIL_MAX).optional(),
});

export const joinGameSchema = z.object({
    inviteCode: z.string().trim().min(4).max(12),
});

// ── Scénarios ───────────────────────────────────────────────────────────
export const createScenarioSchema = z.object({
    title: z.string().trim().min(1, "Title is required").max(200),
    description: z.string().max(5000).optional(),
});

export const updateScenarioSchema = z.object({
    title: z.string().trim().min(1).max(200).optional(),
    description: z.string().max(5000).optional(),
    currentPageId: z.string().nullable().optional(),
    entryPageId: z.string().nullable().optional(),
    themeOrder: z.array(z.string().max(50)).optional(),
});

export const createPageSchema = z.object({
    title: z.string().trim().max(200).optional(),
    tags: z.array(z.string().max(50)).optional(),
});

export const updatePageSchema = z.object({
    title: z.string().trim().max(200).optional(),
    content: z.any().optional(),
    tags: z.array(z.string().max(50)).optional(),
    position: z.object({ x: z.number(), y: z.number() }).optional(),
    order: z.number().optional(),
});

export const updatePositionsSchema = z.object({
    positions: z.array(
        z.object({
            pageId: z.string(),
            position: z.object({ x: z.number(), y: z.number() }),
        })
    ),
});

export const reorderScenariosSchema = z.object({
    orders: z.array(
        z.object({
            scenarioId: z.string(),
            order: z.number(),
        })
    ).min(1),
});

export const reorderPagesSchema = z.object({
    orders: z.array(
        z.object({
            pageId: z.string(),
            order: z.number(),
        })
    ).min(1),
});

// ── Règles / Lore (Codex) ──────────────────────────────────────────────
export const createKnowledgeEntrySchema = z.object({
    type: z.enum(["rule", "lore"]),
    title: z.string().trim().min(1, "Title is required").max(200),
    category: z.string().trim().max(80).optional(),
});

export const updateKnowledgeEntrySchema = z.object({
    title: z.string().trim().min(1).max(200).optional(),
    content: z.any().optional(),
    category: z.string().trim().max(80).nullable().optional(),
    visibleToPlayers: z.boolean().optional(),
});

export const reorderKnowledgeEntriesSchema = z.object({
    type: z.enum(["rule", "lore"]),
    orders: z.array(
        z.object({
            entryId: z.string(),
            order: z.number(),
        })
    ).min(1),
});

// ── Fiches personnage ───────────────────────────────────────────────────
export const createSheetSchema = z.object({
    systemId: z.string().trim().min(1, "systemId is required"),
    values: freeObject.optional(),
    // Optionnel : le MJ peut créer la fiche d'un joueur de sa partie.
    playerId: z.string().optional(),
});

export const updateSheetSchema = z.object({
    values: freeObject,
});

export const createNpcSheetSchema = z.object({
    npcName: z.string().trim().min(1, "Le nom du PNJ est requis.").max(120),
    npcCategory: z.string().trim().max(80).optional(),
    systemId: z.string().trim().min(1).optional(),
    values: freeObject.optional(),
});

export const updateNpcSheetSchema = z.object({
    npcName: z.string().trim().min(1).max(120).optional(),
    npcCategory: z.string().trim().max(80).optional(),
    values: freeObject.optional(),
});

// ── Couleurs sauvegardées (palette de l'éditeur) ────────────────────────
// La normalisation (minuscules, #rgb → #rrggbb, doublons) est faite par le
// service ; le schéma ne vérifie que la forme.
const hexColor = z.string().regex(/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, "Invalid hex color");

export const savedColorsSchema = z.object({
    colors: z.array(hexColor).max(24),
});

// ── Préférences de lecture (scénarios, règles, lore) ───────────────────
// Objet complet : le front envoie toujours l'ensemble des réglages.
export const readingPreferencesSchema = z.object({
    fontSize: z.number().int().refine((n) => READING_FONT_SIZES.includes(n), "Invalid font size"),
    fontFamily: z.enum(READING_FONT_FAMILIES),
    lineWidth: z.enum(READING_LINE_WIDTHS),
    lineHeight: z.enum(READING_LINE_HEIGHTS),
    highContrast: z.boolean(),
}).strict();
