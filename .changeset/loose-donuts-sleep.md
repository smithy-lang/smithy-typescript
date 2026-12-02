---
"@smithy/server-common": patch
---

Limit deserialized JSON and CBOR server request documents to 1000 nesting levels by default. Add a maxNestingDepth server protocol option. Validate JSON and CBOR before decoding, including unmodeled members and event documents. Use a server-specific CBOR codec and preserve the existing client codecs and raw payloads. Reject null deserialized operation inputs and structural event documents with SerializationException while preserving null REST document payloads.
