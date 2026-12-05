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
}
export default magicwords
