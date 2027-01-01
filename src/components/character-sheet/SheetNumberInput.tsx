"use client";

import { useRef, useState, type ComponentProps } from "react";

type Props = Omit<ComponentProps<"input">, "type" | "value" | "onChange" | "onFocus" | "onBlur" | "onMouseDown" | "onClick"> & {
    value: number;
    onValueChange: (value: number) => void;
};

/**
 * Champ numérique des fiches. Le texte saisi est gardé tel quel pendant la
 * frappe : le champ peut donc être vidé (Number("") vaut 0, ce qui réaffichait
 * un 0 impossible à effacer). Laissé vide, il revient à 0 en perdant le focus.
 */
export function SheetNumberInput({ value, onValueChange, ...props }: Props) {
    const [draft, setDraft] = useState<string | null>(null);
    const focusingClickRef = useRef(false);

    return (
        <input
            inputMode="numeric"
            {...props}
            type="number"
            // Toujours une chaîne : React ne réécrirait pas « 05 » en 5,
            // qu'il juge égaux.
            value={draft ?? String(value)}
            // Le contenu est sélectionné à la prise de focus : taper un chiffre le
            // remplace. À la souris, on attend le clic : Safari annule une
            // sélection faite avant le relâchement du bouton. Les clics suivants
            // placent le curseur. ownerDocument : la fiche peut être détachée.
            onMouseDown={(e) => {
                focusingClickRef.current = e.currentTarget.ownerDocument.activeElement !== e.currentTarget;
            }}
            onFocus={(e) => {
                if (!focusingClickRef.current) e.currentTarget.select();
            }}
            onClick={(e) => {
                if (focusingClickRef.current) e.currentTarget.select();
                focusingClickRef.current = false;
            }}
            onChange={(e) => {
                const text = e.target.value;
                setDraft(text);
                if (text !== "") onValueChange(Number(text));
            }}
            onBlur={() => {
                if (draft === "") onValueChange(0);
                setDraft(null);
            }}
        />
    );
}
