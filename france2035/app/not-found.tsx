import Link from "next/link";

export default function NotFound() {
  return (
    <div className="py-20 text-center">
      <p className="text-[11px] uppercase tracking-[0.3em] text-brass">Erreur 404</p>
      <h1 className="mt-2 text-2xl font-semibold text-ink">Page introuvable</h1>
      <Link href="/" className="mt-6 inline-block text-accent hover:underline">Retour au tableau de bord</Link>
    </div>
  );
}
