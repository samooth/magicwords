'use strict'

// magicwords — validate, detect language/format, and derive seeds from
// BIP39 & Electrum mnemonics.

const { Bip39, Bip32 } = require('bsv2')
const mn = require('@samooth/electrum-mnemonic')

const { langNames } = require('./languages')
const { Bip39Dict, ElectrumDict, allLangs } = require('./dictionaries')
const { detectBip39Lang, detectElectrumLang, detectInvalid } = require('./detect')
const { importMnemonic, loadBip39, isBip39Valid } = require('./import')
const { generateElectrumMnemonic } = require('./generate')

module.exports = {
	// BSV primitives (re-exported, as in the original API)
	Bip39,
	Bip32,
	electrum: mn,

	// dictionaries
	Bip39Dict,
	ElectrumDict,
	allLangs,
	langNames,

	// detection
	detectBip39Lang,
	detectElectrumLang,
	detectInvalid,

	// import
	importMnemonic,
	loadBip39,
	isBip39Valid,

	// generate
	generateElectrumMnemonic,
}
