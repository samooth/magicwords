'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')

const mw = require('../src/index')
const mn = require('@samooth/electrum-mnemonic')
const { normElectrum } = require('../src/normalize')

const ELECTRUM_EXAMPLES = {
	en: 'verify expect scan lizard recipe view client occur gain come hood deputy',
	// electrum-generated (standard prefix "01")
}

// A phrase that satisfies the Electrum seed-version HMAC but whose words are
// not in any Electrum wordlist (this used to be accepted as a seed).
const GARBAGE = 'zz00bce6 zze91cc8 zz4b3420 zzb49f1a zz2c80e4 zz161cf6 zz18cdfc zz2c8e37 zz10ef0c zz95625d zz0b6c44 zz8bf16e'

test('electrum standard mnemonic imports with format=electrum', () => {
	const r = mw.importMnemonic({ words: ELECTRUM_EXAMPLES.en })
	assert.equal(r.format, 'electrum')
	assert.equal(r.langName, mw.langNames[r.lang])
	assert.equal(r.prefix, '01')
	assert.equal(r.seed.length, 64)
	assert.equal(r.seed.toString('hex'), mn.mnemonicToSeedSync(ELECTRUM_EXAMPLES.en, {}).toString('hex'))
})

test('electrum mnemonicToSeedSync parity (passphrase)', () => {
	const words = ELECTRUM_EXAMPLES.en
	const r = mw.importMnemonic({ words, passphrase: 'hunter2' })
	assert.equal(r.seed.toString('hex'), mn.mnemonicToSeedSync(words, { passphrase: 'hunter2' }).toString('hex'))
})

test('generated electrum mnemonics re-import across shipped languages', () => {
	for (const key of Object.keys(mw.ElectrumDict)) {
		const phrase = mw.generateElectrumMnemonic({ wordlist: mw.ElectrumDict[key] })
		const r = mw.importMnemonic({ words: phrase })
		assert.equal(r.format, 'electrum', `${key}: generated electrum re-imports`)
		// Some lists share vocabulary (Old English/English); the returned
		// language must be one whose wordlist contains every word.
		const words = phrase.split(' ')
		const matches = Object.keys(mw.ElectrumDict).filter((code) => {
			const set = new Set(mw.ElectrumDict[code].map(normElectrum))
			return words.every((w) => set.has(normElectrum(w)))
		})
		assert.ok(matches.includes(r.lang), `${key}: language ${r.lang} contains the phrase`)
		assert.equal(r.seed.toString('hex'), mn.mnemonicToSeedSync(phrase, {}).toString('hex'))
	}
})

test('electrum seed-version prefixes round-trip (standard/segwit/2fa)', () => {
	for (const [name, prefix] of Object.entries(mn.PREFIXES)) {
		const phrase = mw.generateElectrumMnemonic({ prefix })
		assert.ok(mn.validateMnemonic(phrase, prefix), `${name}: generated valid`)
		const r = mw.importMnemonic({ words: phrase })
		assert.equal(r.format, 'electrum', `${name}: reimports`)
		assert.equal(r.prefix, prefix, `${name}: prefix`)
		assert.equal(
			r.seed.toString('hex'),
			mn.mnemonicToSeedSync(phrase, { prefix }).toString('hex'),
			`${name}: seed parity`,
		)
	}
})

test('opts.prefix restricts Electrum detection', () => {
	const r = mw.importMnemonic({ words: ELECTRUM_EXAMPLES.en }, { prefix: mn.PREFIXES.segwit })
	assert.equal(r.format, false)
})

test('custom Electrum prefix imports with opts.prefix', () => {
	const phrase = mw.generateElectrumMnemonic({ prefix: 'abc' })
	assert.ok(mn.validateMnemonic(phrase, 'abc'))
	const r = mw.importMnemonic({ words: phrase }, { prefix: 'abc' })
	assert.equal(r.format, 'electrum')
	assert.equal(r.prefix, 'abc')
	assert.equal(r.seed.length, 64)
})

test('electrum phrases tolerate zero-width characters', () => {
	const words = ELECTRUM_EXAMPLES.en
	const zeroWidth = words.split(' ').join('\u200b ')
	const r = mw.importMnemonic({ words: zeroWidth })
	assert.equal(r.format, 'electrum')
	assert.equal(r.lang, 'en')
	assert.equal(r.seed.toString('hex'), mn.mnemonicToSeedSync(words, {}).toString('hex'))
})

test('unspaced Chinese electrum mnemonic imports and detects', () => {
	const phrase = mw.generateElectrumMnemonic({ wordlist: mw.ElectrumDict.cn })
	const noSpace = phrase.replace(/\s+/g, '')
	assert.equal(mw.detectElectrumLang(noSpace), 'cn')
	const r = mw.importMnemonic({ words: noSpace })
	assert.equal(r.format, 'electrum')
	assert.equal(r.lang, 'cn')
	assert.equal(r.seed.toString('hex'), mn.mnemonicToSeedSync(phrase, {}).toString('hex'))
})

test('electrum HMAC match alone is not enough: unknown words are rejected', () => {
	assert.equal(mn.validateMnemonic(GARBAGE, mn.PREFIXES.standard), true, 'fixture matches HMAC')
	const r = mw.importMnemonic({ words: GARBAGE })
	assert.equal(r.format, false)
	assert.equal(r.seed, undefined)
})

test('detectElectrumLang', () => {
	assert.equal(mw.detectElectrumLang(ELECTRUM_EXAMPLES.en), 'en')
	assert.equal(mw.detectElectrumLang('zzzz qqqq xxxx yyyy'), 'undetected')
	assert.equal(mw.detectElectrumLang(''), 'undetected')
})

test('electrum validation is not spoofed by BIP39 phrases', () => {
	// a pure BIP39 phrase should not be misread as electrum unless it truly
	// carries the electrum seed-version HMAC.
	const bip39 = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'
	const r = mw.importMnemonic({ words: bip39 })
	assert.ok(r.format === 'BIP39' || r.format === 'electrum') // never throws; format always set
	assert.equal(r.format, 'BIP39')
})

test('mn.words() is not mutated', () => {
	const before = Object.keys(mn.words()).sort().join(',')
	mw.importMnemonic({ words: ELECTRUM_EXAMPLES.en })
	const after = Object.keys(mn.words()).sort().join(',')
	assert.equal(after, before)
	assert.equal(mn.words().en.length, 2048)
})
