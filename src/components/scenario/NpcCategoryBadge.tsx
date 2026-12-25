type Props = {
    category?: string;
    /** Texte affiché quand le PNJ n'a pas de catégorie. */
    fallback?: string;
};

export function NpcCategoryBadge({ category, fallback }: Props) {
    const label = category || fallback;
    if (!label) return null;

    return (
        <span
            title={label}
            className="max-w-40 shrink-0 truncate text-[0.625rem] bg-muted-foreground/10 text-muted-foreground px-1.5 py-0.5 rounded font-medium"
        >
            {label}
        </span>
    );
}
