const mn = require('@samooth/electrum-mnemonic')
const { Bip32, Bip39 } = require('bsv2')

let langNames = {
	"en":"English",
	"olden":"Old English",
	"jp":"Japanese",
	"nl":"Dutch",
	"de":"German",
	"es":"Spanish",
	"fr":"French",
	"cz":"Czech",
	"it":"Italian",
	"epo":"Esperanto",
	"kr":"Korean",
	"cns":"Chinese simplified",
	"cnt":"Chinese traditional",
	"pt":"Portuguese",
	"ru":"Russian",
	"undetected":"Unknown"

}
let Bip39Dict = {}

let ElectrumDict =  mn.words()

Bip39Dict.en = new Bip39().Wordlist
Bip39Dict.es = new Bip39().es
Bip39Dict.jp = new Bip39().jp
Bip39Dict.it =require("./bip39_it.json")
Bip39Dict.pt =require("./bip39_pt.json")
Bip39Dict.fr =require("./bip39_fr.json")
Bip39Dict.cz = require("./bip39_cz.json")
Bip39Dict.kr = require("./bip39_kr.json")
Bip39Dict.cns =require("./bip39_cns.json")
Bip39Dict.cnt =require("./bip39_cnt.json")


ElectrumDict.olden =require("./oldenglish.json")
ElectrumDict.nl =require("./dutch.json")
ElectrumDict.ru =require("./russian.json")
ElectrumDict.de =require("./german.json")
ElectrumDict.es = require("./electrum_es.json")
ElectrumDict.en = require("./electrum_en.json")
ElectrumDict.epo =require("./electrum_esperanto.json")

const allLangs = Object.keys(Bip39Dict).concat(Object.keys(ElectrumDict))
	
const detectBip39Lang=( words )=>{
	let isLang=false
	for (let lang in Bip39Dict){
		let count=0
		words.trim().split(" ").forEach((w)=>{
	      if ( Array.isArray(Bip39Dict[lang]) && Bip39Dict[lang].includes(w) ) count++;
	 			if (count>2) isLang=lang

    })
	}
	return isLang
}

const detectElectrumLang=( words )=>{
	let isLang=false
	for (let lang in ElectrumDict){
		let count =0
		words.trim().split(" ").forEach((w)=>{
			if (Array.isArray(ElectrumDict[lang]) && ElectrumDict[lang].includes(w)) count++
 			if (count>2) isLang=lang
    	})
	}
	return isLang
}

const detectInvalid=( words, dict, debug=true)=>{
	if( (!dict || !Array.isArray(dict) ) || (!words) ){
		return false
	}
	return words.trim().split(" ").map((w,i)=>{
        return { word:w, valid: dict.includes(w) }
    }).filter(({valid})=>!valid)

}

const loadBip39 = ({ words, passphrase='', dictionary }, opts={ }  )=>{
	let b39 = new Bip39()
	b39.Wordlist =dictionary
	b39.mnemonic = words
	return b39.toSeed(passphrase)
}

const importMnemonic = ({ words, passphrase="", lang="en" },opts={ skipCheck:false, debug:false })=>{
	words=words.trim()
	let resp = { format:false }
	let det_bip39 = detectBip39Lang(words)
	let det_el = detectElectrumLang(words)
		
	try{
		if (opts?.debug){
			//console.log( mn.validateMnemonic( words, mn.PREFIXES.standard) )
			console.log("electrum:",det_el)
			console.log("bip39:",det_bip39)
		} 

		if ( mn.validateMnemonic(words, mn.PREFIXES.standard) ){
			if (opts?.debug) console.log("valid electrum...")
			resp.format="electrum"
			resp.lang =	det_el
			resp.langName =langNames[det_el]
			resp.seed = mn.mnemonicToSeedSync(words, { passphrase })
			
			if (opts?.debug) console.log("Electrum loaded...", resp)


		}else if (det_bip39!=="undetected" ){
			if (opts?.debug) console.log("Trying bip39...",det_bip39)

			let dictionary= Bip39Dict[det_bip39] 

			resp.seed = Buffer.from(loadBip39({ words, passphrase, dictionary}))
			resp.lang =	det_bip39
			resp.format="BIP39"
			resp.langName =langNames[det_bip39]


			if (Array.isArray( Bip39Dict[det_bip39] )) resp.invalidBip39 = detectInvalid( words, Bip39Dict[ det_bip39 ])
		
		
		}
			return resp
	}catch(e){
		console.log(e.message)

		let resp = { format:false }

			resp.invalidBip39 = detectInvalid(words, Bip39Dict[det_bip39])
			resp.invalidElectrum = detectInvalid(words, ElectrumDict[det_el])

		return resp
	}



}

module.exports={ Bip39, Bip32, electrum: mn, loadBip39, importMnemonic,detectElectrumLang, detectBip39Lang, detectInvalid, Bip39Dict, ElectrumDict,allLangs }
