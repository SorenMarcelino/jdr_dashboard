"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import { useTranslations } from "next-intl";
import {
    Bold, Italic, Heading1, Heading2, Heading3,
    List, ListOrdered, Quote, Minus, Undo2, Redo2,
    Palette, IndentIncrease, IndentDecrease, Highlighter, EyeOff, Link,
} from "lucide-react";
import { ColorPalette } from "@/components/ui/ColorPalette";
import { useDismiss } from "@/hooks/use-dismiss";
import { TableMenu } from "@/components/editor/table-menu";

export const TOOLBAR_ICON_SIZE = 16;

export function ToolbarButton({
    onClick,
    isActive,
    disabled,
    children,
    title,
}: {
    onClick: () => void;
    isActive?: boolean;
    disabled?: boolean;
    children: React.ReactNode;
    title: string;
}) {
    return (
        <button
            type="button"
            onMouseDown={(e) => {
                e.preventDefault();
                if (!disabled) onClick();
            }}
            disabled={disabled}
            title={title}
            className={`p-1.5 rounded transition-colors ${
                isActive
                    ? "bg-primary text-primary-foreground"
                    : "hover:bg-muted text-foreground"
            } ${disabled ? "opacity-30 cursor-not-allowed" : ""}`}
        >
            {children}
        </button>
    );
}

export function ToolbarSeparator() {
    return <div className="w-px h-5 bg-border mx-1" />;
}

type Props = {
    editor: Editor | null;
    /** Ouvre l'outil « Lier » sur la sélection. */
    onLink: () => void;
    // Outils propres à un éditeur, insérés après le groupe listes/citation.
    // Fonction appelée à chaque rendu, pour lire l'état courant de l'éditeur.
    renderExtraTools?: (ctx: { editor: Editor; hasSelection: boolean }) => React.ReactNode;
};

// Barre de mise en forme commune aux éditeurs TipTap. L'éditeur doit charger
// richTextExtensions (surlignage multicolore et retrait inclus).
export function RichTextToolbar({ editor, onLink, renderExtraTools }: Props) {
    const [, setTick] = useState(0);
    const [openPopover, setOpenPopover] = useState<"textColor" | "highlight" | null>(null);
    const popoverRef = useRef<HTMLDivElement>(null);
    const closePopover = useCallback(() => setOpenPopover(null), []);
    useDismiss(popoverRef, openPopover !== null, closePopover);
    const t = useTranslations("richText.toolbar");
    const tLinks = useTranslations("richText.links");

    useEffect(() => {
        if (!editor) return;
        const forceUpdate = () => setTick((n) => n + 1);
        editor.on("selectionUpdate", forceUpdate);
        editor.on("transaction", forceUpdate);
        return () => {
            editor.off("selectionUpdate", forceUpdate);
            editor.off("transaction", forceUpdate);
        };
    }, [editor]);

    if (!editor) return null;

    const hasSelection = !editor.state.selection.empty;
    const iconSize = TOOLBAR_ICON_SIZE;

    return (
        <div className="flex items-center gap-0.5 flex-wrap border-b bg-background px-2 py-1">
            {/* Formatage de base */}
            <ToolbarButton onClick={() => editor.chain().focus().toggleBold().run()} isActive={editor.isActive("bold")} title={t("bold")}>
                <Bold size={iconSize} />
            </ToolbarButton>
            <ToolbarButton onClick={() => editor.chain().focus().toggleItalic().run()} isActive={editor.isActive("italic")} title={t("italic")}>
                <Italic size={iconSize} />
            </ToolbarButton>

            <ToolbarSeparator />

            {/* Titres */}
            <ToolbarButton onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()} isActive={editor.isActive("heading", { level: 1 })} title={t("heading1")}>
                <Heading1 size={iconSize} />
            </ToolbarButton>
            <ToolbarButton onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} isActive={editor.isActive("heading", { level: 2 })} title={t("heading2")}>
                <Heading2 size={iconSize} />
            </ToolbarButton>
            <ToolbarButton onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} isActive={editor.isActive("heading", { level: 3 })} title={t("heading3")}>
                <Heading3 size={iconSize} />
            </ToolbarButton>

            <ToolbarSeparator />

            {/* Couleur du texte et surlignage */}
            <div ref={popoverRef} className="flex items-center gap-0.5">
                <div className="relative">
                    <ToolbarButton
                        onClick={() => setOpenPopover((v) => (v === "textColor" ? null : "textColor"))}
                        isActive={!!editor.getAttributes("textStyle").color}
                        title={t("textColor")}
                    >
                        <Palette size={iconSize} />
                    </ToolbarButton>
                    {openPopover === "textColor" && (
                        <div className="absolute left-0 top-full z-10 mt-1 rounded-md border bg-background p-2 shadow-md">
                            <ColorPalette
                                value={editor.getAttributes("textStyle").color ?? null}
                                onChange={(color) => {
                                    if (color) editor.chain().focus().setColor(color).run();
                                    else editor.chain().focus().unsetColor().run();
                                    setOpenPopover(null);
                                }}
                            />
                        </div>
                    )}
                </div>
                <div className="relative">
                    <ToolbarButton
                        onClick={() => setOpenPopover((v) => (v === "highlight" ? null : "highlight"))}
                        isActive={editor.isActive("highlight")}
                        title={t("highlight")}
                    >
                        <Highlighter size={iconSize} />
                    </ToolbarButton>
                    {openPopover === "highlight" && (
                        <div className="absolute left-0 top-full z-10 mt-1 rounded-md border bg-background p-2 shadow-md">
                            <ColorPalette
                                value={editor.getAttributes("highlight").color ?? null}
                                onChange={(color) => {
                                    if (color) editor.chain().focus().setHighlight({ color }).run();
                                    else editor.chain().focus().unsetHighlight().run();
                                    setOpenPopover(null);
                                }}
                            />
                        </div>
                    )}
                </div>
            </div>

            <ToolbarSeparator />

            {/* Retrait */}
            <ToolbarButton onClick={() => editor.chain().focus().increaseIndent().run()} title={t("increaseIndent")}>
                <IndentIncrease size={iconSize} />
            </ToolbarButton>
            <ToolbarButton onClick={() => editor.chain().focus().decreaseIndent().run()} title={t("decreaseIndent")}>
                <IndentDecrease size={iconSize} />
            </ToolbarButton>

            <ToolbarSeparator />

            {/* Listes */}
            <ToolbarButton onClick={() => editor.chain().focus().toggleBulletList().run()} isActive={editor.isActive("bulletList")} title={t("bulletList")}>
                <List size={iconSize} />
            </ToolbarButton>
            <ToolbarButton onClick={() => editor.chain().focus().toggleOrderedList().run()} isActive={editor.isActive("orderedList")} title={t("orderedList")}>
                <ListOrdered size={iconSize} />
            </ToolbarButton>
            <ToolbarButton onClick={() => editor.chain().focus().toggleBlockquote().run()} isActive={editor.isActive("blockquote")} title={t("quote")}>
                <Quote size={iconSize} />
            </ToolbarButton>
            <ToolbarButton onClick={() => editor.chain().focus().setHorizontalRule().run()} title={t("divider")}>
                <Minus size={iconSize} />
            </ToolbarButton>

            <ToolbarSeparator />

            {/* Tableaux */}
            <TableMenu editor={editor} />

            {/* Bloc caché aux joueurs */}
            <ToolbarButton onClick={() => editor.chain().focus().toggleGmOnlyBlock().run()} isActive={editor.isActive("gmOnlyBlock")} title={t("gmOnlyBlock")}>
                <EyeOff size={iconSize} />
            </ToolbarButton>

            <ToolbarSeparator />

            {/* Lien vers une page, une règle, un point de lore ou un titre */}
            <ToolbarButton onClick={onLink} disabled={!hasSelection && !editor.isActive("internalLink")} isActive={editor.isActive("internalLink")} title={tLinks("tool")}>
                <Link size={iconSize} />
            </ToolbarButton>

            {renderExtraTools?.({ editor, hasSelection })}

            <div className="flex-1" />

            {/* Undo/Redo */}
            <ToolbarButton onClick={() => editor.chain().focus().undo().run()} disabled={!editor.can().undo()} title={t("undo")}>
                <Undo2 size={iconSize} />
            </ToolbarButton>
            <ToolbarButton onClick={() => editor.chain().focus().redo().run()} disabled={!editor.can().redo()} title={t("redo")}>
                <Redo2 size={iconSize} />
            </ToolbarButton>
        </div>
    );
}
