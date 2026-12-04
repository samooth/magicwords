let {importMnemonic, detectBip39Lang, detectElectrumLang, detectInvalid,Bip39, Bip39Dict} = require("./src/index")
let mn = require("@samooth/electrum-mnemonic")
let words = "element people coffee donate cave home anxiety cup lunch source group remind furnace dust sport purpose gentle fade pepper spin double cannon smooth"

let electrum ="verify expect scan lizard recipe view client occur gain come hood deputy"
//electrum="broccoli juice art eagle weasel follow soldier device caution juice stomach clinic"
//electrum="surprise time ivory gallery two library poet old enough resemble under claw"
//let electruminv ="verify expect scan liard recipe view client occur gain come hood deputy"
//electrum = "pompa ola ahogo obra playa cigarro acceso área padre programa aseo anual"
//electrum="ないそう  せなか  そんぞく   かんたん  うれる"
//electrum="暂 奖 低 叔 局 跑"
electrum="ちゃんこなべ べにしょうが とつにゅう やそう そうき せんげん せまい さのう はいしん ざるそば おもちゃ でっぱ"

electrum="argue butter raven awful math bring mother medal seek east foot soul"
//words="observer écharpe colibri capable plaque gazelle soutirer vaillant égarer sextuple prison ubuesque"
console.log("electrum:",importMnemonic({words:electrum})  )
//console.log("lang:",detectBip39Lang(words))
//console.log("lang:",detectInvalid(words,"en"))


//console.log("electrum:",importMnemonic({words:electrum, prefix: mn.PREFIXES.standard })  )
//console.log("lang:", detectElectrumLang(electrum) )

//console.log(mn.generateMnemonic({ prefix:mn.PREFIXES.standard, wordlist: mn.words()["pt"]}))
//let b39 = new Bip39()
console.log(Object.keys(mn.words()))
//console.log(Bip39Dict["pt"].filter((el)=>{ return !mn.words()["pt"].includes(el) } ) )

//console.log( detectInvalid(electruminv, mn.words()[detectElectrumLang(electrum)]) )

//console.log("lang:",detectLang(electrum))
//console.log("lang:",detectInvalid(electrum,"en"))
