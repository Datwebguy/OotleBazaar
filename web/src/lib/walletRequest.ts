/**
 * Builds the instruction list a wallet signs to fund a JobAgreement. Literal encodings follow the official
 * `@tari-project/ootle` SDK (0.23.0); `tests/walletRequest.test.ts` pins them to that SDK's output.
 * The app never holds keys: the wallet shows these instructions and the user approves them.
 */

const hex = (b: Uint8Array) => Buffer.from(b).toString("hex");
const head = (major: number, n: bigint): Uint8Array => {
  if (n < 0n) throw new Error("negative integer");
  const m = major << 5;
  if (n < 24n) return Uint8Array.from([m | Number(n)]);
  if (n < 256n) return Uint8Array.from([m | 24, Number(n)]);
  if (n < 65536n) return Uint8Array.from([m | 25, Number(n >> 8n), Number(n & 255n)]);
  const len = n < 4294967296n ? 4 : 8;
  const out = [m | (len === 4 ? 26 : 27)];
  for (let i = len - 1; i >= 0; i--) out.push(Number((n >> BigInt(i * 8)) & 255n));
  if (n >= 1n << 64n) throw new Error("integer too large");
  return Uint8Array.from(out);
};
const cat = (...p: Uint8Array[]) => Uint8Array.from(p.flatMap((x) => [...x]));

const bytes32 = (h: string, what: string): Uint8Array => {
  if (!/^[0-9a-f]{64}$/i.test(h)) throw new Error(`${what} must be 32 bytes of hex`);
  return cat(head(2, 32n), Uint8Array.from(Buffer.from(h, "hex")));
};
const TAG_COMPONENT = 128n, TAG_RESOURCE = 131n;

export type Literal = { Literal: string };
export type WorkspaceArg = { Workspace: { id: number; offset: number | null } };
export type Arg = Literal | WorkspaceArg;

const lit = (b: Uint8Array): Literal => ({ Literal: hex(b) });
const addr = (a: string, prefix: string, tag: bigint): Literal => {
  if (!a.startsWith(prefix + "_")) throw new Error(`Expected a ${prefix} address`);
  return lit(cat(head(6, tag), bytes32(a.slice(prefix.length + 1), `${prefix} address`)));
};
export const componentLiteral = (a: string) => addr(a, "component", TAG_COMPONENT);
export const resourceLiteral = (a: string) => addr(a, "resource", TAG_RESOURCE);
export const hashLiteral = (h: string) => lit(bytes32(h, "hash"));
export const publicKeyLiteral = (h: string) => lit(bytes32(h, "public key"));
export const uintLiteral = (n: bigint | number) => lit(head(0, BigInt(n)));

export type Instruction =
  | { CallMethod: { call: { Address: string }; method: string; args: Arg[] } }
  | { PutLastInstructionOutputOnWorkspace: { key: number } }
  | { CallFunction: { address: string; function: string; args: Arg[] } };

export interface FundInput {
  templateAddress: string; // template_<64 hex>
  buyerAccount: string;
  providerAccount: string;
  providerPublicKey: string;
  asset: string; // resource_<64 hex>
  amount: string; // integer base units
  serviceSpecHash: string;
  agreementHash: string;
  deliveryWindowEpochs: number;
  reviewWindowEpochs: number;
  revisionWindowEpochs: number;
}

/** withdraw the price from the buyer's account, then create the agreement with it as the payment bucket. */
export function buildFundInstructions(i: FundInput): Instruction[] {
  if (!/^[0-9]+$/.test(i.amount) || BigInt(i.amount) <= 0n) throw new Error("amount must be a positive integer in base units");
  const t = /^template_([0-9a-f]{64})$/.exec(i.templateAddress);
  if (!t) throw new Error("templateAddress must be template_<64 hex>");
  return [
    { CallMethod: { call: { Address: i.buyerAccount }, method: "withdraw", args: [resourceLiteral(i.asset), uintLiteral(BigInt(i.amount))] } },
    { PutLastInstructionOutputOnWorkspace: { key: 0 } },
    {
      CallFunction: {
        address: t[1],
        function: "new",
        args: [
          componentLiteral(i.buyerAccount),
          componentLiteral(i.providerAccount),
          publicKeyLiteral(i.providerPublicKey),
          resourceLiteral(i.asset),
          uintLiteral(BigInt(i.amount)),
          hashLiteral(i.serviceSpecHash),
          hashLiteral(i.agreementHash),
          uintLiteral(i.deliveryWindowEpochs),
          uintLiteral(i.reviewWindowEpochs),
          uintLiteral(i.revisionWindowEpochs),
          { Workspace: { id: 0, offset: null } },
        ],
      },
    },
  ];
}

export type LiveMethod = "approve" | "claim_review_timeout" | "claim_refund" | "submit_delivery" | "request_revision";

/** Calls on an existing agreement. The contract's own access rules decide who may call them. */
export function buildMethodInstructions(component: string, method: LiveMethod, arg?: number | string): Instruction[] {
  if (!/^component_[0-9a-f]{64}$/.test(component)) throw new Error("component must be component_<64 hex>");
  let args: Arg[] = [];
  if (method === "approve") {
    if (!Number.isInteger(arg) || (arg as number) < 1) throw new Error("approve needs the delivery number being approved");
    args = [uintLiteral(arg as number)];
  } else if (method === "submit_delivery" || method === "request_revision") {
    if (typeof arg !== "string") throw new Error(`${method} needs a 32-byte hash`);
    args = [hashLiteral(arg)];
  }
  return [{ CallMethod: { call: { Address: component }, method, args } }];
}
