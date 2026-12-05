import mongoose from "mongoose";

// Connexion MongoDB pour les scripts console. Le logger reste discret (warn)
// pour ne pas noyer la sortie destinée à l'humain.
export async function connect() {
    process.env.LOG_LEVEL ??= "warn";
    await import("../utils/loadEnvironment.mjs");
    // Pas de création d'index automatique : la migration s'en charge
    // explicitement, et ne doit pas être devancée.
    await mongoose.connect(process.env.MONGODB_URI, { autoIndex: false });
}

export async function disconnect() {
    await mongoose.disconnect();
}
