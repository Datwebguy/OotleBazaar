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
const as = async (label) => { await page.selectOption('select[aria-label="Demo identity"]', { label }); await page.waitForTimeout(400); };

await page.goto(BASE);
await page.getByText("CSV Data Cleaning and Normalization").first().waitFor();
await shot("1-catalogue");
step("catalogue lists the CSV service");

await as("Bola Adeyemi (demo buyer)");
await page.getByText("CSV Data Cleaning and Normalization").first().click();
await page.getByRole("heading", { name: "Required inputs" }).waitFor();
await page.setInputFiles("#source_csv", csvIn);
await page.getByText("Uploaded customers.csv").waitFor();
await page.fill("#target_schema", "customer_id:integer\nemail:email\nsignup_date:date");
await page.fill("#cleaning_rules", "Trim whitespace, lowercase emails, ISO dates");
await page.selectOption("#row_removal_policy", "remove_exact_duplicates_only");
await shot("2-service-inputs");
await page.getByRole("button", { name: "Prepare agreement" }).click();
await page.getByText("Review the agreement").waitFor();
await shot("3-agreement-review");
step("agreement prepared with hash and epoch windows");
await page.getByRole("button", { name: /Confirm and fund/ }).click();
await page.waitForURL(/\/jobs\/job_/);
await page.getByRole("heading", { name: "Contract state" }).waitFor();
const jobUrl = page.url();
await shot("4-job-funded");
step("job funded (simulated) " + jobUrl);

await as("Ada Okafor (demo provider)");
await page.getByText("Submit delivery").first().waitFor();
const files = page.locator('input[type="file"]');
await files.nth(0).setInputFiles(cleaned);
await files.nth(1).setInputFiles(report);
await page.fill('textarea[placeholder^="What you did"]', "Normalized schema, lowercased emails, ISO dates; removed one exact duplicate per approved policy.");
await page.waitForTimeout(800);
await page.getByRole("button", { name: "Submit delivery" }).click();
await page.getByText("Delivery 1").waitFor();
await shot("5-delivered");
step("provider delivered with hashed evidence");

await as("Bola Adeyemi (demo buyer)");
await page.getByRole("button", { name: "Approve and release payment" }).waitFor();
await shot("6-buyer-review");
await page.getByRole("button", { name: "Approve and release payment" }).click();
await page.getByRole("link", { name: "View completion record" }).click();
await page.getByRole("heading", { name: "Independent re-verification" }).waitFor();
await page.waitForTimeout(500);
await shot("7-completion-record");
const body = await page.textContent("body");
if (!/Outcome: approved/.test(body)) throw new Error("expected approved outcome");
if (/FAIL/.test(body)) throw new Error("a verification check failed");
step("completion record verified (no FAIL)");

await page.getByRole("link", { name: "Ada Okafor (demo provider)" }).click();
await page.getByRole("heading", { name: "Recorded outcomes" }).waitFor();
await shot("8-provider-history");
step("provider history shows recorded outcome");

// Phone width check: no horizontal scroll
await page.setViewportSize({ width: 390, height: 844 });
await page.goto(jobUrl);
await page.getByRole("heading", { name: "Contract state" }).waitFor();
const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
await shot("9-job-mobile");
if (overflow > 1) throw new Error("horizontal overflow on phone width: " + overflow);
step("phone layout has no horizontal scroll");

await browser.close();
console.log("E2E OK");
