---
"@smithy/core": patch
---

resolve the empty-stream fast path in streamCollector after the stream ends, so its keep-alive socket is free for the next request
