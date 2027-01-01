import axios from "axios";

// Les navigateurs refusent les requêtes keepalive de plus de 64 Kio.
const KEEPALIVE_MAX_BYTES = 60_000;

/**
 * Envoie une fiche (création ou champs modifiés) et retourne la réponse.
 *
 * `keepalive` : la page se ferme peut-être. On appelle alors fetch directement,
 * de façon synchrone : axios diffère l'envoi, et Firefox détruit parfois la
 * page avant qu'il parte. Si la page est en fait toujours là (simple changement
 * d'onglet) et que la réponse est une erreur, on repasse par axios, qui sait
 * renouveler une session expirée.
 */
export async function sendSheet<T = unknown>(
    method: "POST" | "PUT",
    url: string,
    body: unknown,
    keepalive: boolean
): Promise<T> {
    if (keepalive) {
        const json = JSON.stringify(body);
        if (new Blob([json]).size < KEEPALIVE_MAX_BYTES) {
            try {
                const res = await fetch(url, {
                    method,
                    body: json,
                    headers: { "Content-Type": "application/json" },
                    credentials: "include",
                    keepalive: true,
                });
                if (res.ok) return (await res.json()) as T;
            } catch {
                // Réseau : axios retente ci-dessous et remonte l'erreur.
            }
        }
    }
    const { data } = await axios.request<T>({ method, url, data: body, withCredentials: true });
    return data;
}
