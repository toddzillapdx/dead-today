// Dead Today — Favorites page (saved shows + shared lists).
// Everything here is client-side: favorites live in this browser, and a shared
// list is read from the ?s= query string.

import { LightningBolt } from "@/components/LightningBolt";
import { FavoritesPage } from "@/components/FavoritesPage";

export default function FavoritesRoute() {
  return (
    <main className="min-h-screen bg-dt-black text-dt-bone px-6 py-10 max-w-3xl mx-auto pb-32">
      <header className="flex items-center gap-3 mb-dt-6">
        <LightningBolt variant="standalone" fill="#C8102E" size={28} />
        <h1 className="font-display font-bold text-5xl tracking-[0.02em] uppercase">
          Dead Today
        </h1>
      </header>

      <FavoritesPage />
    </main>
  );
}
