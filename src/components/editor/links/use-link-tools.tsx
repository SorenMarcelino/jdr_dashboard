"use client";

import { useCallback, useState, type ReactNode, type RefObject } from "react";
import { getMarkRange, type Editor } from "@tiptap/react";
import {
    LINK_SELECTOR,
    linkTargetFromElement,
    type HeadingRef,
    type LinkSource,
    type LinkTarget,
} from "@/lib/internal-links";
import { useInternalLinks } from "./internal-links-context";
import { LinkBubble } from "./LinkBubble";
import { LinkPicker } from "./LinkPicker";

/** Marks de lien : l'actuel, puis les anciens (encore lus, plus jamais créés). */
const LINK_MARKS = ["internalLink", "scenarioPageLink", "knowledgeReference"];

type Range = { from: number; to: number };
type PickerState = { range: Range; text: string; headings: HeadingRef[] };
type BubbleState = { range: Range; target: LinkTarget; x: number; y: number };

type Options = {
    editor: Editor | null;
    gameId: string;
    current: LinkSource | null;
    scrollRef: RefObject<HTMLElement | null>;
    /** Enregistre la saisie en attente avant de quitter la page. */
    flush: () => void;
};

function headingsOf(editor: Editor): HeadingRef[] {
    const headings: HeadingRef[] = [];
    editor.state.doc.descendants((node) => {
        if (node.type.name !== "heading" || !node.textContent || !node.attrs.id) return;
        headings.push({ id: node.attrs.id, level: node.attrs.level, text: node.textContent });
    });
    return headings;
}

function linkRangeAt(editor: Editor, pos: number): Range | null {
    for (const name of LINK_MARKS) {
        const type = editor.schema.marks[name];
        const range = type && getMarkRange(editor.state.doc.resolve(pos), type);
        if (range) return { from: range.from, to: range.to };
    }
    return null;
}

/** Retire tout lien de la plage, puis pose le nouveau s'il y en a un. */
function writeLink(editor: Editor, range: Range, target: LinkTarget | null) {
    let chain = editor.chain().focus().setTextSelection(range);
    for (const name of LINK_MARKS) {
        if (editor.schema.marks[name]) chain = chain.unsetMark(name);
    }
    if (target) chain = chain.setMark("internalLink", target);
    chain.setTextSelection(range.to).run();
}

/**
 * Outil « Lier » d'un éditeur : sélecteur de cible, raccourci Ctrl/Cmd+K, et
 * bulle au clic sur un lien. `onClick` et `onKeyDown` se posent sur la zone de
 * texte, `linkTools` se rend dans l'éditeur.
 */
export function useLinkTools({ editor, gameId, current, scrollRef, flush }: Options) {
    const { follow } = useInternalLinks();
    const [picker, setPicker] = useState<PickerState | null>(null);
    const [bubble, setBubble] = useState<BubbleState | null>(null);
    const closeBubble = useCallback(() => setBubble(null), []);

    const openPickerFor = useCallback(
        (range: Range) => {
            if (!editor) return;
            // Double-clic à côté d'un mot : la sélection peut ne contenir aucun texte.
            const text = editor.state.doc.textBetween(range.from, range.to, " ").trim();
            if (!text) return;
            setBubble(null);
            setPicker({
                range,
                text,
                headings: headingsOf(editor),
            });
        },
        [editor]
    );

    /** Lie la sélection ou, sans sélection, modifie le lien sous le curseur. */
    const openPicker = useCallback(() => {
        if (!editor) return;
        const { from, to, empty } = editor.state.selection;
        const range = empty ? linkRangeAt(editor, from) : { from, to };
        if (range) openPickerFor(range);
    }, [editor, openPickerFor]);

    const onKeyDown = useCallback(
        (e: React.KeyboardEvent) => {
            if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== "k") return;
            e.preventDefault();
            openPicker();
        },
        [openPicker]
    );

    const onClick = useCallback(
        (e: React.MouseEvent) => {
            const el = (e.target as HTMLElement).closest<HTMLElement>(LINK_SELECTOR);
            // Une sélection qui se termine sur un lien n'est pas un clic dessus. On
            // lit celle du navigateur : l'éditeur la reprend avec un léger retard.
            if (!editor || !el || window.getSelection()?.isCollapsed === false) return;
            const target = linkTargetFromElement(el, current?.scenarioId ?? null);
            const range = linkRangeAt(editor, editor.view.posAtDOM(el, 0));
            if (!target || !range) return;
            const rect = el.getClientRects()[0] ?? el.getBoundingClientRect();
            setBubble({ range, target, x: rect.left, y: rect.bottom });
        },
        [editor, current]
    );

    const linkTools: ReactNode = (
        <>
            {bubble && editor && (
                <LinkBubble
                    gameId={gameId}
                    target={bubble.target}
                    x={bubble.x}
                    y={bubble.y}
                    onOpen={() => {
                        setBubble(null);
                        flush();
                        void follow(bubble.target, scrollRef.current);
                    }}
                    onEdit={() => openPickerFor(bubble.range)}
                    onRemove={() => {
                        setBubble(null);
                        writeLink(editor, bubble.range, null);
                    }}
                    onClose={closeBubble}
                />
            )}
            {picker && editor && current && (
                <LinkPicker
                    gameId={gameId}
                    text={picker.text}
                    current={current}
                    currentHeadings={picker.headings}
                    onSelect={(target) => {
                        setPicker(null);
                        writeLink(editor, picker.range, target);
                    }}
                    onClose={() => {
                        setPicker(null);
                        editor.commands.focus();
                    }}
                />
            )}
        </>
    );

    return { openPicker, onClick, onKeyDown, linkTools };
}
