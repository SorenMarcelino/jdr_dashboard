// src/components/knowledge/reader/KnowledgeReader.tsx
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import { useTranslations } from "next-intl";
import { richTextExtensions } from "@/components/editor/rich-text-extensions";
import { READING_PAGE_CLASS } from "@/components/reading/reading-classes";
import { useKnowledgeEntry, useKnowledgeList } from "@/lib/game-data";
import { useEditorDocument } from "@/hooks/use-editor-document";
import { useScrollMemory } from "@/hooks/use-scroll-memory";
import { useInternalLinks, useUrlDocument } from "@/components/editor/links/internal-links-context";
import { LINK_SELECTOR, linkTargetFromElement } from "@/lib/internal-links";
import { getKnowledgeEntry, pickRemembered, rememberKnowledgeEntry } from "@/lib/section-memory";

const NO_ENTRIES: { _id: string }[] = [];

type Props = {
    gameId: string;
    type: "rule" | "lore";
};

/** Règles ou Lore côté joueur : entrées visibles, en lecture seule. */
export function KnowledgeReader({ gameId, type }: Props) {
    const { data: entries, error } = useKnowledgeList(gameId, type);
    const [currentEntryId, setCurrentEntryId] = useState<string | null>(null);
    const scrollRef = useRef<HTMLDivElement>(null);
    const t = useTranslations("knowledge.reader");

    const editor = useEditor({
        immediatelyRender: false,
        extensions: richTextExtensions,
        editable: false,
        editorProps: {
            attributes: { class: READING_PAGE_CLASS },
        },
    });

    // Reprend la dernière entrée consultée, sinon la première (une fois, dès
    // que la liste est là : cache ou premier chargement).
    const initializedRef = useRef(false);
    useEffect(() => {
        if (!entries || initializedRef.current) return;
        initializedRef.current = true;
        setCurrentEntryId(pickRemembered(entries, getKnowledgeEntry(gameId, type), entries[0]?._id));
    }, [entries, gameId, type]);

    useEffect(() => {
        if (currentEntryId) rememberKnowledgeEntry(gameId, type, currentEntryId);
    }, [gameId, type, currentEntryId]);

    useUrlDocument({
        param: "entry",
        ready: entries !== undefined,
        items: entries ?? NO_ENTRIES,
        currentId: currentEntryId,
        select: setCurrentEntryId,
    });

    const { follow } = useInternalLinks();
    const handleClick = useCallback(
        (e: React.MouseEvent) => {
            const el = (e.target as HTMLElement).closest(LINK_SELECTOR);
            const target = el && linkTargetFromElement(el, null);
            if (target) void follow(target, scrollRef.current);
        },
        [follow]
    );

    const { data: entry } = useKnowledgeEntry(gameId, currentEntryId);
    const shownId = useEditorDocument({
        editor,
        docId: currentEntryId,
        data: entry?._id === currentEntryId ? entry : undefined,
        getContent: (e) => e.content,
        scrollRef,
    });

    // Position de lecture retenue par entrée.
    useScrollMemory(scrollRef, gameId, shownId ? `${type}:${shownId}` : null, shownId !== null);

    if (!entries && !error) {
        return (
            <div className="flex-1 flex items-center justify-center text-muted-foreground">
                <p className="text-sm">{t("loading")}</p>
            </div>
        );
    }

    if (!entries || entries.length === 0) {
        return (
            <div className="flex-1 flex items-center justify-center text-muted-foreground">
                <p className="text-sm">{t("empty")}</p>
            </div>
        );
    }

    return (
        <div className="flex-1 flex min-h-0">
            <div className="w-64 border-r bg-background flex flex-col shrink-0 overflow-y-auto p-2 space-y-0.5">
                {entries.map((e) => (
                    <button
                        key={e._id}
                        onClick={() => setCurrentEntryId(e._id)}
                        className={`w-full text-left px-3 py-2 rounded-md text-sm transition-colors ${
                            e._id === currentEntryId
                                ? "bg-primary/10 text-primary font-medium"
                                : "hover:bg-muted text-foreground"
                        }`}
                    >
                        {e.title}
                    </button>
                ))}
            </div>
            <div ref={scrollRef} className="flex-1 overflow-y-auto" onClick={handleClick}>
                <EditorContent editor={editor} />
            </div>
        </div>
    );
}
