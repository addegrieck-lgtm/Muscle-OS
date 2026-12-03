import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Notice, PageHeader } from "@/components/ui";
import { getDb } from "@/lib/core/db";
import { AppError, getPublicDocument } from "@/lib/core/services";

export const metadata: Metadata = { title: "Analyse publiée" };
export const dynamic = "force-dynamic";

export default async function PublicationPage({ params }: { params: Promise<{ id: string }> }) {
  const db = await getDb();
  if (!db) notFound();
  let d: { title: string; content: string; source_url: string | null; published_at: string; version: number; workspace_name: string; workspace_kind: string };
  try {
    d = (await getPublicDocument(db, (await params).id)) as typeof d;
  } catch (e) {
    if (e instanceof AppError) notFound();
    throw e;
  }
  return (
    <>
      <p className="mb-3 text-xs text-faint"><Link href="/publications" className="hover:text-muted">Analyses publiées</Link></p>
      <PageHeader kicker={d.workspace_kind === "institution" ? d.workspace_name : "Auteur individuel"} title={d.title}>
        Publié le {new Date(d.published_at).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })} · version {d.version}
        {d.source_url && <> · <a href={d.source_url} target="_blank" rel="noreferrer" className="text-accent hover:underline">source citée</a></>}
      </PageHeader>
      <article className="max-w-3xl whitespace-pre-wrap rounded-xl border border-line bg-night-850 p-6 text-[15px] leading-relaxed text-muted">{d.content}</article>
      <div className="mt-6 max-w-3xl"><Notice>Contenu publié par son auteur, non vérifié par la plateforme.</Notice></div>
    </>
  );
}
