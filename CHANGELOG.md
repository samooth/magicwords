# Changelog

All notable changes to `magicwords` are documented here. The project follows semantic versioning; pre-`1.0`, new features bump the minor version and fixes bump the patch version.

## [0.5.2] - 2026-12-06

### Added

- `repository`, `bugs`, `homepage`, `publishConfig`, `sideEffects`, `browser`, and broader BSV keywords in `package.json`.
- `CHANGELOG.md`.
- `THIRD_PARTY_NOTICES.md`.
- `npm run check:package`: `npm pack` + clean-room install + standalone smoke test.
- TypeScript consumer test `test/types.ts`; `npm run check:types` no longer uses `--skipLibCheck`.
- `@bsv/sdk` dev-only interoperability test for BRC-140 backup shares.
- `.editorconfig`.

### Changed

- `package.json` description now covers BIP39/Electrum + BRC-157/75/208 + BRC-42/43 + BRC-140.
- CI adds `npm audit --omit=dev`, `npm run check:package`, `npm pack`, `npm run check:no-runtime-deps`, `npm run check:types`.
- `prepublishOnly` uses `npm run check:package`.
- Package `files` ships changelog + third-party notices.

## [0.5.1] - 2026-12-06

### Added

- Local `electrum` namespace tests: `generateMnemonic`, `mnemonicToSeed`, `mnemonicToSeedSync`, `normalizeText`, `PREFIXES`, `words()`, `maxTries`.
- `maxTries` validation for `electrum.generateMnemonic`.
- `npm run check:types`; `typescript` dev dependency; CI typecheck.
- `ElectrumNamespace.normalizeText`, `maxTries` types.

### Fixed

- `normElectrum` strips all Unicode `Mn` combining marks.
- `electrum.normalizeText` strips zero-width characters.

## [0.5.0] - 2026-12-06

### Removed

- `@samooth/electrum-mnemonic` dependency; `vendor/samooth-electrum-mnemonic-2.0.1.tgz`.

### Added

- Local Electrum v2 implementation (`src/electrum.js`): `PREFIXES`, `words()`, `validateMnemonic`, `mnemonicToSeedSync`, `mnemonicToSeed`, `generateMnemonic`, `normalizeText`.
- Electrum wordlists `electrum_cn.json`, `electrum_jp.json`, `electrum_es_upstream.json`.
- No runtime dependencies (`check:no-runtime-deps`).
- CI clean-room standalone install (`.github/workflows/ci.yml`).

### Changed

- `electrum` namespace remains `@samooth/electrum-mnemonic`-compatible but uses a local implementation.
- `ElectrumDict` uses bundled wordlists instead of `mn.words()`.
- `generateMnemonic` local implementation is correct for non-power-of-two lists.

## [0.4.1] - 2026-12-06

### Fixed

- README/API docs: `loadBip39` `skipCheck` skips checksum **and** word-count; `importMnemonic` `skipCheck` still enforces BIP39 word counts.
- `index.d.ts` `skipCheck` docs.

## [0.4.0] - 2026-12-06

### Added

- BRC-42 pure-BigInt secp256k1 derivation: `deriveBrc42PublicKey`, `deriveBrc42PrivateKey`.
- BRC-43 invoice helper `brc43Invoice`.
- BRC-208 `self-child` derivation (`2-account-account-n`, counterparty `self`); `profile` + `self-child`.
- BRC-140 threshold shares: `toBrc140Shares`, `fromBrc140Shares`.
- BRC-157 + BRC-140: `deriveBrc157BackupShares`, `recoverBrc157MnemonicFromShares`.
- Official BRC-42/BRC-140/BRC-208 test vectors; CJS/ESM/UMD rebuild.

### Changed

- `DerivedKey` entropy fields optional; `derivation` includes `self-child`; `invoiceNumber`.

## [0.3.0] - 2026-12-06

### Added

- BIP39 entropy `mnemonicToEntropy`, `entropyToMnemonic`, `entropyToBrc157Key`.
- BRC-157 root/profile: `deriveBrc157RootKey`, `deriveBrc157ProfileKey`, `generateBrc157Mnemonic`.
- BRC-75 `deriveBrc75MasterKey`.
- BRC-208 profile `deriveBrc208AccountKey`.
- Secp256k1 scalar `[1, n-1]` validation; 24-word BRC-157 generation.
- TypeScript + README + CJS/ESM/UMD.

## [0.2.1] - 2026-12-05

### Fixed

- Electrum garbage rejection, wordlist membership, zero-width normalization, unspaced Chinese, seed-version prefixes, `opts.prefix`.
- BIP39 all-language fallback, `skipCheck` + explicit `lang`, passphrase coercion, `isBip39Valid` default, BIP39 word counts.
- Standalone packaging, no runtime `file:` dependency, `exports`, ESM, browser-safe types, `prepublishOnly`, `dist` rebuild.
- `detectInvalid` custom normalization; `detectElectrumLang` invalid `normElectrum`.
- `generateElectrumMnemonic` validation; Portuguese 1626-word Electrum.

## [0.2.0]

- Baseline `magicwords` restructure: BIP39/Electrum validation + seed derivation, dictionaries, detection, `generateElectrumMnemonic`, bundled `dist`, tests, README.

## [0.1.0]

- Original package baseline.
