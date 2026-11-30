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
