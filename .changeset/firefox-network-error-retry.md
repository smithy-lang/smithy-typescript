---
"@smithy/core": patch
---

Treat Firefox's fetch network error ("NetworkError when attempting to fetch resource.", with a trailing period) as a browser network error, so it is retried.
