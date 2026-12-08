/* lessons.js — the course: chapters, explanations (Malagasy, French music terms) and exercises
 * Exercise types:
 *   sing  : sing the notes one by one, pitch only (only in the Gamme chapter)   {notes}
 *   singr : sing with the métronome, written in real sol-fa mesures              {line, beats, tempo, accomp?, lyrics?, legato?}
 *   ear   : listen and tap the right sol-fa (no microphone needed)               {mode:'note'|'second'|'melody', pool, len?}
 *   tap   : tap the gadona on the big button (no microphone needed)              {line, beats, tempo}
 *   echo  : the app plays notes (hidden), you sing them back                     {notes}
 * Lines use: | mesure  : temps  d.r demi-temps  d.,r  - (tohizana)  empty = silence
 *            {R} {/R} reprise   {S} segno   {Fine}   {DC} D.C. al Fine   {DS} D.S. al Fine
 * Add exercises freely below — just follow the same format.
 */
window.SF = window.SF || {};
(function (SF) {
  'use strict';
  const S = (notes, key) => ({ type: 'sing', notes, key });
  const R = (line, beats, tempo, key, extra) => Object.assign({ type: 'singr', line, beats, tempo, key }, extra || {});
  const T = (line, beats, tempo) => ({ type: 'tap', line, beats, tempo });
  const E = (mode, pool, len) => ({ type: 'ear', mode, pool, len });
  const H = title => ({ type: 'sec', title });

  const SCALE = ['d', 'r', 'm', 'f', 's', 'l', 't', "d'"];
  const WIDE = ['s,', 'l,', 't,', 'd', 'r', 'm', 'f', 's', 'l', 't', "d'"];

  // ---------- FFPM 1 (Dô dia F, 2/4) — 4 feo, transcribed from the hymnal page ----------
  const FFPM1 = {
    title: 'FFPM 1 — Andriananahary Masina indrindra', key: 'F', beats: 2, tempo: 72,
    S: "d.d : m.m | r : d | d'.d : s.m | l : - | s : - | s.s : f.m | l.l : s.s | f.m : r.d | t, : - | m.m : r.r | d : - | d'.d' : s.m | l : - | s : - | d : d | r : m | f : m | m.r : d.t, | d : -",
    A: "s,.s, : d.d | t, : s, | m.m : d.d | d : r | m : - | m.m : r.d | d.r : m.m | r.d : l,.l, | s, : - | d.d : t,.t, | l, : - | m.m : d.d | d : r | m : - | s, : s, | t, : d | r : d | d.l, : s,.f, | m, : -",
    T: "m.m : s.s | f : m | s.s : m.s | l : t | d' : - | m.m : f.s | l.t : d'.m | f.s : l.l | t : - | s.s : f.f | m : - | m.m : s.s | l : t | d' : - | s : s | f : m | r : m | s.f : m.r | d : -",
    B: "d.d : d.d | s, : d | d.d : m.d | f : - | d : - | d.d : r.m | f.f : d.d | r.m : f.fi | s : - | d.d : s,.s, | l, : - | d.d : m.d | f : - | d : - | m : m | r : d | t, : d | m,.f, : s,.s, | d, : -",
    lyrics: ['A ndria', 'na na', 'ha', 'ry', 'Ma si', 'na i', 'ndri', '', 'ndra!', '', 'Ny a', 'nje li', 'nao i', 'zay mi', 'to e', 'traA mi', 'nao', '',
      'Mi fa', 'ma ly', 'hoe:', '', 'Ma si', 'na i', 'ndri', '', 'ndra', '', 'A', 'ndria', 'na', 'na', 'ha', 'ry,', 'Te lo', "'Zay I", 'ray.', '']
  };
  const VNAME = { S: 'Soprano', A: 'Alto', T: 'Ténor', B: 'Basse' };
  const VSHIFT = { S: 0, A: 0, T: -12, B: -12 };
  function ffpmPart(v) {
    const others = ['S', 'A', 'T', 'B'].filter(x => x !== v).map(x => ({ label: x, line: FFPM1[x], shift: VSHIFT[x] }));
    return R(FFPM1[v], 2, FFPM1.tempo, 'F', { title: 'FFPM 1 — ' + VNAME[v], accomp: others, lyrics: FFPM1.lyrics });
  }

  const chapters = [
    {
      id: 'c01', title: '1. Ny clef (tonalité)', theory: true,
      text: `<p>Ny <b>solfa</b> dia manoratra ny hira amin'ny anaran'ny feo:
        <b>d</b> (dô), <b>r</b> (ré), <b>m</b> (mi), <b>f</b> (fa), <b>s</b> (sol), <b>l</b> (la), <b>t</b> (si).</p>
        <p>Ny <b>«Dô dia F»</b> eo an-tampon'ny hira no <b>clef</b> (tonalité): milaza izy fa ny feo F no atao hoe <b>dô</b>.
        Rehefa ovaina ny clef, dia miakatra na midina ny hira manontolo, nefa <b>tsy miova</b> ny solfa sady tsy miova ny intervalle eo amin'ny feo.</p>
        <table class="res"><tr><th>Clef</th><th>d</th><th>r</th><th>m</th><th>f</th><th>s</th><th>l</th><th>t</th></tr>
        <tr><td>Dô dia C</td><td>C</td><td>D</td><td>E</td><td>F</td><td>G</td><td>A</td><td>B</td></tr>
        <tr><td>Dô dia F</td><td>F</td><td>G</td><td>A</td><td>B♭</td><td>C</td><td>D</td><td>E</td></tr>
        <tr><td>Dô dia G</td><td>G</td><td>A</td><td>B</td><td>C</td><td>D</td><td>E</td><td>F♯</td></tr></table>
        <p>Ny <b>mesure</b> (2/4, 3/4, 4/4, 6/8) dia voasoratra eo akaikin'ny clef: io no milaza ny isan'ny <b>temps</b> isaky ny mesure (jereo ao amin'ny lesona Gadona).</p>
        <p>Alohan'ny hihirana dia ataovy re foana ny clef: <span class="mono">d m s d' d</span> (ny d farany lava kokoa).</p>
        <p><b>Henoy:</b> hira iray ihany amin'ny clef telo samy hafa — mitovy ny solfa, fa samy hafa ny haavony.</p>`,
      demo: [{ label: 'Dô dia C', key: 'C' }, { label: 'Dô dia F', key: 'F' }, { label: 'Dô dia G', key: 'G' }],
      gen: [], ex: []
    },
    {
      id: 'c02', title: '2. Ny gamme sy ny intervalle',
      text: `<p>Ny <b>gamme</b>: <b class="mono">d r m f s l t d'</b>. Ny ankamaroan'ny dingana dia <b>ton</b> iray,
        fa misy toerana roa akaiky be (<b>demi-ton</b>): <b class="mono">m → f</b> sy <b class="mono">t → d'</b>.</p>
        <p><b>Octave</b>: ny apostrofy (<b>'</b>) = octave ambony (<span class="mono">d' r'</span>); ny faingo (<b>,</b>) = octave ambany (<span class="mono">s, l, t,</span>).</p>
        <p><b>Intervalle</b> (elanelana): <b>tierce</b> d→m · <b>quarte</b> d→f · <b>quinte</b> d→s · <b>sixte</b> d→l · <b>septième</b> d→t · <b>octave</b> d→d'.</p>
        <p>Ato dia tsy misy gadona: hirao tsirairay ny feo, tazony kely ny feo tsirairay. Manomboka amin'ny feo 3 ka hatramin'ny feo 15.</p>`,
      pool: SCALE, gen: ['sing', 'echo', 'ear'],
      ex: [
        H('Feo 3'),
        S('d m d'), S('d r m'), S('m r d'), S('d m s'), S('s m d'), S('d r d'), S('m f s'), S('s f m'), S('d s d'), S('s l s'), S("l t d'"), S("d' t l"),
        H('Feo 4 – 6'),
        S('d r m d'), S('d m s m'), S('d r m f s'), S('s f m r d'), S('d m r f m'), S('s m f r d'), S('d r m s m d'), S('m f s l s m'),
        E('note', ['d', 'm', 's']), E('note', ['d', 'r', 'm', 'f', 's']),
        H('Gamme feno'),
        S("d r m f s l t d'"), S("d' t l s f m r d"), S("d m s d' s m d"), S("s l t d' t l s"), S("d r m r d m f s f m s l t d'"),
        S("d r m f s l t d' t l s f m r d"), E('note', SCALE), E('melody', SCALE, 3),
        H('Octave ambany sy ambony'),
        S('d t, l, s,'), S('s, l, t, d r m'), S("s, d m s d'"), S("d' s m d s,"), S('l, t, d r m r d t, l, s, d'), S("s d' r' d' t d'"),
        H('Tierce'),
        S('d m'), S('d m r f m s'), S("d m r f m s f l s t l d'"), S("d' l t s l f s m f r m d"),
        H('Quarte'),
        S('d f'), S('s, d r s'), S("d f m l s d'"), S("s, d s, d m l s d'"),
        H('Quinte'),
        S('d s'), S('d s r l'), S("d s m t d'"), S('s, r d s f m r d'),
        H('Sixte'),
        S('d l'), S('s, m'), S('d l s m d'), S('s, m r d'), S("m d' l s"),
        H('Septième'),
        S("d t d'"), S('s, f m'), S('d t l s'), S("r d' t"),
        H('Octave'),
        S("d d'"), S('s, s'), S("d d' s m d"), S('s, s m d s,'),
        E('second', SCALE), E('melody', SCALE, 4)
      ]
    },
    {
      id: 'c03', title: '3. Gadona 1: temps sy feo lava',
      text: `<p>Ny <b>|</b> dia manasaraka ny <b>mesure</b>. Ny <b>:</b> dia manasaraka ny <b>temps</b>.
        Ny <b>¦</b> dia temps antonony (ao amin'ny 4/4 sy 6/8).</p>
        <p>Ny <b>-</b> dia milaza fa <b>tohizana</b> ny feo teo aloha: <span class="mono">d : -</span> = d mandritra ny temps 2 («ta – a»).</p>
        <p><b>2/4</b> = temps 2 isaky ny mesure · <b>4/4</b> = temps 4. Isao mafy ny temps voalohany: <b>1</b> 2 3 4.</p>
        <p>Isaky ny fanazarana: misy <b>mesure iray</b> métronome aloha (1 2 3 4), dia manomboka mihira amin'ny mesure manaraka ianao.
        «Tehafo» = tsy mila mikrô: tehafo ny bokotra lehibe isaky ny feo vaovao.</p>`,
      pool: SCALE, gen: ['singr', 'tap'], beats: [2, 4], level: {},
      ex: [
        T('d : d | d : -', 2, 80), R('d : r | m : -', 2, 72), R('s : m | d : -', 2, 72),
        T('d : d | d : - | d : - | d : d', 2, 80), R('d : r | m : f | s : - | s : -', 2, 72),
        R('d : m : s : - | l : - : s : - | f : m : r : m | d : - : - : -', 4, 80),
        T('d : d : d : d | d : - : d : - | d : d : d : - | d : - : - : -', 4, 80),
        R('s : f | m : r | d : r | m : - | m : r | d : -', 2, 76),
        R('d : r : m : d | m : f : s : - | s : f : m : r | d : - : - : - | m : - : r : - | d : - : - : -', 4, 80),
        T('d : d | d : - | d : d | d : d | d : - | d : d | d : - | d : -', 2, 90),
        R('s, : d : m : - | r : d : r : - | m : s : f : m | r : - : - : - | m : f : s : m | r : - : d : - | t, : d : r : - | d : - : - : -', 4, 84),
        R("d : m | s : d' | l : s | f : m | r : m | f : r | t, : r | d : -", 2, 84)
      ]
    },
    {
      id: 'c04', title: '4. Gadona 2: demi-temps (ti-ki)',
      text: `<p>Ny teboka <b>.</b> ao anatin'ny temps dia mizara azy ho roa: <span class="mono">d.r</span> = d sy r ao anatin'ny temps iray.</p>
        <p>Tenenina hoe <b>ti-ki</b>: <span class="mono">d.d : d | d : -</span> → «ti-ki ta | ta – a».</p>
        <p><span class="mono">- .r</span> = tohizana antsasa-temps ny feo teo aloha, dia r amin'ny antsasany faharoa.</p>`,
      pool: SCALE, gen: ['singr', 'tap'], beats: [2, 4], level: { halves: true },
      ex: [
        T('d.d : d | d.d : d', 2, 72), R('d.r : m | m.f : s', 2, 66), T('d : d.d | d : -', 2, 72),
        R('d : d.r | m : m.f | s : s.f | m : -', 2, 66), R('s : f.m | r : d | r.m : f.r | d : -', 2, 66),
        T('d.d : d.d : d : d | d.d : d : d : -', 4, 72),
        R('d.r : m.f : s : s | l.l : s : - : - | f.f : m : r.r : r | d : - : - : -', 4, 70),
        T('d : d.d | d.d : d | d.d : d.d | d : - | d.d : d | d : -', 2, 72),
        R("d : m.s | d' : s | l.s : f.m | r : - | m.f : s.m | d : -", 2, 66),
        R('m : m.f : s : s.f | m : r : d : - | r : r.m : f : f.m | r : - : - : - | m : m.f : s : l.s | f : m : r : - | d : r.m : r : t, | d : - : - : -', 4, 72),
        R('s : - .s : l : s | m : - : d : - | f : - .f : m : r | d : - : - : -', 4, 70)
      ]
    },
    {
      id: 'c05', title: '5. Gadona 3: 3/4 sy 6/8',
      text: `<p><b>3/4</b>: temps 3 isaky ny mesure (toy ny valse). Ny temps voalohany no mafy: <b>1</b> 2 3.</p>
        <p><b>6/8</b>: temps 6 haingana, mivondrona ho 3 + 3: <b>1</b> 2 3 <b>4</b> 5 6. Ato amin'ity app ity dia isaina ho temps 6 ny 6/8.</p>`,
      pool: SCALE, gen: ['singr', 'tap'], beats: [3, 6], level: { halves: true },
      ex: [
        T('d : d : d | d : - : -', 3, 90), R('d : r : m | s : - : -', 3, 90),
        T('d : - : d | d : d : d | d.d : d : d | d : - : -', 3, 90), R('d : - : r | m : - : s | f : m : r | d : - : -', 3, 90),
        T('d : - : d : d : - : d | d : - : - : - : - : -', 6, 150),
        R('d : - : r : m : - : f | s : - : - : s : - : - | l : - : s : f : - : m | r : - : - : d : - : -', 6, 150),
        R('m : - : m | f : m : r | d : - : r | m : - : - | s : f : m | d : - : -', 3, 90),
        T('d : d : d : d : - : d | d : - : - : d : - : - | d : - : d : d : - : d | d : - : - : - : - : -', 6, 150),
        R('s, : - : d | m : - : d | r : - : t, | d : - : - | s : - : m | f : - : r | t, : d : r | d : - : -', 3, 96),
        R('d : - : d : m : - : m | s : - : s : m : - : - | f : - : f : r : - : r | m : - : - : - : - : - | r : - : m : f : - : r | d : - : - : - : - : -', 6, 150)
      ]
    },
    {
      id: 'c06', title: '6. Gadona 4: silence sy .,',
      text: `<p>Raha <b>banga</b> ny temps iray (tsy misy soratra) dia <b>silence</b> io: mangina.</p>
        <p><span class="mono">d. : d.</span> = d amin'ny antsasa-temps voalohany, dia silence.</p>
        <p>Ny <b>.,</b> dia mizara ny temps ho ¾ sy ¼: <span class="mono">d .,r</span> = d lava kely, r fohy («taa-ki»).</p>`,
      pool: SCALE, gen: ['singr', 'tap'], beats: [2, 4], level: { halves: true, rests: true, dotted: true },
      ex: [
        T('d :  | d : ', 2, 70), R('d .,r : m | s : ', 2, 60),
        T('d : d : d :  | d : d : d :  | d :  : d :  | d : - : - : ', 4, 80),
        R('d .,r : m | m .,f : s | s :  | d : ', 2, 60), T('d. : d. | d : -', 2, 66), T('d .,d : d | d .,d : d', 2, 60),
        R('d : m | s :  | l .,s : f .,m | r :  | m .,r : d .,t, | d : ', 2, 60),
        T('d : d .,d | d : - | d .,d : d .,d | d : - | d :  | d : -', 2, 66),
        R('d : m : s :  | l : s : m :  | f .,m : r : m : d | r : - : - :  | s : m : d :  | f : r : t, :  | d .,r : m : r : t, | d : - : - : ', 4, 70)
      ]
    },
    {
      id: 'c07', title: '7. Mineur',
      text: `<p>Ny hira <b>mineur</b> dia mifototra amin'ny <b>l</b> fa tsy amin'ny d: <b class="mono">l, t, d r m f s l</b>.</p>
        <p>Matetika miova ho <b>si</b> (s miakatra demi-ton) ny s eo akaikin'ny l: <span class="mono">t, si, l,</span>.</p>
        <p>Ny clef dia mitovy amin'ny hira majeur: «Dô dia G» ihany, fa ny <b>l</b> no feo fototra.</p>`,
      pool: ['l,', 't,', 'd', 'r', 'm', 'f', 's', 'si', 'l'], gen: ['singr'], beats: [2, 3, 4], mode: 'minor', key: 'G', level: { halves: true },
      ex: [
        R('l, : d | t, : l,', 2, 72, 'G'), R('l, : t, | d : r | m : r | d.t, : l,', 2, 72, 'G'),
        R('l, : t, : d : r | m : - : - : - | r : d : t, : si, | l, : - : - : -', 4, 72, 'G'),
        R('l, : d : m : l | s : m : - : - | f : m : r : t, | l, : - : - : -', 4, 76, 'G'),
        R('l,.t, : d.r | m : - | r.d : t,.si, | l, : -', 2, 66, 'G'),
        R('l, : l, | d : m | r : t, | d : - | t, : si, | l, : -', 2, 76, 'G'),
        R('m : m : r : d | t, : l, : t, : - | d : r : m : f | m : - : - : - | r : d : t, : si, | l, : - : - : -', 4, 76, 'G'),
        R('m : - : r | d : - : t, | l, : - : t, | d : - : - | m : r : d | t, : - : - | d : t, : si, | l, : - : -', 3, 84, 'G')
      ]
    },
    {
      id: 'c08', title: '8. Altération: fi, si, ri, di, ta',
      text: `<p>Indraindray dia miova <b>demi-ton</b> ny feo:</p>
        <p><b>Dièse</b> (miakatra): <b>fi</b> = f miakatra (mankany amin'ny s) · <b>si</b> = s miakatra (mankany amin'ny l) ·
        <b>ri</b> = r miakatra (mankany amin'ny m) · <b>di</b> = d miakatra (mankany amin'ny r).</p>
        <p><b>Bémol</b> (midina): <b>ta</b> (na <b>te</b>) = t midina (mankany amin'ny l).</p>
        <p>Ohatra ao amin'ny FFPM 1, feo Basse: <span class="mono">f . fi | s</span>.</p>`,
      pool: ['d', 'r', 'm', 'f', 's', 'l', 't', "d'"], gen: ['singr'], beats: [2, 4], mode: 'chroma', level: { halves: false },
      ex: [
        R('s : fi | s : -', 2, 66), R('d : r | m : fi | s : - | s : -', 2, 66),
        R('l : si | l : -', 2, 66), R('r : ri | m : -', 2, 66),
        R('s : fi : s : l | s : - : - : - | m : ri : m : f | m : - : - : -', 4, 72),
        R("d' : t : ta : l | s : - : - : - | l : si : l : t | d' : - : - : -", 4, 70),
        R('d : di : r : - | r : ri : m : - | m : f : fi : s | s : - : - : -', 4, 70),
        R('d : m | s : fi | s : l | s : - | f : m | d : -', 2, 72),
        R("d : m : s : - | fi : s : l : - | s : m : ri : m | f : - : - : - | l : si : l : f | m : r : di : r | r : m : fi : s | d' : - : - : -", 4, 72)
      ]
    },
    {
      id: 'c09', title: '9. Harmonie (feo roa sy feo efatra)',
      text: `<p>Ato dia misy feo hafa alefan'ny app raha mihira ny anjaranao ianao.
        Ity no fanomanana hihira miaraka amin'ny pupitre hafa ao amin'ny chorale.</p>
        <p>Tandremo mba tsy ho voasariky ny feo hafa. Aleo mampiasa <b>écouteur</b> mba tsy ho ren'ny mikrô ny feo alefan'ny app.</p>
        <p>Ny feo roa matetika dia mifanalavitra <b>tierce</b> (d/l, · m/d · s/m) na <b>sixte</b>.</p>`,
      pool: SCALE, gen: ['harm'], beats: [2, 3, 4], level: {},
      ex: [
        H('Feo roa — feo ambony'),
        R('m : r | d : -', 2, 66, 'F', { accomp: 'd : t, | d : -' }),
        R('d : r | m : f | m : r | d : -', 2, 66, 'F', { accomp: 'd : t, | d : r | d : t, | d : -' }),
        R('m : f | s : - | f : m | r : - | m : f | s : l | s : f | m : -', 2, 72, 'F', { accomp: 'd : r | m : - | r : d | t, : - | d : r | m : f | m : r | d : -' }),
        R('s : s : l : s | f : m : r : - | m : f : s : f | m : r : d : -', 4, 72, 'D', { accomp: 'm : m : f : m | r : d : t, : - | d : r : m : r | d : t, : d : -' }),
        R('m : - : f | s : - : m | f : m : r | d : - : -', 3, 84, 'G', { accomp: 'd : - : r | m : - : d | r : d : t, | d : - : -' }),
        H('Feo roa — feo ambany'),
        R('d : t, | d : -', 2, 66, 'F', { accomp: 'm : r | d : -' }),
        R('d : t, | d : r | d : t, | d : -', 2, 66, 'F', { accomp: 'd : r | m : f | m : r | d : -' }),
        R('d : r | m : - | r : d | t, : - | d : r | m : f | m : r | d : -', 2, 72, 'F', { accomp: 'm : f | s : - | f : m | r : - | m : f | s : l | s : f | m : -' }),
        R('m : m : f : m | r : d : t, : - | d : r : m : r | d : t, : d : -', 4, 72, 'D', { accomp: 's : s : l : s | f : m : r : - | m : f : s : f | m : r : d : -' }),
        R('d : - : r | m : - : d | r : d : t, | d : - : -', 3, 84, 'G', { accomp: 'm : - : f | s : - : m | f : m : r | d : - : -' }),
        H('Feo efatra — FFPM 1'),
        ffpmPart('S'), ffpmPart('A'), ffpmPart('T'), ffpmPart('B')
      ]
    },
    {
      id: 'c10', title: '10. Reprise, D.C., D.S., Fine, legato',
      text: `<p><b>Reprise</b> <span class="mono">‖: … :‖</span> — averina indray mandeha ny mesure eo anelanelany.</p>
        <p><b>D.C.</b> (<i>Da Capo</i>) — miverina any am-piandohan'ny hira. <b>D.C. al Fine</b>: averina hatrany am-piandohana ka hatramin'ny <b>Fine</b>.</p>
        <p><b>D.S.</b> (<i>Dal Segno</i>) — miverina any amin'ny famantarana <b>§</b> (Segno). <b>D.S. al Fine</b>: avy eo amin'ny § ka hatramin'ny <b>Fine</b>.</p>
        <p><b>Fine</b> — farany: eo no mijanona rehefa avy niverina (D.C. na D.S.).</p>
        <p><b>Legato</b> — tsipika eo ambonin'ny feo maromaro (na eo ambaniny): hirao mitohy ireo feo ireo, tsy misy fiatoana.
        Matetika vaninteny iray no hirain'ny feo maromaro (ohatra: «ndria» ao amin'ny FFPM 1).
        Ny app dia manamarina raha tsy misy fiatoana eo anelanelan'ny feo.</p>
        <p>Famantarana hafa: <b>point d'orgue</b> 𝄐 (tazony ela kokoa ny feo), <b>p</b> (piano, malefaka), <b>mf</b>, <b>f</b> (forte, mafy),
        <b>cresc.</b> (mihamafy), <b>decresc.</b> (mihamalefaka).</p>`,
      pool: SCALE, gen: [],
      ex: [
        H('Reprise'),
        R('{R} d : r | m : f | s : - | s : - {/R}', 2, 72), R('{R} d : m | s : m | f : r | d : - {/R}', 2, 72),
        R('s : m | d : - | {R} r : m | f : r | m : r | d : - {/R}', 2, 76),
        H('D.C. al Fine'),
        R('s : - : m : - | d : - : - : - {Fine} | r : m : f : r | m : f : s : - {DC}', 4, 76),
        R('d : r | m : - | r : d | d : - {Fine} | m : f | s : - | f : m | r : - {DC}', 2, 76),
        H('D.S. al Fine'),
        R('d : m | s : - | {S} l : s | f : m | r : - | d : - {Fine} | m : f | s : - {DS}', 2, 76),
        R('s, : d : m : - | {S} s : f : m : r | d : - : - : - {Fine} | m : f : s : l | s : - : - : - {DS}', 4, 76),
        H('Legato'),
        R('d : r | m : f | s : f | m : -', 2, 66, 'F', { legato: true }),
        R('m : - : r : d | t, : - : d : -', 4, 66, 'F', { legato: true }),
        R('s : f.m | r : d | m : r.d | t, : d', 2, 66, 'F', { legato: true })
      ]
    },
    {
      id: 'c11', title: '11. Hira fohy',
      text: `<p>Hira miaraka amin'ny métronome. Henoy aloha ny clef, ataovy ny mesure iray isaina, dia hirao.</p>
        <p>Ao amin'ny lesona <b>Harmonie</b> no ahitana ny feo efatra amin'ny FFPM 1.
        Raha te hanampy hira avy amin'ny FFPM ianao, soraty ao amin'ny «Fanoratana solfa».</p>`,
      pool: SCALE, gen: [],
      ex: [
        R(FFPM1.S, 2, FFPM1.tempo, 'F', { title: 'FFPM 1 — Soprano', lyrics: FFPM1.lyrics }),
        R('d : r : m : d | d : r : m : d | m : f : s : - | m : f : s : - | s.l : s.f : m : d | s.l : s.f : m : d | d : s, : d : - | d : s, : d : -', 4, 90, 'F', { title: 'Frère Jacques' }),
        R('d : d : s : s | l : l : s : - | f : f : m : m | r : r : d : - | s : s : f : f | m : m : r : - | s : s : f : f | m : m : r : - | d : d : s : s | l : l : s : - | f : f : m : m | r : r : d : -', 4, 90, 'C', { title: 'Twinkle twinkle' }),
        R('d : d : d : r | m : - : r : - | d : m : r : r | d : - : - : - | d : d : d : r | m : - : r : - | d : m : r : r | d : - : - : - | r : r : r : r | l, : - : l, : - | r : d : t, : l, | s, : - : - : - | d : d : d : r | m : - : r : - | d : m : r : r | d : - : - : -', 4, 90, 'D', { title: 'Au clair de la lune' }),
        R('m : r : d : r | m : m : m : - | r : r : r : - | m : s : s : - | m : r : d : r | m : m : m : m | r : r : m : r | d : - : - : -', 4, 100, 'F', { title: 'Mary had a little lamb' }),
        R('m : m : f : s | s : f : m : r | d : d : r : m | m : - .r : r : - | m : m : f : s | s : f : m : r | d : d : r : m | r : - .d : d : -', 4, 96, 'D', { title: 'Ode to Joy (Beethoven)' })
      ]
    }
  ];

  // number the exercises (section headers are not numbered)
  chapters.forEach(c => {
    let n = 0;
    c.ex.forEach(e => {
      if (e.type === 'sec') return;
      n++;
      e.id = c.id + '-' + n;
      e.n = n;
      if (!e.key) e.key = c.key || ['C', 'D', 'E', 'F', 'G', 'D', 'F'][n % 7];
    });
  });

  // ================= generators =================
  function rnd(n) { return Math.floor(Math.random() * n); }
  function pick(a) { return a[rnd(a.length)]; }

  /** random singable melody from a pool of notes. home = start/end note */
  function genMelody(pool, len, maxLeap, home) {
    const M = SF.music;
    const items = pool.map(t => ({ tok: t, rel: M.noteRel(t) })).sort((a, b) => a.rel - b.rel);
    home = home || 'd';
    const isHome = x => x.tok === home || (home === 'd' && x.rel % 12 === 0);
    let start = items.find(x => x.tok === home) || items.find(x => x.rel === 0) || items[0];
    if (len <= 4 && home === 'd') {
      // short exercises: vary the first note so they are not all "d … d"
      const near = items.filter(x => x.rel >= 0 && x.rel <= 7);
      if (near.length) start = pick(near);
    }
    const out = [start];
    maxLeap = maxLeap || 7;
    for (let i = 1; i < len; i++) {
      const prev = out[out.length - 1];
      let cand = items.filter(x => Math.abs(x.rel - prev.rel) <= maxLeap && x !== prev);
      const steps = cand.filter(x => Math.abs(x.rel - prev.rel) <= 2);
      if (steps.length && Math.random() < 0.55) cand = steps;
      if (i === len - 1) {
        let homes = items.filter(x => isHome(x) && Math.abs(x.rel - prev.rel) <= Math.max(maxLeap, 7));
        if (homes.length > 1 || (homes.length && homes[0] !== prev)) homes = homes.filter(x => x !== prev);
        if (homes.length) cand = homes;
      }
      out.push(pick(cand.length ? cand : items));
    }
    return out.map(x => x.tok);
  }

  // rhythm patterns per mesure (x = a note)
  const PAT = {
    2: { base: ['x : x', 'x : -', 'x : x', 'x : x'], halves: ['x.x : x', 'x : x.x', 'x.x : x.x'], rests: ['x : ', 'x. : x'], dotted: ['x .,x : x', 'x : x .,x'], end: 'x : -' },
    3: { base: ['x : x : x', 'x : - : x', 'x : x : -', 'x : - : -'], halves: ['x.x : x : x', 'x : x.x : x', 'x.x : x.x : x'], rests: ['x : x : ', 'x :  : x'], dotted: ['x .,x : x : x'], end: 'x : - : -' },
    4: { base: ['x : x : x : x', 'x : - : x : x', 'x : x : x : -', 'x : - : x : -', 'x : x : x : x'], halves: ['x.x : x : x.x : x', 'x : x.x : x : x', 'x.x : x.x : x : -'], rests: ['x : x : x : ', 'x :  : x : '], dotted: ['x .,x : x : x : x', 'x : x .,x : x : -'], end: 'x : - : - : -' },
    6: { base: ['x : - : x : x : - : x', 'x : - : - : x : - : -', 'x : x : x : x : - : -', 'x : - : x : x : x : x'], halves: ['x.x : x : x : x : - : x'], rests: ['x : - : x : x : - : '], dotted: [], end: 'x : - : - : - : - : -' }
  };
  /** rhythm skeleton: array of measure strings with x */
  function genRhythmSkeleton(beats, measures, level) {
    const P = PAT[beats] || PAT[4];
    const out = [];
    for (let m = 0; m < measures; m++) {
      if (m === measures - 1) { out.push(P.end); continue; }
      let pool = P.base.slice();
      if (level.halves) pool = pool.concat(P.halves, P.halves);
      if (level.rests) pool = pool.concat(P.rests);
      if (level.dotted) pool = pool.concat(P.dotted);
      out.push(pick(pool));
    }
    return out;
  }
  function fill(skel, notes) {
    let k = 0;
    return '| ' + skel.map(ms => ms.replace(/x/g, () => notes[k++])).join(' | ') + ' |';
  }
  function countX(skel) { return skel.join('').split('x').length - 1; }

  /** melody line in real sol-fa mesures. mode: 'major' | 'minor' | 'chroma' */
  function genLine(beats, measures, level, mode) {
    const skel = genRhythmSkeleton(beats, measures, level || {});
    const n = countX(skel);
    let notes;
    if (mode === 'minor') notes = genMelody(['l,', 't,', 'd', 'r', 'm', 'f', 's', 'l'], n, 5, 'l,')
      .map((t, i, a) => (t === 's' && a[i + 1] === 'l') ? 'si' : t);
    else if (mode === 'chroma') notes = genChroma(n);
    else notes = genMelody(['s,', 'l,', 't,', 'd', 'r', 'm', 'f', 's', 'l', 't', "d'"], n, measures > 4 ? 7 : 5);
    return fill(skel, notes);
  }
  function genChroma(n) {
    const NB = { s: 'fi', l: 'si', m: 'ri', r: 'di' };
    const out = genMelody(['d', 'r', 'm', 'f', 's', 'l', 't', "d'"], n, 4);
    let used = 0;
    for (let i = 1; i < n - 3; i++) {
      if (NB[out[i]] && (Math.random() < 0.45 || (used === 0 && i > n / 2))) {
        out[i + 1] = NB[out[i]]; out[i + 2] = out[i]; i += 2; used++;
      }
    }
    if (!used && n >= 4) { out[0] = 's'; out[1] = 'fi'; out[2] = 's'; }
    return out;
  }
  /** two voices: upper melody and a tierce below */
  function genHarmony(beats, measures, level) {
    const DEG = ['d', 'r', 'm', 'f', 's', 'l', 't'];
    const below = t => { const i = DEG.indexOf(t.replace(/[',]/g, '')); const j = i - 2; return j < 0 ? DEG[j + 7] + ',' : DEG[j]; };
    const skel = genRhythmSkeleton(beats, measures, level || {});
    const n = countX(skel);
    const up = genMelody(['d', 'r', 'm', 'f', 's', 'l'], n, 4, 'm');
    const lo = up.map(below);
    return { up: fill(skel, up), lo: fill(skel, lo) };
  }

  // remember recent generated exercises so the same one is not given more than twice
  const recent = {};
  function sig(e) { return [e.type, e.notes || '', e.line || '', e.mode || '', (e.pool || []).join(','), e.part || ''].join('|'); }
  function fresh(key, make) {
    const h = recent[key] || (recent[key] = []);
    let e, s, tries = 0;
    do { e = make(); s = sig(e); tries++; } while (h.filter(x => x === s).length >= 2 && tries < 40);
    h.push(s); if (h.length > 20) h.shift();
    return e;
  }

  let harmFlip = false;
  /** make one extra exercise. opt: {kind, len (notes or mesures), beats, mode} */
  function generate(ch, opt) {
    opt = opt || {};
    const kind = opt.kind || pick(ch.gen);
    const keys = ['C', 'D', 'E', 'F', 'G'];
    return fresh(ch.id + kind + (opt.len || '') + (opt.beats || '') + (opt.mode || ''), () => {
      const key = ch.key || pick(keys);
      let e;
      if (kind === 'sing' || kind === 'echo') {
        const len = opt.len || 5;
        const pool = len <= 4 ? ['d', 'r', 'm', 'f', 's'] : len <= 8 ? SCALE : WIDE;
        e = { type: kind, notes: genMelody(pool, len, len <= 4 ? 4 : 7).join(' '), key };
      } else if (kind === 'ear') {
        const mode = opt.mode || 'note';
        e = E(mode === 'melody4' ? 'melody' : mode, SCALE, mode === 'melody4' ? 4 : 3);
        e.key = key;
      } else {
        const beats = opt.beats || pick(ch.beats || [4]);
        const meas = opt.len || 4;
        const tempo = beats === 6 ? 150 : 76;
        if (kind === 'harm') {
          const h = genHarmony(beats, meas, ch.level);
          harmFlip = !harmFlip;
          e = harmFlip ? R(h.up, beats, 72, key, { accomp: h.lo, part: 'up' }) : R(h.lo, beats, 72, key, { accomp: h.up, part: 'lo' });
        } else {
          const line = genLine(beats, meas, ch.level, ch.mode);
          e = kind === 'tap' ? T(line.replace(/[a-z]+[',]*/g, 'd'), beats, tempo) : R(line, beats, tempo, key);
        }
      }
      e.id = ch.id + '-x';
      e.key = e.key || key;
      e.generated = true;
      return e;
    });
  }

  SF.lessons = { chapters, genMelody, genLine, genHarmony, generate, pick, rnd, FFPM1, VNAME, VSHIFT };
})(window.SF);
