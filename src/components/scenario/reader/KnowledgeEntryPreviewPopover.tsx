"use client";

import { useEffect, useRef } from "react";
import { ArrowUpRight, X } from "lucide-react";
import { useEditor, EditorContent } from "@tiptap/react";
import { useTranslations } from "next-intl";
import { richTextExtensions } from "@/components/editor/rich-text-extensions";
import { READING_PREVIEW_CLASS } from "@/components/reading/reading-classes";
import { useKnowledgeEntry } from "@/lib/game-data";
import { useEditorDocument } from "@/hooks/use-editor-document";
import { scrollToHeading } from "@/lib/heading-scroll";
import { LINK_SELECTOR, linkTargetFromElement, type LinkTarget } from "@/lib/internal-links";

type Props = {
    gameId: string;
    entryId: string;
    title: string;
    /** Titre auquel ouvrir l'aperçu ; null : en haut. */
    headingId: string | null;
    /** Lien cliqué dans l'aperçu. */
    onFollow: (target: LinkTarget) => void;
    /** « Ouvrir la page » : quitte le scénario pour l'entrée. */
    onOpenPage: (target: LinkTarget) => void;
    onClose: () => void;
};

export function KnowledgeEntryPreviewPopover({ gameId, entryId, title, headingId, onFollow, onOpenPage, onClose }: Props) {
    const t = useTranslations("knowledge.popover");
    const tLinks = useTranslations("richText.links");
    const scrollRef = useRef<HTMLDivElement>(null);

    const editor = useEditor({
        immediatelyRender: false,
        extensions: richTextExtensions,
        editable: false,
        editorProps: {
            attributes: { class: READING_PREVIEW_CLASS },
        },
    });

    // Même cache que la page Règles/Lore : déjà consultée, l'entrée s'affiche tout de suite.
    const { data: entry, error } = useKnowledgeEntry(gameId, entryId);
    const shownId = useEditorDocument({
        editor,
        docId: entryId,
        data: entry?._id === entryId ? entry : undefined,
        getContent: (e) => e.content,
        scrollRef,
    });

    useEffect(() => {
        if (shownId !== entryId) return;
        const frame = requestAnimationFrame(() => {
            const el = scrollRef.current;
            if (el && (!headingId || !scrollToHeading(el, headingId, false))) el.scrollTop = 0;
        });
        return () => cancelAnimationFrame(frame);
    }, [shownId, entryId, headingId]);

    const handleClick = (e: React.MouseEvent) => {
        const el = (e.target as HTMLElement).closest(LINK_SELECTOR);
        const target = el && linkTargetFromElement(el, null);
        if (target) onFollow(target);
    };

    const loading = !entry && !error;
    const notFound = Boolean(error);
    const entryTitle = entry?.title;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={onClose}>
            <div
                className="bg-background border rounded-lg shadow-lg w-96 max-h-[80vh] flex flex-col"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-center justify-between p-4 border-b">
                    <h3 className="text-sm font-bold">{entryTitle || title}</h3>
                    <button onClick={onClose} className="p-1 hover:bg-muted rounded transition-colors">
                        <X size={16} />
                    </button>
                </div>
                <div ref={scrollRef} className="flex-1 overflow-y-auto p-4" onClick={handleClick}>
                    {(loading || notFound) && (
                        <p className="text-xs text-muted-foreground text-center">
                            {t(loading ? "loading" : "notFound")}
                        </p>
                    )}
                    {/* Toujours monté : un lien suivi dans l'aperçu change son contenu. */}
                    <div className={loading || notFound ? "hidden" : undefined}>
                        <EditorContent editor={editor} />
                    </div>
                </div>
                {entry && (
                    <div className="flex justify-end border-t p-2">
                        <button
                            type="button"
                            onClick={() => onOpenPage({ targetType: entry.type, targetId: entryId, scenarioId: null, headingId })}
                            className="flex items-center gap-1 rounded px-2 py-1 text-xs transition-colors hover:bg-muted"
                        >
                            <ArrowUpRight size={13} />
                            {tLinks("openPage")}
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}
