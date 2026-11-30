# Service Specification

## Purpose

A service specification describes what a provider offers in a form readable by both humans and software.

Every job must reference a specific published version.

## Required fields

### Identity
- `service_id`
- `provider_id`
- `version`
- `status`
- `created_at`
- `updated_at`

### Description
- `name`
- `short_description`
- `full_description`
- `category`
- `tags`

### Commercial terms
- `price_amount`
- `asset_id`
- `pricing_type`
- `payment_terms`

For the MVP, use a fixed price per service request.

### Inputs
Each input must define:
- `name`
- `description`
- `type`
- `required`
- `validation`
- `example`, where useful

Supported types should include:
- String.
- Number.
- Integer.
- Boolean.
- Enum.
- URL or file reference.
- Structured object.

### Outputs
Each output must define:
- `name`
- `description`
- `type`
- `format`
- `validation`
- `example`, where useful.

### Delivery
- `delivery_time_value`
- `delivery_time_unit`
- `delivery_method`
- `evidence_types`

### Acceptance
Acceptance criteria must be explicit and checkable.

Each criterion should include:
- `criterion_id`
- `description`
- `required`
- `validation_method`

Avoid subjective criteria where a checkable condition is possible.

### Revision policy
- `revisions_allowed`
- `maximum_revisions`
- `revision_conditions`

### Review period
- `review_period_value`
- `review_period_unit`

The actual on-chain deadline representation must be based on verified Tari epoch semantics.

## Versioning

Published service versions are immutable from the perspective of existing jobs.

When a provider edits a published service:
1. Create a new version.
2. Validate the new specification.
3. Canonicalize the data.
4. Calculate its cryptographic hash.
5. Store the new version.
6. Preserve previous versions.

An existing job must never change its referenced service version because a provider edited the listing.

## Canonicalization and hashing

Do not assume ordinary `JSON.stringify` produces a canonical representation.

Use a deterministic serialization process.

RFC 8785 JSON Canonicalization Scheme is a suitable candidate for JSON specifications.

The same canonicalization implementation and hash algorithm must be used consistently across:
- Frontend.
- Backend.
- Agent interface.
- Contract integration.
- Verification tools.

Record the canonicalization version and hash algorithm.

## Validation

Reject a service publication when:
- Required fields are missing.
- Price is invalid.
- Asset is unsupported.
- Input schema is malformed.
- Output schema is malformed.
- Acceptance criteria are empty.
- Delivery timeframe is invalid.
- Revision policy conflicts with the agreement rules.

## Example service

This is an illustrative example, not a selected launch category.

```json
{
  "service_id": "service_example_001",
  "provider_id": "provider_example_001",
  "version": 1,
  "name": "Structured Document Conversion",
  "short_description": "Convert supplied documents into a defined structured format.",
  "category": "document-services",
  "price_amount": "5.000000",
  "asset_id": "TARI",
  "inputs": [
    {
      "name": "source_document",
      "type": "file_reference",
      "required": true
    },
    {
      "name": "target_format",
      "type": "enum",
      "required": true,
      "validation": {
        "allowed": ["markdown", "json", "csv"]
      }
    }
  ],
  "outputs": [
    {
      "name": "converted_document",
      "type": "file_reference",
      "format": "selected target format"
    }
  ],
  "delivery_time_value": 24,
  "delivery_time_unit": "hours",
  "acceptance_criteria": [
    {
      "criterion_id": "format_valid",
      "description": "Output matches the selected format.",
      "required": true
    },
    {
      "criterion_id": "content_present",
      "description": "Output contains the supplied document's required content.",
      "required": true
    }
  ],
  "maximum_revisions": 1
}
```

The example illustrates the data structure only. It does not establish the first service category for the MVP.
