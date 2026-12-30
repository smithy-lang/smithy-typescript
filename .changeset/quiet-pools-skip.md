---
"@smithy/node-http-handler": patch
---

avoid leasing closed HTTP/2 sessions and mark HEADERS frame errors as retryable
