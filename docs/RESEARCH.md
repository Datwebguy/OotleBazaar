# Product and Market Research

## Research objective

Identify existing products and Tari contest entries that demonstrate useful marketplace, payment, escrow, service discovery, agent, and verifiable-record patterns.

The purpose is to establish differentiation and avoid rebuilding an existing product without a meaningful improvement.

Research findings must distinguish:
- Officially documented features.
- Features described by project authors.
- Independently verified implementation details.
- Unverified claims.

## A. Previous Tari submissions

Primary source:
https://community.tari.com/t/november-build-contest-thread-mvp/520

The November contest thread contains projects covering several relevant product patterns.

### OotleGig

Repository:
https://github.com/GHEA12/ootlegig

Reported concept:
- Freelance and micro-job escrow.
- Client funds a task.
- Worker accepts.
- Worker submits delivery evidence.
- Client approves or a timeout condition applies.
- Receipt NFT.

Product lesson:
Basic job escrow, delivery commitments, and receipts already exist in the Tari project landscape.

Ootle Bazaar must differentiate through its reusable structured service specification and its connection to the exact agreement and completion record.

### PieceWork

Repository:
https://github.com/tegar07257/piecework

Reported concept:
- Milestone-based escrow.
- Individual milestone funding and delivery.
- Approval and release.
- Refunds for unreleased funds under defined conditions.

Product lesson:
Milestone escrow is an established pattern. It is not required for the Ootle Bazaar MVP.

### BountyVault

Repository:
https://github.com/zxuan001/tari-bounty-vault

Reported concept:
- Bug bounty funding pool.
- Scope commitment.
- Deadline.
- Finding submission.
- Sponsor review.
- Reward settlement.

Product lesson:
Structured scope and evidence commitments are useful. Ootle Bazaar applies structured scope to reusable commercial services.

### Ootle Bounty

Repository:
https://github.com/taufik52/ootle-bounty

Reported concept:
- Sponsor-funded bounty pool.
- Researcher submissions.
- Evidence commitments.
- Sponsor triage.
- Reward settlement.

Product lesson:
A submitted hash and a settlement record do not by themselves create a general-purpose service marketplace.

### OotleInvoice

Repository:
https://github.com/lisaaai200/ootleinvoice

Reported concept:
- Payment links.
- Exact amount.
- Memo commitment.
- Expiry.
- Payment receipt.

Product lesson:
Simple payment requests are useful, but invoice creation is not the central Ootle Bazaar proposition.

### TariBill

Reported concept:
- Merchant payment links.
- Invoices.
- Payment requests.

Product lesson:
Ootle Bazaar should not become a general invoice application.

### Allowance

Repository:
https://github.com/boowenchen/ootle-allowance

Reported concept:
- Agent spending limits.
- Budgets.
- Payee restrictions.
- Owner approval.
- Freeze controls.
- MCP integration.

Product lesson:
Agent permissions and controlled spending are important. Ootle Bazaar should use explicit owner authorization rather than build an unrestricted autonomous wallet.

### Ootle Pass

Reported concept:
- Paid memberships.
- Tiered access.
- Expiring passes.
- Seat limits.
- Referral mechanics.

Product lesson:
Memberships and subscriptions are outside the MVP.

### hidebox

Repository:
https://github.com/c7b/hidebox

Reported concept:
- Encrypted file sales.
- Public shops.
- Direct payments.
- File access conditions.

Product lesson:
File references and delivery evidence are useful marketplace capabilities. Ootle Bazaar should focus on service agreements and completion records rather than file sales alone.

### Other Tari patterns

Other entries demonstrate:
- Time-locked assets.
- Public verification pages.
- Tips and payment flows.
- Crowdfunding.
- Merchant payments.
- Transaction inspection.

These patterns provide context. They do not establish that Ootle Bazaar should add every feature.

## B. External service marketplaces

### Fiverr

Relevant patterns:
- Packaged service listings.
- Fixed deliverables.
- Prices.
- Delivery times.
- Reviews.
- Provider profiles.

Lesson:
Buyers need to understand what they are purchasing before they pay.

### Upwork

Relevant patterns:
- Funded milestones.
- Work submission.
- Buyer approval.
- Job history.
- Provider performance information.

Lesson:
The agreement, delivery, and payment process must remain connected.

### Contra

Relevant patterns:
- Provider portfolios.
- Service presentation.
- Contracts.
- Invoicing and payments.

Lesson:
Provider identity and evidence of previous work matter.

## C. Agent service marketplaces

### OKX AI Marketplace

Official information:
https://www.okx.com/en-us/learn/okx-ai

Research direction:
Study the relationship between agent discovery, identity, payments, and service execution.

Lesson:
An agent directory alone is insufficient differentiation.

### BNB Chain Build the Era

Official event:
https://www.bnbchain.org/en/hackathons/smart-money-era

Official follow-on event:
https://www.bnbchain.org/en/hackathons/smart-money-era-set-and-earn

Research direction:
Study agent marketplace discovery, categories, agent information quality, functionality, and diversity.

Lesson:
Marketplace utility depends on useful listings and functional service execution, not the number of agents displayed.

### Infinite Bazaar

Repository:
https://github.com/ClarenceL/infinite-bazaar-demo

Research direction:
Study agent service publication, discovery, payment, and machine-readable service information.

Implementation status must be checked directly in the repository before describing individual features as complete.

### MCPay.fun

Repository:
https://github.com/web3-2025/mcpay.fun

Research direction:
Study paid MCP tools, API payment flows, payment verification, and service integration.

Implementation limitations must be verified against the current repository.

## D. Product differentiation

Ootle Bazaar should not claim novelty for:
- Generic escrow.
- Freelance listings.
- Agent directories.
- Payment receipts.
- MCP tool exposure.
- Provider profiles.
- Reviews.

The differentiated product model is the connection between:

1. A reusable, versioned service specification.
2. A funded agreement referencing that exact version.
3. Delivery evidence associated with the agreement.
4. A verifiable settlement outcome.
5. Provider history derived from those records.

## E. What to learn from previous winners

Useful patterns:
- Narrow MVP scope.
- A complete user journey.
- Real contract tests.
- Honest distinction between simulation and live deployment.
- Public proof of network activity.
- Clear documentation.
- A working demo.
- A specific problem and user.
- Evidence that the product works.

Avoid:
- Adding features solely to match competitors.
- Claiming simulated behavior is live.
- Treating a prototype as production-ready.
- Claiming an evidence hash proves work quality.
- Building complex infrastructure before validating the main transaction.

## F. Research limitations

Some project details above originate from their authors' contest submissions or prior repository audits.

Before using a specific implementation claim in public marketing:
1. Open the linked repository.
2. Inspect the current code.
3. Check the license.
4. Check tests.
5. Check deployment evidence.
6. Confirm whether the feature is live or simulated.

The official Tari contest thread is the primary source for what projects reported in their submissions. It is not an independent security audit.
