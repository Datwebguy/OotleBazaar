"use client";
import { useCallback, useEffect, useState } from "react";
import { Check, Wallet } from "lucide-react";
import { api, ErrorBox, ApiError, NeedActor, useSession, Avatar } from "@/components/ui";
import { connectWallet } from "@/lib/wallet";

export default function Settings() {
  const { session } = useSession();
  const [me, setMe] = useState<any>(null);
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [network, setNetwork] = useState("esmeralda");
  const [address, setAddress] = useState("");
  const [component, setComponent] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const load = useCallback(() => api("/api/me").then((m) => { setMe(m); setName(m.user.display_name); setDesc(m.user.description); }).catch(setError), []);
  useEffect(() => { if (session?.actor) load(); }, [session?.actor, load]);
  if (!session?.actor) return <div className="mx-auto max-w-xl"><NeedActor purpose="edit your profile" /></div>;
  if (!me) return <p className="text-muted-foreground">Loading…</p>;
  const linked = me.wallets.filter((w: any) => w.wallet_type === "linked");
  const save = async (fn: () => Promise<any>, ok: string) => { setError(null); setMsg(null); try { await fn(); setMsg(ok); load(); } catch (e) { setError(e as ApiError); } };
  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div className="flex items-center gap-4"><Avatar name={me.user.display_name} size={56} /><div><p className="eyebrow">Settings</p><h1 className="mt-1 text-4xl">{me.user.display_name}</h1></div></div>
      {msg && <p className="flex items-center gap-2 rounded-md border border-primary/40 bg-primary/10 p-3 text-[14px]"><Check className="h-4 w-4 text-primary" /> {msg}</p>}
      <ErrorBox error={error} />
      <section className="card space-y-4 p-6">
        <h2 className="text-xl">Profile</h2>
        <label className="block"><span className="label">Display name</span><input className="input" value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label className="block"><span className="label">About you</span><textarea className="input" rows={3} value={desc} onChange={(e) => setDesc(e.target.value)} /></label>
        <button className="btn btn-primary" onClick={() => save(() => api("/api/me/profile", { json: { display_name: name, description: desc } }), "Profile saved.")}>Save profile</button>
      </section>
      <section className="card space-y-4 p-6">
        <h2 className="text-xl">Payout wallet</h2>
        <p className="text-[13.5px] text-muted-foreground">Where you receive payments and refunds. Only the address is stored, never keys. Your wallet proves ownership when it signs a payment.</p>
        {linked.length > 0 && (
          <ul className="space-y-2">{linked.map((w: any) => <li key={w.network} className="rounded-md border border-foreground/10 p-3 text-[13px]"><span className="label !mb-1">{w.network}</span><code className="break-all">{w.account_address}</code></li>)}</ul>
        )}
        <div className="grid gap-3 sm:grid-cols-[160px_1fr]">
          <select className="input" value={network} onChange={(e) => setNetwork(e.target.value)} aria-label="Network"><option value="esmeralda">Esmeralda testnet</option><option value="mainnet">Mainnet</option></select>
          <input className="input" value={address} onChange={(e) => setAddress(e.target.value)} placeholder={network === "esmeralda" ? "otl_esm_1…" : "otl_1…"} aria-label="Wallet address" />
        </div>
        <input className="input" value={component} onChange={(e) => setComponent(e.target.value)} placeholder="Account (component_…): filled by your wallet, needed to take part in live orders" aria-label="Wallet account" />
        <div className="flex flex-wrap gap-3">
          <button className="btn" onClick={async () => { setError(null); try { const w = await connectWallet(); setAddress(w.address); setComponent(/^component_/.test(w.account) ? w.account : ""); setNetwork(/mainnet/i.test(w.network) ? "mainnet" : "esmeralda"); } catch (e) { setError({ code: "WALLET", message: (e as Error).message }); } }}><Wallet className="h-4 w-4" /> Fill from Sapient</button>
          <button className="btn btn-primary" onClick={() => save(() => api("/api/me/wallet", { json: { network, address, account_component: component || undefined } }), "Payout wallet linked.")}>Link wallet</button>
        </div>
      </section>
    </div>
  );
}
