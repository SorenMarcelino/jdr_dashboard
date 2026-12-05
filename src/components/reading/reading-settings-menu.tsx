"use client";

import { AArrowDown, AArrowUp, RotateCcw, Type } from "lucide-react";
import { useTranslations } from "next-intl";
import {
    DropdownMenu,
    DropdownMenuCheckboxItem,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuPortal,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuSeparator,
    DropdownMenuSub,
    DropdownMenuSubContent,
    DropdownMenuSubTrigger,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useReadingPreferences } from "@/hooks/use-reading-preferences";
import {
    READING_FONT_FAMILIES,
    READING_FONT_SIZES,
    READING_FONT_STACKS,
    READING_LINE_HEIGHTS,
    READING_LINE_WIDTHS,
    stepFontSize,
    type ReadingFontFamily,
    type ReadingLineHeight,
    type ReadingLineWidth,
} from "@/lib/reading-preferences";
import { cn } from "@/lib/utils";

// Garde le menu ouvert après un choix : on voit le texte changer derrière.
const keepOpen = (event: Event) => event.preventDefault();

type Props = {
    /** Classes du bouton déclencheur, pour l'accorder à la barre qui l'accueille. */
    className?: string;
};

/**
 * Bouton « Affichage » : taille et police du texte, largeur des lignes,
 * interligne et contraste des scénarios, règles et lore. Les réglages sont
 * enregistrés dans le compte (cf. useReadingPreferences).
 */
export function ReadingSettingsMenu({ className }: Props) {
    const t = useTranslations("readingSettings");
    const { preferences, update, reset } = useReadingPreferences();
    const minSize = preferences.fontSize === READING_FONT_SIZES[0];
    const maxSize = preferences.fontSize === READING_FONT_SIZES[READING_FONT_SIZES.length - 1];

    return (
        <DropdownMenu modal={false}>
            <DropdownMenuTrigger
                className={cn(
                    "flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-md hover:bg-muted transition-colors data-[state=open]:bg-muted",
                    className
                )}
                title={t("tooltip")}
            >
                <Type size={13} />
                {t("trigger")}
            </DropdownMenuTrigger>

            <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">
                    {t("fontSize")}
                </DropdownMenuLabel>
                <div className="flex items-center gap-1 px-1 pb-1">
                    <DropdownMenuItem
                        onSelect={(e) => {
                            keepOpen(e);
                            update({ fontSize: stepFontSize(preferences.fontSize, -1) });
                        }}
                        disabled={minSize}
                        aria-label={t("smaller")}
                        className="justify-center px-3"
                    >
                        <AArrowDown />
                    </DropdownMenuItem>
                    <span className="flex-1 text-center text-sm tabular-nums" aria-live="polite">
                        {t("pixels", { size: preferences.fontSize })}
                    </span>
                    <DropdownMenuItem
                        onSelect={(e) => {
                            keepOpen(e);
                            update({ fontSize: stepFontSize(preferences.fontSize, 1) });
                        }}
                        disabled={maxSize}
                        aria-label={t("larger")}
                        className="justify-center px-3"
                    >
                        <AArrowUp />
                    </DropdownMenuItem>
                </div>

                <DropdownMenuSeparator />

                <DropdownMenuSub>
                    <DropdownMenuSubTrigger>
                        <span>{t("fontFamily")}</span>
                        <span className="ml-auto truncate text-xs text-muted-foreground">
                            {t(`fonts.${preferences.fontFamily}`)}
                        </span>
                    </DropdownMenuSubTrigger>
                    <DropdownMenuPortal>
                        <DropdownMenuSubContent className="w-56">
                            <DropdownMenuRadioGroup
                                value={preferences.fontFamily}
                                onValueChange={(value) => update({ fontFamily: value as ReadingFontFamily })}
                            >
                                {READING_FONT_FAMILIES.map((family) => (
                                    <DropdownMenuRadioItem
                                        key={family}
                                        value={family}
                                        onSelect={keepOpen}
                                        // Chaque police s'affiche dans sa propre fonte.
                                        style={{ fontFamily: READING_FONT_STACKS[family] ?? undefined }}
                                    >
                                        {t(`fonts.${family}`)}
                                    </DropdownMenuRadioItem>
                                ))}
                            </DropdownMenuRadioGroup>
                        </DropdownMenuSubContent>
                    </DropdownMenuPortal>
                </DropdownMenuSub>

                <DropdownMenuSub>
                    <DropdownMenuSubTrigger>
                        <span>{t("lineWidth")}</span>
                        <span className="ml-auto truncate text-xs text-muted-foreground">
                            {t(`widths.${preferences.lineWidth}`)}
                        </span>
                    </DropdownMenuSubTrigger>
                    <DropdownMenuPortal>
                        <DropdownMenuSubContent className="w-48">
                            <DropdownMenuRadioGroup
                                value={preferences.lineWidth}
                                onValueChange={(value) => update({ lineWidth: value as ReadingLineWidth })}
                            >
                                {READING_LINE_WIDTHS.map((width) => (
                                    <DropdownMenuRadioItem key={width} value={width} onSelect={keepOpen}>
                                        {t(`widths.${width}`)}
                                    </DropdownMenuRadioItem>
                                ))}
                            </DropdownMenuRadioGroup>
                        </DropdownMenuSubContent>
                    </DropdownMenuPortal>
                </DropdownMenuSub>

                <DropdownMenuSub>
                    <DropdownMenuSubTrigger>
                        <span>{t("lineHeight")}</span>
                        <span className="ml-auto truncate text-xs text-muted-foreground">
                            {t(`lineHeights.${preferences.lineHeight}`)}
                        </span>
                    </DropdownMenuSubTrigger>
                    <DropdownMenuPortal>
                        <DropdownMenuSubContent className="w-44">
                            <DropdownMenuRadioGroup
                                value={preferences.lineHeight}
                                onValueChange={(value) => update({ lineHeight: value as ReadingLineHeight })}
                            >
                                {READING_LINE_HEIGHTS.map((height) => (
                                    <DropdownMenuRadioItem key={height} value={height} onSelect={keepOpen}>
                                        {t(`lineHeights.${height}`)}
                                    </DropdownMenuRadioItem>
                                ))}
                            </DropdownMenuRadioGroup>
                        </DropdownMenuSubContent>
                    </DropdownMenuPortal>
                </DropdownMenuSub>

                <DropdownMenuSeparator />

                <DropdownMenuCheckboxItem
                    checked={preferences.highContrast}
                    onCheckedChange={(checked) => update({ highContrast: checked === true })}
                    onSelect={keepOpen}
                >
                    {t("highContrast")}
                </DropdownMenuCheckboxItem>

                <DropdownMenuSeparator />

                <DropdownMenuItem onSelect={(e) => { keepOpen(e); reset(); }}>
                    <RotateCcw />
                    {t("reset")}
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
