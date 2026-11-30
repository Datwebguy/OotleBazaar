# Contest thread post (paste into the November contest thread, one post only)

**Ootle Bazaar: a service marketplace on Tari Ootle where the deal is written down before you pay**

**Code (MIT):** https://github.com/Datwebguy/OotleBazaar
**MVP app:** https://ootlebazaar.vercel.app
**Tari payment address:** 129YxZP5vNQ7KgchDf1gxVJWZoomCh9u68qLp3jJFaRHBdpW5MBiD7SNXU1g8HPEJt2m61ABPE2wNWQ68Nf3Snj2R25
**Announcement:** <link to the Bluesky, Reddit, Medium or YouTube post>

## What it is

A marketplace for services where every listing is a structured, versioned specification: what the buyer provides, what the provider returns, and the checklist used to accept the work. A job references the exact version agreed. Payment is held by a JobAgreement contract on Tari Ootle, and every order ends in a completion record that states the outcome plainly: approved, approved after one revision, paid after the review window, or refunded. A provider's history is only those recorded outcomes. People and AI agents read the same service information; agents use a scoped, limited MCP/REST interface and need their owner's approval for spending.

## What works today

- **Contract (Rust, Ootle template):** funded, delivered, revision requested, released, timeout settled, refunded. Deadline boundaries are exact and disjoint, one revision, access rules per party. 28 tests on the real Ootle engine, including every transition, unauthorized and duplicate calls, wrong amounts and the exact deadline epoch.
- **App:** service publishing and versioning, discovery, hiring with deterministic agreement hashes, delivery evidence hashes, review, settlement, completion records, provider history, notifications, REST API, OpenAPI, MCP endpoint, agent keys with spending limits. 51 automated tests plus a browser journey.
- **Live network path:** wallet requests for Sapient, and a server that records a settlement only after the Esmeralda indexer confirms a committed transaction carrying this agreement's hash.

## Honest status

<!-- Fill in at submission time. Keep only what is true. -->
- Esmeralda deployment: <published template address and transaction ids, or "not published; the contract is tested on the engine only">
- The public demo runs in **preview mode** (a TypeScript mirror of the contract, no real funds, transaction ids start with `sim:`). Every page says so.
- Wallet checkout has been exercised with a fake wallet only, not a real Sapient wallet.
- A hash of delivered work shows the file was not changed afterwards. It does not prove the work is good.

## Built with

Tari Ootle template library 0.42.1, test tooling 0.57.0, Next.js, PostgreSQL. Developed with AI coding assistance; the Git history shows the human author.
