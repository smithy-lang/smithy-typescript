---
"@smithy/core": minor
---

Add a `maxPendingBytes` option (`ShaWebCryptoOptions`) to `Sha256WebCrypto` to configure how much input is buffered for crypto.subtle before falling back to Sha256Js, and `Sha256WebCrypto.withOptions()` to get a constructor with the options applied, for use in the `checksumAlgorithms` client config.
