---
"@smithy/node-http-handler": patch
---

Honor Node's opted-in environment proxy configuration for owned HTTP and HTTPS agents, including `Expect: 100-continue` requests, while preserving explicit agent overrides.
