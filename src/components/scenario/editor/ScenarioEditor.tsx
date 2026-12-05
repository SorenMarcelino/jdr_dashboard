"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import Placeholder from "@tiptap/extension-placeholder";
import axios from "axios";
import { useSWRConfig } from "swr";
import { richTextExtensions } from "@/components/editor/rich-text-extensions";
import { useTranslations, useFormatter } from "next-intl";
import { useScenario } from "@/contexts/ScenarioContext";
import { ScenarioToolbar } from "./ScenarioToolbar";
import { PageLinkSelector } from "./PageLinkSelector";
import { NpcSelector } from "./NpcSelector";
import { AnnotationPopover } from "./AnnotationPopover";
import { ScenarioPageLinkMark } from "./extensions/ScenarioPageLinkMark";
import { NpcReferenceMark } from "./extensions/NpcReferenceMark";
import { AnnotationMark } from "./extensions/AnnotationMark";
import { KnowledgeReferenceMark } from "./extensions/KnowledgeReferenceMark";
import { KnowledgeSelector } from "./KnowledgeSelector";
import { HeadingId } from "./extensions/HeadingId";
import { PageOutline } from "./PageOutline";
import { TagEditor } from "../sidebar/TagEditor";
import { API_URL } from "@/lib/api";
import { gameKeys, useScenarioPage, type RichContent, type ScenarioPageDoc } from "@/lib/game-data";
import { useDebouncedSave } from "@/hooks/use-debounced-save";
import { useEditorDocument } from "@/hooks/use-editor-document";
import { useScrollMemory } from "@/hooks/use-scroll-memory";
import { READING_HEADER_CLASS, READING_PAGE_CLASS } from "@/components/reading/reading-classes";

const API = API_URL;

type Props = {
    gameId: string;
    scenarioId: string;
};

type PopoverType = "pageLink" | "npcRef" | "annotation" | "knowledgeRule" | "knowledgeLore" | null;

type PagePatch = {
    title: string;
    content: RichContent;
};

export function ScenarioEditor({ gameId, scenarioId }: Props) {
    const { currentPageId, updatePageTitle, updatePageTags, pages } = useScenario();
    const { mutate } = useSWRConfig();
    const [saving, setSaving] = useState(false);
    const [lastSaved, setLastSaved] = useState<Date | null>(null);
    const [pageTitle, setPageTitle] = useState("");
    const [popover, setPopover] = useState<PopoverType>(null);
    const savedSelectionRef = useRef<{ from: number; to: number } | null>(null);
    // Page affichée dans l'éditeur : c'est elle que modifie la saisie, même si
    // une autre vient d'être sélectionnée et n'est pas encore chargée.
    const shownIdRef = useRef<string | null>(null);
    // Saisie depuis l'affichage de la page : la version rafraîchie du serveur
    // ne l'écrase pas.
    const dirtyRef = useRef(false);
    // Laisse passer les transactions qui suivent le chargement du contenu
    // (identifiants de titres…) sans les prendre pour une saisie.
    const readyRef = useRef(false);
    const readyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const scrollRef = useRef<HTMLDivElement>(null);
    const t = useTranslations("scenario.editor");
    const format = useFormatter();

    const pageKey = useCallback(
        (pageId: string) => gameKeys.scenarioPage(gameId, scenarioId, pageId),
        [gameId, scenarioId]
    );

    const save = useCallback(
        async (pageId: string, patch: Partial<PagePatch>) => {
            // Cache mis à jour dès l'envoi : passer en lecture (ou revenir plus
            // tard) affiche tout de suite ce qui vient d'être saisi.
            void mutate(pageKey(pageId), (prev?: ScenarioPageDoc) => (prev ? { ...prev, ...patch } : prev), {
                revalidate: false,
            });
            setSaving(true);
            try {
                await axios.put(`${API}/games/${gameId}/scenarios/${scenarioId}/pages/${pageId}`, patch, {
                    withCredentials: true,
                });
                setLastSaved(new Date());
            } catch (err) {
                console.error("Erreur sauvegarde:", err);
            } finally {
                setSaving(false);
            }
        },
        [gameId, scenarioId, mutate, pageKey]
    );

    // Titre et contenu regroupés en un envoi ; ce qui attend part tout de
    // suite au changement de page, de mode ou d'onglet.
    const { schedule } = useDebouncedSave<PagePatch>(save);

    const editor = useEditor({
        immediatelyRender: false,
        extensions: [
            ...richTextExtensions,
            HeadingId,
            Placeholder.configure({ placeholder: t("placeholder") }),
            ScenarioPageLinkMark,
            NpcReferenceMark,
            AnnotationMark,
            KnowledgeReferenceMark,
        ],
        editorProps: {
            attributes: {
                class: `${READING_PAGE_CLASS} min-h-[18.75rem] focus:outline-none`,
            },
        },
        onUpdate: ({ editor: ed }) => {
            const pageId = shownIdRef.current;
            if (!readyRef.current || !pageId) return;
            dirtyRef.current = true;
            schedule(pageId, { content: ed.getJSON() });
        },
    });

    useEffect(() => {
        return () => {
            if (readyTimerRef.current) clearTimeout(readyTimerRef.current);
        };
    }, []);

    // Contenu de la page courante (cache SWR, partagé avec la lecture)
    const { data: page } = useScenarioPage(gameId, scenarioId, currentPageId);
    const shownId = useEditorDocument({
        editor,
        docId: currentPageId,
        data: page?._id === currentPageId ? page : undefined,
        getContent: (p) => p.content,
        isPristine: () => !dirtyRef.current,
        scrollRef,
        onApply: (p, isNewDoc) => {
            if (!isNewDoc) return;
            shownIdRef.current = p._id;
            dirtyRef.current = false;
            setPageTitle(p.title);
            readyRef.current = false;
            if (readyTimerRef.current) clearTimeout(readyTimerRef.current);
            readyTimerRef.current = setTimeout(() => {
                readyRef.current = true;
            }, 50);
        },
    });

    // Position de lecture retenue par page (partagée avec la lecture).
    useScrollMemory(scrollRef, gameId, shownId ? `scenario:${shownId}` : null, shownId !== null);

    const handleTitleChange = useCallback(
        (newTitle: string) => {
            setPageTitle(newTitle);
            const pageId = shownIdRef.current;
            if (!pageId) return;
            updatePageTitle(pageId, newTitle);
            schedule(pageId, { title: newTitle });
        },
        [schedule, updatePageTitle]
    );

    const currentPage = pages.find((p) => p._id === currentPageId);

    const handleTagsChange = useCallback(
        async (tags: string[]) => {
            if (!currentPageId) return;
            updatePageTags(currentPageId, tags);
            try {
                await axios.put(
                    `${API}/games/${gameId}/scenarios/${scenarioId}/pages/${currentPageId}`,
                    { tags },
                    { withCredentials: true }
                );
                void mutate(
                    pageKey(currentPageId),
                    (prev?: ScenarioPageDoc) => (prev ? { ...prev, tags } : prev),
                    { revalidate: false }
                );
            } catch (err) {
                console.error("Erreur sauvegarde thèmes:", err);
            }
        },
        [currentPageId, gameId, scenarioId, updatePageTags, mutate, pageKey]
    );

    const openPopover = useCallback(
        (type: PopoverType) => {
            if (!editor) return;
            const { from, to } = editor.state.selection;
            savedSelectionRef.current = { from, to };
            setPopover(type);
        },
        [editor]
    );

    const restoreSelection = useCallback(() => {
        if (!editor || !savedSelectionRef.current) return;
        const { from, to } = savedSelectionRef.current;
        editor.chain().focus().setTextSelection({ from, to }).run();
    }, [editor]);

    const handleAddPageLink = useCallback(
        (pageId: string, pageTitle: string) => {
            if (!editor) return;
            restoreSelection();
            editor
                .chain()
                .focus()
                .setMark("scenarioPageLink", { pageId, label: pageTitle })
                .run();
            savedSelectionRef.current = null;
            setPopover(null);
        },
        [editor, restoreSelection]
    );

    const handleAddNpcRef = useCallback(
        (sheetId: string, npcName: string) => {
            if (!editor) return;
            restoreSelection();
            editor
                .chain()
                .focus()
                .setMark("npcReference", { sheetInstanceId: sheetId, npcName })
                .run();
            savedSelectionRef.current = null;
            setPopover(null);
        },
        [editor, restoreSelection]
    );

    const handleAddAnnotation = useCallback(
        (previewText: string) => {
            if (!editor) return;
            restoreSelection();
            editor
                .chain()
                .focus()
                .setMark("annotation", { previewText })
                .run();
            savedSelectionRef.current = null;
            setPopover(null);
        },
        [editor, restoreSelection]
    );

    const handleAddKnowledgeRef = useCallback(
        (entryType: "rule" | "lore", entryId: string, title: string) => {
            if (!editor || !savedSelectionRef.current) return;
            const { from, to } = savedSelectionRef.current;
            const selectedText = editor.state.doc.textBetween(from, to, " ");
            restoreSelection();
            editor
                .chain()
                .focus()
                .setMark("knowledgeReference", {
                    entryId,
                    entryType,
                    title,
                    previewText: selectedText || title,
                })
                .run();
            savedSelectionRef.current = null;
            setPopover(null);
        },
        [editor, restoreSelection]
    );

    if (!currentPageId) {
        return (
            <div className="flex-1 flex items-center justify-center text-muted-foreground">
                <p className="text-sm">{t("selectPage")}</p>
            </div>
        );
    }

    return (
        <div className="flex-1 flex flex-col min-h-0">
            {/* Titre de la page */}
            <div className={`${READING_HEADER_CLASS} pt-4 pb-2`}>
                <input
                    type="text"
                    value={pageTitle}
                    onChange={(e) => handleTitleChange(e.target.value)}
                    className="text-2xl font-bold w-full bg-transparent border-none outline-none placeholder:text-muted-foreground/50"
                    placeholder={t("titlePlaceholder")}
                />
            </div>

            <div className={`${READING_HEADER_CLASS} pb-2`}>
                <TagEditor tags={currentPage?.tags ?? []} onChange={handleTagsChange} />
            </div>

            {/* Toolbar */}
            <ScenarioToolbar
                editor={editor}
                onAddPageLink={() => openPopover("pageLink")}
                onAddNpcRef={() => openPopover("npcRef")}
                onAddAnnotation={() => openPopover("annotation")}
                onAddRuleRef={() => openPopover("knowledgeRule")}
                onAddLoreRef={() => openPopover("knowledgeLore")}
            />

            {/* Éditeur + sommaire */}
            <div className="flex-1 flex min-h-0">
                <div ref={scrollRef} className="flex-1 overflow-y-auto">
                    <EditorContent editor={editor} />
                </div>
                <PageOutline editor={editor} />
            </div>

            {/* Barre de statut */}
            <div className="flex items-center justify-end px-4 py-1.5 border-t text-xs text-muted-foreground">
                {saving ? (
                    <span>{t("saving")}</span>
                ) : lastSaved ? (
                    <span>{t("savedAt", { time: format.dateTime(lastSaved, { hour: "2-digit", minute: "2-digit" }) })}</span>
                ) : null}
            </div>

            {/* Popovers */}
            {popover === "pageLink" && (
                <PageLinkSelector
                    onSelect={handleAddPageLink}
                    onClose={() => setPopover(null)}
                />
            )}
            {popover === "npcRef" && (
                <NpcSelector
                    gameId={gameId}
                    onSelect={handleAddNpcRef}
                    onClose={() => setPopover(null)}
                />
            )}
            {popover === "annotation" && (
                <AnnotationPopover
                    onConfirm={handleAddAnnotation}
                    onClose={() => setPopover(null)}
                />
            )}
            {popover === "knowledgeRule" && (
                <KnowledgeSelector
                    gameId={gameId}
                    entryType="rule"
                    onSelect={(entryId, title) => handleAddKnowledgeRef("rule", entryId, title)}
                    onClose={() => setPopover(null)}
                />
            )}
            {popover === "knowledgeLore" && (
                <KnowledgeSelector
                    gameId={gameId}
                    entryType="lore"
                    onSelect={(entryId, title) => handleAddKnowledgeRef("lore", entryId, title)}
                    onClose={() => setPopover(null)}
                />
            )}
        </div>
    );
}
