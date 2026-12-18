# Lion – leeuwenspel (savanne-simulatie)

Spel van Antonie, gebouwd met Claude. Alles staat in **één bestand: `lion.html`** (canvas + JavaScript, ±4400 regels, geen build, geen libraries). Openen = dubbelklikken in de browser.

## Werkwijze (wensen van Antonie)
- Antwoord **in het Nederlands, kort en informatief** (veel info in weinig tekst; lezen kost hem tijd).
- **Alles goed testen** voor je oplevert: syntax, gedrag (simulatie) én schermen (screenshots op 1440×900 en 1280×720; teksten mogen niet over elkaar vallen).
- Bij ideeën/sparren: eerst kort voorstel met opties, dan bouwen. "Allemaal+" = alles bouwen plus logische extra's.
- Na een wijziging: kort zeggen wat er veranderd is + wat getest is. Geen lange opsommingen.

## Testen
- Syntax: script uit de HTML halen en `node --check` draaien:
  `python3 -c "import re;s=open('lion.html').read();open('/tmp/x.js','w').write('\n'.join(re.findall(r'<script>(.*?)</script>',s,re.S)))" && node --check /tmp/x.js`
- Gedrag/UI: Playwright (Chromium) met `page.evaluate(...)`: start met twee keer `Enter`, daarna `update(1/30)` in een lus om tijd te simuleren. Handig: `heroTakeover(T,false)` (eigen troep krijgen), `CHOICE=null; perkQ.length=0` (popups weg), `auto=true` (autopiloot), screenshot van `holOpen=true; holTab=n`, `bigMap=true`, `helpOpen=true`.
- Let op: `const` op topniveau die in een top-level array/object gebruikt wordt, moet vóór dat gebruik gedeclareerd zijn (anders TDZ-fout en start het spel niet).
- Patchen: liefst kleine gerichte vervangingen met een check dat de oude tekst precies 1× voorkomt.
- Maak vóór grote wijzigingen een kopie (`lion_vNN.bak`).

## Opbouw van lion.html (secties staan als `// ===== naam =====`)
basis · wereld · concurrenten (luipaard, jachtluipaard, wilde honden) · water & dorst · rivier · spelstatus · invoer · beweging leeuwen · automatische piloot (ook het brein van rivaliserende troepen: `autoControl`) · prooi (`updatePrey`) · gevaarlijke dieren · ervaring/rangen/littekens · perks · hulpscherm · banners · jachtscore · dagdoelen · prestaties · gedenklijst/stamboom/dynastie · gebieden (wildstand, claims) · dynastie (koningin, zonen, bastaarden, loyaliteit, missies) · diplomatie · beleid/risico/conditie · band met je leeuw (verhaal, momenten, afscheid) · koningschap · taken & hol · groepsjacht · wind · seizoenen & grote trek · nemesis · held/levels/opvolging · gevecht-lock · tutorial · duel oefenen · duel · dag/nacht · geluid · `update()` · tekenen · HUD · opslaan/laden · dorp/mensen/vee · hyena- en hondenholen · alarm dorst/honger · verdedig het hol · zoomstanden · lus.

## Online & repo
- GitHub: `Antoniekam/Lion` (alles onder Antoniekam). `main` = speelbare versie, werk op branch `verbeteringen`.
- Online via Cloudflare Worker `lion`: https://lion.steep-paper-381c.workers.dev/ (main) en `/test/` (branch verbeteringen). De Worker haalt de bestanden live uit GitHub, dus pushen = online.

## Graphics (sinds dec 2026)
- `buildTerrain`: ruis-kleurveld (`vnoise`/`fbm`) met vochtkaart rond water, wildpaden, termietenheuvels, struiken, kopjes, rivier met oevers/zandbanken. Seizoenslaag `greenL` met `GREEN` (0–1, groeit in regentijd).
- `drawTree`: acacia-sprites (`treeSprite`, cache `TSPR`) met schaduw die met de zon meedraait (`sunV()`).
- `drawGrassSway` (wuivend hoog gras, buigt weg voor je leeuw), `drawClouds` (wolkenschaduw), `grade()` (middaglicht, gouden uur, maanlicht via multiply).
- **Fotomodus F8** (`PHOTO`): verbergt HUD, labels, balken en markeringen; gebruikt voor de trailer.
- `drawLion`: gespierd lijf (bezier), manen in plukken, kop met oren/ogen/neus.

## Troep als sleutel (sinds dec 2026)
- **Troepband** `PT.band` 0–100 (`bandAdd`): + samen jagen, rusten bij het hol, geboortes; − honger, verlies, troep alleen laten. Effect: jachtsnelheid leeuwinnen (`troopSpd`), **Samen sterk** `HERO._samen` (tot +16% in `effStr`).
- **Jaagsters**: `l.hx` jachtervaring → `hxLvl` 0–3 (leerling, jaagster, ervaren, meesterjager): sneller en minder snel opgemerkt (`troopStealth`). `leidster()` = beste jaagster.
- **Middaghitte** `heatF()`: sprinten kost meer, herstel trager buiten de schaduw.
- **Levensloop** `CHAPS`/`CHAP`/`CHAP_ST`: 5 hoofdstukken met doelen (`chapTick`, `chapLine` in de HUD).
- Alles zit in sectie `// ===== troep als sleutel =====`; opgeslagen als `BAND`, `CHAP`, `CHAP_ST`.

## Kernbegrippen
- Wereld `WORLD=7200`, `DAY=240` s; jaar = 6 dagen (3 regen, 3 droog, soms strenge droogte `SEVERE`).
- Teams: `PT` = jouw troep, `pride` = jouw leeuwen, `HERO` = jouw koning, `teams` = alle troepen, `CATS` = alle leeuwen. 8 rivaliserende troepen met persoonlijkheid (`PERS`).
- Gebieden: `REG` (24 regio's met wildstand `game`, claims `c`, eigenaar `own`; dorpsgebied `village`).
- Beleid: `PT.pol` (risico, jagen, vlees delen, terugtrekken, uitbreiden, stropen, vee, houding per troep…); NPC's via `NPC_POL` per persoonlijkheid.
- Diplomatie: verdragen `TRE`, geheugen `MEM`, reputatie `REP` (vertrouwen/ontzag), troepen onderling `NREL`/`NWAR`, kennis `KNOW`.
- Dorp: `VIL` (welvaart/angst/boosheid, groei/krimp, wraakjacht), mensen `HUM`, speren `SPEARS`, vee = prooi met `dom:true` (koe, geit).
- Holen van hyena's/honden: `HDENS`. Faam: `FAME` (★ per 50, voordelen `STAR_PERKS`).
- Opslaan: localStorage-sleutel `lion-savanne-save-v3` (nieuwe staat altijd ook in save/load opnemen).
- Hol-tabbladen (`holTab`): 0 Taken, 1 Koning & rijk, 2 Dynastie, 3 Diplomatie, 4 Gebied, 5 Beleid, 6 Verhaal, 7 Vaardigheden.
- Duel: de rest van de wereld staat stil; camera centreert op het duel.

## Geluid
Alles wordt met WebAudio gesynthetiseerd. Echte bestanden in `sounds/` vervangen dat automatisch (`SND_FILES` → `sounds/<naam>.mp3|ogg|wav`). In de repo aanwezig: **brul, hyena, olifant, plons** en de achtergrondlussen **savanne_dag, savanne_nacht, regen** (allemaal ElevenLabs Sound Effects, flow `BAisGBOraEjns1u8ghnv`; bron in `sounds/BRONNEN.txt`). De lussen spelen via `ambFiles()` (elke frame): twee spelers per geluid die 2,5 s in elkaar overvloeien, zodat de naad niet hoorbaar is; nagemaakte krekels gaan uit zodra savanne_nacht geladen is. Niet in de repo: koe(2), hond(2), klap, succes; die blijven gesynthetiseerd. Trailermuziek: ElevenLabs Music, gemonteerd met `promo/muziek.sh`.

## Openstaande ideeën
- Welpen opvoeden (spelen, leren jagen, eigenschappen als volwassene).
- Ouderdom en de laatste strijd van de koning (finale per generatie).
- Leeuwinnen met karakter (vriendschappen, ruzies); leidster bestaat nu (beste jaagster).
- Bosbrand/onweer in de droogte; ziekte-uitbraak; spelmodi/scenario's/prestaties.
- Vaardigheden: erfenis (erfgenaam erft 1 vaardigheid), upgrades naar niveau 2.
- Geschenk zichtbaar maken (leeuwin sleept karkas naar de grens).
- Echte geluiden voor koe, hond, klap, succes (commercieel bruikbaar).

## Nieuwe 3D-versie (map `lion3d/`, sinds 11 dec 2026)
Antonie wil Lion helemaal opnieuw, in echt 3D (maatstaf voor het beeld: Desperados III). De oude `lion.html` blijft staan tot hij zegt dat de nieuwe hem mag vervangen.
- Techniek: three.js (WebGL), broncode in `lion3d/src/*.js`, gebundeld met esbuild naar `lion3d/game.js` (die wordt meegecommit, want online wordt direct uit GitHub geladen). Bouwen: `cd lion3d && npm i && npm run build`.
- Modules: `world.js` (hoogtekaart, water, bodemkaarten, bomen/rotsen), `terrain.js` (bodem- en watershader), `grass.js` (wuivend gras), `flora.js` (acacia's, struiken, rotsen), `animals.js` (dieren uit vloeiende vormen + loopanimatie), `cat.js` (leeuw en leeuwin uit het echte model `models/lion.glb` met skelet: laden, kleuren per punt, ogen, manen als volle kraag van overlappende lokken aan de halsbotten, gezicht met wenkbrauwen en amberogen (`addEyes`), haarstructuur in de shader `matFur`, houdingen mengen uit één opname `SEG` = staan/lopen/rennen/sprong/sluipen/eten, liggen `REST` en kijken via `twist`; lukt laden niet, dan valt het spel terug op de zelfgebouwde leeuw in animals.js), `sky.js` (zon/maan/schaduw), `game.js` (leeuw, prooi, jacht, honger/dorst), `pride.js` (hoofdstukken en doelen `CH`, koning, duel, leeuwinnen, samen jagen, troepband `P.band`, voedsel `P.food`), `realm.js` (hoofdstuk 4: gebieden `RL.reg` 7×7 markeren met T, indringer `RL.intr`, rivaliserende troep Rode Manen `RL.rival`; duels lopen via `startDuel(foe, kind)` in pride.js), `dynasty.js` (hoofdstuk 5: welpen `D.cubs` bij het hol, jongelingen en erfgenaam in `P.lions` met `child`/`heir`/`age`, hyena's `D.hy` die 's nachts de welpen belagen, opvolging via `G.hooks.succeed`, groeitempo `D.growDays`), `village.js` (dorp `V`: hutten, kraal, vee = prooi `koe` met `dom:true` dat overdag naar de weide loopt, herder en speerdragers `V.men`, woede `V.anger`, wraakjacht `V.hunt` na gedood vee, speren `V.spears`; doelen van hoofdstuk 6), `season.js` (seizoenen `SE`: jaar van 6 dagen, 3 regentijd en 3 droge tijd, afgeleid van `G.day`/`G.time` dus niet apart opgeslagen; groen `SE.uGreen` en nat `SE.uWet` als shaderwaarden voor bodem en gras, buien `SE.rain` met regenstrepen `makeRain` en het geluid regen; grote trek: zebra's en gnoes hebben `hd.home` en `hd.dryHome` bij de rivier en lopen daar bij de seizoenswissel heen; `seasonSnap` zet kuddes na laden goed), `tribes.js` (hoofdstuk 7 Savanne, diplomatie: troepen `TR.list` = Stille Jagers (gebied-id 3) en Zwarte Rotsen (id 4) met verhouding `rel` −100..100, `peace`, `down`; prooi achterlaten in hun gebied = geschenk, E bij hun koning = begroeten of vrede sluiten vanaf rel 25, R = uitdagen, T in hun gebied = belediging; vijandige troep pikt per dag een grensgebied in, bondgenoot geeft voedsel), `den.js` (holbeheer, toets H, scherm `#den` in index.html: taken `l.job` = jager/wachter/oppas/mee per volwassen leeuwin via `DN.n` of automatisch op prioriteit `DN.prio`; jagers maken tochten `l.trip` en brengen voedsel, wachters verjagen indringers en vertragen grensverval, oppas beschermt welpen; dagrapport `DN.report`; het spel pauzeert als het scherm open is), `hud.js`, `audio.js` (gebruikt `sounds/`), `main.js` (camera, invoer, lus).
- Modules sinds 17 dec 2026 (alles uit het origineel plus het verbeterplan): `fauna.js` (`F`: olifant, neushoorn, nijlpaard als waarschuwende en aanvallende dieren `F.brutes`, krokodillen, luipaard, jachtluipaard, roedels wilde honden en hyena's met hol `F.packs`, gieren, geiten), `hero.js` (`H`: ervaring en niveaus, 14 vaardigheden `SK`, faam met sterren op `FAME_AT`, littekens, vetreserve, dagdoelen, prestaties `ACH` in localStorage `lion3d-ach`, gedenklijst `lion3d-dynasty`, tips), `rule.js` (`RU`: beleid `POL`, verdragen, reputatie, prinsen met opdrachten, aartsvijand, bondgenoot Kito, titels, hoofdstuk 8; holtabbladen Koning & rijk, Dynastie, Diplomatie, Gebied, Beleid), `life.js` (`L`: ouderdom van de koning `L.oldAt`/`L.endAt`, overdragen aan de erfgenaam `abdicate`, leeftijd en dood van leeuwinnen `l.born`/`l.life`, karakter `l.trait` = snel/dapper/zorgzaam/sluw, opvoeding van welpen bepaalt karakter, ochtendbericht), `extra.js` (`X`: jakhalzen, opvliegende watervogels `X.flocks`, bosbrand `startFire`/`X.fire`, onweer), `auto.js` (automatische speler, toets U, ook gebruikt voor proefruns), `help.js` (hulptekst). Holtabbladen worden geregistreerd met `addTab` in `den.js`.
- Spelregels die overal doorwerken: `G.mod` (vermenigvuldigers uit vaardigheden, karakter, ouderdom; elke frame opnieuw gezet door `mods()` in hero.js en daarna aangepast in life.js), `G.flags` (beleid en toestanden), `G.hooks` (koppelingen tussen modules), moeilijkheid `G.diff` (`DIFF` in game.js: makkelijk/normaal/zwaar, gekozen op het titelscherm, localStorage `lion3d-diff`, of `?d=`).
- Dieren toevoegen: soort in `SPECIES` (animals.js; `derive` schaalt een bestaande soort; opties o.a. `biped`, `quills`, `plume`, `tex`, `hd`), spelvelden `pl, meat, strike, xp, kick, need, big, prick, burrow, climb, alarm`, en een regel in het kuddeplan in game.js. Zwakke dieren: `q.weak`.
- Proefruns: `/tmp`-scripts bestaan niet in de repo; een run is `LION.start(); LION.AUTO.on = true;` en dan in een lus `LION.autoStep(inp, dt); LION.update(dt, inp, {x, z}); LION.handleEvents();` (30 dagen duurt ruim 2 minuten zonder beeld).
- Testen: lokale server die `/` naar `lion3d/` en `/sounds/` naar `sounds/` stuurt; Playwright met `?manual=1` en dan `LION.start()`, `LION.frame(dt)` (met beeld) of `LION.update(dt, LION.inp, {x,z})` (alleen logica). Kwaliteit via `?q=low|med|high`.
- Online testadres: https://lion3d.steep-paper-381c.workers.dev/ = Cloudflare Worker `lion3d`. Die leest een vaste commit (tekstvariabele `REF`); na elke push `REF` bijwerken.
- Opslaan: localStorage-sleutel `lion3d-save-v1` (functies `save`/`load` in `main.js`; elke module heeft `saveX`/`loadX`, nieuwe staat daar altijd in opnemen).
- Uitlegfilmpje (handleiding, 18 dec 2026): scripts in `promo/uitleg/` (zie `LEESMIJ.md` daar). Scènes sturen het spel via `G.hooks.drive(inp, dt)` (aangeroepen in `main.js` na de automatische speler; ook bruikbaar voor tests). Stem: Piper `nl_NL-pim-medium`.
- Jacht 2.0 (18 dec 2026, Antonie: "echt en rauw, met bloed"): een rake sprong is geen directe vangst meer maar start de worsteling `G.grip` (game.js `strike` → `updateGrip`): fase `drag` (leeuw hangt aan de prooi en wordt meegesleurd), `fall`, `bite` (keelbeet: Spatie/E ingedrukt houden = `inp.bite`; balk Greep `g.hold` tegen balk Prooi `g.life`; de prooi vecht in vlagen `g.burst`; loslaten of greep 0 = prooi vlucht gewond `q.wound` met bloedspoor). Duur `g.T` hangt af van het vlees van de soort en van helpers. Karkas blijft na het eten 150 s als geraamte liggen (`q.bones`). Automatische speler houdt de beet vanzelf vast.
- `gore.js` (`GO`): bloedspatten, vlekken op de grond (`decal`), plas onder het karkas, sleepspoor, bloedspoor, bloed aan de bek (`A.bloody`, mesh `blood` in cat.js; spoelt af in water), platgetrapt en bebloed gras (`uFlat` in grass.js, 4 plekken). Wonden en karkasstadia (klauwhalen, keelwond, open buik, ribben, geraamte) in animals.js `addGore`/`setGore`. Prooihoudingen `thrash` en `sag` in `animate`; leeuwhoudingen `hang` en `bite` in `animateCat`. Let op: een dier op zijn zij moet bóven de grond liggen (vroeger zakte het karkas onder de grond en zag je het niet).
- Raakpunten (18 dec, na klacht "leeuw hangt in de lucht en hapt in de lucht"): plek en houding van de leeuw worden niet meer geschat maar gemeten. `catPt(e, 'mouth'|'paws')` (game.js) leest de botten van het leeuwmodel, `preyPt(q, 'neck'|'back'|'rump'|'flank', side, along)` het echte lijf van de prooi; let op: een liggend dier ligt ruim een meter naast zijn middelpunt `q.x, q.z`. Meesleuren: leeuw op de achterpoten (`g.rear` = gewicht van de steigerhouding), bek in de rug. Keelbeet, eten (`feed(e, c, dt, side, along)`, ook voor leeuwinnen in pride.js, elk een eigen plek) en slepen (nek van het karkas in de bek) sturen de kop omlaag met `st.dip`; bij kleine prooi gaat de leeuw erbij liggen (`st.low`). Nakijken altijd van opzij en van dichtbij.
- Camera: het spel start met de camera vast achter de leeuw (wens Antonie 18 dec); toets Q wisselt naar vrij (van boven) en terug (`cam.fix`, localStorage `lion3d-cam`, alleen `vrij` zet hem uit; breder beeld, volgt de kijkrichting).
- Zichtafstand (18 dec, "renderen moet verder"): tweede graslaag `grassFar` (grove pollen in een ring om het fijne gras, uniforms `uInner`/`uTall` in grass.js, aantal `Q.far`), mist dunner (0.0021), dieren zichtbaar tot 330 m (was 150 tot 190), camera ziet tot 1700 m. Tijdens de worsteling komt de camera dichtbij (`cam.kc`).
- Testen zonder beeld: `LION.noRender = true` slaat het tekenen over (anders stapelt het tekenwerk zich op en loopt een schermafbeelding vast). Jachtfilmpje: `promo/jacht/` (`scene.js` draaiboek via `G.hooks.drive`, `rec.js` opname in delen, `serve.js`).
- Modellen van anderen staan in `lion3d/models/` met bron en licentie in `lion3d/models/BRONNEN.txt`; naamsvermelding staat ook op het titelscherm. Antonie wil zo min mogelijk zelf hoeven ophalen: bronnen kiezen die zonder account te downloaden zijn (netwerk staat sinds 11 dec op volledige toegang), geen accounts namens hem maken.
