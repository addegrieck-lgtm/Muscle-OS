/** Adaptateur de test : implémente l'interface Db (sous-ensemble D1) avec node:sqlite. */
import { DatabaseSync } from "node:sqlite";
import type { Db, DbStatement } from "@/lib/core/db";

class Stmt implements DbStatement {
  constructor(private db: DatabaseSync, private sql: string, private values: unknown[] = []) {}
  bind(...values: unknown[]): DbStatement {
    return new Stmt(this.db, this.sql, values);
  }
  private p() {
    return this.db.prepare(this.sql);
  }
  private v() {
    return this.values.map((x) => (x === undefined ? null : typeof x === "boolean" ? (x ? 1 : 0) : x)) as never[];
  }
  async first<T>(): Promise<T | null> {
    return ((this.p().get(...this.v()) as T) ?? null);
  }
  async all<T>(): Promise<{ results: T[] }> {
    return { results: this.p().all(...this.v()) as T[] };
  }
  async run() {
    const r = this.p().run(...this.v());
    return { meta: { changes: Number(r.changes) } };
  }
}

export function sqliteDb(): Db & { raw: DatabaseSync } {
  const raw = new DatabaseSync(":memory:");
  raw.exec("PRAGMA foreign_keys = ON");
  return {
    raw,
    prepare: (sql) => new Stmt(raw, sql),
    async batch(stmts) {
      raw.exec("BEGIN");
      try {
        const out = [];
        for (const s of stmts) out.push(await s.run());
        raw.exec("COMMIT");
        return out;
      } catch (e) {
        raw.exec("ROLLBACK");
        throw e;
      }
    },
  };
}
