# magicwords

**Validate, detect language/format, derive BIP39/Electrum seeds, and derive BSV keys per BRC-157/75/208, BRC-42/43 and BRC-140.**

Works in Node.js (CommonJS and ESM) and browsers (UMD bundle). No network access needed.

```bash
npm install magicwords
```

## Quick start

```js
const {
  importMnemonic,
  generateElectrumMnemonic,
  detectBip39Lang,
  detectElectrumLang,
  detectInvalid,
  isBip39Valid,
  loadBip39,
  Bip39Dict,
  ElectrumDict,
  allLangs,
  langNames,
  Bip39,
  Bip32,
  electrum,
} = require('magicwords')

const words = 'muela mamá teatro escolar acoso mover sello gustar gemelo carro huida zona materia huir pañuelo'

console.log(importMnemonic({ words }))
// {
//   format: 'BIP39',
//   lang: 'es',
//   langName: 'Spanish',
//   seed: <Buffer 64 bytes>,
//   invalidBip39: []
// }

console.log(detectBip39Lang(words))     // 'es'
console.log(detectInvalid(words, Bip39Dict.es)) // []  (list of {word, valid:false} otherwise)

// clean Electrum v2 generation (works for every shipped list, including 1626-word ones)
const electrumPhrase = generateElectrumMnemonic({ wordlist: ElectrumDict.pt })
```

## `importMnemonic(input, opts?)`

`input`:
- `words` *(string, required)* — mnemonic. NFKD-normalized; extra whitespace, case, zero-width characters, U+3000 (Japanese) and unspaced Chinese are tolerated.
- `passphrase` *(string, default `''`)* — BIP39/Electrum passphrase.
- `lang` *(string, default `'auto'`)* — `'auto'` detects the BIP39 wordlist; or try one first (`'en'`, `'es'`, `'jp'`, `'fr'`, `'cz'`, `'it'`, `'kr'`, `'cns'`, `'cnt'`, `'pt'`, ...). Falls back to auto-detection.

`opts`:
- `skipCheck` *(boolean, default `false`)* — derive a BIP39 seed without checksum validation. Standard BIP39 word counts (12/15/18/21/24) are still enforced.
- `debug` *(boolean, default `false`)* — log detection/validation diagnostics.
- `prefix` *(string)* — only accept this Electrum seed-version prefix. Default: try `'01'`, `'100'`, `'101'`, `'102'`. Custom Electrum prefixes are supported by passing them explicitly.

Returns:
```js
{
  format: 'BIP39' | 'electrum' | false,
  lang?: string,          // detected/forced language code
  langName?: string,
  prefix?: string,        // Electrum seed version that matched ('01', '100', ...)
  seed?: Buffer,          // 64-byte seed
  invalidBip39?: Array<{word, valid}> | false,
  invalidElectrum?: Array<{word, valid}> | false,
  error?: string
}
```

Ordering (matches the original library): an explicit `lang` that yields a valid
BIP39 checksum wins (with `skipCheck`, an explicit `lang` is trusted as-is for
standard-length mnemonics);
otherwise a valid Electrum v2 seed-version **whose words all belong to a shipped
Electrum list** is imported as `electrum`; otherwise a mnemonic with a fully valid
BIP39 checksum is imported as `BIP39` (all shipped BIP39 lists are tried, not just
the detected one); otherwise `format: false`. (A phrase can theoretically satisfy
both Electrum seed-version and BIP39 checksum; pass `lang` to disambiguate.)

Electrum validation checks both the seed-version HMAC **and** wordlist membership,
so arbitrary text that happens to match the HMAC is rejected.

BIP39 validation also enforces the spec's word counts (12, 15, 18, 21 or 24 words).

## `loadBip39({ words, passphrase?, dictionary? }, opts?)`

Low-level BIP39 seed derivation → 64-byte `Buffer`.
`dictionary` defaults to English (`Bip39Dict.en`). `opts.skipCheck` skips checksum validation
and word-count enforcement (otherwise an invalid mnemonic throws).

```js
loadBip39({ words, passphrase: '', dictionary: Bip39Dict.en }).toString('hex')
```

## `isBip39Valid(words, dictionary?)`

Word-count + checksum check against `dictionary` (default English). Returns `boolean`.

## `generateElectrumMnemonic(opts?)`

Generate a clean, validated Electrum v2 mnemonic. Unlike
`electrum.generateMnemonic`, it works for **any** wordlist length (including the
1626-word Electrum lists such as Portuguese, where upstream's bit-packing drops
words) and always returns exactly `wordCount` real words, single-spaced.

```js
const phrase = generateElectrumMnemonic({ wordlist: ElectrumDict.pt })
// 12 words, electrum-valid, round-trips through importMnemonic

generateElectrumMnemonic({ wordCount: 24, prefix: electrum.PREFIXES.segwit })
```

Options: `wordlist` (default `ElectrumDict.en`), `prefix` (default
`electrum.PREFIXES.standard` / `'01'`), `wordCount` (default `12`), `maxTries`
(default `100000`). Invalid options throw.

## BIP39 entropy and BSV key derivation

These helpers are **BIP39-only** (Electrum phrases are rejected) and do not
change the existing mnemonic/seed API.

```js
const {
  mnemonicToEntropy,
  entropyToMnemonic,
  entropyToBrc157Key,
  deriveBrc157RootKey,
  deriveBrc157ProfileKey,
  deriveBrc75MasterKey,
  deriveBrc208AccountKey,
  generateBrc157Mnemonic,
  deriveBrc42PublicKey,
  deriveBrc42PrivateKey,
  brc43Invoice,
  toBrc140Shares,
  fromBrc140Shares,
  deriveBrc157BackupShares,
  recoverBrc157MnemonicFromShares,
} = require('magicwords')

const words = 'legal winner thank year wave sausage worth useful legal winner thank yellow'

// exact BIP39 entropy (16 bytes here; 32 for a 24-word wallet)
const { entropy, length, lang } = mnemonicToEntropy(words)
entropyToMnemonic(entropy) // exact same sentence
entropyToBrc157Key(entropy) // 32-byte, left-padded, valid secp256k1 scalar

// BRC-157: root key m/0'/0' and profiles m/0'/i'
const root = deriveBrc157RootKey(words)
const profile2 = deriveBrc157ProfileKey(words, 2)
// root.privateKey, root.publicKey, root.path, root.entropy, root.entropyLength

// BRC-75 (legacy): SHA-256 of the BIP39 seed
const legacy = deriveBrc75MasterKey(words)

// BRC-208: account n = BRC-157 profile n for entropy vaults
const account2 = deriveBrc208AccountKey({ words, derivation: 'profile', index: 2 })

// BRC-208: legacy/root-key vaults use BRC-42 self-child accounts
const legacyAccount2 = deriveBrc208AccountKey({
  rootPrivateKey: legacy.privateKey,
  derivation: 'self-child',
  index: 2, // invoice 2-account-account-2; index 0 is the root key
})

// BRC-42 directly + BRC-43 invoice number
const invoice = brc43Invoice(2, 'account', 'account-1') // '2-account-account-1'
const childPub = deriveBrc42PublicKey({ senderPrivateKey, recipientPublicKey, invoiceNumber: invoice })
const childPriv = deriveBrc42PrivateKey({ senderPublicKey, recipientPrivateKey, invoiceNumber: invoice })
```

Result shape:

```js
{
  privateKey: Buffer,   // 32 bytes
  publicKey: Buffer,    // 33 bytes compressed
  path: "m/0'/0'",      // null for BRC-75 and BRC-208 self-child
  standard: 'brc157' | 'brc75' | 'brc208',
  entropy?,               // BIP39 entropy bytes (not for BRC-208 self-child)
  entropyLength?,         // 16 | 20 | 24 | 28 | 32
  wordCount?,
  lang?,
  entropyKey?,            // BRC-157: 32-byte scalar for BRC-140/backup use
  derivation?,            // BRC-208: 'profile' | 'self-child'
  invoiceNumber?          // BRC-208 self-child
}
```

- `deriveBrc157RootKey()` uses the empty BIP39 passphrase by default. Pass
  `{ passphrase }` only if you understand it is a third secret that neither
  mnemonic nor shares can recover.
- BRC-157 rejects zero entropy even when the BIP39 sentence is valid, and
  rejects 32-byte values outside `[1, n-1]`.
- Imported 12–21 word mnemonics are accepted; `entropyLength` records their
  original length so they can be re-encoded exactly.
- `generateBrc157Mnemonic()` returns a fresh 24-word / 32-byte wallet:
  `{ words, entropy, entropyLength: 32, wordCount: 24, lang?, langName? }`.
- BRC-208 `profile` uses BRC-157 profiles; `self-child` uses BRC-42/43
  (`2-account-account-n`, counterparty `self`). Account 0 is always the root key.

## BRC-140 threshold backup shares

```js
// split a 32-byte key into `threshold`-of-`totalShares`
const shares = toBrc140Shares(privateKey, 2, 3) // string[]; any 2 recover
const { privateKey: recovered, integrity } = fromBrc140Shares(shares.slice(0, 2))
```

`toBrc140Shares(privateKey, threshold, totalShares)` validates `2 <= threshold
<= totalShares <= 255`; `privateKey` is a 32-byte scalar in `[1, n-1]`. Shares are
`x.y.threshold.integrity`: canonical Base58 x/y coordinates, base-10 threshold,
and an 8-hex HASH160 tag. `fromBrc140Shares` requires a quorum, rejects duplicate
coordinates and mismatched thresholds/tags, and verifies reconstruction.

**BRC-157 integration** — the backed-up subject is the entropy key, not the root
key. Record the original length to restore 12–21 word imports exactly:

```js
const backup = deriveBrc157BackupShares(words, { threshold: 2, totalShares: 3 })
// backup.shares, backup.entropyLength, backup.wordCount, backup.lang

const restored = recoverBrc157MnemonicFromShares(backup.shares.slice(0, 2), {
  entropyLength: backup.entropyLength, // or wordCount: backup.wordCount
  lang: backup.lang,
})
// restored.words === words
// deriveBrc157RootKey(restored.words).privateKey.equals(deriveBrc157RootKey(words).privateKey)
```

BRC-140 is storage/reconstruction, not threshold signing. **Wallet-level
BRC-208 work is not in `magicwords`:** account discovery scanning a
messagebox/history, local naming, reserved-request refusal, and
`self-child`-vs-`profile` restore probing. Use a wallet SDK for those.

## Languages

```js
allLangs   // union of BIP39 + Electrum codes
langNames  // { code: 'English name', ..., undetected: 'Unknown' }
Bip39Dict  // BIP39 wordlists
ElectrumDict // Electrum wordlists
```

**BIP39** (`Bip39Dict`, 2048 words each): `en`, `es`, `jp`, `it`, `pt`, `fr`, `cz`, `kr`, `cns`, `cnt`
**Electrum** (`ElectrumDict`): `en`, `es`, `cn`, `jp`, `pt`, `olden`, `nl`, `de`, `ru`, `epo`
*(codes are backwards-compatible with the original release; English name map in `langNames`.)*

Detection returns `'undetected'` when no list matches.

### BIP39 languages
`en` English · `es` Spanish · `jp` Japanese · `it` Italian · `pt` Portuguese · `fr` French ·
`cz` Czech · `kr` Korean · `cns` Chinese simplified · `cnt` Chinese traditional

### Electrum languages
`en` English · `es` Spanish · `cn` Chinese · `jp` Japanese · `pt` Portuguese ·
`olden` Old English · `nl` Dutch · `de` German · `ru` Russian · `epo` Esperanto

## Browser

```html
<script src="https://unpkg.com/magicwords/dist/magicwords.bundle.js"></script>
<script>
  const { importMnemonic } = window.magicwords
  console.log(importMnemonic({ words: '...' }))
</script>
```

A self-contained interactive demo lives at `test/test.html` in the source repository (`npm run build`, then open it).

## Re-exports

`Bip39`, `Bip32` (from [`bsv2`](https://www.npmjs.com/package/bsv2)) and
`electrum` (local Electrum v2 implementation, no external dependency) are re-exported.

## Development

```bash
npm install
npm test     # node:test suite incl. official BIP39 / BRC-42 / BRC-140 / BRC-208 vectors
npm run check:types
npm run check:package
npm run build # webpack → dist/ (browser UMD + Node CJS + ESM)

# release notes and third-party licenses
# CHANGELOG.md · THIRD_PARTY_NOTICES.md
```

## License

ISC
