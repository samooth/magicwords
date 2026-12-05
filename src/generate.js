'use strict'

const crypto = require('crypto')
const mn = require('@samooth/electrum-mnemonic')

const { ElectrumDict } = require('./dictionaries')
const { splitWords } = require('./normalize')

// Uniform random integer in [0, n) via rejection sampling (no modulo bias).
// Reads enough bytes to cover n (n may be > 256, e.g. 2048-word lists).
function randomBelow(n) {
	const k = Math.max(1, Math.ceil(Math.log2(n) / 8)) // bytes needed
	const range = Math.pow(256, k)
	const max = range - (range % n) // largest multiple of n <= range
	let x
	do {
		const buf = crypto.randomBytes(k)
		x = 0
		for (let i = 0; i < k; i++) x = x * 256 + buf[i]
	} while (x >= max)
	return x % n
}

// Generate a clean, validated Electrum v2 mnemonic.
//
// Unlike @samooth/electrum-mnemonic's `generateMnemonic`, this does NOT rely on
// bit-packing (`bitlen(wordlist.length)`), so it works for any wordlist length —
// in particular Electrum's 1626-word lists (e.g. Portuguese) — and always emits
// `wordCount` real words with single spaces and no blanks.
//
// opts:
//   wordlist   string[] (default ElectrumDict.en)
//   prefix     electrum seed-version prefix (default mn.PREFIXES.standard '01')
//   wordCount  number of words (default 12)
//   maxTries   safety bound on seed-version retries (default 100000)
function generateElectrumMnemonic(opts = {}) {
	opts = opts || {}
	if (opts.wordlist !== undefined && !Array.isArray(opts.wordlist)) {
		throw new Error('wordlist must be an array')
	}

	const wordlist = cleanWordlist(opts.wordlist || ElectrumDict.en)
	const prefix = opts.prefix === undefined ? mn.PREFIXES.standard : opts.prefix
	const wordCount = opts.wordCount === undefined ? 12 : opts.wordCount
	const maxTries = opts.maxTries === undefined ? 100000 : opts.maxTries

	if (typeof prefix !== 'string' || !/^[0-9a-f]+$/i.test(prefix) || prefix.length > 128) {
		throw new Error('prefix must be a hex string')
	}
	if (!Number.isInteger(wordCount) || wordCount < 1) throw new Error('wordCount must be a positive integer')
	if (!Number.isInteger(maxTries) || maxTries < 1) throw new Error('maxTries must be a positive integer')
	if (!wordlist.length) throw new Error('empty wordlist')

	for (let tries = 0; tries < maxTries; tries++) {
		const words = new Array(wordCount)
		for (let i = 0; i < wordCount; i++) words[i] = wordlist[randomBelow(wordlist.length)]
		const phrase = words.join(' ')
		if (mn.validateMnemonic(phrase, prefix)) return phrase
	}
	throw new Error(`could not generate a valid mnemonic with prefix "${prefix}" in ${maxTries} tries`)
}

function cleanWordlist(list) {
	return Array.from(list || [])
		.filter((w) => typeof w === 'string' && w.trim() !== '')
		.map((w) => w.trim())
}

module.exports = { generateElectrumMnemonic }
