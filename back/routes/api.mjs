import express from "express";
import { requireAuth } from "../middlewares/AuthMiddleware.mjs";
import { getAllUsers, searchUsers, getSavedColors, setSavedColors, getReadingPreferences, setReadingPreferences } from "../services/userService.mjs";
import { validate } from "../middlewares/validate.mjs";
import { savedColorsSchema, readingPreferencesSchema } from "../validation/schemas.mjs";
import { asyncHandler } from "../utils/asyncHandler.mjs";

const router = express.Router();

// Liste de tous les utilisateurs (authentifié)
router.get("/users", requireAuth, asyncHandler(async (req, res) => {
    const users = await getAllUsers();
    return res.status(200).json({ success: true, users });
}));

// Profil de l'utilisateur connecté
router.get('/profile', requireAuth, asyncHandler(async (req, res) => {
    return res.status(200).json({
        success: true,
        user: req.user, // attaché par requireAuth
    });
}));

// Le pseudo se change via PATCH /auth/credentials (mot de passe actuel
// exigé, unicité vérifiée).

// Couleurs sauvegardées de la palette de l'éditeur
router.get("/profile/saved-colors", requireAuth, asyncHandler(async (req, res) => {
    const colors = await getSavedColors(req.user._id);
    return res.status(200).json({ success: true, colors });
}));

// Remplace la liste entière (normalisée par le service)
router.put("/profile/saved-colors", requireAuth, validate(savedColorsSchema), asyncHandler(async (req, res) => {
    const colors = await setSavedColors(req.user._id, req.body.colors);
    return res.status(200).json({ success: true, colors });
}));

// Préférences de lecture (scénarios, règles, lore)
router.get("/profile/reading-preferences", requireAuth, asyncHandler(async (req, res) => {
    const preferences = await getReadingPreferences(req.user._id);
    return res.status(200).json({ success: true, preferences });
}));

// Remplace l'ensemble des réglages
router.put("/profile/reading-preferences", requireAuth, validate(readingPreferencesSchema), asyncHandler(async (req, res) => {
    const preferences = await setReadingPreferences(req.user._id, req.body);
    return res.status(200).json({ success: true, preferences });
}));

// Recherche d'utilisateurs
router.get("/users/search", requireAuth, asyncHandler(async (req, res) => {
    const { q } = req.query;
    if (!q) {
        return res.status(400).json({ message: "Search query is required", success: false });
    }
    const users = await searchUsers(q);
    return res.status(200).json({ success: true, users });
}));

export default router;
