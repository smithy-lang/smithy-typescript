---
"@smithy/server-common": minor
---

Expose the configured service logger as an optional property in operation contexts and schema interceptor hooks. Log request exceptions at error level and warn once per request for metrics recording failures. Warn when no protocol accepts a request. Retain rejection diagnostics and keep successful requests with working metrics silent.
