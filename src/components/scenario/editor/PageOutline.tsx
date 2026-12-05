"use client";

import { useEffect, useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import { useTranslations } from "next-intl";
import { ChevronsRight, List } from "lucide-react";

type OutlineEntry = {
    id: string;
    level: number;
    text: string;
};

type Props = {
    editor: Editor | null;
};

function extractOutline(editor: Editor): OutlineEntry[] {
    const entries: OutlineEntry[] = [];
    editor.state.doc.descendants((node) => {
        if (node.type.name !== "heading") return;
        const text = node.textContent;
        if (!text) return;
        entries.push({
            id: (node.attrs.id as string) ?? "",
            level: (node.attrs.level as number) ?? 1,
            text,
        });
    });
    return entries;
}

const HIGHLIGHT_DURATION_MS = 1800;

/**
 * Surligne temporairement un élément du texte.
 * On passe par l'API Web Animations plutôt que par une classe CSS : modifier
 * les attributs d'un nœud géré par ProseMirror déclencherait son
 * MutationObserver (et un re-rendu qui effacerait la classe).
 */
function flashElement(el: HTMLElement): Animation | null {
    if (typeof el.animate !== "function") return null;
    // Lu sur l'élément lui-même pour respecter le thème de l'univers (--primary surchargé localement).
    const primary = getComputedStyle(el).getPropertyValue("--primary").trim();
    const color = primary ? `hsl(${primary} / 0.22)` : "rgba(250, 204, 21, 0.35)";
    const transparent = primary ? `hsl(${primary} / 0)` : "rgba(250, 204, 21, 0)";
    return el.animate(
        [
            { backgroundColor: transparent, boxShadow: `0 0 0 6px ${transparent}` },
            { backgroundColor: color, boxShadow: `0 0 0 6px ${color}`, offset: 0.12 },
            { backgroundColor: color, boxShadow: `0 0 0 6px ${color}`, offset: 0.6 },
            { backgroundColor: transparent, boxShadow: `0 0 0 6px ${transparent}` },
        ],
        { duration: HIGHLIGHT_DURATION_MS, easing: "ease-out" }
    );
}

export function PageOutline({ editor }: Props) {
    const [outline, setOutline] = useState<OutlineEntry[]>([]);
    const [collapsed, setCollapsed] = useState(false);
    const [activeId, setActiveId] = useState<string | null>(null);
    const t = useTranslations("scenario.outline");
    const highlightRef = useRef<Animation | null>(null);

    useEffect(() => () => highlightRef.current?.cancel(), []);

    const goToEntry = (id: string) => {
        const el = document.getElementById(id);
        if (!el) return;
        const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        el.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
        setActiveId(id);
        highlightRef.current?.cancel();
        highlightRef.current = flashElement(el);
    };

    useEffect(() => {
        if (!editor) return;
        const update = () => setOutline(extractOutline(editor));
        update();
        editor.on("transaction", update);
        return () => {
            editor.off("transaction", update);
        };
    }, [editor]);

    useEffect(() => {
        if (outline.length === 0) return;
        const headingEls = outline
            .map((entry) => document.getElementById(entry.id))
            .filter((el): el is HTMLElement => Boolean(el));
        if (headingEls.length === 0) return;

        const observer = new IntersectionObserver(
            (entries) => {
                const visible = entries.filter((e) => e.isIntersecting);
                if (visible.length > 0) {
                    setActiveId(visible[0].target.id);
                }
            },
            { rootMargin: "-64px 0px -70% 0px" }
        );
        headingEls.forEach((el) => observer.observe(el));
        return () => observer.disconnect();
    }, [outline]);

    if (outline.length === 0) return null;

    if (collapsed) {
        return (
            <button
                onClick={() => setCollapsed(false)}
                className="w-8 border-l flex items-start justify-center pt-3 hover:bg-muted transition-colors shrink-0"
                title={t("show")}
            >
                <List size={14} />
            </button>
        );
    }

    return (
        <div className="w-56 border-l bg-background flex flex-col shrink-0">
            <div className="flex items-center justify-between px-3 py-2 border-b">
                <span className="text-xs font-semibold text-muted-foreground">{t("title")}</span>
                <button
                    onClick={() => setCollapsed(true)}
                    className="p-1 rounded hover:bg-muted transition-colors"
                    title={t("hide")}
                >
                    <ChevronsRight size={14} />
                </button>
            </div>
            <nav className="flex-1 overflow-y-auto py-2">
                {outline.map((entry) => (
                    <button
                        key={entry.id}
                        onClick={() => goToEntry(entry.id)}
                        className={`block w-full text-left px-3 py-1 text-xs truncate transition-colors ${
                            activeId === entry.id
                                ? "text-primary font-medium"
                                : "text-muted-foreground hover:text-foreground"
                        }`}
                        style={{ paddingLeft: `${0.75 + (entry.level - 1) * 0.75}rem` }}
                    >
                        {entry.text}
                    </button>
                ))}
            </nav>
        </div>
    );
}
