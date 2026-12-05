"use client";

import { use } from "react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import { useTranslations } from "next-intl";
import { Navbar, type NavbarGame } from "@/components/navbar";
import { Breadcrumb } from "@/components/breadcrumb";
import { SectionTabs } from "@/components/section-tabs";
import { ScenarioList } from "@/components/scenario/ScenarioList";
import { getGameTheme } from "@/config/gameThemes";
import { useGameTheme } from "@/hooks/use-game-theme";
import { API_URL } from "@/lib/api";

const API = API_URL;

export default function ScenarioListPage({ params }: { params: Promise<{ gameId: string }> }) {
    const { gameId } = use(params);
    const router = useRouter();
    const [game, setGame] = useState<NavbarGame | null>(null);
    const tb = useTranslations("breadcrumb");

    useEffect(() => {
        axios
            .get(`${API}/games/${gameId}`, { withCredentials: true })
            .then((res) => {
                if (res.data.success && res.data.game) setGame(res.data.game);
            })
            .catch((err) => {
                if (axios.isAxiosError(err) && err.response?.status === 401) {
                    router.push("/login");
                }
            });
    }, [gameId, router]);

    // Thème visuel propre au système de jeu (posé sur <html> le temps de la consultation)
    useGameTheme(getGameTheme(game?.characterSheet));

    return (
        <div className="flex flex-col min-h-svh bg-muted">
            <Navbar game={game ?? undefined} />
            <Breadcrumb
                items={[
                    { label: tb("myGames"), href: "/user" },
                    { label: game?.name, href: `/game/${gameId}` },
                    { label: tb("scenarios") },
                ]}
            />
            {/* Liste réservée au MJ (le serveur refuse les joueurs) */}
            <SectionTabs gameId={gameId} current="scenarios" isMJ />
            <main className="flex-1 py-4">
                <ScenarioList gameId={gameId} />
            </main>
        </div>
    );
}
