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
} = mw

export default mw
