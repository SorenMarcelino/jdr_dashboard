import { z } from "zod";

type Translator = (key: string) => string;

// Mêmes règles que le backend (back/utils/username.mjs, passwordPolicy.mjs).
// Le serveur reste juge : il vérifie en plus la liste des mots de passe
// compromis et l'unicité du pseudo.
export const USERNAME_REGEX = /^[A-Za-z0-9._-]{3,30}$/;
export const PASSWORD_MIN_LENGTH = 15;
export const PASSWORD_MAX_LENGTH = 64;

// Longueur en caractères (et non en unités UTF-16, qu'un emoji compte double).
const charLength = (value: string) => [...value.normalize("NFKC")].length;

export function createLoginSchema(t: Translator) {
    return z.object({
        // Pas de trim ni de mise en minuscules : la connexion est sensible à la casse.
        username: z.string().min(1, t("usernameRequired")),
        password: z.string().min(1, t("passwordRequired")),
    });
}
export type LoginValues = z.infer<ReturnType<typeof createLoginSchema>>;

/**
 * Formulaire « Mon compte ». `forced` : mot de passe provisoire à remplacer,
 * le nouveau mot de passe est alors obligatoire.
 */
export function createCredentialsSchema(
    t: Translator,
    { currentUsername, forced }: { currentUsername: string; forced: boolean }
) {
    return z
        .object({
            newUsername: z.string().trim(),
            currentPassword: z.string().min(1, t("currentPasswordRequired")),
            newPassword: z.string(),
            confirmPassword: z.string(),
        })
        .superRefine((data, ctx) => {
            if (!USERNAME_REGEX.test(data.newUsername)) {
                // Pseudo hérité d'avant les règles (espace, accent…) : le
                // garder bloquerait l'enregistrement, il faut en choisir un autre.
                const keptLegacy = data.newUsername === currentUsername;
                ctx.addIssue({
                    code: "custom",
                    path: ["newUsername"],
                    message: t(keptLegacy ? "usernameMustChange" : "usernameInvalid"),
                });
            }
            const wantsNewPassword = forced || data.newPassword.length > 0;
            if (wantsNewPassword) {
                const length = charLength(data.newPassword);
                if (length < PASSWORD_MIN_LENGTH) {
                    ctx.addIssue({ code: "custom", path: ["newPassword"], message: t("passwordMinLength") });
                } else if (length > PASSWORD_MAX_LENGTH) {
                    ctx.addIssue({ code: "custom", path: ["newPassword"], message: t("passwordMaxLength") });
                }
                if (data.confirmPassword !== data.newPassword) {
                    ctx.addIssue({ code: "custom", path: ["confirmPassword"], message: t("passwordMismatch") });
                }
            }
            if (!wantsNewPassword && data.newUsername === currentUsername && USERNAME_REGEX.test(currentUsername)) {
                ctx.addIssue({ code: "custom", path: ["newUsername"], message: t("nothingToChange") });
            }
        });
}
export type CredentialsValues = z.infer<ReturnType<typeof createCredentialsSchema>>;
