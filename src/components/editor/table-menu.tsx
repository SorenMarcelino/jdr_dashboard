"use client";

import { useCallback, useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import { useTranslations } from "next-intl";
import {
    Table, BetweenHorizontalStart, BetweenHorizontalEnd,
    BetweenVerticalStart, BetweenVerticalEnd, Rows2, Columns2,
    PanelTop, TableCellsMerge, TableCellsSplit, Trash2,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useDismiss } from "@/hooks/use-dismiss";
import { ToolbarButton, TOOLBAR_ICON_SIZE } from "@/components/editor/rich-text-toolbar";
import { cn } from "@/lib/utils";

const GRID_ROWS = 6;
const GRID_COLS = 8;

// Bouton « Tableau » de la barre d'outils. Hors tableau, il ouvre une grille
// pour choisir la taille du tableau à insérer ; curseur dans un tableau, il
// ouvre les actions sur les lignes, colonnes et cellules.
export function TableMenu({ editor }: { editor: Editor }) {
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);
    const close = useCallback(() => setOpen(false), []);
    useDismiss(ref, open, close);
    const t = useTranslations("richText.toolbar.table");

    const inTable = editor.isActive("table");

    return (
        <div ref={ref} className="relative">
            <ToolbarButton onClick={() => setOpen((v) => !v)} isActive={inTable} title={t("label")}>
                <Table size={TOOLBAR_ICON_SIZE} />
            </ToolbarButton>
            {open && (
                <div className="absolute left-0 top-full z-10 mt-1 rounded-md border bg-background p-2 shadow-md">
                    {inTable ? (
                        <TableActions editor={editor} onDone={close} />
                    ) : (
                        <SizePicker
                            onPick={(rows, cols) => {
                                editor.chain().focus().insertTable({ rows, cols, withHeaderRow: true }).run();
                                close();
                            }}
                        />
                    )}
                </div>
            )}
        </div>
    );
}

function SizePicker({ onPick }: { onPick: (rows: number, cols: number) => void }) {
    const [hover, setHover] = useState({ rows: 0, cols: 0 });
    const t = useTranslations("richText.toolbar.table");

    return (
        <div className="flex flex-col gap-2" onMouseLeave={() => setHover({ rows: 0, cols: 0 })}>
            <div
                className="grid gap-0.5"
                style={{ gridTemplateColumns: `repeat(${GRID_COLS}, 1rem)` }}
            >
                {Array.from({ length: GRID_ROWS * GRID_COLS }, (_, i) => {
                    const row = Math.floor(i / GRID_COLS) + 1;
                    const col = (i % GRID_COLS) + 1;
                    const selected = row <= hover.rows && col <= hover.cols;
                    return (
                        <button
                            key={i}
                            type="button"
                            aria-label={t("size", { rows: row, cols: col })}
                            onMouseEnter={() => setHover({ rows: row, cols: col })}
                            onFocus={() => setHover({ rows: row, cols: col })}
                            onMouseDown={(e) => {
                                e.preventDefault();
                                onPick(row, col);
                            }}
                            className={cn(
                                "h-4 w-4 rounded-sm border transition-colors",
                                selected ? "border-primary bg-primary/30" : "border-border hover:border-primary",
                            )}
                        />
                    );
                })}
            </div>
            <p className="text-center text-xs text-muted-foreground">
                {hover.rows > 0 ? t("size", { rows: hover.rows, cols: hover.cols }) : t("insert")}
            </p>
        </div>
    );
}

type Action = {
    key: string;
    icon: LucideIcon;
    run: (editor: Editor) => boolean;
    can: (editor: Editor) => boolean;
    destructive?: boolean;
};

const ACTION_GROUPS: Action[][] = [
    [
        { key: "addRowBefore", icon: BetweenHorizontalStart, run: (e) => e.chain().focus().addRowBefore().run(), can: (e) => e.can().addRowBefore() },
        { key: "addRowAfter", icon: BetweenHorizontalEnd, run: (e) => e.chain().focus().addRowAfter().run(), can: (e) => e.can().addRowAfter() },
        { key: "deleteRow", icon: Rows2, run: (e) => e.chain().focus().deleteRow().run(), can: (e) => e.can().deleteRow() },
    ],
    [
        { key: "addColumnBefore", icon: BetweenVerticalStart, run: (e) => e.chain().focus().addColumnBefore().run(), can: (e) => e.can().addColumnBefore() },
        { key: "addColumnAfter", icon: BetweenVerticalEnd, run: (e) => e.chain().focus().addColumnAfter().run(), can: (e) => e.can().addColumnAfter() },
        { key: "deleteColumn", icon: Columns2, run: (e) => e.chain().focus().deleteColumn().run(), can: (e) => e.can().deleteColumn() },
    ],
    [
        { key: "toggleHeaderRow", icon: PanelTop, run: (e) => e.chain().focus().toggleHeaderRow().run(), can: (e) => e.can().toggleHeaderRow() },
        { key: "mergeCells", icon: TableCellsMerge, run: (e) => e.chain().focus().mergeCells().run(), can: (e) => e.can().mergeCells() },
        { key: "splitCell", icon: TableCellsSplit, run: (e) => e.chain().focus().splitCell().run(), can: (e) => e.can().splitCell() },
    ],
    [
        { key: "deleteTable", icon: Trash2, run: (e) => e.chain().focus().deleteTable().run(), can: (e) => e.can().deleteTable(), destructive: true },
    ],
];

function TableActions({ editor, onDone }: { editor: Editor; onDone: () => void }) {
    const t = useTranslations("richText.toolbar.table");

    return (
        <div className="flex min-w-52 flex-col">
            {ACTION_GROUPS.map((group, gi) => (
                <div key={gi} className={cn("flex flex-col py-1", gi > 0 && "border-t")}>
                    {group.map(({ key, icon: Icon, run, can, destructive }) => {
                        const enabled = can(editor);
                        return (
                            <button
                                key={key}
                                type="button"
                                disabled={!enabled}
                                onMouseDown={(e) => {
                                    e.preventDefault();
                                    if (!enabled) return;
                                    run(editor);
                                    onDone();
                                }}
                                className={cn(
                                    "flex items-center gap-2 rounded px-2 py-1 text-left text-sm transition-colors",
                                    enabled ? "hover:bg-muted" : "cursor-not-allowed opacity-30",
                                    destructive && "text-destructive",
                                )}
                            >
                                <Icon size={TOOLBAR_ICON_SIZE} />
                                {t(key)}
                            </button>
                        );
                    })}
                </div>
            ))}
        </div>
    );
}
