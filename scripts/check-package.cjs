#!/usr/bin/env node
'use strict'

const { execFileSync } = require('child_process')
const fs = require('fs')
const os = require('os')
const path = require('path')

const root = path.resolve(__dirname, '..')
const pkg = require(path.join(root, 'package.json'))

if (Object.keys(pkg.dependencies || {}).length) {
	throw new Error('magicwords must have zero runtime dependencies')
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'magicwords-pack-'))
const packDir = path.join(tmp, 'pack')
const consumer = path.join(tmp, 'consumer')
fs.mkdirSync(packDir, { recursive: true })
fs.mkdirSync(consumer, { recursive: true })

try {
	const packed = JSON.parse(
		execFileSync('npm', ['pack', '--json', '--pack-destination', packDir], {
			cwd: root,
			encoding: 'utf8',
			stdio: ['ignore', 'pipe', 'pipe'],
		}),
	)
	const tarball = path.join(packDir, packed[0].filename)

	execFileSync('npm', ['init', '-y'], { cwd: consumer, stdio: 'ignore' })
	execFileSync('npm', ['install', '--no-audit', '--no-fund', tarball], { cwd: consumer, stdio: 'ignore' })

	const smoke = `
		const mw = require('magicwords')
		const pkg = require('magicwords/package.json')
		if (Object.keys(pkg.dependencies || {}).length) throw new Error('runtime dependencies found in installed package')
		if (typeof mw.importMnemonic !== 'function') throw new Error('importMnemonic missing')
		if (typeof mw.generateElectrumMnemonic !== 'function') throw new Error('generateElectrumMnemonic missing')
		if (typeof mw.electrum.validateMnemonic !== 'function') throw new Error('local electrum namespace missing')
		const phrase = mw.generateElectrumMnemonic({ wordlist: mw.ElectrumDict.pt })
		const r = mw.importMnemonic({ words: phrase })
		if (r.format !== 'electrum' || !r.seed || r.seed.length !== 64) throw new Error('Electrum smoke test failed')
		const brcPhrase = 'legal winner thank year wave sausage worth useful legal winner thank yellow'
		if (!mw.deriveBrc157RootKey(brcPhrase).privateKey || mw.deriveBrc157RootKey(brcPhrase).privateKey.length !== 32) {
			throw new Error('BRC-157 smoke test failed')
		}
		const key = Buffer.alloc(32, 1)
		const shares = mw.toBrc140Shares(key, 2, 3)
		if (!mw.fromBrc140Shares(shares.slice(0, 2)).privateKey.equals(key)) throw new Error('BRC-140 smoke test failed')
	`
	execFileSync(process.execPath, ['-e', smoke], { cwd: consumer, stdio: 'inherit' })
	console.log('ok packed tarball installed standalone; no runtime dependencies; CJS smoke test passed')
} finally {
	fs.rmSync(tmp, { recursive: true, force: true })
}
