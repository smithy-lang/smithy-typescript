---
"@smithy/node-http-handler": patch
---

Prevent retries for HTTP/1.1 requests interrupted by NodeHttpHandler.destroy(), while preserving handler reuse and retryable socket errors unrelated to destroy().
