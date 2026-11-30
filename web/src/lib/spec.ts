import { z } from "zod";
import { PRODUCT_DEFAULTS } from "./network";

/**
 * Category-independent service specification. Category-specific detail lives in inputs, outputs
 * and acceptance criteria, never in the core schema, so new kinds of services need no new
 * architecture.
 */

export const SUPPORTED_ASSETS = ["TARI"] as const;
export const INPUT_TYPES = ["string", "number", "integer", "boolean", "enum", "url", "file_reference", "object"] as const;

const baseUnits = z
  .string()
  .regex(/^[1-9][0-9]{0,30}$/, "Amount must be a positive integer number of base units, as a string");

const field = z.object({
  name: z.string().regex(/^[a-z][a-z0-9_]{0,63}$/, "Field names are lower_snake_case"),
  description: z.string().min(1).max(500),
  type: z.enum(INPUT_TYPES),
  required: z.boolean(),
  validation: z
    .object({
      allowed: z.array(z.string().min(1)).min(1).optional(),
      pattern: z.string().max(200).optional(),
      max_length: z.number().int().positive().optional(),
      min: z.number().int().optional(),
      max: z.number().int().optional(),
      media_types: z.array(z.string()).optional(),
    })
    .strict()
    .optional(),
  example: z.unknown().optional(),
});

export const serviceSpecSchema = z
  .object({
    schema: z.literal("ootle-bazaar/service-spec/v1"),
    name: z.string().min(3).max(120),
    short_description: z.string().min(10).max(280),
    full_description: z.string().min(10).max(5000),
    category: z.string().regex(/^[a-z0-9-]{2,48}$/),
    tags: z.array(z.string().regex(/^[a-z0-9-]{1,32}$/)).max(10),
    pricing: z.object({
      pricing_type: z.literal("fixed"),
      price_amount: baseUnits,
      asset_id: z.enum(SUPPORTED_ASSETS),
      payment_terms: z.string().min(1).max(500),
    }),
    inputs: z.array(field).min(1).max(30),
    outputs: z.array(field.omit({ required: true }).extend({ format: z.string().min(1).max(200) })).min(1).max(30),
    delivery: z.object({
      delivery_time_value: z.number().int().positive(),
      delivery_time_unit: z.enum(["hours", "days"]),
      delivery_method: z.string().min(1).max(200),
      evidence_types: z.array(z.string().min(1).max(64)).min(1),
    }),
    acceptance_criteria: z
      .array(
        z.object({
          criterion_id: z.string().regex(/^[a-z][a-z0-9_]{0,63}$/),
          description: z.string().min(5).max(500),
          required: z.boolean(),
          validation_method: z.string().min(3).max(300),
        }),
      )
      .min(1, "Acceptance criteria must not be empty"),
    revision_policy: z.object({
      revisions_allowed: z.boolean(),
      maximum_revisions: z.number().int().min(0),
      revision_conditions: z.string().max(500),
    }),
  })
  .strict()
  .superRefine((s, ctx) => {
    const seconds = s.delivery.delivery_time_value * (s.delivery.delivery_time_unit === "hours" ? 3600 : 86400);
    if (seconds > PRODUCT_DEFAULTS.deliveryWindowSeconds) {
      ctx.addIssue({ code: "custom", path: ["delivery"], message: "Delivery time cannot exceed the 7-day agreement delivery window" });
    }
    if (s.revision_policy.maximum_revisions > PRODUCT_DEFAULTS.maxRevisions) {
      ctx.addIssue({ code: "custom", path: ["revision_policy"], message: "The agreement contract allows at most 1 revision" });
    }
    if (!s.revision_policy.revisions_allowed && s.revision_policy.maximum_revisions !== 0) {
      ctx.addIssue({ code: "custom", path: ["revision_policy"], message: "maximum_revisions must be 0 when revisions are not allowed" });
    }
    const ids = s.acceptance_criteria.map((c) => c.criterion_id);
    if (new Set(ids).size !== ids.length) ctx.addIssue({ code: "custom", path: ["acceptance_criteria"], message: "Duplicate criterion_id" });
    const names = s.inputs.map((i) => i.name);
    if (new Set(names).size !== names.length) ctx.addIssue({ code: "custom", path: ["inputs"], message: "Duplicate input name" });
    for (const [i, f] of s.inputs.entries()) {
      if (f.type === "enum" && !f.validation?.allowed?.length) {
        ctx.addIssue({ code: "custom", path: ["inputs", i], message: `Enum input ${f.name} needs validation.allowed` });
      }
    }
  });

export type ServiceSpec = z.infer<typeof serviceSpecSchema>;

export function validateSpec(input: unknown): { ok: true; spec: ServiceSpec } | { ok: false; errors: string[] } {
  const r = serviceSpecSchema.safeParse(input);
  if (r.success) return { ok: true, spec: r.data };
  return { ok: false, errors: r.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`) };
}

// ---------------------------------------------------------------------------------------------
// Buyer input validation against a spec version
// ---------------------------------------------------------------------------------------------

export interface FileReference {
  /** Where the file can be fetched (app storage URL or external URL). */
  url: string;
  /** SHA-256 of the exact bytes, lower-case hex. */
  sha256: string;
  media_type: string;
  size_bytes: number;
  file_name: string;
}

export interface InputValidation {
  valid: boolean;
  missing: string[];
  invalid: { name: string; message: string }[];
  unknown: string[];
}

export function validateInputs(spec: ServiceSpec, inputs: Record<string, unknown>): InputValidation {
  const missing: string[] = [];
  const invalid: { name: string; message: string }[] = [];
  const known = new Set(spec.inputs.map((f) => f.name));
  const unknown = Object.keys(inputs).filter((k) => !known.has(k));

  for (const f of spec.inputs) {
    const v = inputs[f.name];
    if (v === undefined || v === null || v === "") {
      if (f.required) missing.push(f.name);
      continue;
    }
    const err = checkType(f, v);
    if (err) invalid.push({ name: f.name, message: err });
  }
  return { valid: !missing.length && !invalid.length && !unknown.length, missing, invalid, unknown };
}

function checkType(f: ServiceSpec["inputs"][number], v: unknown): string | null {
  const val = f.validation;
  switch (f.type) {
    case "string": {
      if (typeof v !== "string") return "must be a string";
      if (val?.max_length && v.length > val.max_length) return `must be at most ${val.max_length} characters`;
      if (val?.pattern && !new RegExp(val.pattern).test(v)) return "does not match the required pattern";
      return null;
    }
    case "integer":
    case "number": {
      if (typeof v !== "number" || !Number.isSafeInteger(v)) return "must be an integer";
      if (val?.min !== undefined && v < val.min) return `must be >= ${val.min}`;
      if (val?.max !== undefined && v > val.max) return `must be <= ${val.max}`;
      return null;
    }
    case "boolean":
      return typeof v === "boolean" ? null : "must be true or false";
    case "enum":
      return typeof v === "string" && (val?.allowed ?? []).includes(v) ? null : `must be one of ${(val?.allowed ?? []).join(", ")}`;
    case "url":
      try {
        const u = new URL(String(v));
        return u.protocol === "https:" || u.protocol === "http:" ? null : "must be an http(s) URL";
      } catch {
        return "must be a valid URL";
      }
    case "file_reference": {
      const r = v as Partial<FileReference>;
      if (!r || typeof r !== "object") return "must be a file reference";
      if (typeof r.url !== "string" || !r.url) return "file reference needs a url";
      if (typeof r.sha256 !== "string" || !/^[0-9a-f]{64}$/.test(r.sha256)) return "file reference needs a sha256 hex digest";
      if (val?.media_types && !val.media_types.includes(String(r.media_type))) return `file type must be one of ${val.media_types.join(", ")}`;
      return null;
    }
    case "object":
      return v && typeof v === "object" && !Array.isArray(v) ? null : "must be an object";
  }
}

// ---------------------------------------------------------------------------------------------
// Amount helpers (integer base units only; no floating point)
// ---------------------------------------------------------------------------------------------

export function formatAmount(baseUnits: string, decimals: number, symbol: string): string {
  const s = baseUnits.replace(/^0+/, "") || "0";
  const pad = s.padStart(decimals + 1, "0");
  const whole = pad.slice(0, pad.length - decimals);
  const frac = pad.slice(pad.length - decimals).replace(/0+$/, "");
  return `${whole}${frac ? "." + frac : ""} ${symbol}`;
}

export function parseAmount(text: string, decimals: number): string {
  const m = /^\s*(\d+)(?:\.(\d+))?\s*$/.exec(text);
  if (!m) throw new Error("Amount must be a decimal number");
  const frac = (m[2] ?? "").padEnd(decimals, "0");
  if (frac.length > decimals) throw new Error(`At most ${decimals} decimal places`);
  const units = (m[1] + frac).replace(/^0+/, "");
  if (!units) throw new Error("Amount must be positive");
  return units;
}
