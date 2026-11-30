import type { ServiceSpec } from "./spec";

/** First demo service. Data only: the marketplace core knows nothing about CSV. */
export const CSV_CLEANING_SPEC: ServiceSpec = {
  schema: "ootle-bazaar/service-spec/v1",
  name: "CSV Data Cleaning and Normalization",
  short_description: "Submit a CSV and a target schema; receive a normalized CSV that follows it, with a row-accounting report.",
  full_description:
    "The buyer uploads a CSV file and specifies the required output columns, their data types and the cleaning rules. " +
    "The provider returns a normalized CSV that follows the requested schema, plus a short report listing every row that was changed or removed and why. " +
    "Rows may only be removed under rules the buyer approved in the request.",
  category: "data-services",
  tags: ["csv", "data-cleaning", "normalization"],
  pricing: { pricing_type: "fixed", price_amount: "5000000", asset_id: "TARI", payment_terms: "Fixed price per request, held by the JobAgreement contract until settlement." },
  inputs: [
    { name: "source_csv", description: "The CSV file to clean (max 5 MB).", type: "file_reference", required: true, validation: { media_types: ["text/csv"] } },
    {
      name: "target_schema",
      description: "The columns you want back and their types, one per line, like customer_id:integer (types: text, integer, decimal, date, yes/no, email).",
      type: "string",
      required: true,
      validation: { max_length: 4000 },
      example: "customer_id:integer\nemail:email\nsignup_date:date",
    },
    { name: "cleaning_rules", description: "Plain-language cleaning rules (trim, dedupe, date format...).", type: "string", required: true, validation: { max_length: 4000 } },
    {
      name: "row_removal_policy",
      description: "Which rows may be removed.",
      type: "enum",
      required: true,
      validation: { allowed: ["never_remove", "remove_exact_duplicates_only", "remove_duplicates_and_empty_rows"] },
    },
  ],
  outputs: [
    { name: "normalized_csv", description: "The cleaned CSV.", type: "file_reference", format: "text/csv, UTF-8, header row, columns in target_schema order" },
    { name: "change_report", description: "Every removed or modified row with the rule applied.", type: "file_reference", format: "text/markdown or text/csv" },
  ],
  delivery: {
    delivery_time_value: 2,
    delivery_time_unit: "days",
    delivery_method: "Files delivered through Ootle Bazaar, each with a recorded fingerprint so you can confirm it is unchanged.",
    evidence_types: ["file fingerprint", "change report"],
  },
  acceptance_criteria: [
    { criterion_id: "schema_followed", description: "The output has exactly the columns you asked for, in your order.", required: true, validation_method: "Compare the first row with your column list" },
    { criterion_id: "required_columns_exist", description: "Every column you listed is present.", required: true, validation_method: "Check the first row" },
    { criterion_id: "types_match", description: "Every value matches its column type (numbers, dates, emails...).", required: true, validation_method: "Spot-check each column" },
    { criterion_id: "no_unapproved_row_removal", description: "No rows are removed except under the removal rule you chose.", required: true, validation_method: "Compare row counts with the change report" },
    { criterion_id: "output_accessible", description: "You can download the cleaned file.", required: true, validation_method: "Open the download link" },
    { criterion_id: "evidence_hash_matches", description: "The file you download is exactly the file that was delivered.", required: true, validation_method: "Ootle Bazaar checks the file fingerprint for you" },
  ],
  revision_policy: { revisions_allowed: true, maximum_revisions: 1, revision_conditions: "One revision if a required acceptance criterion is not met. Request within the review period." },
};

type Sample = { provider: { id: string; display_name: string; description: string }; spec: ServiceSpec };

const base = (s: Partial<ServiceSpec> & Pick<ServiceSpec, "name" | "short_description" | "full_description" | "category" | "tags" | "inputs" | "outputs" | "acceptance_criteria">): ServiceSpec => ({
  schema: "ootle-bazaar/service-spec/v1",
  pricing: { pricing_type: "fixed", price_amount: "3000000", asset_id: "TARI", payment_terms: "Fixed price per request, held by the agreement until settlement." },
  delivery: { delivery_time_value: 2, delivery_time_unit: "days", delivery_method: "Files delivered through Ootle Bazaar, each with a recorded fingerprint.", evidence_types: ["file fingerprint"] },
  revision_policy: { revisions_allowed: true, maximum_revisions: 1, revision_conditions: "One revision if a required acceptance criterion is not met." },
  ...s,
});

/** Additional sample listings shown in the preview catalogue. Category-specific detail is data only. */
export const SAMPLE_SERVICES: Sample[] = [
  {
    provider: { id: "usr_kemi", display_name: "Kemi Balogun", description: "Finance operations specialist. Turns documents into clean, structured data." },
    spec: base({
      name: "Invoice Data Extraction to JSON",
      short_description: "Send PDF-exported invoice text; get one JSON record per invoice with totals that reconcile.",
      full_description: "Provide the text of up to 50 invoices and the fields you need. Each invoice becomes a JSON object with supplier, dates, line items, tax and totals. Line items must sum to the stated total, and anything unreadable is listed, never guessed.",
      category: "document-services",
      tags: ["invoices", "json", "extraction"],
      pricing: { pricing_type: "fixed", price_amount: "8000000", asset_id: "TARI", payment_terms: "Fixed price per batch of up to 50 invoices." },
      inputs: [
        { name: "invoice_text", description: "Invoice text export (txt or json, max 5 MB).", type: "file_reference", required: true, validation: { media_types: ["text/plain", "application/json"] } },
        { name: "required_fields", description: "Fields to extract, comma separated.", type: "string", required: true, validation: { max_length: 1000 }, example: "supplier, invoice_number, issue_date, due_date, line_items, tax, total" },
        { name: "currency", description: "Currency of the invoices.", type: "enum", required: true, validation: { allowed: ["NGN", "USD", "EUR", "GBP"] } },
      ],
      outputs: [
        { name: "invoices_json", description: "Array of invoice objects.", type: "file_reference", format: "application/json, one object per invoice" },
        { name: "exceptions_report", description: "Fields that could not be read, per invoice.", type: "file_reference", format: "text/markdown" },
      ],
      acceptance_criteria: [
        { criterion_id: "valid_json", description: "Output is valid JSON with one object per invoice.", required: true, validation_method: "Parse the file; count objects" },
        { criterion_id: "fields_present", description: "Every requested field exists on every invoice object (null only if listed in the exceptions report).", required: true, validation_method: "Field check against required_fields" },
        { criterion_id: "totals_reconcile", description: "Line items plus tax equal the stated total for every invoice.", required: true, validation_method: "Recompute totals" },
        { criterion_id: "no_guessing", description: "Unreadable values are reported, not invented.", required: true, validation_method: "Spot-check against the exceptions report" },
      ],
    }),
  },
  {
    provider: { id: "usr_tunde", display_name: "Tunde Bakare", description: "Backend engineer. Writes API tests that run in CI." },
    spec: base({
      name: "REST API Test Suite from an OpenAPI Spec",
      short_description: "Upload your OpenAPI file; get a runnable test suite covering every endpoint and error response.",
      full_description: "You provide an OpenAPI 3 document and the base URL of a test environment. You receive a test suite with at least one passing test per operation and documented status codes, plus a run report from your environment.",
      category: "software-testing",
      tags: ["api", "openapi", "testing"],
      pricing: { pricing_type: "fixed", price_amount: "25000000", asset_id: "TARI", payment_terms: "Fixed price for up to 40 operations." },
      delivery: { delivery_time_value: 4, delivery_time_unit: "days", delivery_method: "Files delivered through Ootle Bazaar, each with a recorded fingerprint.", evidence_types: ["file fingerprint", "test run report"] },
      inputs: [
        { name: "openapi_document", description: "OpenAPI 3 document (json, max 5 MB).", type: "file_reference", required: true, validation: { media_types: ["application/json", "text/plain"] } },
        { name: "test_base_url", description: "Base URL of a non-production environment.", type: "url", required: true },
        { name: "framework", description: "Test framework.", type: "enum", required: true, validation: { allowed: ["jest", "pytest", "vitest"] } },
      ],
      outputs: [
        { name: "test_suite", description: "Test files as a single text bundle.", type: "file_reference", format: "text/plain bundle with file separators" },
        { name: "run_report", description: "Output of a full run against test_base_url.", type: "file_reference", format: "text/plain" },
      ],
      acceptance_criteria: [
        { criterion_id: "every_operation_covered", description: "At least one test per operationId in the document.", required: true, validation_method: "Compare operationIds to test names" },
        { criterion_id: "documented_errors_covered", description: "Every documented 4xx response has a test.", required: true, validation_method: "Compare documented responses to tests" },
        { criterion_id: "suite_runs", description: "The run report shows the suite executing to completion.", required: true, validation_method: "Read the run report" },
      ],
    }),
  },
  {
    provider: { id: "usr_zara", display_name: "Zara Ibrahim", description: "Translator, English, French and Hausa. Glossary-first." },
    spec: base({
      name: "Product Catalogue Translation with Glossary",
      short_description: "Translate product titles and descriptions into French or Hausa, following your glossary exactly.",
      full_description: "Upload a CSV of products and a glossary of terms that must be translated a fixed way. You receive the same CSV with translated columns added, row order unchanged, and a report of any glossary conflicts.",
      category: "translation",
      tags: ["translation", "french", "hausa", "ecommerce"],
      pricing: { pricing_type: "fixed", price_amount: "12000000", asset_id: "TARI", payment_terms: "Fixed price for up to 300 products." },
      inputs: [
        { name: "products_csv", description: "CSV with id, title and description columns (max 5 MB).", type: "file_reference", required: true, validation: { media_types: ["text/csv"] } },
        { name: "glossary", description: "One term per line as source=target.", type: "string", required: true, validation: { max_length: 4000 }, example: "free shipping=livraison gratuite" },
        { name: "target_language", description: "Language to translate into.", type: "enum", required: true, validation: { allowed: ["fr", "ha"] } },
      ],
      outputs: [
        { name: "translated_csv", description: "Input CSV plus title_translated and description_translated columns.", type: "file_reference", format: "text/csv, same row order as input" },
      ],
      acceptance_criteria: [
        { criterion_id: "row_count_matches", description: "Same number of rows and same order as the input.", required: true, validation_method: "Row count and id order comparison" },
        { criterion_id: "glossary_followed", description: "Every glossary term is translated exactly as specified.", required: true, validation_method: "Search for each glossary source term" },
        { criterion_id: "no_empty_translations", description: "No translated cell is empty where the source cell is not.", required: true, validation_method: "Cell check" },
      ],
    }),
  },
  {
    provider: { id: "usr_musa", display_name: "Musa Danjuma", description: "Accessibility auditor (WCAG 2.2)." },
    spec: base({
      name: "Website Accessibility Audit (WCAG 2.2 AA)",
      short_description: "Five pages audited against WCAG 2.2 AA with every issue located, explained and ranked.",
      full_description: "Give up to five public URLs. You receive an audit report listing each failed success criterion with the page, element, how to reproduce it and a suggested fix, plus a summary table.",
      category: "web-audits",
      tags: ["accessibility", "wcag", "audit"],
      pricing: { pricing_type: "fixed", price_amount: "15000000", asset_id: "TARI", payment_terms: "Fixed price for up to five pages." },
      delivery: { delivery_time_value: 3, delivery_time_unit: "days", delivery_method: "Report delivered through Ootle Bazaar with a recorded fingerprint.", evidence_types: ["file fingerprint"] },
      inputs: [
        { name: "page_urls", description: "Up to five public URLs, one per line.", type: "string", required: true, validation: { max_length: 2000 } },
        { name: "priority_flows", description: "Flows that matter most (checkout, sign-up...).", type: "string", required: false, validation: { max_length: 1000 } },
      ],
      outputs: [
        { name: "audit_report", description: "Findings with location, reproduction steps and fixes.", type: "file_reference", format: "text/markdown" },
      ],
      acceptance_criteria: [
        { criterion_id: "all_pages_covered", description: "Every submitted URL has a section in the report.", required: true, validation_method: "Compare URLs to report sections" },
        { criterion_id: "findings_located", description: "Every finding names the success criterion, page and element.", required: true, validation_method: "Check each finding has all three" },
        { criterion_id: "fixes_given", description: "Every finding includes a concrete suggested fix.", required: true, validation_method: "Check each finding" },
      ],
    }),
  },
];
