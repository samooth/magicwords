'use strict'

const crypto = require('crypto')
const { Bip39 } = require('bsv2')
const mn = require('@samooth/electrum-mnemonic')

const { splitWords, normBip39 } = require('./normalize')
const { Bip39Dict, ElectrumDict } = require('./dictionaries')
const { detectBip39Lang, detectElectrumLang, detectInvalid, canonicalize, UNDETECTED } = require('./detect')
const { langNames } = require('./languages')

// ---------------------------------------------------------------------------
// BIP39
// ---------------------------------------------------------------------------

// Wrap a dictionary so bsv2 always has a defined word separator.
function ensureWordlist(dictionary) {
	const list = Array.from(dictionary || [])
		.filter((w) => typeof w === 'string' && w.trim() !== '')
		.slice(0, 2048)
	// preserve bsv2's word separator (e.g. U+3000 for Japanese); Array.from drops it
	list.space = (dictionary && dictionary.space) || ' '
	return list
}

// BIP39 seed = PBKDF2-HMAC-SHA512(NFKD(mnemonic), "mnemonic"+NFKD(passphrase),
// 2048, 64). `canonicalMnemonic` should already be canonicalized against the
// wordlist. Used directly for `skipCheck`; otherwise bsv2 derives + validates.
function bip39Seed(canonicalMnemonic, passphrase = '') {
	const mnemonic = canonicalMnemonic.normalize('NFKD')
	const salt = ('mnemonic' + String(passphrase || '')).normalize('NFKD')
	return crypto.pbkdf2Sync(mnemonic, salt, 2048, 64, 'sha512')
}

// Is this a well-formed BIP39 mnemonic (word count + checksum) for `dictionary`?
function isBip39Valid(words, dictionary) {
	try {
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
// opts.skipCheck skips checksum validation (words are still canonicalized).
function loadBip39({ words, passphrase = '', dictionary } = {}, opts = {}) {
	const list = ensureWordlist(dictionary || Bip39Dict.en)
	const canonical = canonicalize(words, list, normBip39)

	if (opts.skipCheck) {
		return bip39Seed(canonical, passphrase)
	}

	const b39 = new Bip39()
	b39.Wordlist = list
	b39.mnemonic = canonical
	return Buffer.from(b39.toSeed(passphrase))
}

// ---------------------------------------------------------------------------
// importMnemonic
// ---------------------------------------------------------------------------

const ELECTRUM_PREFIX = mn.PREFIXES.standard

// Validate + derive seed from a BIP39 or Electrum mnemonic.
//
// input:  { words, passphrase='', lang='auto' }
//   lang: 'auto' (detect) or a BIP39 language code from Bip39Dict to try first.
// opts:   { skipCheck=false, debug=false }
//   skipCheck: skip BIP39 checksum validation when deriving the seed.
//
// returns: {
//   format: 'BIP39' | 'electrum' | false,
//   lang, langName,
//   seed?: Buffer,
//   invalidBip39?: [{word,valid}],
//   invalidElectrum?: [{word,valid}],
//   error?: string
// }
function importMnemonic(input = {}, opts = {}) {
	const { words, passphrase = '', lang = 'auto' } = input || {}
	const { skipCheck = false, debug = false } = opts || {}

	const resp = { format: false }

	if (typeof words !== 'string' || words.trim() === '') {
		resp.error = 'empty mnemonic'
		return resp
	}

	// normalized copy used for detection; original kept for seed derivation
	const tokens = splitWords(words)
	const normalized = tokens.join(' ')

	// language candidates: explicit `lang` first, then auto-detected.
	const autoDetected = detectBip39Lang(normalized)
	const forced = lang !== 'auto' && lang !== UNDETECTED && Bip39Dict[lang] ? lang : null
	const primary = forced || (autoDetected !== UNDETECTED ? autoDetected : null)
	const candidates = [primary]
	if (forced && autoDetected !== UNDETECTED && autoDetected !== forced) candidates.push(autoDetected)

	const detElectrum = detectElectrumLang(normalized)

	if (debug) {
		console.log('electrum:', detElectrum)
		console.log('bip39 candidates:', candidates.filter(Boolean).join(',') || 'none')
	}

	// gather validity signals once
	const electrumValid = safeElectrumValid(words)

	// pick first candidate whose checksum validates
	let chosen = null
	if (!skipCheck) {
		for (const cand of candidates) {
			if (cand && isBip39Valid(words, Bip39Dict[cand])) {
				chosen = cand
				break
			}
		}
	}

	const dictionary = (chosen || primary ? Bip39Dict[chosen || primary] : null) || null

	// ---- explicit `lang` forcing a valid BIP39 dictionary wins ----
	if (forced && chosen === forced) return bip39Result(resp, words, passphrase, Bip39Dict[chosen], chosen, { skipCheck, debug })

	// ---- Electrum v2 (original ordering: checked first) ----
	if (electrumValid) {
		resp.format = 'electrum'
		resp.lang = detElectrum
		resp.langName = langNames[detElectrum] || langNames.undetected
		resp.seed = mn.mnemonicToSeedSync(words, { passphrase, prefix: ELECTRUM_PREFIX, skipCheck: true })
		if (debug) console.log('Electrum loaded...', resp)
		return resp
	}

	// ---- BIP39 ----
	if (chosen) return bip39Result(resp, words, passphrase, Bip39Dict[chosen], chosen, { skipCheck, debug })

	// ---- BIP39 with skipCheck: derive anyway ----
	if (skipCheck && primary) return bip39Result(resp, words, passphrase, Bip39Dict[primary], primary, { skipCheck, debug })

	// ---- failure ----
	resp.format = false
	resp.invalidBip39 = dictionary ? detectInvalid(words, dictionary) : false
	resp.invalidElectrum = detectInvalid(words, ElectrumDict[detElectrum]) || false
	return resp
}


function safeElectrumValid(words) {
	try {
		return mn.validateMnemonic(words, ELECTRUM_PREFIX)
	} catch {
		return false
	}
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
