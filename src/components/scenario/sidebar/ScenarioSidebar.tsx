"use client";

import { useRef, useState } from "react";
import axios from "axios";
import { useSWRConfig } from "swr";
import { Plus, Search, Tags } from "lucide-react";
import { useTranslations } from "next-intl";
import { useScenario } from "@/contexts/ScenarioContext";
import { PageListItem } from "./PageListItem";
import { ScenarioThemeGroups } from "./ScenarioThemeGroups";
import { SortableList } from "@/components/ui/sortable-list";
import { SortableItem } from "@/components/ui/sortable-item";
import { API_URL } from "@/lib/api";
import { gameKeys, type PageSummary, type ScenarioPageDoc } from "@/lib/game-data";
import {
    movePage,
    moveTheme,
    nextThemeOrder,
    orderThemes,
    sameOrder,
    type ThemeMove,
} from "@/lib/scenario-themes";

const API = API_URL;

type Props = {
    gameId: string;
    scenarioId: string;
};

export function ScenarioSidebar({ gameId, scenarioId }: Props) {
    const { pages, setPages, currentPageId, navigateToPage, addPage, removePage, scenario } = useScenario();
    const [search, setSearch] = useState("");
    const [groupByTag, setGroupByTag] = useState(false);
    const t = useTranslations("scenario.sidebar");
    const tWorkspace = useTranslations("scenario.workspace");
    const { mutate } = useSWRConfig();
    // Déplacements enregistrés l'un après l'autre. Un échec annule aussi ceux
    // déjà en attente : ils partaient d'un sommaire que le serveur n'a pas.
    const saveQueue = useRef<Promise<void>>(Promise.resolve());
    const saveFailures = useRef(0);

    const savedThemes = scenario?.themeOrder ?? [];
    const themes = orderThemes(pages, savedThemes);

    const filtered = pages.filter((p) =>
        p.title.toLowerCase().includes(search.toLowerCase())
    );

    const handleCreatePage = async () => {
        try {
            const res = await axios.post(
                `${API}/games/${gameId}/scenarios/${scenarioId}/pages`,
                { title: t("newPageTitle") },
                { withCredentials: true }
            );
            if (res.data.success) {
                addPage({
                    _id: res.data.page._id,
                    title: res.data.page.title,
                    order: res.data.page.order,
                    tags: res.data.page.tags || [],
                });
                navigateToPage(res.data.page._id);
            }
        } catch (err) {
            console.error("Erreur création page:", err);
        }
    };

    const handleDeletePage = async (pageId: string) => {
        if (!confirm(t("deletePageConfirm"))) return;
        try {
            await axios.delete(
                `${API}/games/${gameId}/scenarios/${scenarioId}/pages/${pageId}`,
                { withCredentials: true }
            );
            removePage(pageId);
        } catch (err) {
            console.error("Erreur suppression page:", err);
        }
    };

    const saveOrder = (ordered: PageSummary[]) =>
        axios.patch(
            `${API}/games/${gameId}/scenarios/${scenarioId}/pages/reorder`,
            { orders: ordered.map((p) => ({ pageId: p._id, order: p.order })) },
            { withCredentials: true }
        );

    const handleReorder = async (newIds: string[]) => {
        const reordered = newIds
            .map((id) => pages.find((p) => p._id === id))
            .filter((p): p is (typeof pages)[number] => Boolean(p))
            .map((p, index) => ({ ...p, order: index }));
        setPages(reordered);
        try {
            await saveOrder(reordered);
        } catch (err) {
            console.error("Erreur réordonnancement:", err);
        }
    };

    /** Affiche tout de suite le nouveau sommaire, puis l'enregistre à son tour. */
    const applyOutline = (nextPages: PageSummary[], themeOrder: string[], savePages?: () => Promise<void>) => {
        const themesChanged = !sameOrder(themeOrder, savedThemes);
        setPages(nextPages, themeOrder);

        const failuresBefore = saveFailures.current;
        saveQueue.current = saveQueue.current.then(async () => {
            if (saveFailures.current !== failuresBefore) return;
            try {
                await savePages?.();
                if (themesChanged) {
                    await axios.put(gameKeys.scenario(gameId, scenarioId), { themeOrder }, { withCredentials: true });
                }
            } catch (err) {
                console.error("Erreur enregistrement du sommaire:", err);
                saveFailures.current += 1;
                setPages(pages, savedThemes);
                void mutate(gameKeys.scenario(gameId, scenarioId));
            }
        });
    };

    const handlePageMove = (move: ThemeMove) => {
        const next = movePage(pages, move);
        if (next === pages) return;
        const { pageId } = move;
        const tags = next.find((p) => p._id === pageId)?.tags ?? [];
        const tagsChanged = move.from !== move.to;
        const orderChanged = next.some((p, i) => p._id !== pages[i]._id);

        applyOutline(next, nextThemeOrder(pages, next, savedThemes), async () => {
            if (tagsChanged) {
                const pageKey = gameKeys.scenarioPage(gameId, scenarioId, pageId);
                await axios.put(pageKey, { tags }, { withCredentials: true });
                void mutate(pageKey, (prev?: ScenarioPageDoc) => (prev ? { ...prev, tags } : prev), {
                    revalidate: false,
                });
            }
            if (orderChanged) await saveOrder(next);
        });
    };

    const handleThemeMove = (theme: string, index: number) => {
        const next = moveTheme(themes, theme, index);
        if (next !== themes) applyOutline(pages, next);
    };

    const renderPage = (page: PageSummary) => (
        <PageListItem
            title={page.title}
            tags={page.tags}
            isActive={page._id === currentPageId}
            isEntry={page._id === scenario?.entryPageId}
            onClick={() => navigateToPage(page._id)}
            onDelete={() => handleDeletePage(page._id)}
        />
    );

    return (
        <div className="w-64 border-r bg-background flex flex-col shrink-0">
            <div className="p-3 border-b">
                <h2 className="text-sm font-bold truncate mb-2">{scenario?.title || tWorkspace("fallbackTitle")}</h2>
                <div className="relative">
                    <Search className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" size={13} />
                    <input
                        type="text"
                        placeholder={t("search")}
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full pl-7 pr-3 py-1.5 text-xs border rounded bg-background"
                    />
                </div>
                <div className="flex items-center gap-1 mt-2">
                    <button
                        onClick={() => setGroupByTag(false)}
                        className={`flex-1 px-2 py-1 text-[0.6875rem] rounded ${!groupByTag ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
                    >
                        {t("viewList")}
                    </button>
                    <button
                        onClick={() => setGroupByTag(true)}
                        className={`flex-1 flex items-center justify-center gap-1 px-2 py-1 text-[0.6875rem] rounded ${groupByTag ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
                    >
                        <Tags size={11} />
                        {t("viewByTag")}
                    </button>
                </div>
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
                {groupByTag ? (
                    <ScenarioThemeGroups
                        pages={filtered}
                        draggable={search.trim() === ""}
                        themes={themes}
                        onMovePage={handlePageMove}
                        onMoveTheme={handleThemeMove}
                        renderPage={renderPage}
                    />
                ) : search.trim() === "" ? (
                    <SortableList ids={filtered.map((p) => p._id)} onReorder={handleReorder}>
                        {filtered.map((page) => (
                            <SortableItem key={page._id} id={page._id}>
                                {renderPage(page)}
                            </SortableItem>
                        ))}
                    </SortableList>
                ) : (
                    filtered.map((page) => <div key={page._id}>{renderPage(page)}</div>)
                )}
            </div>

            <div className="p-2 border-t">
                <button
                    onClick={handleCreatePage}
                    className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-dashed hover:bg-muted transition-colors"
                >
                    <Plus size={14} />
                    {t("addPage")}
                </button>
            </div>
        </div>
    );
}
