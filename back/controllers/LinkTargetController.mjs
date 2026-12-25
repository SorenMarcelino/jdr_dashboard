import { Scenario } from "../models/ScenarioModel.mjs";
import ScenarioPage from "../models/ScenarioPageModel.mjs";
import { KnowledgeEntry } from "../models/KnowledgeEntryModel.mjs";
import { assertMJAccess } from "../utils/gameAccess.mjs";
import { ensureHeadingIds, extractHeadings } from "../utils/headingIds.mjs";

const toTarget = (doc) => ({
    _id: doc._id,
    title: doc.title,
    headings: extractHeadings(ensureHeadingIds(doc.content)),
});

// GET /games/:gameId/link-targets
// Tout ce que l'outil « Lier » peut viser, titres compris, sans les contenus.
export async function getLinkTargets(req, res, next) {
    try {
        const { gameId } = req.params;
        await assertMJAccess(gameId, req.user._id);

        const [scenarios, entries] = await Promise.all([
            Scenario.find({ gameId }, "title").sort({ order: 1 }).lean(),
            KnowledgeEntry.find({ gameId }, "title type content").sort({ order: 1 }).lean(),
        ]);
        const pages = await ScenarioPage.find(
            { scenarioId: { $in: scenarios.map((s) => s._id) } },
            "title scenarioId content"
        ).sort({ order: 1 }).lean();

        res.json({
            success: true,
            scenarios: scenarios.map((s) => ({
                _id: s._id,
                title: s.title,
                pages: pages.filter((p) => String(p.scenarioId) === String(s._id)).map(toTarget),
            })),
            lore: entries.filter((e) => e.type === "lore").map(toTarget),
            rule: entries.filter((e) => e.type === "rule").map(toTarget),
        });
    } catch (err) {
        next(err);
    }
}
