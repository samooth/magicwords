'use strict'

// BRC-43 invoice numbers: <securityLevel>-<protocolID>-<keyID>

function normalizeProtocolID(protocolID) {
	if (typeof protocolID !== 'string') throw new Error('protocolID must be a string')
	const protocol = protocolID.trim().toLowerCase()
	const maxLength = protocol.startsWith('specific linkage revelation') ? 430 : 400
	if (protocol.length < 5 || protocol.length > maxLength) {
		throw new Error(`protocolID must be between 5 and ${maxLength} characters`)
	}
	if (!/^[a-z0-9]+(?: [a-z0-9]+)*$/.test(protocol)) {
		throw new Error('protocolID may only contain lowercase letters, digits and single spaces')
	}
	if (protocol.endsWith(' protocol')) throw new Error('protocolID must not end with " protocol"')
	return protocol
}

// Build a BRC-43 invoice number. Key IDs are used exactly as provided (they
// may contain any Unicode characters, including hyphens).
function brc43Invoice(securityLevel, protocolID, keyID) {
	if (securityLevel !== 0 && securityLevel !== 1 && securityLevel !== 2) {
		throw new Error('securityLevel must be 0, 1 or 2')
	}
	const protocol = normalizeProtocolID(protocolID)
	if (typeof keyID !== 'string') throw new Error('keyID must be a string')
	const keyIDBytes = Buffer.byteLength(keyID, 'utf8')
	if (keyIDBytes < 1 || keyIDBytes > 800) throw new Error('keyID must be between 1 and 800 UTF-8 bytes')
	return `${securityLevel}-${protocol}-${keyID}`
}

module.exports = { brc43Invoice, normalizeProtocolID }
