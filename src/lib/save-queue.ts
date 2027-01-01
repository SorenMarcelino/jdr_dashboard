// File d'enregistrement par champs modifiés. Un seul envoi à la fois : les
// modifications faites pendant un envoi partent dans le suivant, et celles
// d'un envoi raté sont gardées pour la prochaine tentative. Rien n'est oublié
// tant que le serveur n'a pas confirmé.

export type SaveStatus = "idle" | "saving" | "saved" | "error";
export type Patch = Record<string, unknown>;

export function createSaveQueue(
    save: (patch: Patch) => Promise<void>,
    onStatus: (status: SaveStatus) => void
) {
    let unsaved: Patch = {};
    let running = false;

    const hasUnsaved = () => Object.keys(unsaved).length > 0;

    /** Envoie ce qui attend. Le premier envoi part de façon synchrone. */
    const flush = async () => {
        if (running || !hasUnsaved()) return;
        running = true;
        onStatus("saving");
        while (hasUnsaved()) {
            const patch = unsaved;
            unsaved = {};
            try {
                await save(patch);
            } catch (err) {
                console.error("Erreur sauvegarde:", err);
                // Une valeur saisie entre-temps l'emporte sur celle qui a échoué.
                unsaved = { ...patch, ...unsaved };
                running = false;
                onStatus("error");
                return;
            }
        }
        running = false;
        onStatus("saved");
    };

    const push = (patch: Patch) => {
        unsaved = { ...unsaved, ...patch };
        return flush();
    };

    return { push, flush };
}
