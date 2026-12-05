// Type definitions for magicwords

export as namespace magicwords

/**
 * 64-byte seed. Runtime value is a Node.js `Buffer` (a `Uint8Array`);
 * typed as `Uint8Array` so browser consumers do not need `@types/node`.
 */
export interface Seed extends Uint8Array {
	toString(encoding?: string): string
}

/** Re-exported BSV primitives (bundled from bsv2). */
export const Bip39: any
/** Re-exported BSV primitives (bundled from bsv2). */
export const Bip32: any

/** @samooth/electrum-mnemonic-compatible namespace (bundled). */
export interface ElectrumNamespace {
	PREFIXES: {
		standard: string
		segwit: string
		'2fa': string
		'2fa-segwit': string
	}
	words(): Record<string, string[]>
	generateMnemonic(opts?: {
		prefix?: string
		strength?: number
		wordlist?: string[]
		rng?: (size: number) => Uint8Array
	}): string
	validateMnemonic(mnemonic: string, prefix?: string): boolean
	mnemonicToSeedSync(
		mnemonic: string,
		opts?: { passphrase?: string; prefix?: string; skipCheck?: boolean },
	): Seed
	mnemonicToSeed(
		mnemonic: string,
		opts?: { passphrase?: string; prefix?: string; skipCheck?: boolean },
	): Promise<Seed>
}
export const electrum: ElectrumNamespace

export type LangCode = string

export interface LangNames {
	[code: string]: string
}

/** BIP39 wordlists keyed by language code (en, es, jp, it, pt, fr, cz, kr, cns, cnt). */
export interface Wordlist extends Array<string> {
	space?: string
}
export const Bip39Dict: Record<string, Wordlist>
/** Electrum wordlists keyed by language code (en, es, cn, jp, pt, olden, nl, ru, de, epo, ...). */
export const ElectrumDict: Record<string, Wordlist>
export const allLangs: string[]
export const langNames: LangNames

export type MnemonicFormat = 'BIP39' | 'electrum' | false

export interface InvalidWord {
	word: string
	valid: boolean
}

export interface ImportMnemonicInput {
	words: string
	passphrase?: string
	/** 'auto' (default) detects the BIP39 wordlist; a code in Bip39Dict forces it first (falls back to auto-detect). */
	lang?: string
}

export interface ImportMnemonicOptions {
	/** Skip BIP39 checksum validation when deriving the seed. Default false. */
	skipCheck?: boolean
	/** Log detection/validation diagnostics. Default false. */
	debug?: boolean
	/** Only accept this Electrum seed-version prefix (default: try all known prefixes). */
	prefix?: string
}

export interface MnemonicResult {
	format: MnemonicFormat
	lang?: string
	langName?: string
	/** Electrum seed-version prefix that matched (e.g. '01', '100'). */
	prefix?: string
	/** 64-byte seed. */
	seed?: Seed
	invalidBip39?: InvalidWord[] | false
	invalidElectrum?: InvalidWord[] | false
	error?: string
}

export function importMnemonic(input: ImportMnemonicInput, opts?: ImportMnemonicOptions): MnemonicResult

export interface LoadBip39Input {
	words: string
	passphrase?: string
	dictionary?: Wordlist
}
export interface LoadBip39Options {
	skipCheck?: boolean
}
/** Derive a BIP39 seed (64-byte Buffer). */
export function loadBip39(input: LoadBip39Input, opts?: LoadBip39Options): Seed

/** Well-formed BIP39 check (word count + checksum) against `dictionary` (default English). */
export function isBip39Valid(words: string, dictionary?: Wordlist): boolean

/** Language code or 'undetected'. */
export function detectBip39Lang(words: string): string
/** Language code or 'undetected'. */
export function detectElectrumLang(words: string): string
/** Words not present in `dict`, or `false` for invalid arguments. */
export function detectInvalid(
	words: string,
	dict: Wordlist,
	norm?: (word: string) => string,
): InvalidWord[] | false

export interface GenerateElectrumMnemonicOptions {
	/** Wordlist (default ElectrumDict.en). Any length, incl. 1626-word lists. */
	wordlist?: Wordlist
	/** Electrum seed-version prefix (default electrum.PREFIXES.standard '01'). */
	prefix?: string
	/** Number of words (default 12). */
	wordCount?: number
	/** Safety bound on seed-version retries (default 100000). */
	maxTries?: number
}
/**
 * Generate a clean, validated Electrum v2 mnemonic.
 * Unlike `electrum.generateMnemonic`, works for any wordlist length (e.g. 1626-word Portuguese)
 * and always emits `wordCount` real words, single-spaced. Round-trips through `importMnemonic`.
 */
export function generateElectrumMnemonic(opts?: GenerateElectrumMnemonicOptions): string

export interface EntropyResult {
	/** Exact entropy bytes (16, 20, 24, 28 or 32). */
	entropy: Seed
	length: 16 | 20 | 24 | 28 | 32
	wordCount: 12 | 15 | 18 | 21 | 24
	lang: string
	langName?: string
}

export interface EntropyOptions {
	/** BIP39 language to try first. */
	lang?: string
}

export interface EncodeEntropyOptions {
	/** BIP39 language (default English). */
	lang?: string
	/** Custom 2048-word BIP39 list; takes precedence over `lang`. */
	wordlist?: Wordlist
}

export interface Brc157DeriveOptions extends EntropyOptions {
	/**
	 * BIP39 passphrase. Defaults to '' as BRC-157 requires. A non-empty
	 * passphrase is a third secret that neither mnemonic nor shares recover.
	 */
	passphrase?: string
}

export interface DerivedKey {
	/** 32-byte private key. */
	privateKey: Seed
	/** 33-byte compressed public key. */
	publicKey: Seed
	/** BIP32 path (`m/0'/n'`) or null for BRC-75. */
	path: string | null
	standard: 'brc157' | 'brc75' | 'brc208'
	/** Exact BIP39 entropy bytes. */
	entropy: Seed
	entropyLength: 16 | 20 | 24 | 28 | 32
	wordCount: number
	lang: string
	langName?: string
	/** BRC-157 only: entropy left-padded to 32 bytes and validated as a secp256k1 scalar. */
	entropyKey?: Seed
	/** BRC-208 only. */
	derivation?: 'profile'
}

/** Decode BIP39 to exact entropy bytes. Checks wordlist, word count and checksum. */
export function mnemonicToEntropy(words: string, opts?: EntropyOptions): EntropyResult
/** Encode 16/20/24/28/32 bytes of entropy as BIP39. */
export function entropyToMnemonic(entropy: Uint8Array, opts?: EncodeEntropyOptions): string
/**
 * Left-pad imported entropy to 32 bytes and validate it as a secp256k1 scalar
 * in [1, n-1]. Throws for zero or out-of-range values.
 */
export function entropyToBrc157Key(entropy: Uint8Array): Seed

/** BRC-157 root key: BIP32 m/0'/0' from the BIP39 seed (empty passphrase by default). */
export function deriveBrc157RootKey(words: string, opts?: Brc157DeriveOptions): DerivedKey
/** BRC-157 profile key: BIP32 m/0'/index'. Profile 0 is the root key. */
export function deriveBrc157ProfileKey(
	words: string,
	index: number,
	opts?: Brc157DeriveOptions,
): DerivedKey
/** BRC-75 legacy master key: SHA-256 of the BIP39 seed. Prefer BRC-157 for new wallets. */
export function deriveBrc75MasterKey(words: string, opts?: Brc157DeriveOptions): DerivedKey

export interface Brc208AccountInput {
	words?: string
	/** Only 'profile' is implemented in this release. */
	derivation?: 'profile' | 'self-child'
	/** Account index (default 0). Account 0 is the root key. */
	index?: number
}
/**
 * BRC-208 account root. Supports the `profile` derivation (BRC-157 vaults):
 * account n is m/0'/n'. `self-child` requires BRC-42 and is not implemented yet.
 */
export function deriveBrc208AccountKey(input: Brc208AccountInput, opts?: Brc157DeriveOptions): DerivedKey

export interface Brc157MnemonicResult {
	words: string
	entropy: Seed
	entropyLength: 32
	wordCount: 24
	lang?: string
	langName?: string
}
/** Generate a fresh 24-word BRC-157 mnemonic (32-byte valid secp256k1 entropy). */
export function generateBrc157Mnemonic(opts?: EncodeEntropyOptions): Brc157MnemonicResult

declare const magicwords: {
	Bip39: typeof Bip39
	Bip32: typeof Bip32
	electrum: ElectrumNamespace
	Bip39Dict: typeof Bip39Dict
	ElectrumDict: typeof ElectrumDict
	allLangs: typeof allLangs
	langNames: typeof langNames
	detectBip39Lang: typeof detectBip39Lang
	detectElectrumLang: typeof detectElectrumLang
	detectInvalid: typeof detectInvalid
	importMnemonic: typeof importMnemonic
	loadBip39: typeof loadBip39
	isBip39Valid: typeof isBip39Valid
	generateElectrumMnemonic: typeof generateElectrumMnemonic
	mnemonicToEntropy: typeof mnemonicToEntropy
	entropyToMnemonic: typeof entropyToMnemonic
	entropyToBrc157Key: typeof entropyToBrc157Key
	deriveBrc157RootKey: typeof deriveBrc157RootKey
	deriveBrc157ProfileKey: typeof deriveBrc157ProfileKey
	deriveBrc75MasterKey: typeof deriveBrc75MasterKey
	deriveBrc208AccountKey: typeof deriveBrc208AccountKey
	generateBrc157Mnemonic: typeof generateBrc157Mnemonic
}
export default magicwords
