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
      description: "Required output columns and types, one per line as column:type (types: string, integer, decimal, date, boolean, email).",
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
    delivery_method: "Files uploaded to Ootle Bazaar delivery storage; SHA-256 of each file recorded.",
    evidence_types: ["file_sha256", "change_report"],
  },
  acceptance_criteria: [
    { criterion_id: "schema_followed", description: "Output follows the requested schema (column names and order).", required: true, validation_method: "Header row compared with target_schema" },
    { criterion_id: "required_columns_exist", description: "Every column in target_schema exists in the output.", required: true, validation_method: "Header check" },
    { criterion_id: "types_match", description: "Values in each column match the declared data type.", required: true, validation_method: "Per-column type check on every row" },
    { criterion_id: "no_unapproved_row_removal", description: "No rows removed except under the approved row_removal_policy.", required: true, validation_method: "Row count reconciliation against the change report" },
    { criterion_id: "output_accessible", description: "The output file is accessible to the buyer.", required: true, validation_method: "File fetch succeeds" },
    { criterion_id: "evidence_hash_matches", description: "The SHA-256 of the delivered file matches the recorded evidence hash.", required: true, validation_method: "Recompute SHA-256 of the downloaded file" },
  ],
  revision_policy: { revisions_allowed: true, maximum_revisions: 1, revision_conditions: "One revision if a required acceptance criterion is not met. Request within the review period." },
};
