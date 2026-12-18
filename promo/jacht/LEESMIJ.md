# Jachtfilmpje Lion 3D

Opname van de nieuwe jacht (18 dec 2026): besluipen, sprint, sprong, worsteling, keelbeet, eten, slepen.

- `serve.js`: lokale server op poort 8123.
- `scene.js`: het draaiboek; stuurt de leeuw via `G.hooks.drive` en zet de ondertitels.
- `rec.js`: `node rec.js <uitmap> <van> <tot> [kwaliteit]` neemt de beelden van..tot op. Meerdere delen tegelijk kan: elke opname rekent het spel vanaf het begin door met een vaste toevalsreeks, dus de delen sluiten op elkaar aan. `FR=70,160` neemt alleen die beelden.
- Montage: `ffmpeg -framerate 30 -i %05d.jpg` plus de savannelus uit `sounds/` als achtergrond. De spelgeluiden zelf zitten niet in de film.
