// Ordbanken som følger med spillet. Én kategori per linje, ti par per kategori.
// Par 1–3 er lette, 4–6 normale, 7–8 vanskelige og 9–10 ekstreme.
export const BANK = `Dyr|Hund/Katt|Hest/Ku|Elefant/Sjiraff|Elg/Reinsdyr|Ulv/Rev|Løve/Tiger|Gepard/Leopard|Kanin/Hare|Krokodille/Alligator|Ravn/Kråke
Havet|Hai/Krabbe|Blekksprut/Manet|Skilpadde/Korall|Sel/Hvalross|Delfin/Spekkhogger|Sjøhest/Sjøstjerne|Hummer/Kreps|Torsk/Sei|Laks/Ørret|Blåskjell/Østers
Blomster og planter|Kaktus/Palme|Rose/Solsikke|Løvetann/Eik|Lilje/Tulipan|Bjørk/Gran|Hvitveis/Krokus|Mose/Lav|Bregne/Lyng|Blåklokke/Blåveis|Furu/Lerk
Natur|Fjell/Strand|Ørken/Regnskog|Skog/Øy|Innsjø/Fjord|Vulkan/Isbre|Elv/Bekk|Dal/Kløft|Foss/Stryk|Holme/Skjær|Bukt/Vik
Vær|Sol/Regn|Vind/Snø|Regnbue/Hetebølge|Torden/Lyn|Tåke/Sky|Istapp/Snøfnugg|Hagl/Sludd|Storm/Orkan|Dugg/Rim|Snøfokk/Snøbyge
Middag|Pizza/Taco|Burger/Sushi|Suppe/Biff|Lasagne/Spagetti|Pølse/Kjøttkake|Fiskepinner/Kyllingnuggets|Wrap/Burrito|Vårrull/Dumpling|Kebab/Gyros|Fiskebolle/Fiskekake
Snacks og søtt|Potetgull/Sjokolade|Is/Popkorn|Kjeks/Tyggegummi|Seigmenn/Lakris|Vaffel/Pannekake|Kjærlighet på pinne/Sukkerspinn|Muffins/Bolle|Sorbet/Saftis|Brownie/Sjokoladekake|Pepperkake/Sirupsnipp
Drikke|Kaffe/Melk|Brus/Te|Vann/Energidrikk|Saft/Juice|Kakao/Milkshake|Cola/Solo|Smoothie/Slush|Iste/Iskaffe|Caffè latte/Cappuccino|Tonic/Sodavann
Frukt og grønt|Eple/Gulrot|Banan/Vannmelon|Ananas/Potet|Pære/Plomme|Jordbær/Bringebær|Brokkoli/Blomkål|Sitron/Lime|Paprika/Chili|Fersken/Nektarin|Klementin/Mandarin
Norge|Bunad/Viking|Brunost/Flagg|Stavkirke/Ostehøvel|Hytte/Lavvo|Troll/Nisse|Kongen/Statsministeren|Kvikk Lunsj/Smash|Lefse/Lompe|Hardingfele/Langeleik|Rømmegrøt/Risgrøt
Sunnmøre|Ferje/Topptur|Fiskebåt/Fotballstadion|Klippfisk/Cruiseskip|Ålesund/Fosnavåg|Sjøbu/Naust|Stranda/Sykkylven|Aksla/Sukkertoppen|Geiranger/Hellesylt|Valderøya/Godøya|Hareid/Ulsteinvik
Land|Norge/Japan|Spania/Canada|USA/Egypt|Italia/Hellas|Brasil/Argentina|Danmark/Island|Sverige/Finland|Portugal/Frankrike|Belgia/Nederland|Østerrike/Sveits
Byer|London/Tokyo|Paris/Dubai|New York/Venezia|Oslo/Bergen|Roma/Madrid|Barcelona/Lisboa|Stockholm/København|Berlin/Hamburg|Milano/Torino|Trondheim/Tromsø
Yrker|Lege/Kokk|Pilot/Lærer|Bonde/Astronaut|Politi/Vekter|Snekker/Elektriker|Tannlege/Sykepleier|Fotograf/Regissør|Baker/Konditor|Journalist/Reporter|Arkitekt/Ingeniør
Skole|Blyant/Sekk|Rektor/Elev|Gymsal/Bibliotek|Friminutt/Matpause|Matte/Naturfag|Linjal/Limstift|Viskelær/Blyantspisser|Prøve/Eksamen|Tavle/Lerret|Gruppearbeid/Prosjektarbeid
Sport|Fotball/Svømming|Ski/Boksing|Golf/Karate|Håndball/Basketball|Tennis/Badminton|Ishockey/Bandy|Langrenn/Skiskyting|Surfing/Snowboard|Squash/Padel|Stafett/Lagtempo
Fotball|Keeper/Dommer|Mål/Ball|Trener/Supporter|Takling/Heading|Straffespark/Frispark|Corner/Innkast|Spiss/Ving|Innbytter/Reservekeeper|Gult kort/Rødt kort|Overtid/Ekstraomgang
Transport|Bil/Fly|Sykkel/Tog|Traktor/Rakett|Buss/Trikk|Båt/Helikopter|Lastebil/Bobil|Motorsykkel/Moped|Varebil/Minibuss|SUV/Stasjonsvogn|T-bane/Bybane
Til sjøs|Anker/Seil|Fyrtårn/Livbøye|Ubåt/Redningsvest|Kaptein/Matros|Ferjekai/Småbåthavn|Robåt/Seilbåt|Hurtigbåt/Bilferje|Sjøkart/Kompass|Styrbord/Babord|Landgang/Kjørelem
Nødetater|Brannbil/Politihelikopter|Ambulanse/Brannstasjon|Politihund/Førstehjelpsskrin|Sirene/Blålys|Båre/Rullestol|Håndjern/Politiskilt|Røykdykker/Redningsdykker|Patruljebil/Sivilbil|Redningsskøyte/Redningshelikopter|Brannslange/Brannslukker
Teknologi|Mobil/TV|Tastatur/Høyttaler|Robot/Kamera|Nettbrett/Bærbar PC|Hodetelefoner/Ørepropper|Smartklokke/VR-briller|Prosessor/Skjermkort|Lader/Nødlader|Ruter/Modem|Minnepinne/Minnekort
Spill|Sjakk/Fotballspill|Minecraft/Mario Kart|Yatzy/Tetris|Roblox/Fortnite|Monopol/Uno|Ludo/Stigespill|Rocket League/EA Sports FC|Subnautica/Raft|Valorant/Counter-Strike|Simulator/Tycoon
Film og serier|Kino/Fjernkontroll|Skrekkfilm/Komedie|Tegnefilm/Krimserie|Skuespiller/Stuntperson|Trailer/Reklame|Helt/Skurk|Dokumentar/Realityserie|Premiere/Finale|Episode/Kapittel|Teksting/Dubbing
Musikk|Tromme/Fløyte|Gitar/Piano|Mikrofon/Trekkspill|Festival/Konsert|DJ/Artist|Trompet/Saksofon|Bass/Ukulele|Fiolin/Cello|Vers/Refreng|Rytme/Takt
Klær|Sko/Lue|Bukse/Vott|Pysjamas/Belte|Genser/Jakke|Skjerf/Hette|T-skjorte/Singlet|Joggesko/Fjellsko|Kjole/Skjørt|Fleecejakke/Ulljakke|Slips/Sløyfe
Hjemme|Seng/Kjøleskap|Lampe/Dusj|Vaskemaskin/Pute|Stol/Sofa|Speil/Vindu|Støvsuger/Kost|Dyne/Teppe|Stekepanne/Gryte|Kopp/Krus|Kommode/Skjenk
Høytider|Jul/Påske|Halloween/17. mai|Adventskalender/Gresskar|Juletre/Påskeegg|Fyrverkeri/Konfetti|Ribbe/Pinnekjøtt|Julebrus/Julegløgg|Karneval/Kostymefest|Julaften/Nyttårsaften|Advent/Romjul
Fritid|Fisking/Dans|Lesing/Klatring|Hagearbeid/Gaming|Tegning/Maling|Camping/Fjelltur|Baking/Matlaging|Bowling/Biljard|Klatrepark/Trampolinepark|Strikking/Hekling|Kajakk/Kano
Følelser|Glede/Sinne|Frykt/Lykke|Kjedsomhet/Forelskelse|Stress/Spenning|Stolthet/Lettelse|Overraskelse/Nysgjerrighet|Nervøsitet/Uro|Skam/Skyldfølelse|Misunnelse/Sjalusi|Savn/Lengsel
Abstrakte ord|Tid/Penger|Lys/Mørke|Vennskap/Makt|Hemmelighet/Løgn|Flaks/Uflaks|Mot/Styrke|Drøm/Fantasi|Frihet/Ansvar|Ro/Stillhet|Tillit/Tro`;
