// src/components/knowledge/editor/KnowledgeEditor.tsx
"use client";

import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import Placeholder from "@tiptap/extension-placeholder";
import axios from "axios";
import { useSWRConfig } from "swr";
import { useTranslations, useFormatter } from "next-intl";
import { useKnowledge } from "@/contexts/KnowledgeContext";
import { Switch } from "@/components/ui/switch";
import { CategoryField } from "../CategoryField";
import { RichTextToolbar } from "@/components/editor/rich-text-toolbar";
import { richTextExtensions } from "@/components/editor/rich-text-extensions";
import { useLinkTools } from "@/components/editor/links/use-link-tools";
import type { LinkSource } from "@/lib/internal-links";
import { API_URL } from "@/lib/api";
import { gameKeys, useKnowledgeEntry, type KnowledgeEntryDoc, type RichContent } from "@/lib/game-data";
import { useDebouncedSave } from "@/hooks/use-debounced-save";
import { useEditorDocument } from "@/hooks/use-editor-document";
import { useScrollMemory } from "@/hooks/use-scroll-memory";
import { READING_HEADER_CLASS, READING_PAGE_CLASS } from "@/components/reading/reading-classes";

const API = API_URL;

type Props = {
    gameId: string;
    type: "rule" | "lore";
};

type EntryPatch = {
    title: string;
    category: string;
    content: RichContent;
    visibleToPlayers: boolean;
};

export function KnowledgeEditor({ gameId, type }: Props) {
    const { currentEntryId, entries, updateEntryMeta } = useKnowledge();
    const { mutate } = useSWRConfig();
    const [saving, setSaving] = useState(false);
    const [lastSaved, setLastSaved] = useState<Date | null>(null);
    const [title, setTitle] = useState("");
    const [category, setCategory] = useState("");
    const [visibleToPlayers, setVisibleToPlayers] = useState(false);
    // Entrée affichée dans l'éditeur : c'est elle que modifie la saisie, même
    // si une autre vient d'être sélectionnée et n'est pas encore chargée.
    const shownIdRef = useRef<string | null>(null);
    // Saisie depuis l'affichage de l'entrée : la version rafraîchie du serveur
    // ne l'écrase pas.
    const dirtyRef = useRef(false);
    // Laisse passer les transactions de mise en forme qui suivent le
    // chargement du contenu sans les prendre pour une saisie.
    const readyRef = useRef(false);
    const readyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const scrollRef = useRef<HTMLDivElement>(null);
    const t = useTranslations("knowledge.editor");
    const format = useFormatter();

    const save = useCallback(
        async (entryId: string, patch: Partial<EntryPatch>) => {
            // Cache mis à jour dès l'envoi : la prochaine visite (ou l'aperçu
            // depuis un scénario) affiche ce qui vient d'être saisi.
            void mutate(
                gameKeys.knowledgeEntry(gameId, entryId),
                (prev?: KnowledgeEntryDoc) => (prev ? { ...prev, ...patch } : prev),
                { revalidate: false }
            );
            setSaving(true);
            try {
                await axios.put(`${API}/games/${gameId}/knowledge-entries/${entryId}`, patch, {
                    withCredentials: true,
                });
                setLastSaved(new Date());
            } catch (err) {
                console.error("Erreur sauvegarde:", err);
            } finally {
                setSaving(false);
            }
        },
        [gameId, mutate]
    );

    // Titre, catégorie et contenu regroupés en un envoi ; ce qui attend part
    // tout de suite au changement d'entrée ou de page.
    const { schedule, flush } = useDebouncedSave<EntryPatch>(save);

    const editor = useEditor({
        immediatelyRender: false,
        extensions: [
            ...richTextExtensions,
            Placeholder.configure({ placeholder: t("contentPlaceholder") }),
        ],
        editorProps: {
            attributes: {
                class: `${READING_PAGE_CLASS} min-h-[18.75rem] focus:outline-none`,
            },
        },
        onUpdate: ({ editor: ed }) => {
            const entryId = shownIdRef.current;
            if (!readyRef.current || !entryId) return;
            dirtyRef.current = true;
            schedule(entryId, { content: ed.getJSON() });
        },
    });

    useEffect(() => {
        return () => {
            if (readyTimerRef.current) clearTimeout(readyTimerRef.current);
        };
    }, []);

    const { data: entry } = useKnowledgeEntry(gameId, currentEntryId);
    const shownId = useEditorDocument({
        editor,
        docId: currentEntryId,
        data: entry?._id === currentEntryId ? entry : undefined,
        getContent: (e) => e.content,
        isPristine: () => !dirtyRef.current,
        scrollRef,
        onApply: (e, isNewDoc) => {
            if (!isNewDoc) return;
            shownIdRef.current = e._id;
            dirtyRef.current = false;
            setTitle(e.title);
            setCategory(e.category);
            setVisibleToPlayers(e.visibleToPlayers);
            readyRef.current = false;
            if (readyTimerRef.current) clearTimeout(readyTimerRef.current);
            readyTimerRef.current = setTimeout(() => {
                readyRef.current = true;
            }, 50);
        },
    });

    // Position de lecture retenue par entrée (partagée avec la lecture joueur).
    useScrollMemory(scrollRef, gameId, shownId ? `${type}:${shownId}` : null, shownId !== null);

    const linkSource = useMemo<LinkSource | null>(
        () => (currentEntryId ? { targetType: type, targetId: currentEntryId, scenarioId: null } : null),
        [currentEntryId, type]
    );
    const { openPicker, onClick, onKeyDown, linkTools } = useLinkTools({
        editor,
        gameId,
        current: linkSource,
        scrollRef,
        flush,
    });

    const handleTitleChange = useCallback(
        (newTitle: string) => {
            setTitle(newTitle);
            const entryId = shownIdRef.current;
            if (!entryId) return;
            updateEntryMeta(entryId, { title: newTitle });
            schedule(entryId, { title: newTitle });
        },
        [schedule, updateEntryMeta]
    );

    const handleCategoryChange = useCallback(
        (newCategory: string) => {
            setCategory(newCategory);
            const entryId = shownIdRef.current;
            if (!entryId) return;
            updateEntryMeta(entryId, { category: newCategory });
            schedule(entryId, { category: newCategory });
        },
        [schedule, updateEntryMeta]
    );

    const handleVisibilityChange = useCallback(
        (checked: boolean) => {
            setVisibleToPlayers(checked);
            const entryId = shownIdRef.current;
            if (!entryId) return;
            updateEntryMeta(entryId, { visibleToPlayers: checked });
            void save(entryId, { visibleToPlayers: checked });
        },
        [save, updateEntryMeta]
    );

    const categorySuggestions = Array.from(
        new Set(entries.map((e) => e.category).filter((c): c is string => !!c))
    );

    if (!currentEntryId) {
        return (
            <div className="flex-1 flex items-center justify-center text-muted-foreground">
                <p className="text-sm">{t("selectEntry")}</p>
            </div>
        );
    }

    return (
        <div className="flex-1 flex flex-col min-h-0">
            <div className={`${READING_HEADER_CLASS} pt-4 pb-2`}>
                <input
                    type="text"
                    value={title}
                    onChange={(e) => handleTitleChange(e.target.value)}
                    className="text-2xl font-bold w-full bg-transparent border-none outline-none placeholder:text-muted-foreground/50"
                    placeholder={t("titlePlaceholder")}
                />
            </div>

            <div className={`${READING_HEADER_CLASS} pb-2 flex items-center justify-between gap-4`}>
                <CategoryField value={category} suggestions={categorySuggestions} onChange={handleCategoryChange} />
                <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs text-muted-foreground">{t("visibleToggleLabel")}</span>
                    <Switch checked={visibleToPlayers} onCheckedChange={handleVisibilityChange} />
                </div>
            </div>

            <RichTextToolbar editor={editor} onLink={openPicker} />

            <div ref={scrollRef} className="flex-1 overflow-y-auto" onClick={onClick} onKeyDown={onKeyDown}>
                <EditorContent editor={editor} />
            </div>

            <div className="flex items-center justify-end px-4 py-1.5 border-t text-xs text-muted-foreground">
                {saving ? (
                    <span>{t("saving")}</span>
                ) : lastSaved ? (
                    <span>{t("savedAt", { time: format.dateTime(lastSaved, { hour: "2-digit", minute: "2-digit" }) })}</span>
                ) : null}
            </div>

            {linkTools}
        </div>
    );
}
