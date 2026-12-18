# Uitlegfilmpje Lion 3D

Scripts waarmee het uitlegfilmpje (handleiding) is opgenomen en gemonteerd.

- `serve.js`: lokale server op poort 8123 (`/` = `lion3d/`, `/sounds/` = `sounds/`).
- `run.js`: automatische proefrun; schrijft `run.json` met opgeslagen spelstanden per hoofdstuk (`ch2`..`ch8`, `end`). Die standen gebruiken de scènes als startpunt.
- `lib.js`: hulpfuncties voor scènes (`V$`): ondertitel, toetsen, uitlichten, camera, sturen via `G.hooks.drive`.
- `sc/*.js`: één bestand per scène (kop `// save: chN` kiest de spelstand). Lengte = lengte van de stem (`dur.json`) plus marge.
- `rec.js`: `node rec.js <scène> <uitmap> [stap] [kwaliteit]`. Stap 1 = elk beeld opnemen (1920×1080); stap 60 = snelle proefopname.
- `vo.json`: de ingesproken tekst per scène. Stem: Piper, `nl_NL-pim-medium` (gratis, draait lokaal): `python -m piper -m nl_NL-pim-medium.onnx --sentence-silence 0.35 -f <scène>.wav`.
- `montage.py`: zet beelden, stem, muziek en savannegeluid in elkaar.

Opnemen kost ±1,5 s per beeld per proces (zonder videokaart); 4 scènes tegelijk, heel de film ongeveer een uur.
