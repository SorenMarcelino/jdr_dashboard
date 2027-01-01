import CharacterSheetTemplate from "../models/CharacterSheetTemplateModel.mjs";
import CharacterSheetInstance from "../models/CharacterSheetInstanceModel.mjs";
import { Game } from "../models/GameModel.mjs";
import { assertMJAccess, assertGameAccess } from "../utils/gameAccess.mjs";

// La fiche envoie seulement les champs modifiés. Mongoose n'écrit que ces clés
// ($set values.<champ>) : le MJ et le joueur peuvent modifier la même fiche en
// même temps sans s'effacer l'un l'autre.
function mergeValues(sheet, values) {
    for (const [id, value] of Object.entries(values)) sheet.values.set(id, value);
}

// GET /character-sheets/templates
export async function getAllTemplates(req, res, next) {
    try {
        const templates = await CharacterSheetTemplate.find({}, "systemId name");
        res.json({ success: true, templates });
    } catch (err) {
        next(err);
    }
}

// GET /character-sheets/templates/:systemId
export async function getTemplateBySystemId(req, res, next) {
    try {
        const template = await CharacterSheetTemplate.findOne({ systemId: req.params.systemId });
        if (!template) return res.status(404).json({ success: false, message: "Template introuvable." });
        res.json({ success: true, template });
    } catch (err) {
        next(err);
    }
}

// GET /games/:gameId/character-sheets  (MJ only)
export async function getAllSheetsForGame(req, res, next) {
    try {
        const { gameId } = req.params;
        const userId = req.user._id;

        const game = await Game.findById(gameId).populate("players", "username");
        if (!game) return res.status(404).json({ success: false, message: "Partie introuvable." });

        if (game.createdBy.toString() !== userId.toString()) {
            return res.status(403).json({ success: false, message: "Réservé au MJ." });
        }

        const sheets = await CharacterSheetInstance.find({ gameId }).populate("playerId", "username");
        res.json({ success: true, sheets, players: game.players });
    } catch (err) {
        next(err);
    }
}

// GET /games/:gameId/character-sheets/me
export async function getMySheet(req, res, next) {
    try {
        const { gameId } = req.params;
        const userId = req.user._id;

        await assertGameAccess(gameId, userId);

        const sheet = await CharacterSheetInstance.findOne({ gameId, playerId: userId });
        res.json({ success: true, sheet: sheet || null });
    } catch (err) {
        next(err);
    }
}

// POST /games/:gameId/character-sheets
export async function createSheet(req, res, next) {
    try {
        const { gameId } = req.params;
        const userId = req.user._id;
        const { systemId, values, playerId } = req.body;

        const { game, isCreator } = await assertGameAccess(gameId, userId);

        // Cible par défaut : soi-même. Le MJ peut créer la fiche d'un joueur
        // de sa partie (édition depuis le panneau MJ).
        let targetPlayerId = userId;
        if (playerId && playerId.toString() !== userId.toString()) {
            if (!isCreator) {
                return res.status(403).json({ success: false, message: "Accès refusé." });
            }
            const isMember = game.players.some((p) => p.toString() === playerId.toString());
            if (!isMember) {
                return res.status(400).json({ success: false, message: "Ce joueur n'est pas membre de la partie." });
            }
            targetPlayerId = playerId;
        }

        const existing = await CharacterSheetInstance.findOne({ gameId, playerId: targetPlayerId });
        if (existing) {
            return res.status(409).json({ success: false, message: "Une fiche existe déjà pour ce joueur." });
        }

        const sheet = await CharacterSheetInstance.create({ gameId, playerId: targetPlayerId, systemId, values: values || {} });
        res.status(201).json({ success: true, sheet });
    } catch (err) {
        next(err);
    }
}

// PUT /games/:gameId/character-sheets/:sheetId
export async function updateSheet(req, res, next) {
    try {
        const { gameId, sheetId } = req.params;
        const userId = req.user._id;
        const { values } = req.body;

        await assertGameAccess(gameId, userId);

        const sheet = await CharacterSheetInstance.findById(sheetId);
        if (!sheet) return res.status(404).json({ success: false, message: "Fiche introuvable." });

        const game = await Game.findById(gameId);
        const isMJ = game && game.createdBy.toString() === userId.toString();
        const isOwner = sheet.playerId && sheet.playerId.toString() === userId.toString();

        if (!isMJ && !isOwner) {
            return res.status(403).json({ success: false, message: "Accès refusé." });
        }

        mergeValues(sheet, values);
        await sheet.save();

        res.json({ success: true, sheet });
    } catch (err) {
        next(err);
    }
}

// ──────────────────────────────────────
// PNJ (NPC) sheets — MJ only
// ──────────────────────────────────────

// GET /games/:gameId/npc-sheets
export async function getNpcSheets(req, res, next) {
    try {
        const { gameId } = req.params;
        await assertMJAccess(gameId, req.user._id);

        const sheets = await CharacterSheetInstance.find({ gameId, isNpc: true });
        res.json({ success: true, sheets });
    } catch (err) {
        next(err);
    }
}

// POST /games/:gameId/npc-sheets
export async function createNpcSheet(req, res, next) {
    try {
        const { gameId } = req.params;
        const { npcName, npcCategory, values } = req.body;

        const game = await assertMJAccess(gameId, req.user._id);

        if (!npcName || !npcName.trim()) {
            return res.status(400).json({ success: false, message: "Le nom du PNJ est requis." });
        }

        const systemId = req.body.systemId || game.characterSheet;
        const sheet = await CharacterSheetInstance.create({
            gameId,
            playerId: null,
            systemId,
            isNpc: true,
            npcName: npcName.trim(),
            npcCategory: npcCategory || "",
            values: values || {},
        });
        res.status(201).json({ success: true, sheet });
    } catch (err) {
        next(err);
    }
}

// PUT /games/:gameId/npc-sheets/:sheetId
export async function updateNpcSheet(req, res, next) {
    try {
        const { gameId, sheetId } = req.params;
        const { values, npcName, npcCategory } = req.body;

        await assertMJAccess(gameId, req.user._id);

        const sheet = await CharacterSheetInstance.findById(sheetId);
        if (!sheet || !sheet.isNpc || sheet.gameId.toString() !== gameId) {
            return res.status(404).json({ success: false, message: "Fiche PNJ introuvable." });
        }

        if (values !== undefined) mergeValues(sheet, values);
        if (npcName !== undefined) sheet.npcName = npcName;
        if (npcCategory !== undefined) sheet.npcCategory = npcCategory;
        await sheet.save();

        res.json({ success: true, sheet });
    } catch (err) {
        next(err);
    }
}

// DELETE /games/:gameId/npc-sheets/:sheetId
export async function deleteNpcSheet(req, res, next) {
    try {
        const { gameId, sheetId } = req.params;

        await assertMJAccess(gameId, req.user._id);

        const sheet = await CharacterSheetInstance.findById(sheetId);
        if (!sheet || !sheet.isNpc || sheet.gameId.toString() !== gameId) {
            return res.status(404).json({ success: false, message: "Fiche PNJ introuvable." });
        }

        await sheet.deleteOne();
        res.json({ success: true });
    } catch (err) {
        next(err);
    }
}
