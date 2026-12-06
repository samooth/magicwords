'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const crypto = require('node:crypto')

const mw = require('../src/index')
const vectors = require('./fixtures/bip39-vectors.json')

// official BIP39 test vector language name -> magicwords Bip39Dict key
const KEY = {
	english: 'en',
	japanese: 'jp',
	spanish: 'es',
	chinese_simplified: 'cns',
	chinese_traditional: 'cnt',
	czech: 'cz',
	french: 'fr',
	italian: 'it',
	korean: 'kr',
	portuguese: 'pt',
	russian: null, // BIP39 Russian list not shipped
	turkish: null, // not shipped
}

const PASSPHRASE = 'TREZOR'

test('official BIP39 vectors: format + seed (all shipped languages)', () => {
	let checked = 0
	for (const [name, key] of Object.entries(KEY)) {
		if (!key) continue
		for (const [, mnemonic, seed] of vectors[name]) {
			const r = mw.importMnemonic({ words: mnemonic, passphrase: PASSPHRASE, lang: key })
			assert.equal(r.format, 'BIP39', `${name}: format`)
			assert.equal(r.seed.toString('hex'), seed, `${name}: seed`)
			checked++
		}
	}
	assert.ok(checked >= 200, `checked ${checked} vectors`)
})

test('official BIP39 vectors via loadBip39', () => {
	for (const [name, key] of Object.entries(KEY)) {
		if (!key) continue
		const dictionary = mw.Bip39Dict[key]
		for (const [, mnemonic, seed] of vectors[name]) {
			const got = mw.loadBip39({ words: mnemonic, passphrase: PASSPHRASE, dictionary }).toString('hex')
			assert.equal(got, seed, `${name}: loadBip39 seed`)
		}
	}
})

test('official BIP39 vectors: detected language', () => {
	for (const [name, key] of Object.entries(KEY)) {
		if (!key) continue
		for (const [, mnemonic] of vectors[name]) {
			const lang = mw.detectBip39Lang(mnemonic)
			// Chinese simp/trad share characters; both are correct scripts
			if (key === 'cnt') assert.ok(lang === 'cnt' || lang === 'cns', `${name}: lang ${lang}`)
			else if (key === 'cns') assert.ok(lang === 'cns' || lang === 'cnt', `${name}: lang ${lang}`)
			else assert.equal(lang, key, `${name}: lang`)
		}
	}
})

test('English official vector 1', () => {
	const words = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'
	const r = mw.importMnemonic({ words })
	assert.equal(r.format, 'BIP39')
	assert.equal(r.lang, 'en')
	assert.equal(r.langName, 'English')
	// canonical seed from the BIP39 spec
	assert.equal(
		r.seed.toString('hex'),
		'5eb00bbddcf069084889a8ab9155568165f5c453ccb85e70811aaed6f6da5fc19a5ac40b389cd370d086206dec8aa6c43daea6690f20ad3d8d48b2d2ce9e38e4',
	)
	assert.deepEqual(r.invalidBip39, [])
})

test('passphrase changes seed', () => {
	const words = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'
	const a = mw.importMnemonic({ words }).seed.toString('hex')
	const b = mw.importMnemonic({ words, passphrase: 'TREZOR' }).seed.toString('hex')
	assert.notEqual(a, b)
})

// --- robustness -------------------------------------------------------------

test('NFKD + case + whitespace normalization', () => {
	// use a real Spanish vector, then perturb case/spacing/unicode form
	const real = vectors.spanish[0][1]
	const perturbed = real
		.normalize('NFD') // decompose accents
		.toUpperCase()
		.replace(/ /g, '   ') // extra spaces
	const a = mw.importMnemonic({ words: real, passphrase: 'TREZOR' })
	const b = mw.importMnemonic({ words: perturbed, passphrase: 'TREZOR' })
	assert.equal(a.format, 'BIP39')
	assert.equal(b.format, 'BIP39', 'case + NFD + extra spaces should still import')
	assert.equal(a.seed.toString('hex'), b.seed.toString('hex'))
})

test('Japanese ideographic-space (U+3000) separators', () => {
	const real = vectors.japanese[0][1] // already U+3000 separated
	const a = mw.importMnemonic({ words: real, passphrase: 'TREZOR' })
	const b = mw.importMnemonic({ words: real.replace(/　/g, ' '), passphrase: 'TREZOR' })
	assert.equal(a.format, 'BIP39')
	assert.equal(b.format, 'BIP39', 'regular-space separated Japanese should import')
	assert.equal(a.seed.toString('hex'), b.seed.toString('hex'))
})

test('unspaced Chinese mnemonics import', () => {
	for (const [name, key] of [
		['chinese_simplified', 'cns'],
		['chinese_traditional', 'cnt'],
	]) {
		const real = vectors[name][0][1]
		const noSpace = real.replace(/\s+/g, '')
		const a = mw.importMnemonic({ words: real, passphrase: PASSPHRASE, lang: key })
		const b = mw.importMnemonic({ words: noSpace, passphrase: PASSPHRASE, lang: key })
		assert.equal(b.format, 'BIP39', `${name}: unspaced format`)
		assert.equal(b.lang, key, `${name}: unspaced lang`)
		assert.equal(a.seed.toString('hex'), b.seed.toString('hex'), `${name}: unspaced seed`)
	}
})

test('non-string passphrase is coerced, never throws', () => {
	const words = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'
	assert.doesNotThrow(() => mw.importMnemonic({ words, passphrase: 123 }))
	const r = mw.importMnemonic({ words, passphrase: 123 })
	assert.equal(r.format, 'BIP39')
	assert.equal(r.seed.toString('hex'), mw.importMnemonic({ words, passphrase: '123' }).seed.toString('hex'))
	assert.doesNotThrow(() => mw.loadBip39({ words, passphrase: 123 }))
})

test('isBip39Valid defaults to English', () => {
	const words = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'
	assert.equal(mw.isBip39Valid(words), true)
	assert.equal(mw.isBip39Valid('abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon'), false)
})

test('BIP39 word count is enforced', () => {
	// bsv2's check() accepts these non-standard lengths; BIP39 does not.
	for (const n of [3, 6, 9, 27]) {
		const words = new Array(n).fill('abandon').join(' ')
		assert.equal(mw.isBip39Valid(words), false, `${n} words: isBip39Valid`)
		assert.equal(mw.importMnemonic({ words }).format, false, `${n} words: import`)
		assert.equal(mw.importMnemonic({ words }, { skipCheck: true }).format, false, `${n} words: skipCheck`)
	}
	assert.throws(() => mw.loadBip39({ words: 'abandon abandon abandon' }), /word count/)

	// all spec lengths are accepted. Use magicwords' own BIP39 encoder +
	// node:crypto instead of bsv2 Bip39.fromRandom (whose secure-random
	// lookup differs inside Node 18's node:test subprocess).
	for (const bits of [128, 160, 192, 224, 256]) {
		const entropyLength = bits / 8
		const words = mw.entropyToMnemonic(crypto.randomBytes(entropyLength), { lang: 'en' })
		assert.equal(words.split(' ').length, entropyLength * 3 / 4, `${bits} bits: word count`)
		assert.equal(mw.isBip39Valid(words), true, `${bits} bits: valid`)
		assert.equal(mw.importMnemonic({ words, lang: 'en' }).format, 'BIP39', `${bits} bits: import`)
	}
})

test('invalid checksum is rejected', () => {
	const words = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon' // bad checksum
	const r = mw.importMnemonic({ words })
	assert.equal(r.format, false)
	assert.equal(mw.isBip39Valid(words, mw.Bip39Dict.en), false)
})

test('unknown words are rejected and reported', () => {
	const words = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon zzzqqq'
	const r = mw.importMnemonic({ words })
	assert.equal(r.format, false)
	const invalid = mw.detectInvalid(words, mw.Bip39Dict.en)
	assert.ok(Array.isArray(invalid))
	assert.ok(invalid.some((x) => x.word === 'zzzqqq' && x.valid === false))
})

test('skipCheck derives a seed despite a bad checksum', () => {
	const words = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon'
	assert.equal(mw.importMnemonic({ words }).format, false)
	const r = mw.importMnemonic({ words }, { skipCheck: true })
	assert.equal(r.format, 'BIP39')
	assert.equal(r.seed.length, 64)
	// identical to the checked seed for a well-formed mnemonic
	const good = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'
	assert.equal(
		mw.importMnemonic({ words: good }, { skipCheck: true }).seed.toString('hex'),
		mw.importMnemonic({ words: good }).seed.toString('hex'),
	)
})

test('explicit lang wins with skipCheck', () => {
	// an Electrum phrase: without skipCheck/lang it imports as Electrum
	const phrase = mw.generateElectrumMnemonic()
	const r = mw.importMnemonic({ words: phrase, lang: 'en' }, { skipCheck: true })
	assert.equal(r.format, 'BIP39')
	assert.equal(r.lang, 'en')
	assert.equal(r.seed.length, 64)
})

test('forced language selects a specific dictionary', () => {
	const es = vectors.spanish[0][1]
	const r = mw.importMnemonic({ words: es, passphrase: 'TREZOR', lang: 'es' })
	assert.equal(r.format, 'BIP39')
	assert.equal(r.lang, 'es')
})

test('empty / malformed input never throws', () => {
	for (const words of ['', '   ', '\n\t', undefined, null, 123]) {
		assert.doesNotThrow(() => mw.importMnemonic({ words }))
		assert.equal(mw.importMnemonic({ words }).format, false)
	}
	assert.doesNotThrow(() => mw.importMnemonic())
	assert.equal(mw.importMnemonic({}).format, false)
})

test('undetected language returns "undetected"', () => {
	assert.equal(mw.detectBip39Lang('zzzz qqqq xxxx yyyy'), 'undetected')
	assert.equal(mw.detectBip39Lang(''), 'undetected')
	assert.equal(mw.detectBip39Lang('abandon'), 'undetected')
})
