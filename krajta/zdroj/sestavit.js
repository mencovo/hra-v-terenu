// Spuštění: node krajta/zdroj/sestavit.js
// Vytvoří krajta/Index.html. Skript převede do čistého ASCII, protože Apps Script
// při posílání stránky poškozuje emoji a některé znaky ve skriptech.
const fs = require('fs'), path = require('path');
const zdroj = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const ven = zdroj.replace(/<script>[\s\S]*?<\/script>/g, s => s
  .replace(/^\s*\/\*.*\*\/\s*$/gm, '')
  .replace(/[^\x00-\x7f]/g, c => '\\u' + c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')));
fs.writeFileSync(path.join(__dirname, '..', 'Index.html'), ven);
