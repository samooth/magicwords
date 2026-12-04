let fs = require("fs")

let spa = fs.readFileSync("./wordlist/electrum_pt.txt","utf8")
console.log(spa)
spa=spa.split("\n").filter(n=>!n.startsWith("#"))
console.log(spa)
fs.writeFileSync("./src/electrum_pt.json", JSON.stringify(spa))
