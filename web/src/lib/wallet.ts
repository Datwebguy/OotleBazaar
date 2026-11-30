/**
 * Sapient / Tari wallet connection through the window.tari provider
 * (https://universe.tari.mw/integration). Reads only: account, address, network.
 * No keys ever reach this app; every transaction would be approved in the wallet.
 */
export interface WalletInfo { address: string; account: string; network: string }

type Provider = { request: (a: { method: string; params?: unknown }) => Promise<any>; isAvailable?: boolean };

export async function connectWallet(): Promise<WalletInfo> {
  const w = (globalThis as unknown as { tari?: Provider }).tari;
  if (!w) throw new Error("No Tari wallet found. Install the Sapient extension (sapient.tari.mw) and reload.");
  try {
    const [account] = await w.request({ method: "tari_requestAccounts" });
    const network = await w.request({ method: "tari_getNetwork" });
    let address = account;
    try { address = await w.request({ method: "tari_getWalletAddress" }); } catch { /* older wallets */ }
    return { account, address, network };
  } catch (e: any) {
    if (e?.code === 4001) throw new Error("Connection declined in the wallet.");
    throw new Error(e?.message ?? "Wallet connection failed.");
  }
}

export interface WalletRequestPlan { instructions: unknown[]; max_fee: string }
export interface WalletTxResult { transactionId: string; raw: unknown }

/**
 * Asks the connected wallet to sign and submit the given instructions, using the request flow that survives
 * a closed popup: create the request, poll until the user decides, then submit it. The user approves inside
 * the wallet; this app never sees a key.
 */
export async function runWalletRequest(plan: WalletRequestPlan, onStatus?: (s: string) => void, timeoutMs = 10 * 60_000): Promise<WalletTxResult> {
  const w = (globalThis as unknown as { tari?: Provider }).tari;
  if (!w) throw new Error("No Tari wallet found. Install the Sapient extension (sapient.tari.mw) and reload.");
  try {
    onStatus?.("Waiting for your approval in the wallet…");
    const { requestId } = await w.request({ method: "tari_createTransactionRequest", params: { kind: "instructions", instructions: plan.instructions, maxFee: plan.max_fee } });
    const deadline = Date.now() + timeoutMs;
    for (;;) {
      const r = await w.request({ method: "tari_getTransactionRequest", params: { requestId } });
      if (r.status !== "pending") {
        if (r.status !== "approved") throw new Error(r.error?.message ?? r.note ?? "The wallet did not approve the request.");
        break;
      }
      if (Date.now() > deadline) throw new Error("Timed out waiting for the wallet.");
      await new Promise((res) => setTimeout(res, 1500));
    }
    onStatus?.("Submitting to the network…");
    const result = await w.request({ method: "tari_submitTransactionRequest", params: { requestId } });
    const transactionId = result?.transactionId ?? result?.transaction_id;
    if (typeof transactionId !== "string") throw new Error("The wallet did not return a transaction id.");
    return { transactionId, raw: result };
  } catch (e: any) {
    if (e?.code === 4001) throw new Error("You declined the request in your wallet.");
    throw new Error(e?.message ?? "The wallet request failed.");
  }
}

/** Finds component addresses in a wallet result, minus ones we already know (the parties' own accounts). */
export function newComponentCandidates(raw: unknown, known: string[]): string[] {
  const found = new Set(JSON.stringify(raw ?? {}).match(/component_[0-9a-f]{64}/g) ?? []);
  known.forEach((k) => found.delete(k));
  return [...found];
}
