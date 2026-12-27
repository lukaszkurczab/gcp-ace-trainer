# iOS system AES for MMKV

On iOS the app encrypts its MMKV store with AES from CommonCrypto, not with the OpenSSL code bundled in MMKVCore, so it ships no encryption of its own.
`MMKVCore.podspec` takes upstream MMKVCore 2.4.0, swaps in the two files from `replacement/` and removes the bundled AES sources.
The key, AES-256-CFB128 format and files on disk do not change. Android uses its own MMKV artifact and is not affected.

After a `react-native-mmkv` upgrade, `pod install` fails if the required MMKVCore version differs or the replaced files changed upstream. Then review `replacement/` against the new sources and update the version and checksums.

Test: `scripts/qa/iosSystemAes.test.ts` (macOS only).
