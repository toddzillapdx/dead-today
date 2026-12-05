// Dead Today — Home page (Today tab)
// Static shell. TodayPage resolves "today" in the visitor's browser and fetches
// that date's shows via /api/shows.

import { LightningBolt } from "@/components/LightningBolt";
import { TodayPage } from "@/components/TodayPage";

export default function Home() {
  return (
    <main className="min-h-screen bg-dt-black text-dt-bone px-6 py-10 max-w-3xl mx-auto">
      <header className="flex items-center gap-3 mb-dt-6">
        <LightningBolt variant="standalone" fill="#C8102E" size={28} />
        <h1 className="font-display font-bold text-5xl tracking-[0.02em] uppercase">
          Dead Today
        </h1>
      </header>

      <TodayPage />

      <footer className="text-dt-text-subtle text-xs border-t border-dt pt-dt-6 mt-dt-10">
        <p>
          Dead Today — on this day in Grateful Dead history. Browse concerts
          from the Internet Archive.
        </p>
      </footer>
    </main>
  );
}
