'use strict'

const { Bip39 } = require('bsv2')
const mn = require('@samooth/electrum-mnemonic')
const { normBip39, normElectrum } = require('./normalize')

// ---------------------------------------------------------------------------
// Wordlist construction
// ---------------------------------------------------------------------------

// bsv2's `Bip39.check()` splits on `Wordlist.space`. Plain JSON arrays don't
// carry it, which silently breaks checksum validation for most languages.
// Wrap every list so `space` is always defined.
function makeWordlist(words, space = ' ') {
	const list = Array.from(words)
		.map((w) => (typeof w === 'string' ? w.trim() : ''))
		.filter((w) => w.trim() !== '') // drop blank lines / empty entries
		.slice(0, 2048)
	list.space = space
	return list
}

// Build a normalized lookup: norm(entry) -> canonical entry.
function canonicalIndex(list, norm) {
	const map = new Map()
	for (const word of list) {
		const key = norm(word)
		if (!map.has(key)) map.set(key, word)
	}
	return map
}

// ---------------------------------------------------------------------------
// BIP39 dictionaries  (keys: en, es, jp, it, pt, fr, cz, kr, cns, cnt)
// ---------------------------------------------------------------------------

const base = new Bip39()

const Bip39Dict = {
	en: makeWordlist(base.Wordlist),
	es: makeWordlist(base.es),
	jp: makeWordlist(base.jp, '　'),
	it: makeWordlist(require('./wordlists/bip39_it.json')),
	pt: makeWordlist(require('./wordlists/bip39_pt.json')),
	fr: makeWordlist(require('./wordlists/bip39_fr.json')),
	cz: makeWordlist(require('./wordlists/bip39_cz.json')),
	kr: makeWordlist(require('./wordlists/bip39_kr.json')),
	cns: makeWordlist(require('./wordlists/bip39_cns.json')),
	cnt: makeWordlist(require('./wordlists/bip39_cnt.json')),
}

// ---------------------------------------------------------------------------
// Electrum dictionaries  (keys: en, es, cn, jp, pt, olden, nl, ru, de, epo, ...)
// ---------------------------------------------------------------------------

// Copy so we never mutate @samooth/electrum-mnemonic's internal tables.
const electrumBase = { ...mn.words() }

const ElectrumDict = {
	...Object.fromEntries(Object.entries(electrumBase).map(([k, v]) => [k, makeWordlist(v)])),
	// repo-provided overrides / additions
	olden: makeWordlist(require('./wordlists/oldenglish.json')),
	nl: makeWordlist(require('./wordlists/dutch.json')),
	ru: makeWordlist(require('./wordlists/russian.json')),
	de: makeWordlist(require('./wordlists/german.json')),
	es: makeWordlist(require('./wordlists/electrum_es.json')),
	en: makeWordlist(require('./wordlists/electrum_en.json')),
	epo: makeWordlist(require('./wordlists/electrum_esperanto.json')),
	pt: makeWordlist(require('./wordlists/electrum_pt.json')),
}

// Pre-computed normalized indexes for fast, accent/case-insensitive matching.
const bip39Index = Object.fromEntries(
	Object.entries(Bip39Dict).map(([k, list]) => [k, canonicalIndex(list, normBip39)]),
)
const electrumIndex = Object.fromEntries(
	Object.entries(ElectrumDict).map(([k, list]) => [k, canonicalIndex(list, normElectrum)]),
)

const allLangs = Array.from(new Set(Object.keys(Bip39Dict).concat(Object.keys(ElectrumDict))))

module.exports = { Bip39Dict, ElectrumDict, bip39Index, electrumIndex, allLangs, makeWordlist }
