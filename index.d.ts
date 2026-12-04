// Type definitions for magicwords

import { Bip39, Bip32 } from 'bsv2'

/** Re-exported BSV primitives */
export { Bip39, Bip32 }
/** @samooth/electrum-mnemonic namespace */
export const electrum: typeof import('@samooth/electrum-mnemonic')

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
}

export interface MnemonicResult {
	format: MnemonicFormat
	lang?: string
	langName?: string
	/** 64-byte seed. */
	seed?: Buffer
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
export function loadBip39(input: LoadBip39Input, opts?: LoadBip39Options): Buffer

/** Well-formed BIP39 check (word count + checksum) against `dictionary`. */
export function isBip39Valid(words: string, dictionary: Wordlist): boolean

/** Language code or 'undetected'. */
export function detectBip39Lang(words: string): string
/** Language code or 'undetected'. */
export function detectElectrumLang(words: string): string
/** Words not present in `dict`, or `false` for invalid arguments. */
export function detectInvalid(words: string, dict: Wordlist): InvalidWord[] | false

/** Electrum seed-version prefixes re-exported by `electrum`. */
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
