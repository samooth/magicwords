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
} = mw

export default mw
