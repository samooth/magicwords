'use strict'

const crypto = require('crypto')
const { Bip39 } = require('bsv2')
const mn = require('@samooth/electrum-mnemonic')

const { splitWords, normBip39, normElectrum } = require('./normalize')
const { Bip39Dict, ElectrumDict, electrumIndex } = require('./dictionaries')
const { detectBip39Lang, detectElectrumLang, detectInvalid, canonicalize, UNDETECTED } = require('./detect')
const { langNames } = require('./languages')

// ---------------------------------------------------------------------------
// BIP39
// ---------------------------------------------------------------------------

// BIP39 only defines mnemonics of 12, 15, 18, 21 or 24 words. bsv2's
// `check()` accepts any length (e.g. 3 words), so enforce the spec here.
const BIP39_WORD_COUNTS = new Set([12, 15, 18, 21, 24])

function hasBip39WordCount(words) {
	return BIP39_WORD_COUNTS.has(splitWords(words).length)
}

// Wrap a dictionary so bsv2 always has a defined word separator.
function ensureWordlist(dictionary) {
	const list = Array.from(dictionary || [])
		.filter((w) => typeof w === 'string' && w.trim() !== '')
		.slice(0, 2048)
	// preserve bsv2's word separator (e.g. U+3000 for Japanese); Array.from drops it
	list.space = (dictionary && dictionary.space) || ' '
	return list
}

function asString(value) {
	return value == null ? '' : String(value)
}

// BIP39 seed = PBKDF2-HMAC-SHA512(NFKD(mnemonic), "mnemonic"+NFKD(passphrase),
// 2048, 64). `canonicalMnemonic` should already be canonicalized against the
// wordlist. Used directly for `skipCheck`; otherwise bsv2 derives + validates.
function bip39Seed(canonicalMnemonic, passphrase = '') {
	const mnemonic = canonicalMnemonic.normalize('NFKD')
	const salt = ('mnemonic' + asString(passphrase)).normalize('NFKD')
	return crypto.pbkdf2Sync(mnemonic, salt, 2048, 64, 'sha512')
}

// Is this a well-formed BIP39 mnemonic (word count + checksum) for `dictionary`?
function isBip39Valid(words, dictionary = Bip39Dict.en) {
	try {
		if (!hasBip39WordCount(words)) return false
		const list = ensureWordlist(dictionary)
		const canonical = canonicalize(words, list, normBip39)
		const b39 = new Bip39()
		b39.Wordlist = list
		b39.mnemonic = canonical
		return b39.check()
	} catch {
		return false
	}
}

// Derive a BIP39 seed. Returns a 64-byte Buffer.
// `dictionary` defaults to English. Canonicalizes words against the list.
// opts.skipCheck skips checksum validation AND word-count enforcement
// (words are still canonicalized).
function loadBip39(input = {}, opts = {}) {
	const { words, passphrase = '', dictionary } = input || {}
	const { skipCheck = false } = opts || {}
	const list = ensureWordlist(dictionary || Bip39Dict.en)
	const canonical = canonicalize(words, list, normBip39)
	const pass = asString(passphrase)

	if (skipCheck) {
		return bip39Seed(canonical, pass)
	}

	if (!hasBip39WordCount(words)) throw new Error('invalid BIP39 word count')

	const b39 = new Bip39()
	b39.Wordlist = list
	b39.mnemonic = canonical
	return Buffer.from(b39.toSeed(pass))
}

// ---------------------------------------------------------------------------
// Electrum
// ---------------------------------------------------------------------------

// Known Electrum seed versions, standard first (backwards compatible).
const ELECTRUM_PREFIXES = [
	mn.PREFIXES.standard,
	mn.PREFIXES.segwit,
	mn.PREFIXES['2fa'],
	mn.PREFIXES['2fa-segwit'],
].filter(Boolean)

function safeElectrumValid(words, prefix) {
	try {
		return mn.validateMnemonic(words, prefix)
	} catch {
		return false
	}
}

// Return the matching Electrum seed-version prefix, or null.
function findElectrumPrefix(words, preferred) {
	const prefixes = preferred ? [preferred] : ELECTRUM_PREFIXES
	for (const prefix of prefixes) {
		if (safeElectrumValid(words, prefix)) return prefix
	}
	return null
}

// Find a shipped Electrum wordlist that contains every word.
// `mn.validateMnemonic` only checks the seed-version HMAC, so without this a
// random phrase has a ~1/256 chance of being accepted as Electrum.
function findElectrumLang(words) {
	const tokens = splitWords(words)
	if (!tokens.length) return null

	const detected = detectElectrumLang(tokens.join(' '))
	const order = detected !== UNDETECTED ? [detected, ...Object.keys(ElectrumDict)] : Object.keys(ElectrumDict)
	const seen = new Set()
	for (const lang of order) {
		if (seen.has(lang)) continue
		seen.add(lang)
		const index = electrumIndex[lang]
		if (index && tokens.every((token) => index.has(normElectrum(token)))) return lang
	}
	return null
}

// ---------------------------------------------------------------------------
// importMnemonic
// ---------------------------------------------------------------------------

// Validate + derive seed from a BIP39 or Electrum mnemonic.
//
// input:  { words, passphrase='', lang='auto' }
//   lang: 'auto' (detect) or a BIP39 language code from Bip39Dict to try first.
// opts:   { skipCheck=false, debug=false, prefix }
//   skipCheck: skip BIP39 checksum validation when deriving the seed.
//   (standard BIP39 word counts 12/15/18/21/24 are still enforced)
//   prefix:    only accept this Electrum seed-version prefix (default: try all).
//
// returns: {
//   format: 'BIP39' | 'electrum' | false,
//   lang, langName, prefix?,
//   seed?: Buffer,
//   invalidBip39?: [{word,valid}],
//   invalidElectrum?: [{word,valid}],
//   error?: string
// }
function importMnemonic(input = {}, opts = {}) {
	const { words, passphrase = '', lang = 'auto' } = input || {}
	const { skipCheck = false, debug = false, prefix: wantedPrefix } = opts || {}
	const pass = asString(passphrase)

	const resp = { format: false }

	if (typeof words !== 'string' || words.trim() === '') {
		resp.error = 'empty mnemonic'
		return resp
	}

	// normalized copy used for detection and Electrum derivation
	const tokens = splitWords(words)
	const normalized = tokens.join(' ')
	const bip39LengthOk = BIP39_WORD_COUNTS.has(tokens.length)

	const autoDetected = detectBip39Lang(normalized)
	const forced = lang !== 'auto' && lang !== UNDETECTED && Bip39Dict[lang] ? lang : null
	const primary = forced || (autoDetected !== UNDETECTED ? autoDetected : null)
	const detElectrum = detectElectrumLang(normalized)

	// Electrum seed version + full wordlist membership (both required)
	const electrumPrefix = findElectrumPrefix(normalized, wantedPrefix)
	const electrumLang = electrumPrefix ? findElectrumLang(normalized) : null
	const electrumValid = !!(electrumPrefix && electrumLang)

	if (debug) {
		console.log('electrum:', detElectrum, 'prefix:', electrumPrefix, 'lang:', electrumLang)
		console.log('bip39 candidates:', [primary, ...Object.keys(Bip39Dict)].filter(Boolean).join(',') || 'none')
	}

	// ---- explicit `lang` wins for BIP39 (trusted as-is with skipCheck) ----
	if (forced && bip39LengthOk) {
		if (skipCheck || isBip39Valid(words, Bip39Dict[forced])) {
			return bip39Result(resp, words, pass, Bip39Dict[forced], forced, { skipCheck, debug })
		}
	}

	// ---- Electrum v2 (original ordering: before auto-detected BIP39) ----
	if (electrumValid) {
		resp.format = 'electrum'
		resp.lang = electrumLang
		resp.langName = langNames[electrumLang] || langNames.undetected
		resp.prefix = electrumPrefix
		resp.seed = mn.mnemonicToSeedSync(normalized, { passphrase: pass, prefix: electrumPrefix, skipCheck: true })
		if (debug) console.log('Electrum loaded...', resp)
		return resp
	}

	// ---- BIP39: try the detected language first, then every shipped list ----
	const candidateLangs = autoDetected !== UNDETECTED ? [autoDetected] : []
	for (const code of Object.keys(Bip39Dict)) {
		if (!candidateLangs.includes(code)) candidateLangs.push(code)
	}

	let chosen = null
	if (!skipCheck) {
		for (const cand of candidateLangs) {
			if (isBip39Valid(words, Bip39Dict[cand])) {
				chosen = cand
				break
			}
		}
	}

	if (chosen) return bip39Result(resp, words, pass, Bip39Dict[chosen], chosen, { skipCheck, debug })

	// ---- BIP39 with skipCheck: derive anyway (standard lengths only) ----
	if (skipCheck && primary && bip39LengthOk) {
		return bip39Result(resp, words, pass, Bip39Dict[primary], primary, { skipCheck, debug })
	}

	// ---- failure ----
	resp.format = false
	const dict = chosen || primary ? Bip39Dict[chosen || primary] : null
	resp.invalidBip39 = dict ? detectInvalid(normalized, dict) : false
	const eLang = electrumLang || (detElectrum !== UNDETECTED ? detElectrum : null)
	resp.invalidElectrum = eLang && ElectrumDict[eLang] ? detectInvalid(normalized, ElectrumDict[eLang], normElectrum) : false
	return resp
}

function bip39Result(resp, words, passphrase, dictionary, lang, { skipCheck, debug }) {
	try {
		resp.seed = loadBip39({ words, passphrase, dictionary }, { skipCheck })
		resp.format = 'BIP39'
		resp.lang = lang
		resp.langName = langNames[lang] || langNames.undetected
		resp.invalidBip39 = detectInvalid(words, dictionary)
		return resp
	} catch (e) {
		if (debug) console.log('bip39 error:', e.message)
		resp.format = false
		resp.error = e.message
		resp.invalidBip39 = detectInvalid(words, dictionary)
		return resp
	}
}

module.exports = { importMnemonic, loadBip39, isBip39Valid }
