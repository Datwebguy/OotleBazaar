# Contest Findings (verified 2026-11-30 12:52 UTC)

Sources read in full or in the relevant parts:
- November thread: https://community.tari.com/t/november-build-contest-thread-mvp/520 (59 submissions read as titles and flags; closest competitors read in detail)
- General rules and clarifications: https://community.tari.com/t/ootle-launch-date-and-launch-contest-rules/323
- Publishing guide: https://ootle.tari.com/guides/publishing-templates/

## Confirmed requirements

1. Publicly viewable code link (OSI-approved license required; MIT recommended by organisers).
2. A link to the MVP app.
3. A project description.
4. A Tari payment address.
5. A link to a public announcement on Bluesky, Reddit, Medium or YouTube (November requirement).
6. Post once in the November thread; edit that post for updates.
7. Cutoff: 00:00 UTC, 1 December 2026.
8. Entries must be new code as of the theme announcement (1 November). Borrowing from other submissions is allowed in November only if meaningfully innovated upon.
9. Organisers state that development with coding agents is fine and that judges may consider code quality. No explicit disclosure requirement was found in the thread or rules.
10. Winners are voted by the Council.

## What the field looks like

- The thread has about 59 submissions. Many are on Esmeralda testnet or mainnet with transaction evidence. Several accepted entries are walletless simulations that are honest about being simulations.
- Escrow, freelance and bounty patterns are crowded: OotleGig, PieceWork, OotleEscrow, Ootle Bounty, Asiri and others. Boundary-exact engine tests are already common (OotleGig reports 11 tests including the exact timeout boundary; OotleEscrow reports 24).
- Ghostline (agent pay-per-call with an MCP server) reports a live mainnet deployment with recorded transactions.
- Therefore escrow tests alone do not differentiate Ootle Bazaar. The differentiator is the connected model: versioned structured service specification, agreement hash committed on-chain, delivery evidence, completion record, factual provider history, and the same data available to agents.

## Publishing facts

- Templates compile with `cargo build --target wasm32-unknown-unknown --release`; binary cap is 1 MiB; fees rise quadratically above a 96 KiB allowance.
- Publishing is done with the Tari Ootle wallet daemon / web UI using a fee account holding TTARI (testnet), or a Sapient wallet.
- Publishing and funded transactions require a funded wallet controlled by the user. They cannot be produced by the build environment alone.
