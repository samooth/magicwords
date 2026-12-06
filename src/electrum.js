'use strict'

// Local Electrum v2 implementation (no runtime dependency on
// @samooth/electrum-mnemonic). Compatible with the `electrum` namespace:
// PREFIXES, words(), validateMnemonic, mnemonicToSeedSync/ToSeed,
// generateMnemonic. BIP39-style seeds are NOT produced; Electrum uses
// PBKDF2-SHA512(salt="electrum"+passphrase, iterations=2048).

const crypto = require('crypto')

const PREFIXES = {
	segwit: '100',
	standard: '01',
	'2fa': '101',
	'2fa-segwit': '102',
}

// Upstream/base Electrum wordlists. `ElectrumDict` in dictionaries.js adds
// repo-provided lists and repo overrides on top of these.
const BASE_WORDS = {
	en: require('./wordlists/electrum_en.json'),
	es: require('./wordlists/electrum_es_upstream.json'),
	cn: require('./wordlists/electrum_cn.json'),
	jp: require('./wordlists/electrum_jp.json'),
}

const ZERO_WIDTH = /[\u200b-\u200d\u2060\ufeff\u180e]/g
const CJK =
	/\p{Script=Han}|\p{Script=Hiragana}|\p{Script=Katakana}|\p{Script=Hangul}|\p{Script=Bopomofo}|[\u3130-\u318f]/u

function isCJK(char) {
	return CJK.test(char)
}

// Mirrors @samooth/electrum-mnemonic normalizeText.
function normalizeText(str) {
	str = String(str == null ? '' : str)
		.normalize('NFKD')
		.toLowerCase()
		.replace(ZERO_WIDTH, '')
	// strip combining marks (accents, dakuten, etc.)
	str = Array.from(str)
		.filter((char) => !/\p{Mn}/u.test(char))
		.join('')
	// normalize whitespace
	str = str.trim().split(/\s+/u).join(' ')
	// remove spaces between CJK characters
	const chars = Array.from(str)
	const out = []
	for (let i = 0; i < chars.length; i++) {
		const char = chars[i]
		const isSpace = /\s/u.test(char)
		const prevCJK = i > 0 && isCJK(chars[i - 1])
		const nextCJK = i < chars.length - 1 && isCJK(chars[i + 1])
		if (isSpace && prevCJK && nextCJK) continue
		out.push(char)
	}
	return out.join('')
}

function validatePrefixFormat(prefix) {
	if (typeof prefix !== 'string' || !prefix.match(/^[0-9a-f]+$/i) || prefix.length > 128) {
		throw new Error('prefix must be a hex string')
	}
}

function prefixMatches(phrase, prefix) {
	const hmac = crypto.createHmac('sha512', 'Seed version')
	hmac.update(Buffer.from(normalizeText(phrase), 'utf8'))
	return hmac.digest('hex').startsWith(prefix.toLowerCase())
}

function validateMnemonic(mnemonic, prefix = PREFIXES.standard) {
	validatePrefixFormat(prefix)
	try {
		return prefixMatches(mnemonic, prefix)
	} catch {
		return false
	}
}

function mnemonicToSeedSync(mnemonic, opts = {}) {
	opts = opts || {}
	const prefix = opts.prefix === undefined ? PREFIXES.standard : opts.prefix
	validatePrefixFormat(prefix)
	if (!opts.skipCheck && !validateMnemonic(mnemonic, prefix)) {
		throw new Error('Invalid Seed Version for mnemonic')
	}
	const passphrase = opts.passphrase == null ? '' : String(opts.passphrase)
	return crypto.pbkdf2Sync(
		Buffer.from(normalizeText(mnemonic), 'utf8'),
		Buffer.from('electrum' + normalizeText(passphrase), 'utf8'),
		2048,
		64,
		'sha512',
	)
}

async function mnemonicToSeed(mnemonic, opts = {}) {
	return mnemonicToSeedSync(mnemonic, opts)
}

function words() {
	return {
		en: [...BASE_WORDS.en],
		es: [...BASE_WORDS.es],
		cn: [...BASE_WORDS.cn],
		jp: [...BASE_WORDS.jp],
	}
}

function bitlen(num) {
	return Math.ceil(Math.log2(num))
}

function randomBelow(rng, n) {
	const k = Math.max(1, Math.ceil(Math.log2(n) / 8))
	const range = Math.pow(256, k)
	const max = range - (range % n)
	let x
	do {
		const bytes = Buffer.from(rng(k))
		if (bytes.length < k) throw new Error('rng returned too few bytes')
		x = 0
		for (let i = 0; i < k; i++) x = x * 256 + bytes[i]
	} while (x >= max)
	return x % n
}

// Electrum-compatible generator. Unlike upstream `generateMnemonic`, it also
// works correctly for non-power-of-two lists; magicwords `generateElectrumMnemonic`
// is the recommended clean wrapper. `strength` maps to word count; `rng`
// can inject deterministic randomness for tests.
function generateMnemonic(opts = {}) {
	opts = opts || {}
	const prefix = opts.prefix === undefined ? PREFIXES.standard : opts.prefix
	validatePrefixFormat(prefix)

	const wordlist = opts.wordlist || words().en
	if (!Array.isArray(wordlist) || wordlist.length < 2 || !wordlist.every((w) => typeof w === 'string' && w.trim() !== '')) {
		throw new Error('wordlist must be an array of non-empty strings')
	}

	const strength = opts.strength === undefined ? 132 : opts.strength
	if (!Number.isInteger(strength) || strength < 1) throw new Error('strength must be a positive integer')
	if (prefix.length * 4 > strength / 2) {
		throw new Error(
			`strength must be at least 2x of prefix bit count to lower endless loop probability.\nprefix: ${prefix} (${prefix.length * 4} bits)\nstrength: ${strength}`,
		)
	}

	const wordBitLen = bitlen(wordlist.length)
	const wordCount = Math.ceil(strength / wordBitLen)
	const rng = opts.rng || crypto.randomBytes
	const maxTries = opts.maxTries === undefined ? 100000 : opts.maxTries
	if (!Number.isInteger(maxTries) || maxTries < 1) throw new Error('maxTries must be a positive integer')

	for (let tries = 0; tries < maxTries; tries++) {
		const out = []
		for (let i = 0; i < wordCount; i++) out.push(wordlist[randomBelow(rng, wordlist.length)])
		const phrase = out.join(' ')
		if (validateMnemonic(phrase, prefix)) return phrase
	}
	throw new Error(`could not generate a valid mnemonic with prefix "${prefix}" in ${maxTries} tries`)
}

module.exports = {
	PREFIXES,
	words,
	normalizeText,
	validateMnemonic,
	mnemonicToSeedSync,
	mnemonicToSeed,
	generateMnemonic,
}
