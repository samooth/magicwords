let {importMnemonic, detectBip39Lang, detectElectrumLang, detectInvalid,Bip39, Bip39Dict} = require("./src/index")
let mn = require("@samooth/electrum-mnemonic")

let bip39Examples = [
						"muela mamá teatro escolar acoso mover sello gustar gemelo carro huida zona materia huir pañuelo",
						"símbolo marfil utopía borde navidad nadar ateo ático velero esfera odisea broma",
						"luz yeso mina gallo gato truco asumir ánimo odisea litio astro trote rama soporte gorra prisión separar poner",
						"dejar país tema refugio reja mostrar orquesta hermano tuerto cabina semana asistir margen bingo grueso ficción torso rebaño dátil copia sastre",
						"helio cadáver fusil sequía erizo afirmar estufa impulso salir lunes gastar reunir melón poeta refugio húmedo bebida suegra farmacia vidrio solución torpedo compra pereza"
					]
//words="observer écharpe colibri capable plaque gazelle soutirer vaillant égarer sextuple prison ubuesque"

bip39Examples.forEach((words)=>{

console.log("importMnemonic: ",importMnemonic({words})  )
console.log("lang:",detectBip39Lang(words))
console.log("lang:",detectInvalid(words))


//console.log("electrum:",importMnemonic({words:electrum, prefix: mn.PREFIXES.standard })  )
//console.log("lang:", detectElectrumLang(electrum) )



})
