---
"@smithy/core": patch
"@smithy/server-common": patch
---

Limit JSON and CBOR server request documents to 1000 nesting levels by default. Add a `maxNestingDepth` server protocol option. Check JSON before native parsing and CBOR during decoding, including unmodeled members and event documents. Preserve raw payloads and client codec defaults.
