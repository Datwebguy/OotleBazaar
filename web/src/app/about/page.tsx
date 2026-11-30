import Link from "next/link";

const STEPS = [
  ["Pick a service", "Every service lists what you provide, what you get back, and the checklist used to accept the work. Providers can update a listing, but your order always keeps the version you agreed to."],
  ["Agree and pay", "You see the price, the delivery deadline, your review window and the refund rules before you pay. Your payment is held by an agreement contract, not by Ootle Bazaar."],
  ["Receive the delivery", "The provider uploads the files. Each file gets a fingerprint, so you can always confirm it has not been changed."],
  ["Review", "Approve to release payment, or use your one included revision. If the provider misses a deadline, you can claim a full refund."],
  ["Get a record", "Every order ends with a completion record: approved, approved after revision, paid after the review window ended, or refunded. Provider history is counted from these records, never from a hidden score."],
];

export default function About() {
  return (
    <div className="mx-auto max-w-3xl space-y-14">
      <div>
        <p className="eyebrow">How it works</p>
        <h1 className="mt-4 text-5xl leading-[1.05]">The deal is written down before anyone pays.</h1>
      </div>
      <ol className="space-y-6">
        {STEPS.map(([t, d], i) => (
          <li key={t} className="flex gap-5">
            <span className="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-md border border-primary/40 text-[12px] text-primary">0{i + 1}</span>
            <div><h3 className="text-xl">{t}</h3><p className="mt-1 text-foreground/75 leading-relaxed">{d}</p></div>
          </li>
        ))}
      </ol>

      <section className="space-y-3">
        <h2 className="text-3xl">Timing</h2>
        <p className="text-foreground/75 leading-relaxed">Providers have 7 days to deliver. You have 48 hours to review each delivery. After a revision request, the provider has 3 days to redeliver. Deadlines are enforced by the agreement contract, so times shown in the app are close estimates.</p>
      </section>

      <section className="space-y-3">
        <h2 className="text-3xl">What a fingerprint does, and does not, prove</h2>
        <p className="text-foreground/75 leading-relaxed">A fingerprint proves a file or record is exactly what was agreed or delivered. It does not prove the work is good. That is what your review is for.</p>
      </section>

      <section id="status" className="rounded-lg border border-foreground/10 bg-card/80 p-6">
        <h2 className="text-3xl">Status</h2>
        <ul className="mt-4 space-y-3 text-[14px]">
          <li className="flex gap-3"><span className="text-primary">●</span><span><strong>Agreement contract:</strong> built and tested on the Tari Ootle engine, including every deadline.</span></li>
          <li className="flex gap-3"><span className="text-primary">●</span><span><strong>Marketplace and AI agent access:</strong> live.</span></li>
          {process.env.NEXT_PUBLIC_ESME_TEMPLATE_ADDRESS ? (
            <li className="flex gap-3"><span className="text-primary">●</span><span><strong>Real orders:</strong> on the Esmeralda test network. You approve payments in your own wallet and the contract holds the funds. Test coins have no value.</span></li>
          ) : (
            <li className="flex gap-3"><span className="text-amber-300">●</span><span><strong>Real orders:</strong> built for the Esmeralda test network but not open yet, because the agreement contract has not been published there. Until then you can try the whole flow in practice mode.</span></li>
          )}
          <li className="flex gap-3"><span className="text-primary">●</span><span><strong>Practice mode:</strong> no wallet and no sign-up. You get a private buyer and provider that only you can see, and nothing in it is real. It follows the same rules as the contract.</span></li>
          <li className="flex gap-3"><span className="text-primary">●</span><span><strong>Sign-in:</strong> with the Sapient wallet. Your wallet proves the address is yours; no transaction is sent and no funds move.</span></li>
        </ul>
      </section>

      <details className="rounded-lg border border-foreground/10 p-6">
        <summary className="cursor-pointer text-lg font-semibold">For developers</summary>
        <div className="mt-4 space-y-3 text-[13px] text-foreground/75 leading-relaxed">
          <p>Listings are versioned JSON specifications; fingerprints are SHA-256 over RFC 8785 canonical JSON. Agreements commit to the listing fingerprint, the buyer-inputs fingerprint, price and deadline windows.</p>
          <p>The JobAgreement template (Rust, tari_template_lib 0.42.1) enforces funding, delivery, the single revision, approval, review timeout and refunds with exact epoch boundaries: a party may act while the epoch is at or before a deadline, and the counter-claim opens the epoch after. 28 engine tests cover every transition.</p>
          <p>Day and hour figures are converted to epochs per network when an agreement is prepared. Epoch length is not a network guarantee.</p>
          <p>APIs: <a className="underline" href="/api/openapi.json">REST (OpenAPI)</a> and an MCP endpoint at /api/mcp. See <Link className="underline" href="/agents">AI agents</Link>.</p>
        </div>
      </details>
    </div>
  );
}
