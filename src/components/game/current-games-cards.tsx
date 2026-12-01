"use client"

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import axios, { AxiosError } from "axios";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getGameTheme } from "@/config/gameThemes";
import { API_URL, toLoadError, type LoadError } from "@/lib/api";

type Game = {
    _id: string;
    name: string;
    description: string;
    characterSheet: string;
    thumbnail: string;
    inviteCode: string;
    createdBy: { username: string };
};

export function CurrentGamesCards() {
    const [games, setGames] = useState<Game[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState<LoadError | null>(null);
    const [attempt, setAttempt] = useState(0);
    const router = useRouter();
    const t = useTranslations("game.list");
    const tErrors = useTranslations("common.errors");

    useEffect(() => {
        const fetchGames = async () => {
            try {
                const { data } = await axios.get(`${API_URL}/games/`, {
                    withCredentials: true,
                });
                if (data.success) {
                    setGames(data.games);
                }
            } catch (error) {
                if ((error as AxiosError).response?.status === 401) {
                    router.push("/login");
                } else {
                    console.error("Erreur lors du chargement des parties:", error);
                    setLoadError(toLoadError(error));
                }
            } finally {
                setLoading(false);
            }
        };
        fetchGames();
    }, [router, attempt]);

    const retry = () => {
        setLoadError(null);
        setLoading(true);
        setAttempt((a) => a + 1);
    };

    if (loading) {
        return <p className="text-muted-foreground text-sm">{t("loading")}</p>;
    }

    if (loadError) {
        return (
            <div className="flex items-center gap-3">
                <p className="text-sm text-destructive">{tErrors(loadError)}</p>
                <Button size="sm" variant="outline" onClick={retry}>
                    {tErrors("retry")}
                </Button>
            </div>
        );
    }

    if (games.length === 0) {
        return <p className="text-muted-foreground text-sm">{t("empty")}</p>;
    }

    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 w-full">
            {games.map((game) => (
                <Card
                    key={game._id}
                    data-game-theme={getGameTheme(game.characterSheet) ?? undefined}
                    onClick={() => router.push(`/game/${game._id}`)}
                    className="overflow-hidden border hover:shadow-md transition-shadow cursor-pointer"
                >
                    <div className="relative h-32 bg-muted flex items-center justify-center">
                        {game.thumbnail ? (
                            // Vignette fournie par l'utilisateur (URL arbitraire) :
                            // non optimisée pour éviter d'autoriser des hôtes inconnus.
                            <Image
                                src={game.thumbnail}
                                alt={game.name}
                                fill
                                unoptimized
                                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                                className="object-cover"
                            />
                        ) : (
                            <span className="text-4xl">🎲</span>
                        )}
                    </div>
                    <CardContent className="p-4 space-y-1">
                        <h3 className="font-semibold truncate">{game.name}</h3>
                        {game.description && (
                            <p className="text-sm text-muted-foreground line-clamp-2">{game.description}</p>
                        )}
                        <p className="text-xs text-muted-foreground">{t("gmLabel")} {game.createdBy?.username}</p>
                        <p className="text-xs font-mono text-muted-foreground">{t("codeLabel")} {game.inviteCode}</p>
                    </CardContent>
                </Card>
            ))}
        </div>
    );
}
