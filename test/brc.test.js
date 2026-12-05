'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')

const mw = require('../src/index')
const vectors = require('./fixtures/bip39-vectors.json')

const WORDS_12 = 'legal winner thank year wave sausage worth useful legal winner thank yellow'
const WORDS_24 =
	'legal winner thank year wave sausage worth useful legal winner thank year wave sausage worth useful legal winner thank year wave sausage worth title'
const WORDS_BRC75 = 'dial tunnel valid cry exhaust stand match purse hope since demand palace'

const ENTROPY_12 = '7f'.repeat(16)
const ENTROPY_24 = '7f'.repeat(32)

test('mnemonicToEntropy decodes exact BIP39 entropy and validates checksum', () => {
	const a = mw.mnemonicToEntropy(WORDS_12)
	assert.equal(a.entropy.toString('hex'), ENTROPY_12)
	assert.equal(a.length, 16)
	assert.equal(a.wordCount, 12)
	assert.equal(a.lang, 'en')

	const b = mw.mnemonicToEntropy(WORDS_24)
	assert.equal(b.entropy.toString('hex'), ENTROPY_24)
	assert.equal(b.length, 32)
	assert.equal(b.wordCount, 24)

	assert.throws(() => mw.mnemonicToEntropy('abandon abandon abandon'))
	assert.throws(() =>
		mw.mnemonicToEntropy(
			'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon',
		),
	)
})

test('entropyToMnemonic round-trips exactly', () => {
	assert.equal(mw.entropyToMnemonic(Buffer.from(ENTROPY_12, 'hex')), WORDS_12)
	assert.equal(mw.entropyToMnemonic(Buffer.from(ENTROPY_24, 'hex')), WORDS_24)
	assert.equal(mw.mnemonicToEntropy(mw.entropyToMnemonic(Buffer.from(ENTROPY_12, 'hex'))).entropy.toString('hex'), ENTROPY_12)
	assert.throws(() => mw.entropyToMnemonic(Buffer.alloc(15)))
	assert.throws(() => mw.entropyToMnemonic(Buffer.alloc(33)))
})

test('entropyToMnemonic supports non-English wordlists', () => {
	const es = mw.entropyToMnemonic(Buffer.from(ENTROPY_12, 'hex'), { lang: 'es' })
	const back = mw.mnemonicToEntropy(es)
	assert.equal(back.entropy.toString('hex'), ENTROPY_12)
	assert.equal(back.lang, 'es')

	const jp = mw.entropyToMnemonic(Buffer.from(ENTROPY_12, 'hex'), { lang: 'jp' })
	assert.ok(jp.includes('\u3000'))
	const backJp = mw.mnemonicToEntropy(jp)
	assert.equal(backJp.entropy.toString('hex'), ENTROPY_12)
	assert.equal(backJp.lang, 'jp')
})

test('entropyToBrc157Key left-pads and validates the scalar', () => {
	const key = mw.entropyToBrc157Key(Buffer.from(ENTROPY_12, 'hex'))
	assert.equal(key.length, 32)
	assert.equal(key.toString('hex'), '00'.repeat(16) + ENTROPY_12)

	// Valid BIP39 sentence whose entropy is zero (must be rejected by BRC-157).
	const zeroWords = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'
	assert.equal(mw.mnemonicToEntropy(zeroWords).entropy.toString('hex'), '00'.repeat(16))
	assert.throws(() => mw.entropyToBrc157Key(Buffer.alloc(16)), /scalar/)
	assert.throws(() => mw.deriveBrc157RootKey(zeroWords), /scalar/)

	// >= secp256k1 n
	assert.throws(() => mw.entropyToBrc157Key(Buffer.from('ff'.repeat(32), 'hex')), /scalar/)
})

test('BRC-157 root key vector (12 words)', () => {
	const r = mw.deriveBrc157RootKey(WORDS_12)
	assert.equal(r.privateKey.toString('hex'), '27e442c8015fc055789d6628f3b30461e8b2598aff74dc87ceef00dd8e670e55')
	assert.equal(r.publicKey.length, 33)
	assert.equal(r.path, "m/0'/0'")
	assert.equal(r.standard, 'brc157')
	assert.equal(r.entropyLength, 16)
	assert.equal(r.entropyKey.length, 32)
})

test('BRC-157/BRC-208 profile vectors (24 words)', () => {
	const root = mw.deriveBrc157RootKey(WORDS_24)
	assert.equal(root.privateKey.toString('hex'), '4303939e04ef918fa573d990df9897c7cf59e12820ec23b9892ce2c482d8aea0')
	assert.equal(root.publicKey.toString('hex'), '03bc1b7e076b075a9c159c0b2a66ad7589585ade3a097c802f343076914c3b0586')

	const p1 = mw.deriveBrc157ProfileKey(WORDS_24, 1)
	assert.equal(p1.privateKey.toString('hex'), '2f7c7332643e37919578e6dde41ac248cbeaf25729e61b5c03c877d19893be6b')
	assert.equal(p1.publicKey.toString('hex'), '03c9e3d39da57af25878ddd2e434f7cbbaa14cbed08aa208ef5ae029a1c6a632d9')

	const p2 = mw.deriveBrc157ProfileKey(WORDS_24, 2)
	assert.equal(p2.privateKey.toString('hex'), '1ed4d12cbe20a087ac5a96a654f46f78dc72553bde92259d1251419f36051cfc')
	assert.equal(p2.publicKey.toString('hex'), '02bda138d95a4ac8dba67198700b3eeb0cf87710a792425d5e5f3a4e414d32a8d1')

	const a0 = mw.deriveBrc208AccountKey({ words: WORDS_24, derivation: 'profile', index: 0 })
	assert.equal(a0.privateKey.toString('hex'), root.privateKey.toString('hex'))
	assert.equal(a0.standard, 'brc208')
	assert.equal(a0.derivation, 'profile')
	assert.equal(mw.deriveBrc208AccountKey({ words: WORDS_24, index: 2 }).privateKey.toString('hex'), p2.privateKey.toString('hex'))
})

test('BRC-75 master key vector', () => {
	const r = mw.deriveBrc75MasterKey(WORDS_BRC75)
	assert.equal(r.privateKey.toString('hex'), '1ad0895dd317163f0e83499c30bc593dbcc54cad96a5f57b065ce9f700513250')
	assert.equal(r.publicKey.toString('hex'), '021c2361fa1c39e21422b1374c2a08106f99b5425ada71f46f55b8e8e9d4a932db')
	assert.equal(r.standard, 'brc75')
	assert.equal(r.path, null)
})

test('BRC derivation is BIP39-only (Electrum rejected)', () => {
	const electrum = 'verify expect scan lizard recipe view client occur gain come hood deputy'
	assert.equal(mw.importMnemonic({ words: electrum }).format, 'electrum')
	assert.throws(() => mw.deriveBrc157RootKey(electrum), /invalid BIP39/)
	assert.throws(() => mw.deriveBrc75MasterKey(electrum), /invalid BIP39/)
})

test('BRC-157 passphrase support', () => {
	const a = mw.deriveBrc157RootKey(WORDS_24)
	const b = mw.deriveBrc157RootKey(WORDS_24, { passphrase: 'secret' })
	assert.notEqual(a.privateKey.toString('hex'), b.privateKey.toString('hex'))
	// default remains the empty passphrase
	assert.equal(a.privateKey.toString('hex'), mw.deriveBrc157RootKey(WORDS_24, { passphrase: '' }).privateKey.toString('hex'))
})

test('generateBrc157Mnemonic returns a valid 24-word wallet', () => {
	const generated = mw.generateBrc157Mnemonic()
	assert.equal(generated.words.split(' ').length, 24)
	assert.equal(generated.entropy.length, 32)
	assert.equal(generated.entropyLength, 32)

	const decoded = mw.mnemonicToEntropy(generated.words)
	assert.equal(decoded.entropy.toString('hex'), generated.entropy.toString('hex'))
	const root = mw.deriveBrc157RootKey(generated.words)
	assert.equal(root.privateKey.length, 32)
	assert.equal(root.publicKey.length, 33)
})

test('BRC-208 self-child account vectors', () => {
	const root = Buffer.from('1ad0895dd317163f0e83499c30bc593dbcc54cad96a5f57b065ce9f700513250', 'hex')

	const a0 = mw.deriveBrc208AccountKey({ rootPrivateKey: root, derivation: 'self-child', index: 0 })
	assert.equal(a0.privateKey.toString('hex'), root.toString('hex'))
	assert.equal(a0.publicKey.toString('hex'), '021c2361fa1c39e21422b1374c2a08106f99b5425ada71f46f55b8e8e9d4a932db')

	const a1 = mw.deriveBrc208AccountKey({ rootPrivateKey: root, derivation: 'self-child', index: 1 })
	assert.equal(a1.privateKey.toString('hex'), 'ba883e48fc890f89b6fee2c7f7f2ff727468c8bc525f364511ecbd5d90d619e5')
	assert.equal(a1.publicKey.toString('hex'), '0269b9208f87d9aefe02f7a49a5d6bd10621165d3c768755a8e2da7989fe0404fc')
	assert.equal(a1.invoiceNumber, '2-account-account-1')

	const a2 = mw.deriveBrc208AccountKey({ rootPrivateKey: root, derivation: 'self-child', index: 2 })
	assert.equal(a2.privateKey.toString('hex'), '3b4cd297156d6973c51cef7913da558d675936c2d5b5483072712dd7a3f7d55d')
	assert.equal(a2.publicKey.toString('hex'), '0329e91b2bf9109a829e8e8217df43e6e793fa32ab45a13cf6387e85ba05e4ae4d')
	assert.equal(a2.invoiceNumber, '2-account-account-2')
})

test('BRC-208 self-child requires a root private key and derives by default', () => {
	assert.throws(() => mw.deriveBrc208AccountKey({ derivation: 'self-child' }), /rootPrivateKey/)
	const root = Buffer.alloc(32, 1)
	const a = mw.deriveBrc208AccountKey({ rootPrivateKey: root, index: 1 })
	assert.equal(a.derivation, 'self-child')
	assert.equal(a.standard, 'brc208')
})

test('BRC functions validate options', () => {
	assert.throws(() => mw.deriveBrc157ProfileKey(WORDS_24, -1), /index/)
	assert.throws(() => mw.deriveBrc157ProfileKey(WORDS_24, 1.5), /index/)
	assert.throws(() => mw.deriveBrc208AccountKey({ words: WORDS_24, derivation: 'nope' }), /derivation/)
})

// Keep the official vector fixture loaded so the vector file cannot silently
// drift away from the BIP39 tests.
test('BRC fixtures still match official BIP39 vectors', () => {
	const words = vectors.english[0][1]
	assert.equal(mw.mnemonicToEntropy(words).entropy.toString('hex'), '00'.repeat(16))
})
