# magicwords
## Validate, detect language/format, get seed from BIP39/Electrum Mnemonics

### Languages included:
```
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
  "ru":"Russian"
 ```


 ### Example

 ```
 let { importMnemonic, detectBip39Lang, detectElectrumLang, detectInvalid, Bip39, Bip39Dict, Bip32 } = require("magicwords")

let words = "muela mamá teatro escolar acoso mover sello gustar gemelo carro huida zona materia huir pañuelo"

console.log("importMnemonic: ",importMnemonic({words})  )
console.log("Language:", detectBip39Lang(words))
console.log("Invalid words:", detectInvalid(words))

 ```