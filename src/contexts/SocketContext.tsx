"use client";

import { createContext, useContext, useEffect, useRef, useState, useCallback, type ReactNode } from "react";
import { io, type Socket } from "socket.io-client";
import { SOCKET_URL } from "@/lib/api";
import type { TarotDrawData, TarotGrant, TarotState } from "@/config/tarot";

export type ChatMessage = {
    _id: string;
    gameId: string;
    userId: string;
    username: string;
    type: "text" | "dice-roll" | "tarot";
    content?: string;
    diceRoll?: {
        diceType: string;
        quantity: number;
        results: number[];
        total: number;
        /** Dés réels : résultats saisis à la main. */
        real?: boolean;
        /** Nom du MJ quand il a saisi le lancer pour un joueur. */
        enteredByUsername?: string;
    };
    tarot?: TarotDrawData;
    /** Message privé : seuls l'auteur et ce destinataire le voient. */
    recipientId?: string;
    recipientUsername?: string;
    createdAt: string;
};

export type MessageDeletedData = {
    gameId: string;
    messageId: string;
};

export type RealRoll = {
    diceType: string;
    results: number[];
    /** Joueur pour qui le MJ saisit (absent = soi-même). */
    rollerId?: string;
    recipientId?: string;
};

export type RealRollReply = { ok: true } | { ok: false; code: string };

// Sans réponse passé ce délai, on ne sait pas si le lancer est enregistré.
const REAL_ROLL_TIMEOUT_MS = 8000;

export type DiceRollStartData = {
    messageId: string;
    gameId: string;
    userId: string;
    username: string;
    diceType: string;
    quantity: number;
    results: number[];
    total: number;
};

// ── Scène média (diffusion MJ → joueurs) ─────────────────────────────────

export type StageMediaKind = "audio" | "image" | "video" | "model3d";

export type StageMedia = {
    kind: StageMediaKind;
    url: string;
    title: string;
};

export type StageState = {
    gameId: string;
    media: StageMedia | null;
    playback: {
        playing: boolean;
        positionSec: number;
        updatedAtServerMs: number;
    };
};

export type StageControlAction = "play" | "pause" | "seek";

export type StageControl = {
    gameId: string;
    action: StageControlAction;
    positionSec: number;
    playing: boolean;
    serverTimeMs: number;
};

type SocketContextValue = {
    socket: Socket | null;
    connected: boolean;
    joinGame: (gameId: string) => void;
    leaveGame: (gameId: string) => void;
    /** recipientId : destinataire d'un message privé (absent = public). */
    sendMessage: (gameId: string, content: string, recipientId?: string) => void;
    rollDice: (gameId: string, diceType: string, quantity: number, recipientId?: string) => void;
    deleteMessage: (gameId: string, messageId: string) => void;
    /** Enregistre un lancer de dés réels ; la promesse porte la réponse du serveur. */
    submitRealRoll: (gameId: string, roll: RealRoll) => Promise<RealRollReply>;
    completeDiceRoll: (gameId: string, messageId: string) => void;
    setStage: (gameId: string, media: { kind: StageMediaKind; url: string; title: string }) => void;
    clearStage: (gameId: string) => void;
    controlStage: (gameId: string, action: StageControlAction, positionSec: number) => void;
    requestTarot: (gameId: string) => void;
    grantTarot: (gameId: string, grant: TarotGrant) => void;
    drawTarot: (gameId: string) => void;
    resetTarot: (gameId: string) => void;
    onChatMessage: (cb: (msg: ChatMessage) => void) => () => void;
    onDiceRollStart: (cb: (data: DiceRollStartData) => void) => () => void;
    onDiceRollResult: (cb: (msg: ChatMessage) => void) => () => void;
    onMessageDeleted: (cb: (data: MessageDeletedData) => void) => () => void;
    onStageUpdate: (cb: (state: StageState) => void) => () => void;
    onStageControl: (cb: (control: StageControl) => void) => () => void;
    onTarotState: (cb: (state: TarotState) => void) => () => void;
};

const SocketContext = createContext<SocketContextValue | null>(null);

export function SocketProvider({ children }: { children: ReactNode }) {
    const socketRef = useRef<Socket | null>(null);
    const [connected, setConnected] = useState(false);

    useEffect(() => {
        // SOCKET_URL vide => même origine (cas production derrière le reverse proxy)
        const socket = io(SOCKET_URL || undefined, {
            withCredentials: true,
            autoConnect: true,
        });

        socket.on("connect", () => setConnected(true));
        socket.on("disconnect", () => setConnected(false));

        socketRef.current = socket;

        return () => {
            socket.disconnect();
            socketRef.current = null;
        };
    }, []);

    const joinGame = useCallback((gameId: string) => {
        socketRef.current?.emit("join-game", gameId);
    }, []);

    const leaveGame = useCallback((gameId: string) => {
        socketRef.current?.emit("leave-game", gameId);
    }, []);

    const sendMessage = useCallback((gameId: string, content: string, recipientId?: string) => {
        socketRef.current?.emit("chat-message", { gameId, content, recipientId });
    }, []);

    const rollDice = useCallback((gameId: string, diceType: string, quantity: number, recipientId?: string) => {
        socketRef.current?.emit("dice-roll", { gameId, diceType, quantity, recipientId });
    }, []);

    const submitRealRoll = useCallback(async (gameId: string, roll: RealRoll): Promise<RealRollReply> => {
        const socket = socketRef.current;
        if (!socket?.connected) return { ok: false, code: "disconnected" };
        try {
            return await socket.timeout(REAL_ROLL_TIMEOUT_MS).emitWithAck("dice-roll-real", { gameId, ...roll });
        } catch {
            return { ok: false, code: "timeout" };
        }
    }, []);

    const deleteMessage = useCallback((gameId: string, messageId: string) => {
        socketRef.current?.emit("message:delete", { gameId, messageId });
    }, []);

    const completeDiceRoll = useCallback((gameId: string, messageId: string) => {
        socketRef.current?.emit("dice-roll-complete", { gameId, messageId });
    }, []);

    const setStage = useCallback(
        (gameId: string, media: { kind: StageMediaKind; url: string; title: string }) => {
            socketRef.current?.emit("stage:set", { gameId, ...media });
        },
        []
    );

    const clearStage = useCallback((gameId: string) => {
        socketRef.current?.emit("stage:clear", { gameId });
    }, []);

    const controlStage = useCallback(
        (gameId: string, action: StageControlAction, positionSec: number) => {
            socketRef.current?.emit("stage:control", { gameId, action, positionSec });
        },
        []
    );

    const requestTarot = useCallback((gameId: string) => {
        socketRef.current?.emit("tarot:get", { gameId });
    }, []);

    const grantTarot = useCallback((gameId: string, grant: TarotGrant) => {
        socketRef.current?.emit("tarot:grant", { gameId, ...grant });
    }, []);

    const drawTarot = useCallback((gameId: string) => {
        socketRef.current?.emit("tarot:draw", { gameId });
    }, []);

    const resetTarot = useCallback((gameId: string) => {
        socketRef.current?.emit("tarot:reset", { gameId });
    }, []);

    const onChatMessage = useCallback((cb: (msg: ChatMessage) => void) => {
        const socket = socketRef.current;
        if (!socket) return () => {};
        socket.on("chat-message", cb);
        return () => { socket.off("chat-message", cb); };
    }, []);

    const onDiceRollStart = useCallback((cb: (data: DiceRollStartData) => void) => {
        const socket = socketRef.current;
        if (!socket) return () => {};
        socket.on("dice-roll-start", cb);
        return () => { socket.off("dice-roll-start", cb); };
    }, []);

    const onDiceRollResult = useCallback((cb: (msg: ChatMessage) => void) => {
        const socket = socketRef.current;
        if (!socket) return () => {};
        socket.on("dice-roll-result", cb);
        return () => { socket.off("dice-roll-result", cb); };
    }, []);

    const onMessageDeleted = useCallback((cb: (data: MessageDeletedData) => void) => {
        const socket = socketRef.current;
        if (!socket) return () => {};
        socket.on("message:deleted", cb);
        return () => { socket.off("message:deleted", cb); };
    }, []);

    const onStageUpdate = useCallback((cb: (state: StageState) => void) => {
        const socket = socketRef.current;
        if (!socket) return () => {};
        socket.on("stage:update", cb);
        return () => { socket.off("stage:update", cb); };
    }, []);

    const onStageControl = useCallback((cb: (control: StageControl) => void) => {
        const socket = socketRef.current;
        if (!socket) return () => {};
        socket.on("stage:control", cb);
        return () => { socket.off("stage:control", cb); };
    }, []);

    const onTarotState = useCallback((cb: (state: TarotState) => void) => {
        const socket = socketRef.current;
        if (!socket) return () => {};
        socket.on("tarot:state", cb);
        return () => { socket.off("tarot:state", cb); };
    }, []);

    return (
        <SocketContext.Provider value={{
            socket: socketRef.current,
            connected,
            joinGame,
            leaveGame,
            sendMessage,
            rollDice,
            deleteMessage,
            submitRealRoll,
            completeDiceRoll,
            setStage,
            clearStage,
            controlStage,
            requestTarot,
            grantTarot,
            drawTarot,
            resetTarot,
            onChatMessage,
            onDiceRollStart,
            onDiceRollResult,
            onMessageDeleted,
            onStageUpdate,
            onStageControl,
            onTarotState,
        }}>
            {children}
        </SocketContext.Provider>
    );
}

export function useSocket() {
    const ctx = useContext(SocketContext);
    if (!ctx) throw new Error("useSocket must be used within a SocketProvider");
    return ctx;
}
