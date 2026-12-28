// Tâches du serveur, lancées une fois à son démarrage (voir le guide « instrumentation » de Next.js).
export async function register() {
  // Seulement sur le site en ligne : un serveur de développement ne doit pas facturer tout seul les vrais clients.
  if (process.env.NEXT_RUNTIME === "nodejs") {
    if (process.env.NODE_ENV !== "production" || process.env.NEXT_PHASE === "phase-production-build" || !process.env.TURSO_DATABASE_URL) return;
    const { maybeBill } = await import("./lib/billing");
    // Factures mensuelles des abonnements : au démarrage, puis toutes les heures. Sans attendre : le site répond tout de suite.
    void maybeBill();
    setInterval(() => void maybeBill(), 3600_000).unref();
  }
}
