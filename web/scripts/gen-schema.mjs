// Regenerates src/server/schemaSql.ts from schema.sql (embedded so serverless bundles include it).
import { readFileSync, writeFileSync } from "node:fs";
const sql = readFileSync(new URL("../src/server/schema.sql", import.meta.url), "utf8");
writeFileSync(new URL("../src/server/schemaSql.ts", import.meta.url), `// Generated from schema.sql (embedded so serverless bundles include it).\nexport const SCHEMA_SQL = ${JSON.stringify(sql)};\n`);
