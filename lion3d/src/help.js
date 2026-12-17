// ===== hulpscherm (toets I of F1) =====
const k = (a, b) => `<span><kbd>${a}</kbd>${b}</span>`;
export const HELP = `<div class="dh"><b>Hulp</b><span>I, F1 of Esc = sluiten</span></div>
<div class="hk">${[['pijltjes', 'lopen'], ['Shift', 'sprint'], ['C', 'sluipen'], ['Spatie', 'sprong'], ['E / Enter', 'eten, drinken, aanspreken'], ['X', 'prooi slepen'], ['Z', 'rusten (tijd gaat sneller)'], ['R', 'brul'], ['T', 'gebied markeren'], ['F', 'troep volgt of blijft thuis'], ['G', 'roep de troep'], ['B', 'troep wacht hier'], ['Tab', 'verdedig het hol'], ['H', 'hol: taken, beleid, vaardigheden'], ['Y', 'grote kaart'], ['L', 'logboek'], ['J', 'stamboom'], ['V', 'geurmodus'], ['O', 'oefenduel'], ['U', 'automatische piloot'], ['+ −', 'tijd sneller of trager'], ['K', 'opslaan'], ['A D', 'camera draaien'], ['W S', 'zoom'], ['P', 'pauze'], ['M', 'geluid'], ['F8', 'fotomodus']].map(a => k(a[0], a[1])).join('')}</div>
<div class="two"><div>
<h4>Jagen</h4><p>Nader tegen de wind in en sluip (C) door hoog gras. Het oog onderin toont of de prooi je doorheeft. Sprint het laatste stuk en spring (Spatie). Ongezien toeslaan, vanuit dekking en van ver springen geeft meer sterren en ervaring.</p>
<p><b>Prooi:</b> gazelle en impala (snel, weinig vlees), wrattenzwijn (vlucht zijn hol in), zebra en gnoe (trappen terug), buffel (alleen met 2 leeuwinnen erbij) en giraf (met 3). Bavianen slaan alarm en vluchten de boom in. Koeien en geiten bij het dorp zijn makkelijk, maar de mensen nemen wraak.</p>
<p><b>Gevaarlijk:</b> olifant, neushoorn en nijlpaard waarschuwen eerst en vallen dan aan: loop weg. Krokodillen liggen in de rivier. Een olifantenkalf is veel vlees, maar de kudde wordt razend.</p>
<p><b>Concurrenten:</b> luipaard (steelt kleine prooi en welpen uit een onbewaakt hol), jachtluipaard (jaag hem weg en zijn buit is van jou), wilde honden en hyena's (willen je prooi: brul of spring, of zorg dat je leeuwinnen erbij zijn). Hun hol kun je vernietigen als je ze verjaagd hebt. Gieren wijzen je aas aan.</p>
<h4>Je leeuw</h4><p>Ervaring geeft niveaus, elk niveau een vaardigheid (H). Faam geeft sterren met blijvende voordelen. Zware klappen laten littekens na die je sterker maken. Een volle buik bouwt reserve op voor magere dagen. Elke dag zijn er drie dagdoelen.</p>
</div><div>
<h4>Troep en hol</h4><p>Versla de koning en de troep is van jou. In het hol (H) verdeel je taken: jagers brengen voedsel, wachters houden indringers en grenzen in de gaten, een oppas beschermt de welpen. Onder Beleid bepaal je hoeveel risico ze nemen, wanneer ze jagen en wie eerst eet. Leeuwinnen worden met ervaring betere jaagsters.</p>
<p>Welpen groeien op tot jongeling en volwassene. Een volwassen zoon is je erfgenaam: sterf je, dan speel je als hem verder. Andere zonen worden prins: geef ze opdrachten, anders komen ze in opstand.</p>
<h4>Rijk en diplomatie</h4><p>Markeer met T twee geurvlaggen per gebied dat aan je rijk grenst. Grenzen vervagen. Meer gebied betekent een grotere troep. Jaag een gebied niet leeg: bij een lage wildstand komen er geen jongen bij.</p>
<p>Andere troepen onthouden wat je doet. Geschenken en verdragen (doortocht, grensverdrag, pact, verbond) geven vertrouwen, gewonnen duels ontzag. Een verslagen koning kan terugkomen als aartsvijand.</p>
<h4>Seizoenen</h4><p>Een jaar duurt 6 dagen: regentijd en droge tijd. In de droge tijd trekken de kuddes naar de rivier. Elk derde jaar is de droogte streng.</p>
<h4>Titels</h4><p>Zwerver, Koning, Heerser van de vlakte, Koning van de Serengeti.</p>
</div></div>`;
