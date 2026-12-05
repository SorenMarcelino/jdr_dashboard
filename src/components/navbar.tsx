"use client"

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import Image from 'next/image';
import axios from "axios";
import { useTranslations } from 'next-intl';
import { ModeToggle } from '@/components/dark-mode-toggle/mode-toggle';
import { LanguageSwitcher } from '@/components/language-switcher';
import { Button } from '@/components/ui/button';
import { getGameLogo, getNavbarLogoAsset } from '@/config/gameLogos';
import { API_URL } from "@/lib/api";

/** Infos minimales du jeu en cours nécessaires à la navbar. */
export type NavbarGame = {
    name: string;
    characterSheet: string;
};

// "unknown" : la vérification a échoué pour une autre raison qu'un 401
// (429, 5xx, réseau). On n'affiche alors pas « Connexion », qui ferait croire
// à une déconnexion alors que la session est intacte.
type AuthState = "pending" | "authenticated" | "anonymous" | "unknown";

export function Navbar({ game }: { game?: NavbarGame }) {
    const [username, setUsername] = useState("");
    const [authState, setAuthState] = useState<AuthState>("pending");
    const [mustChangePassword, setMustChangePassword] = useState(false);
    const t = useTranslations("navbar");
    const pathname = usePathname();
    const router = useRouter();

    // Vérifiée une fois au montage : dans une partie, la navbar reste montée
    // d'une page à l'autre (coquille de partie), inutile de revérifier.
    useEffect(() => {
        const fetchUser = async () => {
            try {
                const { data } = await axios.post(
                    `${API_URL}/auth/verify`,
                    {},
                    { withCredentials: true }
                );
                if (data.status) {
                    setUsername(data.user.username);
                    setMustChangePassword(Boolean(data.user.mustChangePassword));
                    setAuthState("authenticated");
                } else {
                    setAuthState("anonymous");
                }
            } catch (error) {
                if (axios.isAxiosError(error) && error.response?.status === 401) {
                    setAuthState("anonymous");
                } else {
                    console.error(error);
                    setAuthState("unknown");
                }
            }
        };
        fetchUser();
    }, []);

    // Mot de passe provisoire : rien d'autre n'est accessible tant qu'il
    // n'est pas remplacé (vérifié à chaque changement de page).
    useEffect(() => {
        if (mustChangePassword && !pathname.startsWith("/account")) {
            router.replace("/account");
        }
    }, [mustChangePassword, pathname, router]);

    const handleLogout = async () => {
        try {
            await axios.post(`${API_URL}/auth/logout`, {}, { withCredentials: true });
        } catch {
            // ignore
        }
        // Navigation dure (pas router.push) : démonte tout React, ce qui tue
        // les timers d'autosave et requêtes en vol — sinon ils repartent en
        // 401 → refresh raté en boucle → rate-limit IP → login bloqué en 429.
        window.location.href = "/login";
    };

    // Logo du jeu en cours, ou logo générique hors partie.
    const logo = getGameLogo(game?.characterSheet);
    const logoAsset = getNavbarLogoAsset(logo);

    return (
        <nav className="flex items-center justify-between border-b p-4">
            {/* Logo à gauche : jeu en cours ou générique (le wordmark est dans l'image) */}
            <Link href="/" className="flex items-center" title={game?.name ?? logo.label}>
                <Image
                    src={logoAsset.src}
                    alt={game?.name ?? logo.label}
                    width={logoAsset.width}
                    height={logoAsset.height}
                    priority
                    className="h-10 w-auto max-w-[12.5rem] object-contain object-left"
                />
            </Link>

            {/* Boutons à droite */}
            <div className="flex items-center gap-3">
                {authState === "authenticated" && (
                    <>
                        <Link
                            href="/account"
                            title={t("account")}
                            className="text-sm text-muted-foreground underline-offset-4 hover:underline"
                        >
                            {t("greeting", { username })}
                        </Link>
                        <Button size="sm" onClick={handleLogout}>
                            {t("logout")}
                        </Button>
                    </>
                )}
                {authState === "anonymous" && (
                    <Button asChild size="sm">
                        <Link href="/login">{t("login")}</Link>
                    </Button>
                )}

                <LanguageSwitcher />
                <ModeToggle />
            </div>
        </nav>
    );
}
