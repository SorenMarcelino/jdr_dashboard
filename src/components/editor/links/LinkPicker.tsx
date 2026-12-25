"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { FileText, Hash, Search } from "lucide-react";
import { useLinkTargets } from "@/lib/game-data";
import { buildLinkGroups, type HeadingRef, type LinkGroup, type LinkSource, type LinkTarget } from "@/lib/internal-links";

type Props = {
    gameId: string;
    /** Texte à lier. */
    text: string;
    current: LinkSource;
    currentHeadings: HeadingRef[];
    onSelect: (target: LinkTarget) => void;
    onClose: () => void;
};

type Option = { key: string; label: string; level: number; target: LinkTarget };

const optionsOf = (group: LinkGroup): Option[] =>
    group.docs.flatMap((doc) => [
        // On ne lie pas une page à elle-même, seulement à ses titres.
        ...(group.kind === "current" ? [] : [{ key: doc.target.targetId, label: doc.title, level: 0, target: doc.target }]),
        ...doc.headings.map((h) => ({
            key: `${doc.target.targetId}#${h.id}`,
            label: h.text,
            level: h.level,
            target: { ...doc.target, headingId: h.id },
        })),
    ]);

/** Outil « Lier » : cherche une page ou un titre dans toute la partie. */
export function LinkPicker({ gameId, text, current, currentHeadings, onSelect, onClose }: Props) {
    const t = useTranslations("richText.links");
    const [search, setSearch] = useState("");
    const [active, setActive] = useState(0);
    const listRef = useRef<HTMLDivElement>(null);
    const { data: index, error } = useLinkTargets(gameId);

    const groups = useMemo(
        () =>
            index
                ? buildLinkGroups(index, search, current, currentHeadings).map((group) => ({ group, options: optionsOf(group) }))
                : [],
        [index, search, current, currentHeadings]
    );
    const options = groups.flatMap((g) => g.options);

    useEffect(() => {
        listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
    }, [active]);

    const onKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === "Escape") {
            e.preventDefault();
            onClose();
        } else if (e.key === "Enter") {
            e.preventDefault();
            if (options[active]) onSelect(options[active].target);
        } else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && options.length > 0) {
            e.preventDefault();
            const step = e.key === "ArrowDown" ? 1 : -1;
            setActive((active + step + options.length) % options.length);
        }
    };

    const groupTitle = ({ kind, title }: LinkGroup) =>
        kind === "scenario" ? t("scenario", { title: title ?? "" }) : t(kind);

    let position = -1;
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={onClose}>
            <div
                role="dialog"
                aria-modal="true"
                aria-label={t("tool")}
                className="flex max-h-[70vh] w-[28rem] max-w-[calc(100vw-2rem)] flex-col rounded-lg border bg-background shadow-lg"
                onClick={(e) => e.stopPropagation()}
                onKeyDown={onKeyDown}
            >
                <div className="border-b p-3">
                    <h3 className="mb-2 truncate text-sm font-semibold">{t("title", { text })}</h3>
                    <div className="relative">
                        <Search className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" size={14} />
                        <input
                            type="text"
                            role="combobox"
                            aria-expanded="true"
                            aria-controls="link-picker-options"
                            aria-activedescendant={options[active] ? `link-option-${active}` : undefined}
                            placeholder={t("search")}
                            value={search}
                            onChange={(e) => {
                                setSearch(e.target.value);
                                setActive(0);
                            }}
                            className="w-full rounded border bg-background py-1.5 pl-7 pr-3 text-sm"
                            autoFocus
                        />
                    </div>
                </div>
                <div ref={listRef} id="link-picker-options" role="listbox" className="flex-1 overflow-y-auto p-1">
                    {options.length === 0 && (
                        <p className="py-4 text-center text-xs text-muted-foreground">
                            {index ? t("empty") : error ? t("error") : t("loading")}
                        </p>
                    )}
                    {groups.map(({ group, options: groupOptions }) => (
                        <div key={`${group.kind}:${groupOptions[0].key}`} role="group" aria-label={groupTitle(group)}>
                            <p className="px-3 pb-1 pt-2 text-xs font-semibold text-muted-foreground">{groupTitle(group)}</p>
                            {groupOptions.map((option) => {
                                position += 1;
                                const optionIndex = position;
                                const Icon = option.level === 0 ? FileText : Hash;
                                return (
                                    <button
                                        key={option.key}
                                        id={`link-option-${optionIndex}`}
                                        type="button"
                                        role="option"
                                        tabIndex={-1}
                                        aria-selected={optionIndex === active}
                                        onMouseMove={() => setActive(optionIndex)}
                                        onClick={() => onSelect(option.target)}
                                        className={`flex w-full items-center gap-2 rounded py-1.5 pr-3 text-left text-sm ${
                                            optionIndex === active ? "bg-muted" : ""
                                        }`}
                                        style={{ paddingLeft: `${0.75 + option.level * 0.75}rem` }}
                                    >
                                        <Icon size={13} className="shrink-0 text-muted-foreground" />
                                        <span className="truncate">{option.label}</span>
                                    </button>
                                );
                            })}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
