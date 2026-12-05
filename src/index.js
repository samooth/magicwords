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
const {
	mnemonicToEntropy,
	entropyToMnemonic,
	entropyToBrc157Key,
	deriveBrc157RootKey,
	deriveBrc157ProfileKey,
	deriveBrc75MasterKey,
	deriveBrc208AccountKey,
	generateBrc157Mnemonic,
	toBrc140Shares,
	fromBrc140Shares,
	deriveBrc157BackupShares,
	recoverBrc157MnemonicFromShares,
} = require('./brc')
const { deriveBrc42PublicKey, deriveBrc42PrivateKey } = require('./brc42')
const { brc43Invoice } = require('./brc43')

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
	generateBrc157Mnemonic,

	// BIP39 entropy + BSV key derivation (BRC-157 / BRC-75 / BRC-208)
	mnemonicToEntropy,
	entropyToMnemonic,
	entropyToBrc157Key,
	deriveBrc157RootKey,
	deriveBrc157ProfileKey,
	deriveBrc75MasterKey,
	deriveBrc208AccountKey,

	// BRC-42 / BRC-43
	deriveBrc42PublicKey,
	deriveBrc42PrivateKey,
	brc43Invoice,

	// BRC-140 threshold backup
	toBrc140Shares,
	fromBrc140Shares,
	deriveBrc157BackupShares,
	recoverBrc157MnemonicFromShares,
}
