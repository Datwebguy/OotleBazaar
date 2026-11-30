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
- **App:** service publishing and versioning, discovery, hiring with deterministic agreement hashes, delivery evidence hashes, review, settlement, completion records, provider history, notifications, REST API, OpenAPI, MCP endpoint, agent keys with spending limits. 66 automated tests, an HTTP smoke test and a browser journey.
- **Live network path:** wallet requests for Sapient (fund, deliver, revise, approve, claim, refund), and a server that records a state change only after the Esmeralda indexer confirms a committed transaction carrying this agreement's hash. For deliveries the chain must also carry the hash the server computed from the uploaded files.
- **Sign-in:** with a Tari wallet (a signed, single-use, expiring challenge verified against the key in the wallet address). No passwords, no demo accounts, and no sample listings: the marketplace shows only real providers' listings.

## Honest status

<!-- Fill in at submission time. Keep only what is true. -->
- Esmeralda deployment: <published template address and transaction ids, or "not published; the contract is tested on the engine only">
- **Practice mode** needs no wallet or sign-up: each visitor gets a private buyer and provider and their own clock, on a TypeScript copy of the contract (no real funds, transaction ids start with `sim:`). It starts empty and is labelled everywhere. Real orders need the contract published on Esmeralda.
- Wallet sign-in and checkout have been exercised with a stand-in signer and a fake wallet only, not a real Sapient wallet. The sign-in signature check was cross-checked against the reference dApp's own verifier in a browser.
- A hash of delivered work shows the file was not changed afterwards. It does not prove the work is good.

## Built with

Tari Ootle template library 0.42.1, test tooling 0.57.0, Next.js, PostgreSQL. Developed with AI coding assistance; the Git history shows the human author.
