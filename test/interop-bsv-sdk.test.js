'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')

// Dev-only interoperability test. @bsv/sdk is NOT a runtime dependency.
// We intentionally do not call @bsv/sdk toBackupShares here: its share split
// uses its own secure-random source. Test the compatible serialization +
// reconstruction path instead, which is what this package needs to preserve.
const { PrivateKey } = require('@bsv/sdk')
const mw = require('../src/index')

const HEX = '01'.repeat(32)
const KEY = Buffer.from(HEX, 'hex')

test('BRC-140 shares interoperate with @bsv/sdk PrivateKey', () => {
	// magicwords shares -> @bsv/sdk reconstruction
	const ours = mw.toBrc140Shares(KEY, 2, 3)
	assert.equal(PrivateKey.fromBackupShares(ours.slice(0, 2)).toHex(), HEX)
	assert.equal(PrivateKey.fromBackupShares(ours.slice(1, 3)).toHex(), HEX)

	// @bsv/sdk PrivateKey sanity
	const key = PrivateKey.fromHex(HEX)
	assert.equal(key.toHex(), HEX)
})
