'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')

const mw = require('../src/index')

test('detectBip39Lang recognizes shipped languages', () => {
	const samples = {
		en: 'abandon ability able about above absent absorb abstract absurd abuse access accident',
		es: 'ábaco ábaco ábaco ábaco ábaco ábaco ábaco ábaco ábaco ábaco ábaco abandon',
		jp: 'あいこくしん あいさつ あいだ あおぞら あかちゃん あきる あけがた あける あこがれる あさい あさひ あしあと',
	}
	assert.equal(mw.detectBip39Lang(samples.en), 'en')
	assert.ok(mw.detectBip39Lang(samples.es) === 'es')
	assert.equal(mw.detectBip39Lang(samples.jp), 'jp')
})

test('detectInvalid reports only invalid words', () => {
	const words = 'abandon ability able about zzzqqq absorb'
	const invalid = mw.detectInvalid(words, mw.Bip39Dict.en)
	assert.deepEqual(invalid, [{ word: 'zzzqqq', valid: false }])
	assert.deepEqual(mw.detectInvalid('abandon ability', mw.Bip39Dict.en), [])
})

test('detectInvalid handles extra whitespace and is case/NFKD tolerant', () => {
	assert.deepEqual(mw.detectInvalid('  abandon   ability\t\nable  ', mw.Bip39Dict.en), [])
	assert.deepEqual(mw.detectInvalid('ABANDON ability', mw.Bip39Dict.en), [])
})

test('detectInvalid accepts a custom normalization (Electrum accents)', () => {
	const { normElectrum } = require('../src/normalize')
	assert.ok(mw.detectInvalid('MAMA', mw.ElectrumDict.es)) // BIP39 normalization keeps the accent
	assert.deepEqual(mw.detectInvalid('MAMA', mw.ElectrumDict.es, normElectrum), [])
})

test('detectBip39Lang handles unspaced Chinese', () => {
	const words = '的 的 的 的 的 的 的 的 的 的 的 在'
	assert.equal(mw.detectBip39Lang(words.replace(/\s+/g, '')), 'cns')
})

test('detectInvalid returns false for missing args', () => {
	assert.equal(mw.detectInvalid('abandon'), false)
	assert.equal(mw.detectInvalid('', mw.Bip39Dict.en), false)
	assert.equal(mw.detectInvalid('abandon', null), false)
	assert.equal(mw.detectInvalid('abandon', 'en'), false)
})

test('dictionaries are well formed', () => {
	for (const [lang, list] of Object.entries(mw.Bip39Dict)) {
		assert.ok(Array.isArray(list), `Bip39Dict.${lang} array`)
		assert.ok(list.length > 0, `Bip39Dict.${lang} non-empty`)
		assert.ok(list.every((w) => typeof w === 'string'), `Bip39Dict.${lang} strings`)
		assert.equal(typeof list.space, 'string', `Bip39Dict.${lang}.space`)
	}
	for (const [lang, list] of Object.entries(mw.ElectrumDict)) {
		assert.ok(Array.isArray(list), `ElectrumDict.${lang} array`)
		assert.ok(list.length > 0, `ElectrumDict.${lang} non-empty`)
	}
})

test('allLangs lists union of both dictionaries', () => {
	for (const k of Object.keys(mw.Bip39Dict)) assert.ok(mw.allLangs.includes(k))
	for (const k of Object.keys(mw.ElectrumDict)) assert.ok(mw.allLangs.includes(k))
})

test('public API surface', () => {
	for (const k of [
		'Bip39',
		'Bip32',
		'electrum',
		'loadBip39',
		'importMnemonic',
		'detectElectrumLang',
		'detectBip39Lang',
		'detectInvalid',
		'isBip39Valid',
		'generateElectrumMnemonic',
		'generateBrc157Mnemonic',
		'mnemonicToEntropy',
		'entropyToMnemonic',
		'entropyToBrc157Key',
		'deriveBrc157RootKey',
		'deriveBrc157ProfileKey',
		'deriveBrc75MasterKey',
		'deriveBrc208AccountKey',
		'deriveBrc42PublicKey',
		'deriveBrc42PrivateKey',
		'brc43Invoice',
		'toBrc140Shares',
		'fromBrc140Shares',
		'deriveBrc157BackupShares',
		'recoverBrc157MnemonicFromShares',
		'Bip39Dict',
		'ElectrumDict',
		'allLangs',
		'langNames',
	]) {
		assert.ok(k in mw, `exports ${k}`)
	}
})
