# Playwright Testing
## AnnaGuara · Plan testiranja i evidencija pokrivenosti

24.12.2026. · Aplikacija PeterLukic/annaguara · Testovi PlaywrightAnnaGuara

**Početno stanje** — 40 planiranih provera. Postojeći BDD projekat još nije upoređen sa planom. Nijedan test nije pokrenut pri izradi dokumenta. Udeo pokrivenosti je nepoznat.

Osnova su prikaz novog ekrana Appointment, opis izmena i statički pregled podrazumevane GitHub grane (components/booking/booking-demo.tsx, lib/validation/booking-phone.ts, lib/demo/capacity.ts i messages/en.json). Lokalni redizajn može biti ispred objavljene verzije. Stavke iz opisa funkcija i prevoda proveriti na ciljnoj verziji pre nego što postanu očekivanja u testovima.

## 1. Uputstvo za chat Playwright BDD testovi

> Koristi ovaj dokument kao evidenciju. Prvo pročitaj postojeće .feature fajlove, step definicije, Page Objects i konfiguraciju. Bez izvršavanja testova poveži svaku proveru sa postojećim scenarijem i njegovim konkretnim asercijama. Zabeleži šta nedostaje, posebno ako je pokriven samo deo varijanti. Ne dupliraj postojeće scenarije. Prvo predloži sledeću nepokrivenu P0 proveru. Nakon odobrenih izmena ažuriraj isti dokument. Pokretanje testova je odvojena odluka.

- **Prioritet** — P0 osnovni tok i novac, P1 važna pravila, P2 dodatne provere.
- **Mapa** — ? nepregledano, N nedostaje, D delimično, A automatizovano, M ručno, X van opsega uz obrazloženje. Za A upisati putanju i naziv scenarija ili tag, npr. @AG-01. Sam korak koji otvara stranicu ne dokazuje rezultat.
- **Run** — crtica označava da nema rezultata. PASS, FAIL, BLOCKED ili SKIP upisati tek uz dokaz, datum, okruženje i verziju. Za BLOCKED navesti šta nedostaje. Prethodni build i provere komponenti nisu BDD rezultati.
- Za više varijanti upisati pokrivene primere u poslednju kolonu. Ako je potrebno, razdvojiti red na AG-12a, AG-12b itd. i brojati samo pojedinačne redove. Ne dodeljivati A ako nedostaje obavezna varijanta.
- Nakon pregleda izračunati posebno za P0 i ukupno. Automatizacija = A / svi redovi u opsegu. Uspešno provereno na izabranoj verziji = PASS / svi redovi u opsegu. Isključiti samo X. Prikazati otvorene ID-jeve i blokade. Plan ne garantuje da su otkrivene sve mogućnosti.

## 2. Preduslovi pre budućeg izvršavanja

- [ ] Zabeležiti ciljnu verziju, BASE_URL i jezik. Kandidati su lokalni http://localhost:3000 i https://annaguara.vercel.app. Potvrditi /en i /sl i navigacijom utvrditi stvarne rute. Na ciljnoj verziji proveriti da postoje kartice usluga. Stari dropdown znači da provere novog dizajna čekaju odgovarajuću verziju.
- [ ] Proveriti konfiguraciju Playwright BDD projekta, verziju Node prema projektu, zavisnosti, instalirane browsere i način učitavanja test podataka. Prvo planirati Chromium, zatim ključne tokove na Firefox i WebKit.
- [ ] Koristiti izolovan demo, fiktivne podatke i simulirana plaćanja. Bez pravih kartica, poruka i stvarnih rezervacija. Ako admin zahteva prijavu, obezbediti test nalog van dokumenta.
- [ ] Za svaki nezavisan scenario obezbediti početno stanje. Demo upozorenje navodi da se izmene termina gube pri osvežavanju. Za admin → korisnik ostati u istoj sesiji i koristiti internu navigaciju. Proveriti šta se zaista deli. Ako se stanje izgubi, evidentirati blokadu.
- [ ] Odvojiti podatke po scenariju. Za deljene termine izbeći paralelne izmene. Zabeležiti početne kapacitete, metode plaćanja i iznose, pa vratiti početno stanje posle scenarija. Koristiti samo sopstvene test zapise.
- [ ] Zabeležiti vremensku zonu aplikacije i browsera. Za slovenačko vreme koristiti Europe/Ljubljana kada odgovara postavkama. Datum sa slike nije trajni test podatak.

## 3. Podaci koje treba pripremiti

Predloženi skup za izolovani demo. Ako postoji ekvivalent, zabeležiti njegov ID, naziv EN/SL i stvarne vrednosti. Kod provere cene koristiti nezavisnu vrednost iz pripreme podataka.

| Ključ | Priprema | Očekivanje |
|---|---|---|
| S1 | Aktivna individualna usluga, 45 min, 45 €, kapacitet 1 | 10:30–11:15, ukupno 45 € |
| S2 | Grupa, 20 € po osobi, kapacitet 5, zauzeta 2 mesta | Još 3 mesta, za 3 osobe 60 € |
| S3 | Grupa, fiksno 50 € po rezervaciji, 5 mesta | Za 3 osobe ukupno 50 € |
| S4 | Besplatna aktivna grupa sa slobodnim terminom | 0 €, bez koraka Payment |
| S5 / S6 | Neaktivna usluga / aktivna bez termina | S5 skrivena, S6 bez mogućnosti potvrde |
| S7 | Nova usluga sa dugim EN i SL nazivom, bez posebne ikone | Podrazumevana ikona, čitljiv naziv |
| T1 | Budući datum sa dva slobodna termina za S1, npr. 10:30 i 16:00 | Izbor određuje početak i kraj |
| T2 | Dan bez termina, prošli i potpuno popunjen termin, slobodan termin narednog meseca | Samo slobodan budući termin može se rezervisati |
| U1 | Ana Test, ana.qa+01@example.com, SI, +38631234567, saglasnost uključena | Telefon je primer iz koda, koristiti samo u simulaciji |
| U2 | Prazno ime, razmaci, nevažeći email ana@, prazan telefon, 123, pogrešna zemlja, bez saglasnosti | Menjati samo jedno polje po primeru |
| P1 | Obe metode, samo kartica, samo pri dolasku, nijedna | Sačuvati početne postavke |
| R1 | Odvojene rezervacije na čekanju, potvrđene plaćene, neplaćene i već refundirane | Zapisati reference i početne iznose |
| M1 / M2 | Besplatna i plaćena meditacija, probni i ceo audio, test kupac bez kupovine i kupac sa kupovinom | Zabeležiti cenu, ID i stanje pristupa |

**Minimalni početak** — za AG-01, 02, 04, 08 i 09 dovoljni su EN stranica sa karticama, S1, T1, U1 i obe metode plaćanja. Za AG-10 dodati S4 sa slobodnim terminom. Svaka rezervacija zahteva svež termin ili vraćeno stanje.

## 4. Matrica pokrivenosti

| ID | P | Preduslov i radnja | Proverljiv rezultat | Mapa | Run | BDD veza / nedostaje |
|---|---|---|---|---|---|---|
| AG-01 | P0 | EN Home → Book an appointment | Otvoren prvi korak, vidljivi izbor usluga i rezime | ? | — | Proveriti postojeći @navigation |
| AG-02 | P0 | Izabrati S1 pa drugu karticu | Samo jedna označena, ime, trajanje i cena odgovaraju rezimeu | ? | — | |
| AG-03 | P1 | Otvoriti booking preko konkretne usluge | Unapred odabrana ista usluga | ? | — | |
| AG-04 | P0 | T1 bez vremena, zatim izabrati 10:30 za S1 | Nastavak tek uz kompletan izbor, rezime 10:30–11:15 i 45 € | ? | — | |
| AG-05 | P1 | Posle T1 promeniti datum ili uslugu na onu bez tog termina | Nevažeći termin nestaje iz rezimea i ne može se poslati | ? | — | |
| AG-06 | P1 | T2 i prelazak u naredni mesec | Prošli, puni i nedostupni termini ne mogu se odabrati, slobodan može | ? | — | |
| AG-07 | P1 | S6, zatim katalog bez aktivnih usluga | Jasno prazno stanje u oba slučaja, nema lažne rezervacije | ? | — | |
| AG-08 | P0 | S1 + T1 + U1 → kartica → Review → potvrda | Tačan iznos i termin, automatski potvrđena rezervacija, simulirano plaćeno | ? | — | |
| AG-09 | P0 | S1 + T1 + U1 → plaćanje pri dolasku → potvrda | Čeka odobrenje, iznos ostaje neplaćen | ? | — | |
| AG-10 | P0 | S4 + U1 → Review → potvrda | Preskočen Payment, čeka odobrenje, nema zapisa o uplati | ? | — | |
| AG-11 | P1 | Review → Back do prvog koraka, promeniti termin i vratiti se | Pre izmene izbor ostaje, posle izmene rezime i Review prikazuju novi termin | ? | — | |
| AG-12 | P1 | Ime nakon trimovanja dužine 1, 2, 100, 101 i samo razmaci | Prihvaćeno 2–100, ostalo blokirano ili ograničeno unosom | ? | — | |
| AG-13 | P1 | Email prazan, ana@, ispravan format dužine 254 i 255 | Samo validna adresa do 254 znaka prolazi | ? | — | |
| AG-14 | P1 | SI primer, prazan telefon, 123, dodatak za lokal, SI broj uz drugu zemlju | Prolazi samo ispravan broj usklađen sa zemljom bez dodatka | ? | — | |
| AG-15 | P0 | U1 bez saglasnosti, zatim dati saglasnost | Greška i blokiran nastavak, posle ispravke nastavak radi | ? | — | |
| AG-16 | P1 | Poslati više praznih polja pa ih ispraviti | Fokus prve greške, poruke nestaju nakon ispravke | ? | — | |
| AG-17 | P0 | S2 izabrati 1, 2, 3 osobe, pokušati 0 i 4 | 20, 40, 60 €, dozvoljeno samo 1–3 | ? | — | |
| AG-18 | P1 | S3 promeniti broj sa 1 na 3, zatim izabrati S1 | Iznos S3 ostaje 50 €, S1 samo jedna osoba | ? | — | |
| AG-19 | P0 | Poslednje mesto zauzeto pre potvrde u podržanom deljenom stanju | Nema dodatne rezervacije ni naplate, ponuđen novi izbor | ? | — | Proveriti mogućnost simulacije |
| AG-20 | P0 | Dvostruka potvrda istog izbora | Najviše jedna rezervacija i jedna pripadajuća uplata | ? | — | |
| AG-21 | P1 | P1 za plaćenu uslugu, zatim S4 | Dostupne samo uključene metode, bez metoda plaćena blokirana, besplatna prolazi | ? | — | |
| AG-22 | P1 | Admin dodati S7, promeniti cenu, trajanje i redosled, deaktivirati | Kartice prate promene, nova ikona postoji, deaktivirana usluga skrivena | ? | — | |
| AG-23 | P1 | Brisati uslugu sa aktivnom rezervacijom, zatim zasebnu bez rezervacija | Prva zaštićena, druga se uklanja posle potvrde | ? | — | |
| AG-24 | P1 | Slobodan termin dodati, izmeniti, otkazati brisanje pa potvrditi | Kalendar prati samo sačuvane izmene | ? | — | |
| AG-25 | P1 | Uneti duplikat, preklapanje i prošli termin | Konflikt odbijen bez izmene originala | ? | — | |
| AG-26 | P1 | Kapacitet grupe 0, 1, 1000, 1001, 1.5 i ispod zauzeća | Samo celi 1–1000 i najmanje broj zauzetih mesta | ? | — | |
| AG-27 | P0 | Odobriti jednu pending rezervaciju i odbiti drugu | Statusi i istorija tačni, odobrena zadržava mesta, odbijena oslobađa prema izboru | ? | — | |
| AG-28 | P1 | Filtrirati rezervacije i otvoriti detalje po referenci | Samo traženi status, odgovarajući termin i broj učesnika | ? | — | |
| AG-29 | P0 | Odobrenu neplaćenu rezervaciju označiti plaćenom | Dug umanjen i primljeni iznos povećan tačno jednom | ? | — | |
| AG-30 | P0 | R1 plaćena → samo refundacija, pokušati ponovo | Rezervacija ostaje aktivna, pun iznos vraćen samo jednom | ? | — | |
| AG-31 | P0 | Druga plaćena → otkazivanje i refundacija uz oslobađanje termina | Otkazana, refundirana, dostupnost i finansijski pregled usklađeni | ? | — | |
| AG-32 | P1 | Filtrirati meditacije i otvoriti M1 | Filter odgovara izboru, pun audio i preuzimanje dostupni | ? | — | |
| AG-33 | P0 | M2 pre kupovine, neispravan email ili bez prihvatanja uslova | Samo pregled, nema otključavanja ni prodaje | ? | — | |
| AG-34 | P0 | M2 validna demo kupovina pa ponoviti za istog kupca | Pun pristup nakon kupovine, jedna prodaja i jedan iznos | ? | — | |
| AG-35 | P1 | Admin prodaje → refundirati M2 | Tačan status i promena prihoda, proveriti pravilo pristupa nakon povraćaja | ? | — | Pravilo pristupa potvrditi |
| AG-36 | P1 | Admin dodati, izmeniti i sakriti probnu meditaciju | Javni katalog prati naslov, cenu i vidljivost | ? | — | |
| AG-37 | P1 | Kontakt forma, poruka 9/10 znakova, email i saglasnost | Kraća poruka i nevalidni podaci blokirani, validna forma prati demo režim bez stvarnog slanja | ? | — | |
| AG-38 | P1 | EN i SL navigacija, usluge, galerija, kontakt, privatnost i uslovi | Odgovarajuće stranice i jezik, bez neprevedenih ključeva | ? | — | |
| AG-39 | P1 | Ponoviti AG-08 i AG-10 na SL | Prevedeni koraci, greške, datum, iznos i besplatna oznaka, isti ishodi | ? | — | |
| AG-40 | P1 | 390, 768 i 1440 px, tastatura i dugi S7 naziv | 1/2/3 kolone prema breakpointima, bez preklapanja, vidljiv fokus, strelice menjaju radio izbor | ? | — | |

## 5. Šta još treba razjasniti

- Proveriti šta je podržano u konkretnom demou za istovremene rezervacije, trajnost podataka, povraćaj pristupa meditaciji i admin prijavu. Ne izmišljati očekivani rezultat ako pravilo nedostaje.
- Pri pregledu ruta dopuniti plan za funkcionalne admin stranice koje nisu obuhvaćene, ograničenja fotografija i audio fajlova, promenu letnjeg vremena i dodatna pravila otkazivanja. Dodeliti nove ID-jeve od AG-41.
- Prava naplata, dostava emaila i trajno čuvanje u bazi zahtevaju zasebno test okruženje. Uspešan demo ne dokazuje ove integracije.

**Zapis za sledeću sesiju** — verzija ___ · okruženje ___ · browser/jezik ___ · mapirano ___/40 · P0 nedostaje ___ · blokade ___ · sledeći ID ___ · dokaz ___
