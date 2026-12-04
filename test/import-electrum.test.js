'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')

const mw = require('../src/index')
const mn = require('@samooth/electrum-mnemonic')

const ELECTRUM_EXAMPLES = {
	en: 'verify expect scan lizard recipe view client occur gain come hood deputy',
	// electrum-generated (standard prefix "01")
}

test('electrum standard mnemonic imports with format=electrum', () => {
	const r = mw.importMnemonic({ words: ELECTRUM_EXAMPLES.en })
	assert.equal(r.format, 'electrum')
	assert.equal(r.langName, mw.langNames[r.lang])
	assert.equal(r.seed.length, 64)
	assert.equal(r.seed.toString('hex'), mn.mnemonicToSeedSync(ELECTRUM_EXAMPLES.en, {}).toString('hex'))
})

test('electrum mnemonicToSeedSync parity (passphrase)', () => {
	const words = ELECTRUM_EXAMPLES.en
	const r = mw.importMnemonic({ words, passphrase: 'hunter2' })
	assert.equal(r.seed.toString('hex'), mn.mnemonicToSeedSync(words, { passphrase: 'hunter2' }).toString('hex'))
})

test('generated electrum mnemonics re-import across shipped languages', () => {
	for (const key of ['en', 'es', 'cn', 'jp', 'pt']) {
		const wordlist = mw.ElectrumDict[key] || mn.words()[key]
		if (!wordlist) continue
		const phrase = mn.generateMnemonic({ wordlist })
		const r = mw.importMnemonic({ words: phrase })
		assert.equal(r.format, 'electrum', `${key}: generated electrum re-imports`)
		assert.equal(r.seed.toString('hex'), mn.mnemonicToSeedSync(phrase, {}).toString('hex'))
	}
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
