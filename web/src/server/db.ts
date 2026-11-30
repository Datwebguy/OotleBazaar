import postgres from "postgres";
import { readFileSync } from "node:fs";
import path from "node:path";

const url = process.env.DATABASE_URL || "postgres://bazaar:bazaar@127.0.0.1:5432/bazaar";

const g = globalThis as unknown as { __sql?: ReturnType<typeof postgres>; __migrated?: Promise<void> };
export const sql = g.__sql ?? (g.__sql = postgres(url, { max: 5, onnotice: () => {} }));

export function ensureSchema(): Promise<void> {
  if (!g.__migrated) {
    const file = path.join(process.cwd(), "src/server/schema.sql");
    g.__migrated = sql.unsafe(readFileSync(file, "utf8")).then(
      () => undefined,
      (e) => {
        g.__migrated = undefined; // retry on the next request instead of caching the failure
        throw e;
      },
    );
  }
  return g.__migrated;
}
