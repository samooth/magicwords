'use strict'

const { normBip39, normElectrum, splitWords } = require('./normalize')
const { Bip39Dict, ElectrumDict, bip39Index, electrumIndex } = require('./dictionaries')

const UNDETECTED = 'undetected'

// Score a mnemonic against every dictionary in `index`, pick the best match.
// `norm` must match the one used to build `index`.
function bestMatch(words, index, norm, minMatches) {
	const tokens = words.map(norm)
	let best = null
	let bestCount = 0
	for (const [lang, map] of Object.entries(index)) {
		let count = 0
		for (const token of tokens) if (map.has(token)) count++
		// strictly greater keeps first-listed language on ties
		if (count > bestCount) {
			bestCount = count
			best = lang
		}
	}
	return bestCount >= minMatches ? best : null
}

// Detect which BIP39 wordlist a mnemonic draws from.
// Returns a language code (e.g. "en", "es", "jp", "cns", ...) or "undetected".
function detectBip39Lang(words) {
	const tokens = splitWords(words)
	if (!tokens.length) return UNDETECTED
	return bestMatch(tokens, bip39Index, normBip39, 3) || UNDETECTED
}

// Detect which Electrum wordlist a mnemonic draws from.
// Returns a language code (e.g. "en", "es", "cn", "jp", "de", ...) or "undetected".
function detectElectrumLang(words) {
	const tokens = splitWords(words)
	if (!tokens.length) return UNDETECTED
	return bestMatch(tokens, electrumIndex, normElectrum, 3) || UNDETECTED
}

// List words in `words` that are not in `dict`.
// Returns [{ word, valid }] for invalid words only; [] if everything matches.
// `dict` must be an array wordlist; pass `Bip39Dict.x` / `ElectrumDict.x`.
// `norm` defaults to BIP39 normalization; pass `normElectrum` for Electrum lists.
// `false` if args are missing/invalid.
function detectInvalid(words, dict, norm = normBip39) {
	if (!words || typeof words !== 'string') return false
	if (!Array.isArray(dict)) return false
	const set = new Set(dict.map(norm))
	return splitWords(words)
		.map((word) => ({ word, valid: set.has(norm(word)) }))
		.filter(({ valid }) => !valid)
}

// Canonicalize a mnemonic against a dictionary: map each word to its exact
// list entry when it matches (NFKD + case insensitive), keep unknowns as-is.
function canonicalize(words, dict, norm = normBip39) {
	const map = canonicalIndex(dict, norm)
	const space = dict.space || ' '
	return splitWords(words)
		.map((w) => map.get(norm(w)) || w)
		.join(space)
}

function canonicalIndex(dict, norm) {
	const map = new Map()
	for (const word of dict) {
		const key = norm(word)
		if (!map.has(key)) map.set(key, word)
	}
	return map
}

module.exports = {
	detectBip39Lang,
	detectElectrumLang,
	detectInvalid,
	canonicalize,
	UNDETECTED,
	// expose dictionaries for convenience
	Bip39Dict,
	ElectrumDict,
}
