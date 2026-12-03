import { notFound } from "next/navigation";
import { RichText } from "@/components/rich-text";
import { Card, PageHeader } from "@/components/ui";
import { LESSONS, getLesson } from "@/lib/data/academy";
import { Levels, Quiz } from "./interactive";

export function generateStaticParams() {
  return LESSONS.map((l) => ({ slug: l.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return { title: getLesson(slug)?.title ?? "Cours" };
}

export default async function LessonPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const l = getLesson(slug);
  if (!l) notFound();
  return (
    <>
      <PageHeader kicker="Académie — cours" title={l.title}>{l.summary}</PageHeader>
      <Levels levels={l.levels.map((lv) => ({ level: lv.level, title: lv.title, content: lv.paragraphs.map((p, i) => <p key={i} className="mb-3 last:mb-0"><RichText text={p} /></p>) }))} />
      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card title="Fiche de révision">
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted">
            {l.revision.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </Card>
        <Card title="Quiz" subtitle="Vérifiez votre compréhension">
          <Quiz questions={l.quiz} />
        </Card>
        <Card title="Débat contradictoire" subtitle={`Motion : « ${l.debate.motion} »`}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <p className="mb-2 text-xs uppercase tracking-wide text-faint">Arguments pour</p>
              <ul className="list-disc space-y-1 pl-5 text-sm text-muted">{l.debate.for.map((x) => <li key={x}>{x}</li>)}</ul>
            </div>
            <div>
              <p className="mb-2 text-xs uppercase tracking-wide text-faint">Arguments contre</p>
              <ul className="list-disc space-y-1 pl-5 text-sm text-muted">{l.debate.against.map((x) => <li key={x}>{x}</li>)}</ul>
            </div>
          </div>
        </Card>
        <Card title="Entraînement oral" subtitle="Exercices à préparer à voix haute">
          <ol className="list-decimal space-y-1.5 pl-5 text-sm text-muted">{l.oral.map((x) => <li key={x}>{x}</li>)}</ol>
        </Card>
      </div>
    </>
  );
}
