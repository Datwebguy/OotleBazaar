# Ootle Bazaar web application

The marketplace interface, REST API and MCP endpoint. See the [project README](../README.md) for what Ootle Bazaar is and how to use it.

```bash
pnpm install
export DATABASE_URL=postgres://bazaar:bazaar@127.0.0.1:5432/bazaar
pnpm build && pnpm start        # http://localhost:3000
npx vitest run                  # unit and integration tests (uses the bazaar_test database)
```
