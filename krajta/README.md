# Deník krajty

Mobilní deník hada: krmení, váha a délka, svlek, výkaly, terárium, čištění, zdraví, výdaje, poznámky a fotky.
Webová aplikace Apps Scriptu, data v Google tabulce, fotky ve složce na Disku. S hrou v terénu nesouvisí.

| Soubor | Co to je |
|---|---|
| `Kod.gs` | Serverová část, vložit do Apps Scriptu |
| `Index.html` | Obrazovka pro telefon, vložit do Apps Scriptu jako HTML soubor `Index` |
| `zdroj/` | Čitelný zdroj obrazovky. Po úpravě spusťte `node krajta/zdroj/sestavit.js` |

**Repozitář je veřejný.** E-maily ani údaje o hadovi sem nepatří, vyplňují se nahoře v `Kod.gs` až v Apps Scriptu.

## Zprovoznění

1. V prohlížeči přihlášeném jen k účtu vlastníka otevřete **script.new** a projekt pojmenujte.
2. Obsah souboru `Kód.gs` nahraďte obsahem `Kod.gs`. Nahoře vyplňte výchozí údaje.
3. **+ → HTML**, název `Index`, vložte obsah `Index.html`. Uložte.
4. Vyberte funkci **nastavit**, dejte **Spustit** a povolte přístup. Vznikne složka „Krajta královská“ s tabulkou a podsložkou Fotky, nasdílí se spoluuživatelům.
5. **Nasadit → Nové nasazení → Webová aplikace**
   - Spustit jako: **Uživatel, který přistupuje k webové aplikaci**
   - Kdo má přístup: **Kdokoli s účtem Google**
6. Adresu končící `/exec` otevřete v telefonu a přidejte na plochu.

Aplikace běží pod účtem toho, kdo ji otevřel. Kdo nemá nasdílenou složku, k datům se nedostane.

## Dobré vědět

- Je-li v prohlížeči přihlášeno víc účtů Google, webové aplikace Apps Scriptu se někdy neotevřou. Pomůže prohlížeč nebo profil s jedním účtem.
- Řádky jde dopisovat i ručně v tabulce. Nadpisy sloupců neměňte, vlastní sloupce přidávejte doprava.
- Smazaný záznam se přesune na list Koš, fotky na Disku zůstávají.
- Po změně kódu: **Nasadit → Spravovat nasazení → upravit → Nová verze**. Adresa zůstane stejná.
