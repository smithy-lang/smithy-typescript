---
"@smithy/core": patch
---

Time the adaptive retry rate limiter with performance.now() so a system clock set back no longer stalls requests.
