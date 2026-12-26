# Lesní stráž – příprava na zkoušku

Webová aplikace nad Google tabulkou (Apps Script). Přihlášení kódem z e-mailu, otázky s odpověďmi, zkušební i vlastní test s limity, statistiky, tahák, návod a příspěvek přes QR platbu.

## Nasazení (asi 10 minut, jednou)

1. **Tabulka.** Otevřete připravenou Google tabulku. Pokud ji nemáte, nahrajte `Lesni-straz.xlsx` na Disk a zvolte *Otevřít v Tabulkách Google → Soubor → Uložit jako Tabulky Google*.
2. **Kód.** V tabulce otevřete *Rozšíření → Apps Script*.
   - Obsah souboru `Code.gs` nahraďte zdejším `Code.gs`.
   - *+ → HTML*, název `Index`, vložte celý obsah `Index.html`.
   - *Nastavení projektu → Zobrazit soubor manifestu appsscript.json*, pak jeho obsah nahraďte zdejším `appsscript.json`.
   - Uložte.
3. **Příprava.** Vraťte se do tabulky a obnovte stránku. V nové nabídce *Lesní stráž* zvolte *1. Připravit tabulku* a povolte přístup. Google upozorní na neověřenou aplikaci: *Rozšířené → Přejít na projekt*.
4. **Nastavení.** V listu `Nastaveni` vyplňte `SPRAVCI`, údaje o autorovi a `PRISPEVEK_UCET`. Potom spusťte *Lesní stráž → Zkontrolovat otázky a nastavení*.
5. **Zveřejnění.** V Apps Scriptu *Nasadit → Nové nasazení → Webová aplikace*, *Spustit jako: já*, *Přístup: kdokoli*. Adresu končící `/exec` pošlete uživatelům.

Po změně kódu: *Nasadit → Spravovat nasazení → upravit → Nová verze*. Změny v tabulce se projeví samy, nejpozději do pěti minut.

## Listy

| List | Obsah |
|---|---|
| `Nastaveni` | Autor, příspěvek, správci, limity, kdo se smí přihlásit |
| `Otazky` | Otázky, odpovědi, vysvětlení, zdroj. `Aktivní = NE` otázku skryje. `Nemíchat = ANO` zachová pořadí odpovědí |
| `Okruhy` | Okruhy a kolik otázek z nich je ve zkušebním testu |
| `Tahak`, `Podklady` | Texty stránek Tahák a Použité podklady |
| `Uzivatele`, `Relace`, `Testy`, `Aktivita`, `Hlaseni` | Plní aplikace. ID otázek po spuštění neměňte, navazují na ně výsledky |

## Dobré vědět

- **E-maily:** Google dovolí poslat zhruba 100 e-mailů denně z běžného účtu, ve Workspace více. Každé přihlášení je jeden e-mail, uživatel pak zůstane přihlášený 60 dní. Zbývající počet vidí správce v aplikaci.
- **Osobní údaje:** tabulka obsahuje e-maily a výsledky uživatelů. Nesdílejte ji. Uživatel si účet i data smaže sám.
- **Bezpečnost:** kód platí 10 minut a má 5 pokusů. V tabulce jsou jen otisky přihlášení, ne samotné tokeny.
- **Oficiální otázky:** znění otázek ke zkoušce stanoví Ministerstvo zemědělství. Otázky zde jsou sestavené přímo z předpisů, nejsou to oficiální otázky.

## Úpravy pro vývojáře

- `src/` jsou zdroje stránky, `node sestavit.js` z nich vytvoří `Index.html`.
- `obsah/otazky.txt` jsou zdroje otázek. `python3 obsah/sestavit.py [složka se zněním předpisů]` vytvoří `tabulka.json` a `Lesni-straz.xlsx` a ověří, že každá citace v předpisu opravdu je.
- Testy: `node --test testy/server.test.js` a `node testy/prohlizec.js`.
- QR kód: qrcode-generator, © Kazuhiko Arase, licence MIT.
