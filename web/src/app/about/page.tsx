import Link from "next/link";

export default function About() {
  return (
    <div className="max-w-3xl space-y-5 text-[15px] leading-relaxed">
      <h1 className="text-2xl font-bold">How Ootle Bazaar works</h1>
      <ol className="list-decimal ml-5 space-y-2">
        <li><strong>Specification.</strong> A provider publishes a service as structured data: inputs, outputs, acceptance criteria, evidence. Each version is immutable and identified by a SHA-256 hash of its RFC 8785 canonical JSON.</li>
        <li><strong>Agreement.</strong> A buyer (or an authorized agent) supplies inputs. The app prepares terms that commit to the exact spec hash, the inputs hash, the price and epoch deadlines, and hashes those terms.</li>
        <li><strong>Funding.</strong> The JobAgreement contract is created and funded in one transaction with exactly the agreed amount. Funds can only go to the provider (approval or review timeout) or back to the buyer (missed deadline).</li>
        <li><strong>Delivery.</strong> The provider uploads outputs. Each file is hashed; an evidence commitment is recorded by the contract and starts the buyer&apos;s review window.</li>
        <li><strong>Review.</strong> The buyer approves, or uses the single revision (which gives the provider a redelivery window and the buyer a fresh review window).</li>
        <li><strong>Settlement.</strong> Approval, review timeout and refund are different, terminal outcomes. Timeout settlement is never shown as approval.</li>
        <li><strong>Completion record.</strong> Links spec, agreement, evidence and settlement. Anyone can re-verify the hashes. Provider history is counted from these records.</li>
      </ol>
      <h2 className="text-lg font-semibold pt-2">What is real today</h2>
      <ul className="list-disc ml-5 space-y-1">
        <li>The <code className="mono">JobAgreement</code> Tari Ootle template (Rust, <code className="mono">tari_template_lib 0.42.1</code>) with 28 tests on the real Ootle engine, including exact deadline boundaries.</li>
        <li>This app, its REST API and MCP endpoint, running on the <strong>simulation network</strong>: a TypeScript mirror of the contract with parity tests. No funds move.</li>
        <li>Not yet: publishing the template to Esmeralda and wallet signing via Sapient. The Esmeralda faucet was empty when we checked on 30 Nov 2026.</li>
      </ul>
      <h2 className="text-lg font-semibold pt-2">Time and epochs</h2>
      <p>The contract measures time in epochs. Product defaults are 7 days to deliver, 48 hours to review and 3 days to redeliver after a revision request. These are converted to epoch counts per network when the agreement is prepared. Epoch length is not a network guarantee, so displayed days and hours are estimates; the exact epoch deadlines are always shown.</p>
      <h2 className="text-lg font-semibold pt-2">What a hash does not prove</h2>
      <p>A hash proves that data matches a commitment. It does not prove the work is correct, complete, original or good. Reviews, if added later, stay separate from these facts.</p>
      <p><Link className="underline" href="/">Browse services</Link></p>
    </div>
  );
}
