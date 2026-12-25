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

let highlight: Animation | null = null;

/**
 * Défile jusqu'à un titre et le surligne. Il est cherché dans `container` : la
 * page et un aperçu ouvert par-dessus peuvent porter le même identifiant.
 * Retourne false s'il n'existe pas.
 */
export function scrollToHeading(container: HTMLElement, headingId: string, smooth = true): boolean {
    const el = container.querySelector<HTMLElement>(`#${CSS.escape(headingId)}`);
    if (!el) return false;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: smooth && !reduceMotion ? "smooth" : "auto", block: "start" });
    highlight?.cancel();
    highlight = flashElement(el);
    return true;
}
