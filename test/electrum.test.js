'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')

const mw = require('../src/index')

const mn = mw.electrum

test('electrum.PREFIXES matches Electrum v2 seed versions', () => {
	assert.deepEqual(mn.PREFIXES, {
		standard: '01',
		segwit: '100',
		'2fa': '101',
		'2fa-segwit': '102',
	})
})

test('electrum.words() returns copied base wordlists', () => {
	const a = mn.words()
	assert.deepEqual(Object.keys(a).sort(), ['cn', 'en', 'es', 'jp'])
	for (const list of Object.values(a)) {
		assert.ok(Array.isArray(list))
		assert.equal(list.length, 2048)
		assert.ok(list.every((w) => typeof w === 'string' && w.trim() !== ''))
	}

	// fresh arrays; mutation does not affect future calls
	a.en[0] = 'mutated'
	a.en.push('mutated')
	assert.equal(mn.words().en.length, 2048)
	assert.notEqual(mn.words().en[0], 'mutated')

	// `electrum.words()` is independent of richer `ElectrumDict`
	assert.ok(mw.ElectrumDict.es.length !== mn.words().es.length || mw.ElectrumDict.es !== mn.words().es)
})

test('electrum.normalizeText matches Electrum normalization', () => {
	assert.equal(mn.normalizeText('  MAMA   Mamá  '), 'mama mama')
	assert.equal(mn.normalizeText('mamá'.normalize('NFD')), 'mama')
	assert.equal(mn.normalizeText('\u4e2d \u6587'), '\u4e2d\u6587') // CJK spaces removed
	assert.equal(mn.normalizeText('\u30cf \u30ea'), '\u30cf\u30ea') // kana spaces removed
	assert.equal(mn.normalizeText('a\tb\nc'), 'a b c')
	assert.equal(mn.normalizeText('so\u3099'), 'so') // Japanese dakuten stripped
	assert.equal(mn.normalizeText('mamá\u200b'), 'mama') // zero-width stripped
	assert.equal(mn.normalizeText('HOLA'), 'hola')
})

test('electrum.validateMnemonic + mnemonicToSeedSync + mnemonicToSeed', async () => {
	const phrase = mw.generateElectrumMnemonic({ wordlist: mw.ElectrumDict.en })
	assert.equal(mn.validateMnemonic(phrase, mn.PREFIXES.standard), true)
	assert.equal(mn.validateMnemonic('not a real electrum mnemonic at all really nope', mn.PREFIXES.standard), false)

	const sync = mn.mnemonicToSeedSync(phrase, { passphrase: 'x' })
	const async = await mn.mnemonicToSeed(phrase, { passphrase: 'x' })
	assert.equal(sync.length, 64)
	assert.equal(sync.toString('hex'), async.toString('hex'))

	// round-trip parity with magicwords.importMnemonic
	const r = mw.importMnemonic({ words: phrase, passphrase: 'x' })
	assert.equal(r.seed.toString('hex'), sync.toString('hex'))

	// skipCheck option exists
	assert.doesNotThrow(() => mn.mnemonicToSeedSync('not a real electrum mnemonic at all really nope', { skipCheck: true }))
	assert.throws(() => mn.mnemonicToSeedSync('not a real electrum mnemonic at all really nope'))
})

test('electrum.generateMnemonic local implementation', () => {
	const phrase = mn.generateMnemonic({ wordlist: mn.words().en, prefix: mn.PREFIXES.standard })
	assert.equal(phrase.split(' ').length, 12)
	assert.equal(mn.validateMnemonic(phrase, mn.PREFIXES.standard), true)

	// custom prefix + non-power-of-two wordlist
	const pt = mn.generateMnemonic({ wordlist: mw.ElectrumDict.pt, prefix: mn.PREFIXES.segwit, strength: 132 })
	assert.equal(mn.validateMnemonic(pt, mn.PREFIXES.segwit), true)
	assert.equal(pt.split(' ').length, 12)
	assert.ok(pt.split(' ').every((w) => w.length > 0))

	// invalid params throw
	assert.throws(() => mn.generateMnemonic({ wordlist: [] }), /wordlist/)
	assert.throws(() => mn.generateMnemonic({ prefix: 'zz' }), /hex/)
	assert.throws(() => mn.generateMnemonic({ strength: 0 }), /strength/)
	assert.throws(() => mn.generateMnemonic({ maxTries: 0 }), /maxTries|too/)
})
