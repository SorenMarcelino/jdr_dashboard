"use client";

import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import type { SaveStatus } from "@/lib/save-queue";

type Props = {
    status: SaveStatus;
    onRetry: () => void;
    className?: string;
};

/** État de l'enregistrement automatique, à la place du bouton « Enregistrer ». */
export function SheetSaveStatus({ status, onRetry, className }: Props) {
    const t = useTranslations("characterSheet");

    return (
        <span role="status" className={cn("shrink-0 text-xs", className)}>
            {status === "idle" && t("autosave")}
            {status === "saving" && t("saving")}
            {status === "saved" && t("saved")}
            {status === "error" && (
                <span className="font-semibold text-destructive">
                    {t("saveFailed")} –{" "}
                    <button type="button" onClick={onRetry} className="underline underline-offset-2">
                        {t("retry")}
                    </button>
                </span>
            )}
        </span>
    );
}
