"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { Dices, Minus, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { DICE_CONFIGS, DICE_LIST, type DiceType } from "@/config/diceConfig";
import { useSocket } from "@/contexts/SocketContext";
import { parseDieValue } from "@/lib/real-dice";
import { cn } from "@/lib/utils";

type Props = {
    gameId: string;
    /** Joueurs pour qui le MJ peut saisir ; vide pour un joueur. */
    players: { _id: string; username: string }[];
    /** Destinataire choisi dans le chat (absent = public). */
    recipientId?: string;
    connected: boolean;
};

const ERROR_CODES = [
    "rate_limited",
    "not_member",
    "invalid_roll",
    "invalid_roller",
    "invalid_recipient",
    "disconnected",
    "timeout",
] as const;
type ErrorCode = (typeof ERROR_CODES)[number] | "server_error";

const toErrorCode = (code: string): ErrorCode =>
    ERROR_CODES.find((known) => known === code) ?? "server_error";

/** Bouton et fenêtre de saisie d'un lancer de dés réels, communs à tous les skins. */
export function RealDiceDialog({ gameId, players, recipientId, connected }: Props) {
    const t = useTranslations("chat.realDice");
    const { submitRealRoll } = useSocket();
    const id = useId();
    const triggerRef = useRef<HTMLButtonElement>(null);
    const firstValueRef = useRef<HTMLInputElement>(null);
    // Verrou immédiat : un double clic passe avant le rendu de `pending`.
    const sendingRef = useRef(false);

    // <body> où afficher la fenêtre : celui du chat, qui peut être détaché
    // dans sa propre fenêtre de navigateur. null = fermé.
    const [container, setContainer] = useState<HTMLElement | null>(null);
    const [rollerId, setRollerId] = useState("");
    const [diceType, setDiceType] = useState<DiceType>("d20");
    const [quantity, setQuantity] = useState(1);
    const [values, setValues] = useState<string[]>([]);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState<ErrorCode | null>(null);

    // Radix ne piège le focus que dans le document principal : dans une
    // fenêtre détachée, la saisie n'est donc pas modale.
    const detached = container !== null && container !== document.body;

    const { faces, maxQuantity } = DICE_CONFIGS[diceType];
    const raws = Array.from({ length: quantity }, (_, i) => values[i] ?? "");
    const parsed = raws.map((raw) => parseDieValue(raw, diceType, faces));
    const results = parsed.filter((v): v is number => v !== null);
    const complete = results.length === quantity;

    const handleOpenChange = (open: boolean) => {
        // Tant que le serveur n'a pas répondu, la fenêtre reste ouverte.
        if (open || sendingRef.current) return;
        setContainer(null);
        setError(null);
    };

    const handleDiceType = (type: DiceType) => {
        setDiceType(type);
        setQuantity((q) => Math.min(q, DICE_CONFIGS[type].maxQuantity));
    };

    const handleValue = (index: number, raw: string) => {
        setValues((prev) => {
            const next = Array.from({ length: Math.max(prev.length, index + 1) }, (_, i) => prev[i] ?? "");
            next[index] = raw;
            return next;
        });
    };

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        if (!complete || !connected || sendingRef.current) return;
        sendingRef.current = true;
        setPending(true);
        setError(null);
        const reply = await submitRealRoll(gameId, {
            diceType,
            results,
            ...(rollerId ? { rollerId } : { recipientId }),
        });
        sendingRef.current = false;
        setPending(false);
        if (!reply.ok) {
            setError(toErrorCode(reply.code));
            return;
        }
        setContainer(null);
        setValues([]);
        setQuantity(1);
        setRollerId("");
    };

    return (
        <>
            <div className="flex justify-end border-t px-2 py-1">
                <button
                    ref={triggerRef}
                    type="button"
                    onClick={(e) => setContainer(e.currentTarget.ownerDocument.body)}
                    disabled={!connected}
                    aria-haspopup="dialog"
                    className="flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-40"
                >
                    <Dices className="h-3.5 w-3.5" aria-hidden />
                    {t("open")}
                </button>
            </div>

            <Dialog open={container !== null} onOpenChange={handleOpenChange} modal={!detached}>
                <DialogContent
                    container={container}
                    className="max-h-[95vh] max-w-md overflow-y-auto"
                    onOpenAutoFocus={(e) => {
                        e.preventDefault();
                        firstValueRef.current?.focus();
                    }}
                    onCloseAutoFocus={(e) => {
                        e.preventDefault();
                        triggerRef.current?.focus();
                    }}
                >
                    <DialogHeader>
                        <DialogTitle>{t("title")}</DialogTitle>
                        <DialogDescription>{t("description")}</DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                        {players.length > 0 && (
                            <div className="flex items-center gap-2 text-sm">
                                <label htmlFor={`${id}-roller`}>{t("roller")}</label>
                                <select
                                    id={`${id}-roller`}
                                    value={rollerId}
                                    onChange={(e) => setRollerId(e.target.value)}
                                    disabled={pending}
                                    className="h-9 min-w-0 flex-1 rounded-md border bg-background px-2 text-foreground"
                                >
                                    <option value="">{t("me")}</option>
                                    {players.map((p) => (
                                        <option key={p._id} value={p._id}>{p.username}</option>
                                    ))}
                                </select>
                            </div>
                        )}
                        {rollerId && recipientId && (
                            <p className="text-xs text-muted-foreground">{t("publicNotice")}</p>
                        )}

                        <div role="group" aria-label={t("die")} className="flex flex-wrap gap-1">
                            {DICE_LIST.map((dice) => (
                                <button
                                    key={dice.type}
                                    type="button"
                                    onClick={() => handleDiceType(dice.type)}
                                    disabled={pending}
                                    aria-pressed={diceType === dice.type}
                                    className={cn(
                                        "min-w-11 flex-1 rounded-md border px-2 py-1.5 text-sm font-medium transition-colors",
                                        diceType === dice.type
                                            ? "border-primary bg-primary text-primary-foreground"
                                            : "hover:bg-muted"
                                    )}
                                >
                                    {dice.type}
                                </button>
                            ))}
                        </div>

                        {maxQuantity > 1 && (
                            <div role="group" aria-labelledby={`${id}-quantity`} className="flex items-center gap-2 text-sm">
                                <span id={`${id}-quantity`}>{t("quantity")}</span>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="icon"
                                    className="h-8 w-8"
                                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                                    disabled={pending || quantity <= 1}
                                    aria-label={t("less")}
                                >
                                    <Minus />
                                </Button>
                                <span className="w-6 text-center font-bold" aria-live="polite">{quantity}</span>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="icon"
                                    className="h-8 w-8"
                                    onClick={() => setQuantity((q) => Math.min(maxQuantity, q + 1))}
                                    disabled={pending || quantity >= maxQuantity}
                                    aria-label={t("more")}
                                >
                                    <Plus />
                                </Button>
                            </div>
                        )}

                        <div className="flex flex-col gap-1.5">
                            <div role="group" aria-label={t("results")} className="flex flex-wrap gap-2">
                                {raws.map((raw, i) => (
                                    <Input
                                        key={i}
                                        ref={i === 0 ? firstValueRef : undefined}
                                        value={raw}
                                        onChange={(e) => handleValue(i, e.target.value)}
                                        // readOnly et non disabled : garde le focus si l'envoi est refusé.
                                        readOnly={pending}
                                        inputMode="numeric"
                                        autoComplete="off"
                                        maxLength={3}
                                        aria-label={t("value", { index: i + 1 })}
                                        aria-invalid={raw.trim() !== "" && parsed[i] === null}
                                        aria-describedby={`${id}-hint`}
                                        className="w-16 text-center aria-[invalid=true]:border-destructive"
                                    />
                                ))}
                            </div>
                            <p id={`${id}-hint`} className="text-xs text-muted-foreground">
                                {diceType === "d100" ? t("hintD100") : t("hint", { faces })}
                            </p>
                        </div>

                        <p className="text-sm" aria-live="polite">
                            {t("total")}{" "}
                            <strong>{complete ? results.reduce((a, b) => a + b, 0) : "—"}</strong>
                        </p>

                        {error && <p role="alert" className="text-sm text-destructive">{t(`errors.${error}`)}</p>}

                        <DialogFooter className="gap-2 sm:space-x-0">
                            <Button type="button" variant="outline" onClick={() => handleOpenChange(false)} disabled={pending}>
                                {t("cancel")}
                            </Button>
                            <Button type="submit" disabled={!complete || !connected || pending}>
                                {pending ? t("saving") : t("save")}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}
