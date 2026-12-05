"use client";

import { use } from "react";
import { ScenarioWorkspace } from "@/components/scenario/ScenarioWorkspace";

// Navbar, fil d'Ariane, onglets et thème : coquille de partie (../../layout.tsx).
export default function ScenarioPage({
    params,
}: {
    params: Promise<{ gameId: string; scenarioId: string }>;
}) {
    const { gameId, scenarioId } = use(params);
    return <ScenarioWorkspace gameId={gameId} scenarioId={scenarioId} />;
}
