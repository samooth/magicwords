'use strict'

// Node 18 test-runner subprocesses can be started without Web Crypto exposed.
// bsv2 uses globalThis.crypto; @bsv/sdk also supports process.getBuiltinModule.
const { webcrypto } = require('crypto')

if (!globalThis.crypto || typeof globalThis.crypto.getRandomValues !== 'function') {
	globalThis.crypto = webcrypto
}

if (typeof process.getBuiltinModule !== 'function') {
	process.getBuiltinModule = (name) => require(name)
}
