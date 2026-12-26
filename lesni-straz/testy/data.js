// Data pro testy: otazky.json, pokud existuje, jinak pokusné otázky.
const fs = require('fs'), path = require('path');
module.exports = function (zmeny = {}) {
  const f = path.join(__dirname, '..', 'tabulka.json');
  const t = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {
    Okruhy: [['Kód', 'Název', 'Počet ve zkoušce', 'Popis'], ['LZ', 'Lesní zákon', 10, ''], ['PR', 'Přestupky', 5, ''], ['TR', 'Trestní řád', 5, '']],
    Otazky: [['ID', 'Aktivní', 'Okruh', 'Otázka', 'A', 'B', 'C', 'D', 'Správně', 'Vysvětlení', 'Zdroj', 'Nemíchat', 'Poznámka'],
      ...['LZ', 'PR', 'TR'].flatMap(o => Array.from({ length: 12 }, (_, i) => [o + i, 'ANO', o, 'Pokusná otázka ' + o + i, 'ano', 'ne', 'možná', '', 'ABC'[i % 3], 'Proto.', '§ 1', '', '']))],
    Tahak: [['Skupina', 'Pojem', 'Text', 'Zdroj'], ['Čísla', 'Pojem', 'Text', '§ 1']], Podklady: [['Předpis', 'Název', 'K čemu slouží', 'Odkaz', 'Stav znění']]
  };
  t.Nastaveni = [['Klíč', 'Hodnota', 'Popis'], ...Object.entries({ SPRAVCI: 'spravce@test.cz', AUTOR_JMENO: 'Test Autor', PRISPEVEK_UCET: '19-2000145399/0800', ...zmeny }).map(x => [...x, ''])];
  Object.assign(t, {
    Uzivatele: [['E-mail', 'Přezdívka', 'Registrace', 'Poslední přihlášení', 'Datum zkoušky', 'Pokrok']], Relace: [['Otisk', 'E-mail', 'Vytvořeno', 'Platí do']],
    Testy: [['ID', 'E-mail', 'Začátek', 'Režim', 'Otázek', 'Správně', 'Nezodpovězeno', 'Procent', 'Uspěl', 'Trvání (s)', 'Limit celkem (s)', 'Limit na otázku (s)', 'Odpovědi']],
    Aktivita: [['E-mail', 'Den', 'Procházení (s)', 'Testy (s)', 'Ostatní (s)']], Hlaseni: [['Kdy', 'E-mail', 'Otázka', 'Zpráva', 'Vyřízeno']]
  });
  return t;
};
