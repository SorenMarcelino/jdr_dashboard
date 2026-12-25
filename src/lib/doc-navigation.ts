// Position à atteindre dans le prochain document affiché (page de scénario ou
// entrée) : le titre visé par un lien, ou la position de départ quand on
// revient avec « Précédent ». Elle prime sur la mémoire de défilement et n'est
// utilisée qu'une fois : passer d'édition en lecture ne ramène pas à l'ancre.

export type DocPosition = { docId: string; headingId: string | null; top: number | null };

let pending: DocPosition | null = null;
const listeners = new Set<() => void>();

/** Annonce la position à atteindre ; le document déjà affiché y va tout de suite. */
export function setPendingPosition(position: DocPosition | null) {
    pending = position;
    if (position) listeners.forEach((listener) => listener());
}

/** Position à atteindre dans ce document, retirée une fois lue. */
export function takePendingPosition(docId: string): DocPosition | null {
    if (pending?.docId !== docId) return null;
    const position = pending;
    pending = null;
    return position;
}

export function subscribePendingPosition(listener: () => void) {
    listeners.add(listener);
    return () => void listeners.delete(listener);
}

/** Note la position de lecture dans l'étape d'historique que l'on va quitter. */
export function saveDeparturePosition(top: number) {
    window.history.replaceState({ ...window.history.state, docTop: Math.round(top) }, "");
}

function positionFromLocation(state: unknown): DocPosition | null {
    const params = new URLSearchParams(window.location.search);
    const docId = params.get("page") ?? params.get("entry");
    if (!docId) return null;
    const top = (state as { docTop?: unknown } | null)?.docTop;
    if (typeof top === "number") return { docId, headingId: null, top };
    const headingId = decodeURIComponent(window.location.hash.slice(1));
    return headingId ? { docId, headingId, top: null } : null;
}

if (typeof window !== "undefined") {
    // Arrivée directe sur une URL avec ancre, puis Précédent / Suivant.
    pending = positionFromLocation(null);
    window.addEventListener("popstate", (e) => setPendingPosition(positionFromLocation(e.state)));
}
