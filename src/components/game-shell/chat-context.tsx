"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import axios from "axios";
import { useSocket, type ChatMessage } from "@/contexts/SocketContext";
import { API_URL } from "@/lib/api";

const PAGE_SIZE = 50;

type GameChatValue = {
    messages: ChatMessage[];
    hasMore: boolean;
    /** Charge les messages plus anciens que le premier affiché. */
    loadMore: () => void;
};

const GameChatContext = createContext<GameChatValue | null>(null);

/**
 * Fil de discussion de la partie, tenu par la coquille : l'historique est
 * chargé une fois et les messages continuent d'arriver pendant qu'on lit les
 * règles ou le lore. Revenir au plateau affiche le fil tel quel, sans le
 * recharger. Il est rechargé à chaque (re)connexion du socket, pour rattraper
 * ce qui a été dit pendant une coupure.
 */
export function GameChatProvider({ gameId, children }: { gameId: string; children: ReactNode }) {
    const { connected, onChatMessage, onDiceRollResult, onMessageDeleted } = useSocket();
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [hasMore, setHasMore] = useState(false);
    const loadingRef = useRef(false);

    const loadMessages = useCallback(
        async (before?: string) => {
            if (loadingRef.current) return;
            loadingRef.current = true;
            try {
                const params = new URLSearchParams({ limit: String(PAGE_SIZE) });
                if (before) params.set("before", before);
                const res = await axios.get(`${API_URL}/games/${gameId}/messages?${params}`);
                if (res.data.success) {
                    const fetched: ChatMessage[] = res.data.messages;
                    setMessages((prev) => (before ? [...fetched, ...prev] : fetched));
                    setHasMore(fetched.length >= PAGE_SIZE);
                }
            } catch (err) {
                console.error("Erreur chargement des messages :", err);
            } finally {
                loadingRef.current = false;
            }
        },
        [gameId]
    );

    useEffect(() => {
        if (connected) void loadMessages();
    }, [connected, loadMessages]);

    useEffect(() => {
        if (!connected) return;
        // Texte : affiché tout de suite.
        const offMessage = onChatMessage((msg) => {
            if (msg.gameId === gameId) setMessages((prev) => [...prev, msg]);
        });
        // Jet de dés : arrive à la fin de l'animation chez le lanceur.
        const offDice = onDiceRollResult((msg) => {
            if (msg.gameId === gameId) setMessages((prev) => [...prev, msg]);
        });
        // Message supprimé par le MJ : retiré de tous les fils.
        const offDeleted = onMessageDeleted(({ gameId: id, messageId }) => {
            if (id === gameId) setMessages((prev) => prev.filter((m) => m._id !== messageId));
        });
        return () => {
            offMessage();
            offDice();
            offDeleted();
        };
    }, [connected, gameId, onChatMessage, onDiceRollResult, onMessageDeleted]);

    const loadMore = useCallback(() => {
        if (messages.length > 0) void loadMessages(messages[0].createdAt);
    }, [messages, loadMessages]);

    return <GameChatContext.Provider value={{ messages, hasMore, loadMore }}>{children}</GameChatContext.Provider>;
}

export function useGameChat() {
    const ctx = useContext(GameChatContext);
    if (!ctx) throw new Error("useGameChat doit être utilisé dans GameChatProvider (coquille de partie)");
    return ctx;
}
