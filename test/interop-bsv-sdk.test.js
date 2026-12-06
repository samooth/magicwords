'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')

// Dev-only interoperability test. @bsv/sdk is NOT a runtime dependency.
const { PrivateKey } = require('@bsv/sdk')
const mw = require('../src/index')

const HEX = '01'.repeat(32)
const KEY = Buffer.from(HEX, 'hex')

test('BRC-140 shares interoperate with @bsv/sdk PrivateKey', () => {
	const key = PrivateKey.fromHex(HEX)

	// @bsv/sdk shares -> magicwords reconstruction
	const sdkShares = key.toBackupShares(2, 3)
	assert.equal(mw.fromBrc140Shares(sdkShares.slice(0, 2)).privateKey.toString('hex'), HEX)

	// magicwords shares -> @bsv/sdk reconstruction
	const ours = mw.toBrc140Shares(KEY, 2, 3)
	assert.equal(PrivateKey.fromBackupShares(ours.slice(0, 2)).toHex(), HEX)

	// any quorum, integrity verified on both sides
	assert.equal(mw.fromBrc140Shares(ours.slice(1, 3)).privateKey.toString('hex'), HEX)
	assert.equal(PrivateKey.fromBackupShares(sdkShares.slice(1, 3)).toHex(), HEX)
})
