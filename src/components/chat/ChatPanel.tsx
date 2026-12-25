"use client";

import { useState } from "react";
import { useSocket } from "@/contexts/SocketContext";
import { useGameChat } from "@/components/game-shell/chat-context";
import { type DiceType } from "@/config/diceConfig";
import { MessageList } from "./MessageList";
import { ChatInput } from "./ChatInput";
import { DiceBar } from "./DiceBar";
import { RealDiceDialog } from "./RealDiceDialog";
import { RecipientSelect } from "./RecipientSelect";
import { useGameSkin } from "@/themes/game-skin-context";

type Props = {
    gameId: string;
    currentUserId: string;
    /** userId du MJ : ses messages peuvent être rendus comme de la narration. */
    gmUserId?: string;
    /** Membres de la partie (MJ compris), destinataires possibles d'un message privé. */
    members: { _id: string; username: string }[];
};

export function ChatPanel({ gameId, currentUserId, gmUserId, members }: Props) {
    const { connected, sendMessage, rollDice, deleteMessage } = useSocket();
    // Destinataire des messages et jets : undefined = tout le monde.
    const [recipientId, setRecipientId] = useState<string>();
    const isMJ = !!gmUserId && gmUserId === currentUserId;
    const skin = useGameSkin();
    const SkinDiceBar = skin.DiceBar ?? DiceBar;
    const SkinChatInput = skin.ChatInput ?? ChatInput;
    const SkinRecipientSelect = skin.RecipientSelect ?? RecipientSelect;

    const recipients = members
        .filter((m) => m._id !== currentUserId)
        .map((m) => ({ ...m, isGm: m._id === gmUserId }));

    // Historique et messages en direct : tenus par la coquille de partie,
    // qui garde le fil pendant qu'on consulte une autre page.
    const { messages, hasMore, loadMore } = useGameChat();

    const handleSend = (content: string) => {
        sendMessage(gameId, content, recipientId);
    };

    const handleRoll = (diceType: DiceType, quantity: number) => {
        rollDice(gameId, diceType, quantity, recipientId);
    };

    const handleDelete = (messageId: string) => {
        deleteMessage(gameId, messageId);
    };

    return (
        <div className="h-full flex flex-col">
            <MessageList
                messages={messages}
                currentUserId={currentUserId}
                gmUserId={gmUserId}
                onDelete={isMJ ? handleDelete : undefined}
                onLoadMore={loadMore}
                hasMore={hasMore}
            />
            {recipients.length > 0 && (
                <SkinRecipientSelect
                    members={recipients}
                    value={recipientId}
                    onChange={setRecipientId}
                    disabled={!connected}
                />
            )}
            <RealDiceDialog
                gameId={gameId}
                players={isMJ ? recipients : []}
                recipientId={recipientId}
                connected={connected}
            />
            <SkinDiceBar onRoll={handleRoll} disabled={!connected} />
            <SkinChatInput onSend={handleSend} disabled={!connected} />
        </div>
    );
}
