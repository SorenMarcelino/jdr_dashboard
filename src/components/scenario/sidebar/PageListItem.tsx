"use client";

import { FileText, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";

type Props = {
    title: string;
    tags: string[];
    isActive: boolean;
    isEntry: boolean;
    onClick: () => void;
    onDelete: () => void;
};

export function PageListItem({ title, tags, isActive, isEntry, onClick, onDelete }: Props) {
    const t = useTranslations("scenario.sidebar");

    return (
        <div
            className={`group flex items-center gap-2 px-3 py-2 rounded-md cursor-pointer transition-colors text-sm ${
                isActive
                    ? "bg-primary/10 text-primary font-medium"
                    : "hover:bg-muted text-foreground"
            }`}
            onClick={onClick}
        >
            <FileText size={14} className="shrink-0 text-muted-foreground" />
            <div className="flex-1 min-w-0">
                <span className="block truncate">{title}</span>
                {tags.length > 0 && (
                    <span className="block truncate text-[0.625rem] text-muted-foreground/70">
                        {tags.join(" · ")}
                    </span>
                )}
            </div>
            {isEntry && (
                <span className="text-[0.625rem] px-1.5 py-0.5 rounded bg-primary/20 text-primary shrink-0">
                    {t("entryBadge")}
                </span>
            )}
            <button
                onClick={(e) => {
                    e.stopPropagation();
                    onDelete();
                }}
                className="opacity-0 group-hover:opacity-100 p-0.5 hover:text-destructive transition-all"
                title={t("deleteTitle")}
            >
                <Trash2 size={12} />
            </button>
        </div>
    );
}
