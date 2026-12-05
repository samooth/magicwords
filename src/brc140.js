'use strict'

// BRC-140: threshold key sharing with Shamir's Secret Sharing over the
// secp256k1 *field prime* p (not the group order n). No EC point operations
// are used for the sharing itself; only for the compressed-public-key
// integrity tag.

const crypto = require('crypto')
const { privateToPublic } = require('./brc42')

const P = 0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffefffffc2fn
const N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n
const BASE58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'

function mod(value, modulus = P) {
	const result = value % modulus
	return result >= 0n ? result : result + modulus
}

function invert(value, modulus = P) {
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

function bytesToBigInt(bytes) {
	const hex = Buffer.from(bytes).toString('hex')
	return hex.length === 0 ? 0n : BigInt('0x' + hex)
}

function bigIntTo32(value) {
	return Buffer.from(mod(value, P).toString(16).padStart(64, '0'), 'hex')
}

function minimalBytes(value) {
	let n = mod(value, P)
	if (n === 0n) return Buffer.alloc(0)
	let hex = n.toString(16)
	if (hex.length % 2 === 1) hex = '0' + hex
	return Buffer.from(hex, 'hex')
}

function base58Encode(value) {
	let n = typeof value === 'bigint' ? mod(value, P) : bytesToBigInt(value)
	if (n === 0n) return '1'
	let result = ''
	while (n > 0n) {
		result = BASE58[Number(n % 58n)] + result
		n /= 58n
	}
	return result
}

function base58Decode(str) {
	if (typeof str !== 'string' || str.length === 0 || str.length > 64) {
		throw new Error('invalid base58 share coordinate')
	}
	let n = 0n
	for (const char of str) {
		const index = BASE58.indexOf(char)
		if (index < 0) throw new Error('invalid base58 share coordinate')
		n = n * 58n + BigInt(index)
	}
	// canonical base58: no leading '1's beyond a single zero byte
	if (base58Encode(n) !== str) throw new Error('non-canonical base58 share coordinate')
	return n
}

function randomFieldElement() {
	while (true) {
		const value = mod(bytesToBigInt(crypto.randomBytes(32)), P)
		if (value !== 0n) return value
	}
}

function hmacSha512(key, message) {
	return crypto.createHmac('sha512', key).update(message).digest()
}

function evaluatePolynomial(points, x) {
	let result = 0n
	for (let i = 0; i < points.length; i++) {
		let numerator = 1n
		let denominator = 1n
		for (let j = 0; j < points.length; j++) {
			if (i === j) continue
			numerator = mod(numerator * (x - points[j].x))
			denominator = mod(denominator * (points[i].x - points[j].x))
		}
		result = mod(result + points[i].y * numerator * invert(denominator, P))
	}
	return result
}

function hash160(bytes) {
	const sha256 = crypto.createHash('sha256').update(bytes).digest()
	return crypto.createHash('ripemd160').update(sha256).digest()
}

function integrityForScalar(scalar) {
	if (scalar < 1n || scalar >= N) throw new Error('private key is not a valid secp256k1 scalar')
	const publicKey = privateToPublic(bigIntTo32(scalar))
	return hash160(publicKey).toString('hex').slice(0, 8)
}

function parsePrivateKey(privateKey) {
	if (!(privateKey instanceof Uint8Array)) throw new Error('privateKey must be a Buffer or Uint8Array')
	const bytes = Buffer.from(privateKey)
	if (bytes.length !== 32) throw new Error('privateKey must be 32 bytes')
	const scalar = bytesToBigInt(bytes)
	if (scalar < 1n || scalar >= N) throw new Error('private key is not a valid secp256k1 scalar')
	return scalar
}

function validateParams(threshold, totalShares) {
	if (!Number.isSafeInteger(threshold) || !Number.isSafeInteger(totalShares)) {
		throw new TypeError('threshold and totalShares must be safe integers')
	}
	if (threshold < 2) throw new Error('threshold must be at least 2')
	if (totalShares < 2) throw new Error('totalShares must be at least 2')
	if (threshold > totalShares) throw new Error('threshold cannot exceed totalShares')
	if (threshold > 255 || totalShares > 255) throw new RangeError('threshold and totalShares cannot exceed 255')
}

// Split a 32-byte secp256k1 private key into `totalShares` BRC-140 backup
// shares; any `threshold` shares reconstruct it. Returns strings
// `x.y.threshold.integrity`. Splitting is non-deterministic.
function toBrc140Shares(privateKey, threshold, totalShares) {
	validateParams(threshold, totalShares)
	const secret = parsePrivateKey(privateKey)

	// Defining points for the degree-(threshold-1) polynomial. Point 0 is
	// (0, secret); the rest are fresh random field elements. Ensure unique x.
	const points = [{ x: 0n, y: secret }]
	while (points.length < threshold) {
		const x = randomFieldElement()
		const y = randomFieldElement()
		if (points.some((p) => p.x === x)) continue
		points.push({ x, y })
	}

	const seed = crypto.randomBytes(64)
	const integrity = integrityForScalar(secret)
	const usedX = new Set()
	const shares = []

	for (let shareIndex = 0; shareIndex < totalShares; shareIndex++) {
		let x = null
		let attempt
		for (attempt = 0; attempt < 5; attempt++) {
			const r = crypto.randomBytes(32)
			// BRC-140 counter = [ shareIndex, attempt, r0..r31 ] as bytes.
			const message = Buffer.concat([Buffer.from([shareIndex & 0xff, attempt & 0xff]), r])
			const candidate = mod(bytesToBigInt(hmacSha512(seed, message)), P)
			if (candidate !== 0n && !usedX.has(candidate)) {
				x = candidate
				break
			}
		}
		if (x === null) throw new Error('failed to generate unique x coordinate after 5 attempts')

		usedX.add(x)
		const y = evaluatePolynomial(points, x)
		shares.push(`${base58Encode(x)}.${base58Encode(y)}.${threshold}.${integrity}`)
	}

	return shares
}

function parseShare(share, index) {
	if (typeof share !== 'string' || share.length > 256) throw new Error(`invalid share format in share ${index}`)
	const fields = share.split('.')
	if (fields.length !== 4) {
		throw new Error(`invalid share format in share ${index}. Expected format: "x.y.t.i"`)
	}
	const [xStr, yStr, thresholdStr, integrity] = fields
	if (!xStr || !yStr) throw new Error(`invalid share format in share ${index}`)

	const x = base58Decode(xStr)
	const y = base58Decode(yStr)
	if (x === 0n || x >= P || y >= P) throw new Error(`invalid share coordinate in share ${index}`)

	if (!/^\d+$/.test(thresholdStr)) throw new Error(`invalid threshold in share ${index}`)
	const threshold = Number(thresholdStr)
	if (String(threshold) !== thresholdStr || !Number.isSafeInteger(threshold)) {
		throw new Error(`invalid threshold in share ${index}`)
	}
	if (threshold < 2 || threshold > 255) throw new Error(`invalid threshold in share ${index}`)
	if (!/^[0-9a-f]{8}$/.test(integrity)) throw new Error(`invalid integrity tag in share ${index}`)

	return { x, y, threshold, integrity, index }
}

// Reconstruct a 32-byte secp256k1 scalar from BRC-140 backup shares.
// Returns { privateKey, threshold, integrity }. Additional shares beyond
// `threshold` are allowed; the first `threshold` shares are used.
function fromBrc140Shares(shares) {
	if (!Array.isArray(shares) || shares.length === 0) throw new Error('shares must be a non-empty array')
	if (shares.length > 255) throw new Error('too many shares')
	for (let i = 0; i < shares.length; i++) {
		if (!(i in shares)) throw new Error('shares must be a dense array')
	}

	const parsed = shares.map((share, i) => parseShare(share, i))
	const threshold = parsed[0].threshold
	const integrity = parsed[0].integrity
	for (const share of parsed) {
		if (share.threshold !== threshold) throw new Error('threshold mismatch between shares')
		if (share.integrity !== integrity) throw new Error('integrity mismatch between shares')
	}
	if (parsed.length < threshold) throw new Error(`at least ${threshold} shares are required`)

	const used = parsed.slice(0, threshold)
	const seen = new Set()
	for (const share of used) {
		const key = share.x.toString()
		if (seen.has(key)) throw new Error('duplicate share detected')
		seen.add(key)
	}

	const scalar = evaluatePolynomial(used, 0n)
	if (scalar < 1n || scalar >= N) throw new Error('reconstructed key is not a valid secp256k1 scalar')
	if (integrityForScalar(scalar) !== integrity) throw new Error('integrity hash mismatch')

	return { privateKey: bigIntTo32(scalar), threshold, integrity }
}

module.exports = { toBrc140Shares, fromBrc140Shares }
