'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')

const mw = require('../src/index')
const mn = require('@samooth/electrum-mnemonic')

test('generateElectrumMnemonic: clean, valid, word-count, list membership, round-trip', () => {
	for (const key of Object.keys(mw.ElectrumDict)) {
		const wordlist = mw.ElectrumDict[key]
		const phrase = mw.generateElectrumMnemonic({ wordlist })

		const words = phrase.split(' ')
		assert.equal(words.length, 12, `${key}: 12 words`)
		assert.ok(!/\s\s/.test(phrase) && phrase.trim() === phrase, `${key}: single-spaced, trimmed`)
		assert.ok(words.every((w) => w.length > 0), `${key}: no empty tokens`)
		assert.ok(mn.validateMnemonic(phrase, mn.PREFIXES.standard), `${key}: electrum-valid`)

		// every word comes from the list (NFKD + case-insensitive)
		const set = new Set(wordlist.map((w) => w.normalize('NFKD').toLowerCase()))
		assert.ok(words.every((w) => set.has(w.normalize('NFKD').toLowerCase())), `${key}: words in list`)

		// round-trip through magicwords
		const r = mw.importMnemonic({ words: phrase })
		assert.equal(r.format, 'electrum', `${key}: reimports as electrum`)
		assert.equal(r.seed.toString('hex'), mn.mnemonicToSeedSync(phrase, {}).toString('hex'), `${key}: seed parity`)
	}
})

test('generateElectrumMnemonic: Portuguese (1626-word list) works', () => {
	// upstream mn.generateMnemonic breaks on non-power-of-2 lists; ours does not
	assert.equal(mw.ElectrumDict.pt.length, 1626)
	const phrase = mw.generateElectrumMnemonic({ wordlist: mw.ElectrumDict.pt })
	assert.equal(phrase.split(' ').length, 12)
	assert.ok(mn.validateMnemonic(phrase, '01'))
})

test('generateElectrumMnemonic: custom wordCount + prefix', () => {
	const phrase = mw.generateElectrumMnemonic({ wordlist: mw.ElectrumDict.en, wordCount: 24, prefix: mn.PREFIXES.segwit })
	assert.equal(phrase.split(' ').length, 24)
	assert.ok(mn.validateMnemonic(phrase, mn.PREFIXES.segwit))
	const r = mw.importMnemonic({ words: phrase })
	assert.equal(r.format, 'electrum')
	assert.equal(r.prefix, mn.PREFIXES.segwit)
})

test('generateElectrumMnemonic: rejects invalid options', () => {
	assert.throws(() => mw.generateElectrumMnemonic({ wordCount: 0 }), /wordCount/)
	assert.throws(() => mw.generateElectrumMnemonic({ wordCount: 1.5 }), /wordCount/)
	assert.throws(() => mw.generateElectrumMnemonic({ prefix: 'zz' }), /hex/)
	assert.throws(() => mw.generateElectrumMnemonic({ maxTries: 0 }), /maxTries/)
	assert.throws(() => mw.generateElectrumMnemonic({ wordlist: [] }), /empty wordlist/)
	assert.throws(() => mw.generateElectrumMnemonic({ wordlist: 'en' }), /array/)
})

test('generateElectrumMnemonic: defaults to English electrum list', () => {
	const phrase = mw.generateElectrumMnemonic()
	assert.ok(mn.validateMnemonic(phrase, '01'))
	assert.equal(mw.importMnemonic({ words: phrase }).format, 'electrum')
})
