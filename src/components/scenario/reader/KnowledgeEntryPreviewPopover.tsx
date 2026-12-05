"use client";

import { X } from "lucide-react";
import { useEditor, EditorContent } from "@tiptap/react";
import { useTranslations } from "next-intl";
import { richTextExtensions } from "@/components/editor/rich-text-extensions";
import { READING_PREVIEW_CLASS } from "@/components/reading/reading-classes";
import { useKnowledgeEntry } from "@/lib/game-data";
import { useEditorDocument } from "@/hooks/use-editor-document";

type Props = {
    gameId: string;
    entryId: string;
    title: string;
    onClose: () => void;
};

export function KnowledgeEntryPreviewPopover({ gameId, entryId, title, onClose }: Props) {
    const t = useTranslations("knowledge.popover");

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
    useEditorDocument({ editor, docId: entryId, data: entry, getContent: (e) => e.content });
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
                <div className="flex-1 overflow-y-auto p-4">
                    {loading ? (
                        <p className="text-xs text-muted-foreground text-center">{t("loading")}</p>
                    ) : notFound ? (
                        <p className="text-xs text-muted-foreground text-center">{t("notFound")}</p>
                    ) : (
                        <EditorContent editor={editor} />
                    )}
                </div>
            </div>
        </div>
    );
}
