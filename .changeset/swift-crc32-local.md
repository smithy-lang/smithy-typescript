---
"@smithy/core": patch
---

Improve Crc32Js performance by accumulating the checksum in a local variable instead of a class field.
