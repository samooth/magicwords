'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')

const mw = require('../src/index')

const WORDS_12 = 'legal winner thank year wave sausage worth useful legal winner thank yellow'
const WORDS_24 =
	'legal winner thank year wave sausage worth useful legal winner thank year wave sausage worth useful legal winner thank year wave sausage worth title'

const SAMPLE_SHARES = [
	'45s4vLL2hFvqmxrarvbRT2vZoQYGZGocsmaEksZ64o5M.A7nZrGux15nEsQGNZ1mbfnMKugNnS6SYYEQwfhfbDZG8.3.2f804d43',
	'7aPzkiGZgvU4Jira5PN9Qf9o7FEg6uwy1zcxd17NBhh3.CCt7NH1sPFgceb6phTRkfviim2WvmUycJCQd2BxauxP9.3.2f804d43',
	'9GaS2Tw5sXqqbuigdjwGPwPsQuEFqzqUXo5MAQhdK3es.8MLh2wyE3huyq6hiBXjSkJRucgyKh4jVY6ESq5jNtXRE.3.2f804d43',
]

test('BRC-140 splits and reconstructs a secp256k1 scalar', () => {
	const privateKey = Buffer.from('01'.repeat(32), 'hex')
	const shares = mw.toBrc140Shares(privateKey, 2, 3)
	assert.equal(shares.length, 3)
	assert.ok(shares.every((s) => /^[1-9A-HJ-NP-Za-km-z]+\.[1-9A-HJ-NP-Za-km-z]+\.2\.[0-9a-f]{8}$/.test(s)))

	// any threshold subset works
	assert.equal(mw.fromBrc140Shares([shares[0], shares[1]]).privateKey.toString('hex'), privateKey.toString('hex'))
	assert.equal(mw.fromBrc140Shares([shares[0], shares[2]]).privateKey.toString('hex'), privateKey.toString('hex'))
	assert.equal(mw.fromBrc140Shares([shares[1], shares[2]]).privateKey.toString('hex'), privateKey.toString('hex'))
	assert.equal(mw.fromBrc140Shares(shares).privateKey.toString('hex'), privateKey.toString('hex'))

	const integrity = shares[0].split('.')[3]
	assert.equal(mw.fromBrc140Shares([shares[0], shares[1]]).integrity, integrity)

	// non-deterministic splits; new shares recover the same key
	const shares2 = mw.toBrc140Shares(privateKey, 2, 3)
	assert.notDeepEqual(shares, shares2)
	assert.equal(mw.fromBrc140Shares([shares2[0], shares2[2]]).privateKey.toString('hex'), privateKey.toString('hex'))
})

test('BRC-140 reconstruction uses Lagrange interpolation and verifies integrity', () => {
	const privateKey = Buffer.from('ab'.repeat(32), 'hex')
	const shares = mw.toBrc140Shares(privateKey, 3, 5)
	// insufficient quorum
	assert.throws(() => mw.fromBrc140Shares(shares.slice(0, 2)), /at least 3/)
	// any 3 of 5
	assert.equal(mw.fromBrc140Shares(shares.slice(1, 4)).privateKey.toString('hex'), privateKey.toString('hex'))
	// additional shares allowed
	assert.equal(mw.fromBrc140Shares(shares).privateKey.toString('hex'), privateKey.toString('hex'))
	// tampered share fails integrity
	const tampered = shares.map((s) => s)
	const parts = tampered[1].split('.')
	parts[3] = parts[3] === '00000000' ? '00000001' : '00000000'
	tampered[1] = parts.join('.')
	assert.throws(() => mw.fromBrc140Shares(tampered.slice(0, 3)), /integrity/)
	// threshold mismatch
	const mismatched = shares.slice(0, 3).map((s, i) => (i === 0 ? s.replace(/\.3\./, '.4.') : s))
	assert.throws(() => mw.fromBrc140Shares(mismatched), /threshold mismatch/)
})

test('BRC-140 official serialization sample reconstructs', () => {
	const recovered = mw.fromBrc140Shares(SAMPLE_SHARES)
	assert.equal(recovered.threshold, 3)
	assert.equal(recovered.integrity, '2f804d43')
	assert.equal(recovered.privateKey.length, 32)
	// additional shares are allowed; first n are used
	const withExtra = mw.fromBrc140Shares([...SAMPLE_SHARES, SAMPLE_SHARES[0]])
	assert.equal(withExtra.privateKey.toString('hex'), recovered.privateKey.toString('hex'))
})

test('BRC-140 rejects malformed shares', () => {
	const privateKey = Buffer.alloc(32, 1)
	const shares = mw.toBrc140Shares(privateKey, 2, 3)
	assert.throws(() => mw.fromBrc140Shares([]), /non-empty/)
	assert.throws(() => mw.fromBrc140Shares([shares[0]]), /at least 2/)
	assert.throws(() => mw.fromBrc140Shares([shares[0], shares[0]]), /duplicate/)
	assert.throws(() => mw.fromBrc140Shares(['a.b.c.d', 'a.b.2.00000000']), /invalid/)
	assert.throws(() => mw.fromBrc140Shares([shares[0], shares[1].split('.').slice(0, 3).join('.')]), /format/)
	// duplicate x among used shares
	const dupX = shares[0].split('.')
	const forged = `${dupX[0]}.${shares[1].split('.')[1]}.${dupX[2]}.${dupX[3]}`
	assert.throws(() => mw.fromBrc140Shares([shares[0], forged]), /duplicate|integrity/)
})

test('BRC-140 parameter constraints', () => {
	const privateKey = Buffer.alloc(32, 1)
	assert.throws(() => mw.toBrc140Shares(privateKey, 1, 3), /threshold/)
	assert.throws(() => mw.toBrc140Shares(privateKey, 2, 1), /totalShares/)
	assert.throws(() => mw.toBrc140Shares(privateKey, 3, 2), /exceed/)
	assert.throws(() => mw.toBrc140Shares(privateKey, 1.5, 3), /integer/)
	assert.throws(() => mw.toBrc140Shares(privateKey, 2, 3.5), /integer/)
	assert.throws(() => mw.toBrc140Shares(Buffer.alloc(32), 2, 3), /scalar/)
	assert.throws(() => mw.toBrc140Shares(Buffer.alloc(31, 1), 2, 3), /32 bytes/)
})

test('BRC-157 + BRC-140 entropy backup round-trip', () => {
	for (const [words, entropyLength, wordCount] of [
		[WORDS_12, 16, 12],
		[WORDS_24, 32, 24],
	]) {
		const backup = mw.deriveBrc157BackupShares(words, { threshold: 2, totalShares: 3 })
		assert.equal(backup.shares.length, 3)
		assert.equal(backup.entropyLength, entropyLength)
		assert.equal(backup.wordCount, wordCount)

		const recovered = mw.recoverBrc157MnemonicFromShares(backup.shares.slice(0, 2), {
			entropyLength: backup.entropyLength,
			lang: backup.lang,
		})
		assert.equal(recovered.words, words)
		assert.equal(recovered.entropyLength, entropyLength)
		assert.equal(recovered.wordCount, wordCount)

		// any quorum reconstructs the same root key
		const originalRoot = mw.deriveBrc157RootKey(words)
		const restoredRoot = mw.deriveBrc157RootKey(recovered.words)
		assert.equal(restoredRoot.privateKey.toString('hex'), originalRoot.privateKey.toString('hex'))
	}
})

test('BRC-157 share recovery uses recorded length or BRC-157 fallback', () => {
	const backup = mw.deriveBrc157BackupShares(WORDS_12, { threshold: 2, totalShares: 3 })
	const quorum = backup.shares.slice(0, 2)
	// recorded word count
	assert.equal(mw.recoverBrc157MnemonicFromShares(quorum, { wordCount: backup.wordCount }).words, WORDS_12)
	// fallback heuristic (works here because padding zeros are present)
	assert.equal(mw.recoverBrc157MnemonicFromShares(quorum).words, WORDS_12)
	// invalid lengths rejected
	assert.throws(() => mw.recoverBrc157MnemonicFromShares(quorum, { entropyLength: 15 }), /entropyLength/)
	assert.throws(() => mw.recoverBrc157MnemonicFromShares(quorum, { wordCount: 13 }), /wordCount/)
})
