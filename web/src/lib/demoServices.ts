import type { ServiceSpec } from "./spec";

/**
 * An example specification used only to pre-fill the publish form in practice mode. It is not stored or listed
 * anywhere. Data only: the marketplace core knows nothing about CSV.
 */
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
