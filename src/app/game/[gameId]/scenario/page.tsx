"use client";

import { use } from "react";
import { ScenarioList } from "@/components/scenario/ScenarioList";

// Navbar, fil d'Ariane, onglets et thème : coquille de partie (../layout.tsx).
// Liste réservée au MJ (le serveur refuse les joueurs).
export default function ScenarioListPage({ params }: { params: Promise<{ gameId: string }> }) {
    const { gameId } = use(params);
    return (
        <main className="flex-1 overflow-y-auto py-4">
            <ScenarioList gameId={gameId} />
        </main>
    );
}
