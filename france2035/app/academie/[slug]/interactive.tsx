"use client";

import { useState, type ReactNode } from "react";
import { LEVEL_NAMES, type QuizQuestion } from "@/lib/data/academy";

export function Levels({ levels }: { levels: { level: number; title: string; content: ReactNode }[] }) {
  const [active, setActive] = useState(1);
  const current = levels.find((l) => l.level === active)!;
  return (
    <div className="rounded-xl border border-line bg-night-850">
      <div role="tablist" aria-label="Niveaux" className="flex overflow-x-auto border-b border-line">
        {levels.map((l) => (
          <button key={l.level} role="tab" type="button" aria-selected={active === l.level} onClick={() => setActive(l.level)} className={`shrink-0 border-b-2 px-4 py-3 text-left text-xs ${active === l.level ? "border-accent text-ink" : "border-transparent text-muted hover:text-ink"}`}>
            <span className="num block text-brass">Niveau {l.level}</span>
            {LEVEL_NAMES[l.level - 1]}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="max-w-3xl p-6 text-[15px] leading-relaxed text-muted">{current.content}</div>
    </div>
  );
}

export function Quiz({ questions }: { questions: QuizQuestion[] }) {
  const [answers, setAnswers] = useState<(number | null)[]>(questions.map(() => null));
  const score = answers.filter((a, i) => a === questions[i]!.answer).length;
  const done = answers.every((a) => a !== null);
  return (
    <div className="space-y-5">
      {questions.map((q, i) => (
        <fieldset key={q.question}>
          <legend className="mb-2 text-sm text-ink">{i + 1}. {q.question}</legend>
          <div className="space-y-1">
            {q.choices.map((c, j) => {
              const chosen = answers[i] === j;
              const answered = answers[i] !== null;
              const tone = answered && j === q.answer ? "border-good/50 text-[#53c556]" : chosen ? "border-critical/50 text-[#f07070]" : "border-line text-muted hover:text-ink";
              return (
                <button key={c} type="button" disabled={answered} onClick={() => setAnswers(answers.map((a, k) => (k === i ? j : a)))} className={`block w-full rounded-md border px-3 py-1.5 text-left text-sm ${tone}`}>
                  {answered && j === q.answer ? "✓ " : chosen ? "✗ " : ""}
                  {c}
                </button>
              );
            })}
          </div>
          {answers[i] !== null && <p className="mt-2 text-xs text-faint">{q.explanation}</p>}
        </fieldset>
      ))}
      {done && (
        <div className="flex items-center justify-between rounded-md border border-line px-3 py-2 text-sm">
          <span className="text-ink">Score : {score} / {questions.length}</span>
          <button type="button" onClick={() => setAnswers(questions.map(() => null))} className="text-xs text-accent hover:underline">Recommencer</button>
        </div>
      )}
    </div>
  );
}
