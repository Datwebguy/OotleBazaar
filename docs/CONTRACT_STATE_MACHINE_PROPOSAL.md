# JobAgreement State Machine: Proposal (awaiting confirmation)

Status: PROPOSAL. Not implemented. Resolves OPEN_DECISIONS items 3, 4 and part of 5.

## Verified facts this design relies on

- Time on-chain is measured in epochs, read with `Consensus::current_epoch()` (verified in tari-ootle source and the official testing guide; overridable in tests with `set_virtual_substate`).
- An epoch has no fixed real-time length. It follows the base layer's `vn_epoch_length` (60 L1 blocks "today" and 10 after a planned fork per `consensus_constants.rs`; Esmeralda's indexer data fits 80). Official docs say "on the order of ~20 minutes" (randomness guide) and "about an hour" for 3 epochs (exchange guide). Measured on Esmeralda on 30 Nov 2026: 80 L1 blocks per epoch at about 43 s per block, so roughly 57 minutes (83 blocks over one hour). A real-time ticker in the repo uses 120 s epochs for local/dev networks.
- Therefore "7 days" and "48 hours" are product defaults, not network guarantees. They are converted to epoch counts once, when the agreement is prepared, using a per-network `EPOCH_SECONDS` setting. The epoch counts (not the hours) are what the contract enforces and what the agreement hash commits to.

| Network epoch length | 7 days = | 48 hours = |
|---|---|---|
| ~57 min (measured on Esmeralda, 30 Nov 2026) | 177 epochs | 51 epochs |
| ~20 min (documented order of magnitude) | 504 epochs | 144 epochs |
| ~2 h (current L1 setting, 60 blocks x 2 min) | 84 epochs | 24 epochs |
| 120 s (local dev ticker) | 5040 epochs | 1440 epochs |

The UI must show these as approximate ("about 7 days") and show the exact epoch deadline.

## Nothing executes itself

Every transition below is a transaction someone must submit. A deadline passing only makes a transition *eligible*.

## States (on-chain)

| State | Meaning | Terminal |
|---|---|---|
| `Funded` | Component exists, vault holds the exact agreed amount, awaiting delivery. | no |
| `Delivered` | A delivery commitment is recorded; buyer review window is open. | no |
| `RevisionRequested` | Buyer used the (single) revision; provider must redeliver. | no |
| `Released` | Buyer approved; funds paid to provider. | yes |
| `TimeoutSettled` | Buyer review window expired; funds paid to provider. | yes |
| `Refunded` | Delivery window expired with no delivery; funds returned to buyer. | yes |

Creation and funding happen in one transaction (the constructor takes the payment bucket), so there is no on-chain `Created` or `Cancelled` state. "Cancelled before funding" exists only in the application, because nothing exists on-chain yet. This differs from the conceptual machine in CONTRACT_REQUIREMENTS.md, which allowed `Created -> Cancelled`.

"Expired" is not an on-chain state. It is derived: state is `Funded` (or `RevisionRequested`) and the current epoch is past the delivery deadline. The application shows it as "expired, refund claimable" until a refund transaction is confirmed, then "refunded".

## Fixed at creation (in the agreement, committed by hash)

`buyer_pk`, `provider_pk`, `buyer_account`, `provider_account`, `asset`, `amount`, `service_spec_hash`, `agreement_hash`, `funded_epoch` (read from the engine, not supplied), `delivery_window_epochs`, `review_window_epochs`, `revision_window_epochs`, `max_revisions = 1`.

Derived: `delivery_deadline = funded_epoch + delivery_window_epochs`.

## Transitions and exact epoch conditions

Let `E` = `Consensus::current_epoch()` at execution.

| # | Method | Caller | From | Condition | To | Effect |
|---|---|---|---|---|---|---|
| 0 | `new(...)` | buyer (signer) | none | bucket asset and amount equal agreed terms; windows > 0 | `Funded` | vault funded; `funded_epoch = E` |
| 1 | `submit_delivery(hash)` | provider | `Funded` | `E <= delivery_deadline` | `Delivered` | store hash, `delivery_number = 1`, `review_deadline = E + review_window` |
| 2 | `request_revision(reason_hash)` | buyer | `Delivered` | `E <= review_deadline` and `revisions_used < 1` | `RevisionRequested` | `revisions_used = 1`, `revision_deadline = E + revision_window` |
| 3 | `submit_delivery(hash)` | provider | `RevisionRequested` | `E <= revision_deadline` | `Delivered` | store hash, `delivery_number = 2`, fresh `review_deadline = E + review_window` |
| 4 | `approve(delivery_number)` | buyer | `Delivered` | `E <= review_deadline` and number equals latest | `Released` | vault paid to provider |
| 5 | `claim_review_timeout()` | provider | `Delivered` | `E > review_deadline` | `TimeoutSettled` | vault paid to provider |
| 6 | `claim_refund()` | buyer | `Funded` | `E > delivery_deadline` | `Refunded` | vault returned to buyer |
| 7 | `claim_refund()` | buyer | `RevisionRequested` | `E > revision_deadline` | `Refunded` | vault returned to buyer |

Boundaries are strict and disjoint: a party acts while `E <= deadline`; the counterparty's claim opens only when `E > deadline`. At no epoch can both be valid, so there is no boundary race.

Rejected, with test coverage: wrong caller, wrong state, early claim, late action, second revision, wrong or stale `delivery_number`, any call after a terminal state, wrong asset, wrong amount.

## Points that need your decision before I build

**A. Revisions need a minimal on-chain hook (recommended).** You said revisions are enforced in the application. If the contract knows nothing about a revision request, the provider can claim `claim_review_timeout` after 48 h while the buyer's revision is still pending, and the application cannot stop it. So I propose the contract records the revision request (row 2) and enforces the limit of one. The application still stores the reason text, the full delivery history and the revision reason, and still enforces the limit too. The contract does not change price or refund terms.

**B. Revision delivery window.** You did not specify how long the provider has to redeliver after a revision request. I propose 3 days (`revision_window_epochs`, converted like the others). If it passes, the buyer may refund (row 7). Please confirm or give another value.

**C. Late delivery.** I propose a strict deadline: a delivery after `delivery_deadline` is rejected, and the buyer may refund. The alternative is to let the provider deliver late until the buyer claims the refund, which creates a race on who submits first. Please confirm strict.

## Other design notes

- Payout addresses (`buyer_account`, `provider_account`) are fixed at creation and funds only move to those, so neither party can redirect payment later.
- `approve` takes `delivery_number`, so a buyer cannot approve a stale delivery that was just replaced.
- Events: `AgreementFunded`, `DeliverySubmitted`, `RevisionRequested`, `AgreementReleased`, `ReviewTimeoutSettled`, `AgreementRefunded`. Events carry hashes and epochs only, never inputs or file content.
- Access: owner rule `None` and rules updater `Locked`, with method rules by public key plus in-code signer assertions. Claims are not permissionless: only the named party can claim.
- Tests use the real engine (`tari_template_test_tooling`) with the epoch overridden to hit each boundary.
