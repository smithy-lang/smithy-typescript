---
"@smithy/core": minor
---

Add a `clock` option to `DefaultRateLimiterOptions` to set the time source `DefaultRateLimiter` reads, for example `performance`. It defaults to `Date`, so nothing changes unless it is set. The limiter also no longer treats a time reading of 0 as "not started".
