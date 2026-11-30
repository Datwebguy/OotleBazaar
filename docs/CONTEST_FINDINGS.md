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

## How other entrants deployed and funded (checked in their repos, 2026-11-30)

Repos inspected (shallow clones): GeiserX/ootip, ManishModak/ootle-lockbox, dannytungadi5/stubmark, Anekenonso/Sod-Pay, AduAkorful/ghostline.

| Entry | Network evidence | Frontend | Tari packages | Wallet path |
|---|---|---|---|---|
| ootip | Esmeralda | Vite | `@tari-project/ootle` 0.19.1 | Sapient `window.tari`, walletd JSON-RPC for scripts |
| ootle-lockbox | Esmeralda + mainnet | Vite | `@tari-project/ootle` 0.14, `ootle-indexer`, `ootle-wasm` | Sapient `window.tari`, CLI |
| Stubmark | Esmeralda (tx list in README) | static demo | none in repo | wallet publish + calls |
| Sod Pay | mainnet | Next.js 15 | `@tari-project/ootle`, `ootle-indexer`, `ootle-wallet-daemon-signer` 0.19.0 | Sapient or local walletd |
| Ghostline | mainnet | Next.js 16 | (CLI + MCP server) | Sapient `window.tari` |

Wallet provider methods used in their code: `tari_requestAccounts`, `tari_getNetwork`, `tari_switchNetwork`, `tari_createTransactionRequest`, `tari_getTransactionRequest`, `tari_submitTransactionRequest`, `tari_getTransactionResult`, `tari_signAndSubmitTransaction`.

Endpoints seen: indexer `https://indexer-a.ootle.tari.com` (mainnet), `https://esme-indexer-a.ootle.tari.com` (Esmeralda); explorers `https://explorer.tari.mw` and `https://testnet-explorer.tari.mw` (community-run, "Veil").

Funding:
- The official guide says public testnet faucets start empty; tTARI comes from burning testnet Minotari (https://ootle.tari.com/guides/burn-minotari/).
- An entrant reported on 26 Nov that the Esmeralda faucet had been dry since 19 Nov.
- ootip funded its owner account "from a community faucet" (not named).
- Publishing cost reported by Stubmark: 2.29 tTARI for a 205,934-byte template on Esmeralda. Our template is 192,097 bytes.
- Several entries submitted honest walletless simulations because they could not get testnet funds.

Sapient is a third-party wallet (Erebus Labs, MIT), not an official Tari Labs product: https://sapient.tari.mw , source https://github.com/chironbuilds/tari-wallet , integration docs https://universe.tari.mw/integration .
