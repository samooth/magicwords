'use strict'

// Minimal secp256k1 + BRC-42 implementation.
//
// This is deliberately self-contained (BigInt + node:crypto) so BRC-42
// derivation does not depend on bsv2's internal Buffer types. It is not
// constant-time: private-key operations in JavaScript cannot make that
// guarantee, and this library is intended for wallet/key-derivation use, not
// for signing side-channel protection.

const crypto = require('crypto')
const { brc43Invoice } = require('./brc43')

const P = 0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffefffffc2fn
const N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n
const G = {
	x: 0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798n,
	y: 0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8n,
}

function mod(value, modulus = P) {
	const result = value % modulus
	return result >= 0n ? result : result + modulus
}

function invert(value, modulus) {
	let a = mod(value, modulus)
	let b = modulus
	let x = 1n
	let y = 0n
	while (b !== 0n) {
		const q = a / b
		;[a, b] = [b, a - q * b]
		;[x, y] = [y, x - q * y]
	}
	if (a !== 1n) throw new Error('value is not invertible')
	return mod(x, modulus)
}

function powMod(base, exponent, modulus) {
	let result = 1n
	let b = mod(base, modulus)
	let e = exponent
	while (e > 0n) {
		if (e & 1n) result = (result * b) % modulus
		b = (b * b) % modulus
		e >>= 1n
	}
	return result
}

function pointDouble(point) {
	if (!point || point.y === 0n) return null
	const slope = mod((3n * point.x * point.x) * invert(2n * point.y, P), P)
	const x = mod(slope * slope - 2n * point.x, P)
	const y = mod(slope * (point.x - x) - point.y, P)
	return { x, y }
}

function pointAdd(a, b) {
	if (!a) return b
	if (!b) return a
	if (a.x === b.x) {
		if (mod(a.y + b.y, P) === 0n) return null
		return pointDouble(a)
	}
	const slope = mod((b.y - a.y) * invert(b.x - a.x, P), P)
	const x = mod(slope * slope - a.x - b.x, P)
	const y = mod(slope * (a.x - x) - a.y, P)
	return { x, y }
}

function pointMul(point, scalar) {
	let k = mod(scalar, N)
	if (k === 0n) return null
	let result = null
	let addend = point
	while (k > 0n) {
		if (k & 1n) result = pointAdd(result, addend)
		addend = pointDouble(addend)
		k >>= 1n
	}
	return result
}

function bytesToBigInt(bytes) {
	return BigInt('0x' + Buffer.from(bytes).toString('hex'))
}

function bigIntTo32(value) {
	return Buffer.from(value.toString(16).padStart(64, '0'), 'hex')
}

function parsePrivateKey(value) {
	if (!(value instanceof Uint8Array)) throw new Error('private key must be a Buffer or Uint8Array')
	const bytes = Buffer.from(value)
	if (bytes.length !== 32) throw new Error('private key must be 32 bytes')
	const scalar = bytesToBigInt(bytes)
	if (scalar < 1n || scalar >= N) throw new Error('private key is not a valid secp256k1 scalar')
	return scalar
}

function parsePublicKey(value) {
	if (!(value instanceof Uint8Array)) throw new Error('public key must be a Buffer or Uint8Array')
	const bytes = Buffer.from(value)
	if (bytes.length === 33 && (bytes[0] === 2 || bytes[0] === 3)) {
		const x = bytesToBigInt(bytes.subarray(1))
		if (x >= P) throw new Error('invalid public key')
		const y2 = mod(x * x * x + 7n, P)
		let y = powMod(y2, (P + 1n) / 4n, P)
		if ((y * y) % P !== y2) throw new Error('invalid public key')
		if ((y & 1n) !== BigInt(bytes[0] & 1)) y = P - y
		return { x, y }
	}
	if (bytes.length === 65 && bytes[0] === 4) {
		const x = bytesToBigInt(bytes.subarray(1, 33))
		const y = bytesToBigInt(bytes.subarray(33, 65))
		if (x >= P || y >= P || mod(y * y - x * x * x - 7n, P) !== 0n) {
			throw new Error('invalid public key')
		}
		return { x, y }
	}
	throw new Error('public key must be 33-byte compressed or 65-byte uncompressed')
}

function pointToCompressed(point) {
	if (!point) throw new Error('point at infinity')
	const prefix = point.y & 1n ? '03' : '02'
	return Buffer.from(prefix + point.x.toString(16).padStart(64, '0'), 'hex')
}

function privateToPublic(privateKey) {
	const scalar = parsePrivateKey(privateKey)
	const point = pointMul(G, scalar)
	if (!point) throw new Error('invalid private key')
	return pointToCompressed(point)
}

function sharedSecret(point, scalar) {
	const shared = pointMul(point, scalar)
	if (!shared) throw new Error('invalid shared secret')
	return pointToCompressed(shared)
}

function invoiceBytes(invoiceNumber) {
	if (typeof invoiceNumber !== 'string' || invoiceNumber.length === 0) {
		throw new Error('invoiceNumber must be a non-empty string')
	}
	return Buffer.from(invoiceNumber, 'utf8')
}

function brc42Tweak(shared, invoiceNumber) {
	// BRC-42: HMAC-SHA256(key = ECDH shared secret, data = UTF-8 invoice).
	const hmac = crypto.createHmac('sha256', shared).update(invoiceBytes(invoiceNumber)).digest()
	return mod(bytesToBigInt(hmac), N)
}

// BRC-42 public-key derivation (sender side).
// The sender knows its private key and the recipient's public key.
function deriveBrc42PublicKey({ senderPrivateKey, recipientPublicKey, invoiceNumber } = {}) {
	const sender = parsePrivateKey(senderPrivateKey)
	const recipient = parsePublicKey(recipientPublicKey)
	const tweak = brc42Tweak(sharedSecret(recipient, sender), invoiceNumber)
	const child = pointAdd(recipient, pointMul(G, tweak))
	if (!child) throw new Error('BRC-42 derivation produced the point at infinity')
	return pointToCompressed(child)
}

// BRC-42 private-key derivation (recipient side).
// The recipient knows its private key and the sender's public key.
function deriveBrc42PrivateKey({ senderPublicKey, recipientPrivateKey, invoiceNumber } = {}) {
	const sender = parsePublicKey(senderPublicKey)
	const recipient = parsePrivateKey(recipientPrivateKey)
	const tweak = brc42Tweak(sharedSecret(sender, recipient), invoiceNumber)
	const child = mod(recipient + tweak, N)
	if (child === 0n) throw new Error('BRC-42 derivation produced an invalid private key')
	return bigIntTo32(child)
}

// BRC-208 self-child account derivation.
// Account 0 is the root key itself; account n >= 1 is the BRC-42 child under
// invoice number `2-account-account-n` with counterparty `self`.
function deriveBrc208SelfChild(rootPrivateKey, index) {
	if (!Number.isInteger(index) || index < 0 || index > 0x7fffffff) {
		throw new Error('index must be an integer in [0, 2147483647]')
	}
	const root = parsePrivateKey(rootPrivateKey)
	const rootPublicKey = pointToCompressed(pointMul(G, root))
	if (index === 0) {
		return {
			privateKey: bigIntTo32(root),
			publicKey: rootPublicKey,
			invoiceNumber: null,
			derivation: 'self-child',
			standard: 'brc208',
			path: null,
		}
	}

	const invoiceNumber = brc43Invoice(2, 'account', `account-${index}`)
	const privateKey = deriveBrc42PrivateKey({
		senderPublicKey: rootPublicKey,
		recipientPrivateKey: bigIntTo32(root),
		invoiceNumber,
	})
	return {
		privateKey,
		publicKey: privateToPublic(privateKey),
		invoiceNumber,
		derivation: 'self-child',
		standard: 'brc208',
		path: null,
	}
}

module.exports = {
	deriveBrc42PublicKey,
	deriveBrc42PrivateKey,
	deriveBrc208SelfChild,
	privateToPublic,
}
