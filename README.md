# magicwords

**Validate, detect language/format, and derive seeds from BIP39 & Electrum mnemonics.**

Works in Node.js (CommonJS) and browsers (UMD bundle). No network access needed.

```bash
npm install magicwords
```

## Quick start

```js
const {
  importMnemonic,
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
```

## `importMnemonic(input, opts?)`

`input`:
- `words` *(string, required)* — mnemonic. NFKD-normalized; extra whitespace, case, U+3000 (Japanese) tolerated.
- `passphrase` *(string, default `''`)* — BIP39/Electrum passphrase.
- `lang` *(string, default `'auto'`)* — `'auto'` detects the BIP39 wordlist; or try one first (`'en'`, `'es'`, `'jp'`, `'fr'`, `'cz'`, `'it'`, `'kr'`, `'cns'`, `'cnt'`, `'pt'`, ...). Falls back to auto-detection; explicit `lang` prefers BIP39.

`opts`:
- `skipCheck` *(boolean, default `false`)* — derive a BIP39 seed without checksum validation.
- `debug` *(boolean, default `false`)* — log detection/validation diagnostics.

Returns:
```js
{
  format: 'BIP39' | 'electrum' | false,
  lang?: string,          // detected/forced language code
  langName?: string,
  seed?: Buffer,          // 64-byte seed
  invalidBip39?: Array<{word, valid}> | false,
  invalidElectrum?: Array<{word, valid}> | false,
  error?: string
}
```

Ordering (matches the original library): an explicit `lang` that yields a valid
BIP39 checksum wins; otherwise a valid Electrum v2 seed-version is imported as
`electrum`; otherwise a mnemonic with a fully valid BIP39 checksum is imported
as `BIP39`; otherwise `format: false`. (A phrase can theoretically satisfy both
Electrum seed-version and BIP39 checksum; pass `lang` to disambiguate.)

## `loadBip39({ words, passphrase?, dictionary? }, opts?)`

Low-level BIP39 seed derivation → 64-byte `Buffer`.
`dictionary` defaults to English (`Bip39Dict.en`). `opts.skipCheck` skips checksum validation.

```js
loadBip39({ words, passphrase: '', dictionary: Bip39Dict.en }).toString('hex')
```

## `isBip39Valid(words, dictionary)`

Word-count + checksum check. Returns `boolean`.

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

A self-contained interactive demo lives at [`test/test.html`](test/test.html) (`npm run build`, then open it).

## Re-exports

`Bip39`, `Bip32` (from [`bsv2`](https://www.npmjs.com/package/bsv2)) and
`electrum` (from [`@samooth/electrum-mnemonic`](https://www.npmjs.com/package/@samooth/electrum-mnemonic)) are re-exported.

## Development

```bash
npm install
npm test     # node:test suite incl. official BIP39 test vectors
npm run build # webpack → dist/ (browser UMD + Node CJS + module)
```

## License

ISC
