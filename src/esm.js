// ESM entry: re-export the CommonJS API as named exports.
import mw from './index.js'

export const {
	Bip39,
	Bip32,
	electrum,
	Bip39Dict,
	ElectrumDict,
	allLangs,
	langNames,
	detectBip39Lang,
	detectElectrumLang,
	detectInvalid,
	importMnemonic,
	loadBip39,
	isBip39Valid,
	generateElectrumMnemonic,
	mnemonicToEntropy,
	entropyToMnemonic,
	entropyToBrc157Key,
	deriveBrc157RootKey,
	deriveBrc157ProfileKey,
	deriveBrc75MasterKey,
	deriveBrc208AccountKey,
	generateBrc157Mnemonic,
	deriveBrc42PublicKey,
	deriveBrc42PrivateKey,
	brc43Invoice,
	toBrc140Shares,
	fromBrc140Shares,
	deriveBrc157BackupShares,
	recoverBrc157MnemonicFromShares,
} = mw

export default mw
