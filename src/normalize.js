'use strict'

// Combining diacritical marks (Unicode category Mn) left over after NFKD.
// NOTE: kept separate because BIP39 matching must NOT strip these
// (e.g. Japanese has distinct words `so` and `zo` = `so` + dakuten).
const COMBINING_MARKS = /[\u0300-\u036f\u1ab0-\u1aff\u1dc0-\u1dff\u20d0-\u20ff\ufe20-\ufe2f]/g

// Zero-width / BOM characters that can sneak into pasted mnemonics.
const ZERO_WIDTH = /[\u200b-\u200d\ufeff]/g

// BIP39 normalization: NFKD + lowercase. Word matching and checksum use this.
// Seed derivation itself is done by bsv2 (which applies NFKD again, harmlessly).
function normBip39(word) {
	return String(word).normalize('NFKD').toLowerCase()
}

// Electrum normalization, mirroring @samooth/electrum-mnemonic `normalizeText`:
// NFKD + lowercase + strip accents.
function normElectrum(word) {
	return String(word)
		.normalize('NFKD')
		.toLowerCase()
		.replace(COMBINING_MARKS, '')
}

// Split a mnemonic string into words. Handles NFKD, extra whitespace,
// Unicode spaces (e.g. U+3000 Japanese, U+00A0) and zero-width characters.
// NOTE: JS `\s` already covers Unicode spaces incl. U+3000 / U+00A0 / U+FEFF.
function splitWords(text) {
	return String(text || '')
		.normalize('NFKD')
		.replace(ZERO_WIDTH, '')
		.trim()
		.split(/\s+/u)
		.filter((w) => w.length > 0)
}

module.exports = { normBip39, normElectrum, splitWords }
