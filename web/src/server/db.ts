import postgres from "postgres";
import { SCHEMA_SQL } from "./schemaSql";

const url = process.env.DATABASE_URL || "postgres://bazaar:bazaar@127.0.0.1:5432/bazaar";

const g = globalThis as unknown as { __sql?: ReturnType<typeof postgres>; __migrated?: Promise<void> };
export const sql = g.__sql ?? (g.__sql = postgres(url, { max: process.env.VERCEL ? 1 : 5, onnotice: () => {}, prepare: false }));

export function ensureSchema(): Promise<void> {
  if (!g.__migrated) {
    g.__migrated = sql.unsafe(SCHEMA_SQL).then(
      () => undefined,
      (e) => {
        g.__migrated = undefined; // retry on the next request instead of caching the failure
        throw e;
      },
    );
  }
  return g.__migrated;
}
