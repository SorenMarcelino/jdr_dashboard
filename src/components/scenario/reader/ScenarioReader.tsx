"use client";

import { useRef, useState, useCallback } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import { richTextExtensions } from "@/components/editor/rich-text-extensions";
import { useTranslations } from "next-intl";
import { useScenario } from "@/contexts/ScenarioContext";
import { ScenarioPageLinkMark } from "../editor/extensions/ScenarioPageLinkMark";
import { NpcReferenceMark } from "../editor/extensions/NpcReferenceMark";
import { AnnotationMark } from "../editor/extensions/AnnotationMark";
import { KnowledgeReferenceMark } from "../editor/extensions/KnowledgeReferenceMark";
import { PageOutline } from "../editor/PageOutline";
import { AnnotationTooltip } from "./AnnotationTooltip";
import { NpcSheetPopover } from "./NpcSheetPopover";
import { KnowledgeEntryPreviewPopover } from "./KnowledgeEntryPreviewPopover";
import { useInternalLinks } from "@/components/editor/links/internal-links-context";
import { LINK_SELECTOR, linkTargetFromElement } from "@/lib/internal-links";
import { useScenarioPage } from "@/lib/game-data";
import { useEditorDocument } from "@/hooks/use-editor-document";
import { useScrollMemory } from "@/hooks/use-scroll-memory";
import { READING_HEADER_CLASS, READING_PAGE_CLASS } from "@/components/reading/reading-classes";

type Props = {
    gameId: string;
    scenarioId: string;
};

type TooltipState = {
    text: string;
    x: number;
    y: number;
} | null;

type NpcPopoverState = {
    sheetId: string;
    npcName: string;
} | null;

type KnowledgePopoverState = {
    entryId: string;
    title: string;
    headingId: string | null;
} | null;

export function ScenarioReader({ gameId, scenarioId }: Props) {
    const { currentPageId } = useScenario();
    const { follow } = useInternalLinks();
    const [tooltip, setTooltip] = useState<TooltipState>(null);
    const [npcPopover, setNpcPopover] = useState<NpcPopoverState>(null);
    const [knowledgePopover, setKnowledgePopover] = useState<KnowledgePopoverState>(null);
    const t = useTranslations("scenario.editor");
    const tToolbar = useTranslations("scenario.workspace");

    const editor = useEditor({
        immediatelyRender: false,
        extensions: [...richTextExtensions, ScenarioPageLinkMark, NpcReferenceMark, AnnotationMark, KnowledgeReferenceMark],
        editable: false,
        editorProps: {
            attributes: {
                class: READING_PAGE_CLASS,
            },
        },
    });

    // Page courante (cache SWR, partagé avec l'édition) et position de
    // lecture retenue par page.
    const scrollRef = useRef<HTMLDivElement>(null);
    const { data: page } = useScenarioPage(gameId, scenarioId, currentPageId);
    const shownId = useEditorDocument({
        editor,
        docId: currentPageId,
        data: page?._id === currentPageId ? page : undefined,
        getContent: (p) => p.content,
        scrollRef,
    });
    useScrollMemory(scrollRef, gameId, shownId ? `scenario:${shownId}` : null, shownId !== null);
    const pageTitle = page?._id === currentPageId ? page.title : "";

    // Gestion des clics et survols sur les annotations
    const handleEditorClick = useCallback(
        (e: React.MouseEvent) => {
            const target = e.target as HTMLElement;

            // Clic sur un lien : les règles et le lore s'ouvrent en aperçu, pour
            // ne pas quitter le scénario.
            const link = target.closest(LINK_SELECTOR);
            const linkTarget = link && linkTargetFromElement(link, scenarioId);
            if (linkTarget) {
                if (linkTarget.targetType === "scenario") {
                    void follow(linkTarget, scrollRef.current);
                } else {
                    setTooltip(null);
                    setKnowledgePopover({
                        entryId: linkTarget.targetId,
                        title: link.textContent || "",
                        headingId: linkTarget.headingId,
                    });
                }
                return;
            }

            // Clic sur une référence PNJ
            const npcRef = target.closest("[data-npc-ref]") as HTMLElement | null;
            if (npcRef) {
                const sheetId = npcRef.getAttribute("data-npc-ref");
                const npcName = npcRef.textContent || tToolbar("npc");
                if (sheetId) setNpcPopover({ sheetId, npcName });
                return;
            }
        },
        [follow, scenarioId, tToolbar]
    );

    const handleEditorMouseOver = useCallback((e: React.MouseEvent) => {
        const target = e.target as HTMLElement;
        const annotation = target.closest("[data-annotation]") as HTMLElement | null;
        if (annotation) {
            const previewText = annotation.getAttribute("data-preview-text") ||
                editor?.getAttributes("annotation")?.previewText;

            // Chercher l'attribut previewText dans le mark TipTap
            if (!previewText) {
                // Fallback: chercher dans les marks de l'éditeur via le DOM
                const span = annotation as HTMLSpanElement;
                const text = span.getAttribute("previewtext") || span.dataset.previewText;
                if (text) {
                    const rect = annotation.getBoundingClientRect();
                    setTooltip({ text, x: rect.left + rect.width / 2, y: rect.top });
                }
                return;
            }

            const rect = annotation.getBoundingClientRect();
            setTooltip({ text: previewText, x: rect.left + rect.width / 2, y: rect.top });
        }

        const knowledgeRef = target.closest("[data-knowledge-ref]") as HTMLElement | null;
        if (knowledgeRef) {
            const previewText = knowledgeRef.getAttribute("data-preview-text");
            if (previewText) {
                const rect = knowledgeRef.getBoundingClientRect();
                setTooltip({ text: previewText, x: rect.left + rect.width / 2, y: rect.top });
            }
        }
    }, [editor]);

    const handleEditorMouseOut = useCallback((e: React.MouseEvent) => {
        const target = e.target as HTMLElement;
        if (target.closest("[data-annotation]") || target.closest("[data-knowledge-ref]")) {
            setTooltip(null);
        }
    }, []);

    if (!currentPageId) {
        return (
            <div className="flex-1 flex items-center justify-center text-muted-foreground">
                <p className="text-sm">{t("selectPage")}</p>
            </div>
        );
    }

    return (
        <div className="flex-1 flex flex-col min-h-0">
            <div className={`${READING_HEADER_CLASS} pt-4 pb-2`}>
                <h1 className="text-2xl font-bold">{pageTitle}</h1>
            </div>
            <div className="flex-1 flex min-h-0">
                <div
                    ref={scrollRef}
                    className="flex-1 overflow-y-auto"
                    onClick={handleEditorClick}
                    onMouseOver={handleEditorMouseOver}
                    onMouseOut={handleEditorMouseOut}
                >
                    <EditorContent editor={editor} />
                </div>
                <PageOutline editor={editor} />
            </div>

            {tooltip && <AnnotationTooltip text={tooltip.text} x={tooltip.x} y={tooltip.y} />}
            {npcPopover && (
                <NpcSheetPopover
                    gameId={gameId}
                    sheetId={npcPopover.sheetId}
                    npcName={npcPopover.npcName}
                    onClose={() => setNpcPopover(null)}
                />
            )}
            {knowledgePopover && (
                <KnowledgeEntryPreviewPopover
                    gameId={gameId}
                    entryId={knowledgePopover.entryId}
                    title={knowledgePopover.title}
                    headingId={knowledgePopover.headingId}
                    onFollow={(target) => {
                        // Règles et lore restent dans l'aperçu ; une page de scénario s'ouvre.
                        if (target.targetType !== "scenario") {
                            setKnowledgePopover({ entryId: target.targetId, title: "", headingId: target.headingId });
                            return;
                        }
                        setKnowledgePopover(null);
                        void follow(target, scrollRef.current);
                    }}
                    onOpenPage={(target) => void follow(target, scrollRef.current)}
                    onClose={() => setKnowledgePopover(null)}
                />
            )}
        </div>
    );
}
