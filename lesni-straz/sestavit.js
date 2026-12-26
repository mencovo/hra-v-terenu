// Sestaví Index.html ze složky src: node sestavit.js
// Apps Script při posílání stránky poškozoval znaky mimo ASCII a řetězce s < ve skriptech,
// proto jsou ve výsledku všechny takové znaky zapsané jako \uXXXX.
const fs = require('fs'), path = require('path');
const cti = f => fs.readFileSync(path.join(__dirname, 'src', f), 'utf8');
const ascii = s => s.replace(/[^\x00-\x7f]/g, z => '\\u' + z.charCodeAt(0).toString(16).padStart(4, '0'));
const app = ascii(cti('app.js')), qr = ascii(cti('qr.js'));
for (const m of (app + qr).matchAll(/'(?:[^'\\\n]|\\.)*'/g)) {
  if (/<|\/\/|&/.test(m[0])) throw new Error('Nebezpečný řetězec pro Apps Script: ' + m[0]);
}
new Function(app); new Function(qr);
const vloz = { STYL: cti('style.css'), QR: qr, APP: app };
fs.writeFileSync(path.join(__dirname, 'Index.html'), cti('sablona.html').replace(/\/\*(STYL|QR|APP)\*\//g, (_, k) => vloz[k].trim()));
console.log('Index.html sestaven');
