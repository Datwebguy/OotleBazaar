// Browser end-to-end test of the main journey on the simulation network.
// Usage: BASE=http://127.0.0.1:3000 node scripts/e2e.mjs [shotsDir]
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import { writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const BASE = process.env.BASE || "http://127.0.0.1:3000";
const shots = process.argv[2];
const dir = mkdtempSync(path.join(tmpdir(), "obz-"));
const csvIn = path.join(dir, "customers.csv");
writeFileSync(csvIn, "id,email,signup\n1, A@X.COM ,2026/11/01\n2,b@y.com,2026-11-02\n2,b@y.com,2026-11-02\n");
const cleaned = path.join(dir, "customers_clean.csv");
writeFileSync(cleaned, "customer_id,email,signup_date\n1,a@x.com,2026-11-01\n2,b@y.com,2026-11-02\n");
const report = path.join(dir, "change_report.md");
writeFileSync(report, "# Change report\n- Row 1: trimmed and lowercased email; date normalized.\n- Row 3: exact duplicate of row 2, removed (policy: remove_exact_duplicates_only).\n");

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const shot = async (n) => shots && page.screenshot({ path: path.join(shots, n + ".png"), fullPage: true });
const step = (s) => console.log("STEP", s);
const as = async (name) => {
  await page.locator('[data-testid="account-menu"]').click();
  await page.getByRole("menuitem", { name: new RegExp(name) }).click();
  await page.waitForTimeout(500);
};

await page.goto(BASE);
await page.getByText("CSV Data Cleaning and Normalization").first().waitFor();
await page.waitForTimeout(500);
await shot("1-catalogue");
step("catalogue lists the CSV service");

await as("Demo Buyer");
await page.getByText("CSV Data Cleaning and Normalization").first().click();
await page.getByRole("heading", { name: "What you provide" }).waitFor();
await page.setInputFiles("#source_csv", csvIn);
await page.getByText("customers.csv").waitFor();
await page.fill("#target_schema", "customer_id:integer\nemail:email\nsignup_date:date");
await page.fill("#cleaning_rules", "Trim whitespace, lowercase emails, ISO dates");
await page.selectOption("#row_removal_policy", "remove_exact_duplicates_only");
await shot("2-service-inputs");
await page.getByRole("button", { name: "Continue" }).click();
await page.getByText("Review your agreement").waitFor();
await shot("3-agreement-review");
step("agreement prepared with hash and epoch windows");
await page.getByRole("button", { name: /Agree and pay/ }).click();
await page.waitForURL(/\/jobs\/job_/);
await page.getByRole("heading", { name: "Order summary" }).waitFor();
const jobUrl = page.url();
await shot("4-job-funded");
step("job funded (simulated) " + jobUrl);

await as("CleanSheet Data");
await page.getByRole("button", { name: "Submit delivery" }).waitFor();
const files = page.locator('input[type="file"]');
await files.nth(0).setInputFiles(cleaned);
await files.nth(1).setInputFiles(report);
await page.fill('textarea[placeholder^="What you did"]', "Normalized schema, lowercased emails, ISO dates; removed one exact duplicate per approved policy.");
await page.waitForTimeout(800);
await page.getByRole("button", { name: "Submit delivery" }).click();
await page.getByText("Delivered. Waiting for the buyer.").waitFor();
await shot("5-delivered");
step("provider delivered with hashed evidence");

await as("Demo Buyer");
await page.getByRole("button", { name: "Approve and release payment" }).waitFor();
await shot("6-buyer-review");
await page.getByRole("button", { name: "Approve and release payment" }).click();
await page.getByRole("link", { name: "View completion record" }).click();
await page.getByRole("heading", { name: "Independent check" }).waitFor();
await page.waitForTimeout(500);
await shot("7-completion-record");
const body = await page.textContent("body");
if (!/Approved on first delivery/.test(body)) throw new Error("expected approved outcome");
if (await page.locator("text=✕").count()) throw new Error("a verification check failed");
step("completion record verified (no FAIL)");

await page.getByRole("link", { name: /CleanSheet Data/ }).first().click();
await page.getByRole("heading", { name: "Order history" }).waitFor();
await shot("8-provider-history");
step("provider history shows recorded outcome");

// Provider publishes a new service through the form builder
await page.setViewportSize({ width: 1280, height: 900 });
await as("CleanSheet Data");
await page.goto(BASE + "/publish");
await page.getByRole("button", { name: /Start from an example/ }).click();
await page.getByPlaceholder("e.g. CSV Data Cleaning and Normalization").fill("Spreadsheet Deduplication");
await page.getByPlaceholder("What the buyer gets, in one sentence").fill("Upload a spreadsheet export; get it back with duplicates removed and a report.");
await page.getByPlaceholder("How you work, what is included and what is not").fill("Exact and near-duplicate rows are removed under your rule, with a full report of every removed row.");
await page.getByText("Ready to publish").waitFor();
await page.getByRole("button", { name: "Publish service" }).click();
await page.getByText(/Published version 1/).waitFor();
await shot("10-published-via-form");
step("provider published a new service through the form");

// Notification bell shows the buyer's approval to the provider
await page.locator('button[aria-label="Notifications"]').click();
await page.getByText(/Approved\. Payment released to you\./).first().waitFor();
await page.keyboard.press("Escape");
step("provider notified of approval");

// Phone width check: no horizontal scroll
await page.setViewportSize({ width: 390, height: 844 });
await page.goto(jobUrl);
await page.getByRole("heading", { name: "Order summary" }).waitFor();
const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
await shot("9-job-mobile");
if (overflow > 1) throw new Error("horizontal overflow on phone width: " + overflow);
step("phone layout has no horizontal scroll");

await browser.close();
console.log("E2E OK");
