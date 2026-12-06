import mw, {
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
	type Seed,
	type Wordlist,
	type MnemonicResult,
	type DerivedKey,
	type Brc140Share,
	type Brc157BackupResult,
	type Brc157RecoveredMnemonic,
	type ElectrumNamespace,
} from 'magicwords'

const list: Wordlist = Bip39Dict.en
const key = new Uint8Array(32).fill(1)

const result: MnemonicResult = importMnemonic({ words: 'abandon', lang: 'en' }, { skipCheck: true, prefix: '01' })
const seed: Uint8Array | undefined = result.seed

const entropy = mnemonicToEntropy('legal winner thank year wave sausage worth useful legal winner thank yellow')
const phrase: string = entropyToMnemonic(entropy.entropy)
const entropyKey: Seed = entropyToBrc157Key(entropy.entropy)
const root: DerivedKey = deriveBrc157RootKey(phrase, { passphrase: '' })
const profile2: DerivedKey = deriveBrc157ProfileKey(phrase, 2)
const legacy: DerivedKey = deriveBrc75MasterKey(phrase)
const account: DerivedKey = deriveBrc208AccountKey({ words: phrase, derivation: 'profile', index: 1 })
const selfChild: DerivedKey = deriveBrc208AccountKey({ rootPrivateKey: root.privateKey, derivation: 'self-child', index: 1 })
const generatedBrc157 = generateBrc157Mnemonic({ wordlist: Bip39Dict.en })

const invoice = brc43Invoice(2, 'account', 'account-1')
const childPub: Seed = deriveBrc42PublicKey({ senderPrivateKey: key, recipientPublicKey: key, invoiceNumber: invoice })
const childPriv: Seed = deriveBrc42PrivateKey({ senderPublicKey: key, recipientPrivateKey: key, invoiceNumber: invoice })

const shares: Brc140Share[] = toBrc140Shares(key, 2, 3)
const recovered = fromBrc140Shares(shares.slice(0, 2))
const backup: Brc157BackupResult = deriveBrc157BackupShares(phrase, { threshold: 2, totalShares: 3 })
const restored: Brc157RecoveredMnemonic = recoverBrc157MnemonicFromShares(backup.shares.slice(0, 2), {
	entropyLength: backup.entropyLength,
	lang: backup.lang,
})

const electrumNs: ElectrumNamespace = electrum
const electrumSeed = electrum.mnemonicToSeedSync('x', { prefix: electrum.PREFIXES.standard })
const electrumGenerated = electrum.generateMnemonic({ wordlist: list, strength: 132, prefix: '01' })

void [
	Bip39,
	Bip32,
	Bip39Dict,
	ElectrumDict,
	allLangs,
	langNames,
	detectBip39Lang,
	detectElectrumLang,
	detectInvalid,
	loadBip39,
	isBip39Valid,
	generateElectrumMnemonic,
	mw,
	seed,
	entropyKey,
	root,
	profile2,
	legacy,
	account,
	selfChild,
	generatedBrc157,
	childPub,
	childPriv,
	recovered,
	restored,
	electrumNs,
	electrumSeed,
	electrumGenerated,
]
