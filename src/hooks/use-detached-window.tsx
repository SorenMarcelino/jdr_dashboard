"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { guardNumberInputsFromWheel } from "@/lib/number-wheel-guard";

// Copie dans la popup toutes les feuilles de style du document parent
// (Tailwind est injecté en <style>/<link> par Next). Même origine → pas de
// restriction d'accès, et la popup hérite de la CSP de l'app.
function copyStyles(source: Document, target: Document) {
    source
        .querySelectorAll('style, link[rel="stylesheet"]')
        .forEach((node) => {
            target.head.appendChild(node.cloneNode(true));
        });
}

// Propage le thème du parent : classe `dark` (next-themes) + data-game-theme
// posés sur <html>, et les classes utilitaires du <body>.
function copyTheme(source: Document, target: Document) {
    target.documentElement.className = source.documentElement.className;
    const gameTheme = source.documentElement.getAttribute("data-game-theme");
    if (gameTheme) target.documentElement.setAttribute("data-game-theme", gameTheme);
    const colorScheme = source.documentElement.style.colorScheme;
    if (colorScheme) target.documentElement.style.colorScheme = colorScheme;
    target.body.className = source.body.className;
}

/** Fenêtre ouverte par openDetachedWindow, prête à recevoir un portail. */
export type DetachedWindow = {
    popup: Window;
    mount: HTMLElement;
};

/**
 * Ouvre une fenêtre navigateur vide et y prépare le rendu (styles, thème,
 * point de montage). À appeler dans le gestionnaire du clic : le navigateur
 * n'autorise une popup que pendant le geste de l'utilisateur, et une seule
 * par geste. Ouvrir dans un effet échoue en dev : le Strict Mode de React
 * rejoue l'effet, et la seconde ouverture est bloquée.
 * Retourne null si le navigateur a bloqué la popup.
 */
export function openDetachedWindow({
    title,
    width = 520,
    height = 640,
}: {
    title: string;
    width?: number;
    height?: number;
}): DetachedWindow | null {
    const popup = window.open("", "_blank", `width=${width},height=${height},popup=yes`);
    if (!popup) return null;

    popup.document.title = title;
    copyStyles(document, popup.document);
    copyTheme(document, popup.document);
    // La popup a son propre document ; l'écouteur disparaît avec elle.
    guardNumberInputsFromWheel(popup.document);

    popup.document.body.style.margin = "0";
    const mount = popup.document.createElement("div");
    mount.style.height = "100vh";
    popup.document.body.appendChild(mount);
    return { popup, mount };
}

type Props = {
    children: ReactNode;
    /** Fenêtre ouverte par openDetachedWindow. */
    detachedWindow: DetachedWindow;
    title: string;
    /** Appelé quand l'utilisateur ferme la fenêtre. */
    onClose?: () => void;
};

// Rend `children` dans une fenêtre ouverte par openDetachedWindow, via
// createPortal : React reste réconcilié depuis la fenêtre parente (contexts,
// sockets et état continuent de fonctionner), aucun script n'est injecté
// dans la popup (compatible CSP nonce). Le portail n'ouvre ni ne ferme la
// fenêtre : c'est l'affaire de son propriétaire (BentoGrid), un démontage
// rejoué par le Strict Mode ne doit pas la fermer.
export function DetachedWindowPortal({ children, detachedWindow, title, onClose }: Props) {
    const { popup, mount } = detachedWindow;
    // Ref pour que la fermeture tardive appelle toujours le dernier callback.
    const onCloseRef = useRef(onClose);
    onCloseRef.current = onClose;

    // Le titre suit celui du widget (ex : fiche d'un autre joueur).
    useEffect(() => {
        if (!popup.closed) popup.document.title = title;
    }, [popup, title]);

    useEffect(() => {
        if (popup.closed) {
            onCloseRef.current?.();
            return;
        }
        // Détection de fermeture : pagehide couvre la fermeture normale, le
        // poller couvre les cas où l'event ne se déclenche pas (ex : fermé
        // pendant que l'onglet parent est en arrière-plan).
        const handlePageHide = () => onCloseRef.current?.();
        popup.addEventListener("pagehide", handlePageHide);
        const closePoller = window.setInterval(() => {
            if (popup.closed) {
                window.clearInterval(closePoller);
                onCloseRef.current?.();
            }
        }, 500);

        return () => {
            window.clearInterval(closePoller);
            popup.removeEventListener("pagehide", handlePageHide);
        };
    }, [popup]);

    return createPortal(children, mount);
}
