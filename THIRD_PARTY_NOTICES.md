# Third-party notices

`magicwords` itself is licensed under ISC; see `LICENSE`.

This package reuses wordlists and compatibility knowledge from third-party projects, and `dist/` may bundle third-party code. Their notices are reproduced below. Webpack-generated `dist/*.LICENSE.txt` files are shipped as emitted.

## @samooth/electrum-mnemonic

- **Use:** `@samooth/electrum-mnemonic` v2.0.1 compatibility; bundled Electrum wordlists (`en`, `es`, `cn`, `jp`, `pt`) and normalization/seed-version behavior. The runtime package no longer requires `@samooth/electrum-mnemonic`; `src/electrum.js` is a local implementation. Bundled wordlists are copied from the upstream package.
- **License:** MIT

```text
MIT License

Copyright (c) samooth

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## bsv2

- **Use:** `bsv2` BIP39/BIP32 primitives and re-exports; bundled into `dist/`.
- **License:** MIT. See the package's `LICENSE` and generated `dist/magicwords.*.LICENSE.txt`.

```text
MIT License

Copyright (c) 2015 JP Richardson

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## BIP39 wordlists

- **Use:** BIP39 language wordlists (`bip39_*.json`, `Bip39Dict`) from `bsv2` / `bitcoinjs/bip39`-style sources.
- **License:** MIT; see generated `dist/magicwords.*.LICENSE.txt`.

## Electrum wordlists

- **Use:** Electrum v1/v2 lists (`oldenglish.json`, `dutch.json`, `russian.json`, `german.json`, `electrum_esperanto.json`, `electrum_pt.json`, etc.).
- **License:** same upstream projects; see generated `dist/magicwords.*.LICENSE.txt` where emitted. Electrum itself is MIT; individual wordlist files are public-domain data.

## Bundled dependencies in `dist/`

`webpack` bundles `bsv2`, `buffer`, `crypto-browserify`, `stream-browserify`, `util`, `process`, `base-x`, `bn.js`, `elliptic`, `inherits`, `safe-buffer`, `randombytes`, `create-hash`, `create-hmac`, `pbkdf2`, `ripemd160`, `sha.js`, `hash-base`, `md5.js`, `ripemd`, `cipher-base`, `readable-stream`, `events`, `string_decoder`, `util-deprecate`, and other transitive packages. Their licenses are emitted to `dist/magicwords.*.LICENSE.txt` and/or preserved in `node_modules/<package>/LICENSE` for developers. `@samooth/electrum-mnemonic` is no longer bundled as an npm dependency; its copied wordlists are covered above.
