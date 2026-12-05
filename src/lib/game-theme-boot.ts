// Thème de jeu retenu par partie, pour l'appliquer avant le premier affichage.
//
// Le thème d'une partie dépend de son système, connu seulement après la
// réponse de l'API. Pour éviter que la page s'affiche d'abord avec la palette
// par défaut (flash), on retient le thème de chaque partie ouverte dans le
// navigateur :
// - en navigation côté client, la coquille de partie le lit au montage et le
//   pose avant de peindre ;
// - au rechargement complet, un script inline (buildGameThemeBootScript) le
//   pose pendant l'analyse du HTML, comme le fait next-themes pour le mode
//   clair/sombre.
//
// Pas d'alias d'import ici : le fichier est testé directement par node.

export type ColorScheme = "light" | "dark";

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const PREFIX = "wdyd:theme:";
// Identifiant Mongo : la seule forme acceptée dans le script inline.
const GAME_ID = /^[a-f0-9]{24}$/i;

export function isGameId(value: string): boolean {
    return GAME_ID.test(value);
}

export function gameThemeStorageKey(gameId: string): string {
    return `${PREFIX}${gameId}`;
}

function defaultStorage(): StorageLike | null {
    try {
        return typeof window === "undefined" ? null : window.localStorage;
    } catch {
        return null;
    }
}

/** Retient le thème de la partie (null = palette par défaut, rien à retenir). */
export function rememberGameTheme(gameId: string, theme: string | null, storage = defaultStorage()) {
    try {
        if (theme) storage?.setItem(gameThemeStorageKey(gameId), theme);
        else storage?.removeItem(gameThemeStorageKey(gameId));
    } catch {
        // Stockage plein ou refusé : on retombera sur le chargement normal.
    }
}

export function getRememberedGameTheme(gameId: string, storage = defaultStorage()): string | null {
    try {
        return storage?.getItem(gameThemeStorageKey(gameId)) || null;
    } catch {
        return null;
    }
}

/**
 * Script inline qui pose le thème retenu de la partie (attribut
 * `data-game-theme`, et mode imposé par le thème) avant le premier affichage.
 * `schemes` liste les thèmes connus et leur mode imposé : un thème retenu qui
 * n'y figure pas est ignoré.
 *
 * Retourne null si l'identifiant n'est pas un identifiant de partie : il vient
 * de l'URL et ne doit jamais être injecté tel quel dans un script.
 */
export function buildGameThemeBootScript(
    gameId: string,
    schemes: Record<string, ColorScheme | null>
): string | null {
    if (!isGameId(gameId)) return null;
    // JSON.stringify + échappement de « < » : aucune séquence </script>
    // possible dans le script, quelles que soient les valeurs.
    const arg = (value: unknown) => JSON.stringify(value).replace(/</g, "\\u003c");
    return (
        "(function(k,s){try{" +
        "var t=localStorage.getItem(k);" +
        "if(!t||!Object.prototype.hasOwnProperty.call(s,t))return;" +
        "var r=document.documentElement;" +
        'r.setAttribute("data-game-theme",t);' +
        "var c=s[t];" +
        'if(c){r.classList.remove("light","dark");r.classList.add(c);r.style.colorScheme=c}' +
        `}catch(e){}})(${arg(gameThemeStorageKey(gameId))},${arg(schemes)})`
    );
}
