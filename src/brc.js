'use strict'

// BRC-157 (entropy-rooted backup), BRC-75 (legacy mnemonic master key) and
// BRC-208 (profile account roots). These helpers are intentionally kept
// separate from `importMnemonic`: the BRCs are BIP-39-only and must never
// silently accept an Electrum mnemonic.

const crypto = require('crypto')
const { Bip39, Bip32, Hash, PrivKey, PubKey, Bn } = require('bsv2')

const { Bip39Dict } = require('./dictionaries')
const { splitWords, normBip39 } = require('./normalize')
const { detectBip39Lang, UNDETECTED } = require('./detect')
const { langNames } = require('./languages')
const { deriveBrc208SelfChild } = require('./brc42')
const { toBrc140Shares, fromBrc140Shares } = require('./brc140')

const BIP39_WORD_COUNTS = new Set([12, 15, 18, 21, 24])
const ENTROPY_LENGTHS = new Set([16, 20, 24, 28, 32])
const SECP256K1_N = BigInt('0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEBAAEDCE6AF48A03BBFD25E8CD0364141')
const MAX_HARDENED_INDEX = 0x7fffffff

const BIP39_INDEX = Object.fromEntries(
	Object.entries(Bip39Dict).map(([lang, list]) => {
		const map = new Map()
		for (let i = 0; i < list.length; i++) {
			const key = normBip39(list[i])
			if (!map.has(key)) map.set(key, i)
		}
		return [lang, map]
	}),
)

function asBuffer(value) {
	if (Buffer.isBuffer(value)) return value
	if (value instanceof Uint8Array) return Buffer.from(value)
	throw new Error('expected a Buffer or Uint8Array')
}

function asString(value) {
	return value == null ? '' : String(value)
}

function hashBits(buffer) {
	const hash = crypto.createHash('sha256').update(buffer).digest()
	let bits = ''
	for (const byte of hash) bits += byte.toString(2).padStart(8, '0')
	return bits
}

function indicesToEntropy(indices) {
	const totalBits = indices.length * 11
	const checksumBits = totalBits / 33
	const entropyBits = totalBits - checksumBits
	if (!Number.isInteger(checksumBits) || entropyBits % 8 !== 0) return null

	let bits = ''
	for (const index of indices) bits += index.toString(2).padStart(11, '0')
	const entropyBin = bits.slice(0, entropyBits)
	const checksumBin = bits.slice(entropyBits)
	const entropy = Buffer.alloc(entropyBits / 8)
	for (let i = 0; i < entropy.length; i++) {
		entropy[i] = parseInt(entropyBin.slice(i * 8, i * 8 + 8), 2)
	}
	return hashBits(entropy).slice(0, checksumBits) === checksumBin ? entropy : null
}

function decodeBip39(words, opts = {}) {
	const tokens = splitWords(words)
	if (!BIP39_WORD_COUNTS.has(tokens.length)) throw new Error('invalid BIP39 word count')

	const candidates = []
	if (opts.lang && Bip39Dict[opts.lang]) candidates.push(opts.lang)
	const detected = detectBip39Lang(tokens.join(' '))
	if (detected !== UNDETECTED && !candidates.includes(detected)) candidates.push(detected)
	for (const lang of Object.keys(Bip39Dict)) {
		if (!candidates.includes(lang)) candidates.push(lang)
	}

	for (const lang of candidates) {
		const map = BIP39_INDEX[lang]
		const indices = []
		let ok = true
		for (const token of tokens) {
			const index = map.get(normBip39(token))
			if (index === undefined) {
				ok = false
				break
			}
			indices.push(index)
		}
		if (!ok) continue

		const entropy = indicesToEntropy(indices)
		if (!entropy) continue

		const list = Bip39Dict[lang]
		return {
			lang,
			dictionary: list,
			tokens,
			indices,
			entropy,
			canonical: indices.map((index) => list[index]).join(list.space || ' '),
			wordCount: tokens.length,
		}
	}

	throw new Error('invalid BIP39 mnemonic')
}

function encodeWordlist(opts = {}) {
	if (opts.wordlist !== undefined) {
		if (!Array.isArray(opts.wordlist) || opts.wordlist.length < 2048) {
			throw new Error('wordlist must be a 2048-word array')
		}
		return opts.wordlist
	}
	const lang = opts.lang || 'en'
	const list = Bip39Dict[lang]
	if (!list) throw new Error(`unknown BIP39 language: ${lang}`)
	return list
}

// Decode a BIP-39 mnemonic to its exact entropy bytes.
//
// Returns { entropy, length, wordCount, lang, langName }.
// The checksum and word count are always validated. This is a generic BIP-39
// helper: it does not reject zero entropy (BRC-157 does via
// `entropyToBrc157Key`).
function mnemonicToEntropy(words, opts = {}) {
	const info = decodeBip39(words, opts)
	return {
		entropy: info.entropy,
		length: info.entropy.length,
		wordCount: info.wordCount,
		lang: info.lang,
		langName: langNames[info.lang] || langNames.undetected,
	}
}

// Encode 16, 20, 24, 28 or 32 bytes of entropy as a BIP-39 mnemonic.
// `opts.wordlist` or `opts.lang` select the wordlist (default English).
function entropyToMnemonic(entropy, opts = {}) {
	const bytes = asBuffer(entropy)
	if (!ENTROPY_LENGTHS.has(bytes.length)) {
		throw new Error('entropy must be 16, 20, 24, 28 or 32 bytes')
	}
	const list = encodeWordlist(opts)
	const checksumBits = bytes.length / 4

	let bits = ''
	for (const byte of bytes) bits += byte.toString(2).padStart(8, '0')
	bits += hashBits(bytes).slice(0, checksumBits)

	const words = []
	for (let i = 0; i < bits.length / 11; i++) {
		words.push(list[parseInt(bits.slice(i * 11, i * 11 + 11), 2)])
	}
	return words.join(list.space || ' ')
}

// Left-pad imported entropy to 32 bytes and validate it as a secp256k1 scalar.
// BRC-157 requires `[1, n-1]`; a valid BIP-39 phrase such as
// "abandon x11 about" decodes to zero and must be rejected here.
function entropyToBrc157Key(entropy) {
	const bytes = asBuffer(entropy)
	if (!ENTROPY_LENGTHS.has(bytes.length)) {
		throw new Error('entropy must be 16, 20, 24, 28 or 32 bytes')
	}
	const key = Buffer.alloc(32)
	bytes.copy(key, 32 - bytes.length)
	const scalar = BigInt('0x' + key.toString('hex'))
	if (scalar < 1n || scalar >= SECP256K1_N) {
		throw new Error('entropy is not a valid secp256k1 scalar')
	}
	return key
}

function assertIndex(index) {
	if (!Number.isInteger(index) || index < 0 || index > MAX_HARDENED_INDEX) {
		throw new Error(`index must be an integer in [0, ${MAX_HARDENED_INDEX}]`)
	}
}

function bip39Seed(info, passphrase) {
	const b39 = new Bip39()
	b39.Wordlist = info.dictionary
	b39.mnemonic = info.canonical
	return b39.toSeed(asString(passphrase)) // bsv2's internal Buffer (required by Bip32)
}

function derivedKey(node, info, path, standard) {
	return {
		privateKey: Buffer.from(node.privKey.bn.toBuffer({ size: 32 })),
		publicKey: Buffer.from(node.pubKey.toString(), 'hex'),
		path,
		standard,
		entropy: info.entropy,
		entropyLength: info.entropy.length,
		wordCount: info.wordCount,
		lang: info.lang,
		langName: langNames[info.lang] || langNames.undetected,
	}
}

function deriveBrc157(words, index, opts = {}) {
	const info = decodeBip39(words, opts)
	const entropyKey = entropyToBrc157Key(info.entropy)
	const seed = bip39Seed(info, opts.passphrase)
	const path = `m/0'/${index}'`
	const node = Bip32.fromSeed(seed).derive(path)
	return {
		...derivedKey(node, info, path, 'brc157'),
		entropyKey,
	}
}

// BRC-157 root key: BIP-32 m/0'/0' from the BIP-39 seed (empty passphrase by default).
function deriveBrc157RootKey(words, opts = {}) {
	return deriveBrc157(words, 0, opts)
}

// BRC-157 profile key: BIP-32 m/0'/index'. Profile 0 is the root key.
function deriveBrc157ProfileKey(words, index, opts = {}) {
	assertIndex(index)
	return deriveBrc157(words, index, opts)
}

// BRC-75 legacy master key: SHA-256 of the BIP-39 seed.
// Prefer BRC-157 for new wallets; this exists for restoring older wallets.
function deriveBrc75MasterKey(words, opts = {}) {
	const info = decodeBip39(words, opts)
	const seed = bip39Seed(info, opts.passphrase)
	const hash = Hash.sha256(seed)
	const scalar = BigInt('0x' + hash.toString('hex'))
	if (scalar < 1n || scalar >= SECP256K1_N) {
		throw new Error('derived BRC-75 key is not a valid secp256k1 scalar')
	}
	const priv = new PrivKey().fromBn(Bn.fromBuffer(hash))
	const pub = new PubKey().fromPrivKey(priv)
	return {
		privateKey: Buffer.from(hash.toString('hex'), 'hex'),
		publicKey: Buffer.from(pub.toString(), 'hex'),
		path: null,
		standard: 'brc75',
		entropy: info.entropy,
		entropyLength: info.entropy.length,
		wordCount: info.wordCount,
		lang: info.lang,
		langName: langNames[info.lang] || langNames.undetected,
	}
}

// BRC-208 account root.
// - `profile`: BRC-157 vaults (account n is m/0'/n').
// - `self-child`: BRC-75/root-key vaults (account 0 is the root key; n >= 1 is
//   the BRC-42 child under invoice `2-account-account-n`, counterparty self).
function deriveBrc208AccountKey(input = {}, opts = {}) {
	const { words, rootPrivateKey, index = 0 } = input || {}
	const derivation = input.derivation || (words ? 'profile' : rootPrivateKey ? 'self-child' : 'profile')

	if (derivation === 'profile') {
		if (!words) throw new Error('words are required for the profile derivation')
		const key = deriveBrc157ProfileKey(words, index, opts)
		return { ...key, standard: 'brc208', derivation: 'profile' }
	}

	if (derivation === 'self-child') {
		if (!(rootPrivateKey instanceof Uint8Array)) {
			throw new Error('rootPrivateKey is required for the self-child derivation')
		}
		return deriveBrc208SelfChild(rootPrivateKey, index)
	}

	throw new Error('derivation must be "profile" or "self-child"')
}

// Generate a new BRC-157 wallet mnemonic (24 words, 32 bytes of entropy).
// Returns { words, entropy, entropyLength, wordCount, lang, langName }.
function generateBrc157Mnemonic(opts = {}) {
	opts = opts || {}
	const list = encodeWordlist(opts)
	let entropy
	do {
		entropy = crypto.randomBytes(32)
		const scalar = BigInt('0x' + entropy.toString('hex'))
		if (scalar >= 1n && scalar < SECP256K1_N) break
	} while (true)

	const words = entropyToMnemonic(entropy, { wordlist: list })
	return {
		words,
		entropy,
		entropyLength: entropy.length,
		wordCount: 24,
		lang: opts.wordlist ? undefined : opts.lang || 'en',
		langName: opts.wordlist ? undefined : langNames[opts.lang || 'en'],
	}
}

// ---------------------------------------------------------------------------
// BRC-140 threshold backup shares
// ---------------------------------------------------------------------------

const WORD_COUNT_TO_ENTROPY_LENGTH = { 12: 16, 15: 20, 18: 24, 21: 28, 24: 32 }

function roundUpToMultipleOf4(value) {
	return Math.ceil(value / 4) * 4
}

// BRC-157: the backup subject is the entropy key, not the root key.
// Split it into `threshold`-of-`totalShares` BRC-140 backup shares.
// Record `entropyLength` / `wordCount` so the exact original mnemonic can be
// restored (imported 12–21 word phrases are shorter than 32 bytes).
function deriveBrc157BackupShares(words, opts = {}) {
	opts = opts || {}
	const { threshold = 2, totalShares = 3, ...decodeOpts } = opts
	const info = decodeBip39(words, decodeOpts)
	const entropyKey = entropyToBrc157Key(info.entropy)
	const shares = toBrc140Shares(entropyKey, threshold, totalShares)
	return {
		shares,
		entropyLength: info.entropy.length,
		wordCount: info.wordCount,
		lang: info.lang,
	}
}

function resolveEntropyLength(key, opts = {}) {
	if (opts.entropyLength !== undefined) {
		const length = opts.entropyLength
		if (!ENTROPY_LENGTHS.has(length)) throw new Error('invalid entropyLength')
		return length
	}
	if (opts.wordCount !== undefined) {
		const length = WORD_COUNT_TO_ENTROPY_LENGTH[opts.wordCount]
		if (length === undefined) throw new Error('invalid wordCount')
		return length
	}

	// BRC-157 fallback heuristic if the length was not recorded. Not perfect
	// when the real entropy itself begins with leading zeros.
	let leadingZeros = 0
	while (leadingZeros < key.length && key[leadingZeros] === 0) leadingZeros++
	const length = Math.min(32, Math.max(16, roundUpToMultipleOf4(32 - leadingZeros)))
	if (!ENTROPY_LENGTHS.has(length)) throw new Error('could not determine entropy length')
	return length
}

// Recover a BRC-157 mnemonic from a quorum of BRC-140 backup shares.
// Returns { words, entropy, entropyLength, wordCount, lang }.
// Pass `entropyLength` or `wordCount` from `deriveBrc157BackupShares` for
// exact restoration; otherwise BRC-157's fallback heuristic is used.
function recoverBrc157MnemonicFromShares(shares, opts = {}) {
	opts = opts || {}
	const recovered = fromBrc140Shares(shares).privateKey
	const entropyLength = resolveEntropyLength(recovered, opts)
	const entropy = recovered.subarray(32 - entropyLength)
	const list = encodeWordlist({ lang: opts.lang || 'en' })
	const words = entropyToMnemonic(entropy, { wordlist: list })
	const info = decodeBip39(words, { lang: opts.lang || 'en' })
	return {
		words,
		entropy,
		entropyLength,
		wordCount: info.wordCount,
		lang: info.lang,
	}
}

module.exports = {
	mnemonicToEntropy,
	entropyToMnemonic,
	entropyToBrc157Key,
	deriveBrc157RootKey,
	deriveBrc157ProfileKey,
	deriveBrc75MasterKey,
	deriveBrc208AccountKey,
	generateBrc157Mnemonic,

	// BRC-140 threshold backup
	toBrc140Shares,
	fromBrc140Shares,
	deriveBrc157BackupShares,
	recoverBrc157MnemonicFromShares,
}
