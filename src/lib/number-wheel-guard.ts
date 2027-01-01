// Un <input type="number"> qui a le focus change de valeur à la molette :
// faire défiler une fiche de personnage modifiait ses champs. On lui retire
// le focus avant que le navigateur ne traite l'événement : la valeur reste
// intacte et la page défile normalement (preventDefault bloquerait aussi le
// défilement). Écouteur sur le document : il couvre tous les champs de l'app,
// y compris ceux des thèmes qui n'utilisent pas le composant Input.

/** Protège les champs numériques de `doc`. Retourne la fonction de retrait. */
export function guardNumberInputsFromWheel(doc: Document): () => void {
    const onWheel = (e: WheelEvent) => {
        // Pas de `instanceof` : les éléments d'une fenêtre détachée viennent
        // d'un autre contexte global.
        const active = doc.activeElement as HTMLInputElement | null;
        if (active && active === e.target && active.tagName === "INPUT" && active.type === "number") {
            active.blur();
        }
    };
    const options = { capture: true, passive: true };
    doc.addEventListener("wheel", onWheel, options);
    return () => doc.removeEventListener("wheel", onWheel, options);
}
