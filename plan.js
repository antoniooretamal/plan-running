/* Generador del plan de triatlón por bloques de 4 semanas.
   Funciona en el navegador (window.PlanGen) y en Node (module.exports). */
(function (root) {
  const DIAS = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];
  const d = iso => new Date(iso + 'T12:00:00Z');
  function addDays(iso, n) { const x = d(iso); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }
  function dow(iso) { return (d(iso).getUTCDay() + 6) % 7; } // 0 = lunes
  function monday(iso) { return addDays(iso, -dow(iso)); }
  function pad(n) { return String(n).padStart(2, '0'); }
  const half = x => Math.max(2, Math.round(x * 2) / 2);
  const r100 = x => Math.max(400, Math.round(x / 100) * 100);
  const r5 = x => Math.max(20, Math.round(x / 5) * 5);
  const weeksTo = (date, race) => Math.floor((d(race) - d(date)) / 864e5 / 7);

  const SPORTS = {
    run: { name: 'Trote', unit: 'km' },
    bike: { name: 'Bici', unit: 'min' },
    swim: { name: 'Natación', unit: 'm' },
    gym: { name: 'Gym', unit: 'min' },
    race: { name: 'Carrera', unit: '' }
  };

  /* Fases según semanas que faltan para la carrera A */
  const PHASES = [
    { id: 'base', name: 'Base', from: 40, focus: 'Técnica de nado, sumar bici de a poco y mantener el trote.' },
    { id: 'basetri', name: 'Base tri', from: 24, focus: 'Volumen aeróbico en los tres deportes; llegar a nadar 1.900 m seguidos.' },
    { id: 'espec', name: 'Específica', from: 9, focus: 'Bici larga con subidas, combinados bici + trote y ritmos de carrera.' },
    { id: 'afina', name: 'Afinamiento', from: 0, focus: 'Simulacros, carrera de prueba y descarga final.' }
  ];
  function phaseOf(date, race) {
    if (!race) return PHASES[0];
    const w = weeksTo(date, race);
    return PHASES.find(p => w >= p.from) || PHASES[3];
  }
  function phaseRanges(race, from) {
    const out = [];
    PHASES.forEach((p, i) => {
      const start = i === 0 ? monday(from) : monday(addDays(race, -PHASES[i - 1].from * 7));
      const end = i === PHASES.length - 1 ? race : addDays(monday(addDays(race, -p.from * 7)), -1);
      if (end >= start) out.push({ ...p, start, end });
    });
    return out;
  }

  /* Ritmos de trote derivados del umbral (seg/km), aproximados */
  function ritmos(umbral) {
    if (!umbral) return null;
    return {
      rodaje: [umbral + 60, umbral + 90], strides: [umbral + 60, umbral + 90], largo: [umbral + 65, umbral + 95],
      suave: [umbral + 90, umbral + 120], brick: [umbral + 50, umbral + 80], tempo: [umbral + 5, umbral + 15],
      cambios: [umbral - 10, umbral + 5], carrera70: [umbral + 30, umbral + 45]
    };
  }
  function fmtPace(s) { s = Math.round(s); return Math.floor(s / 60) + ':' + pad(s % 60); }

  const TXT = {
    run: {
      strides: ['Trote Z2 + strides', 'Z2', 'Cómodo, conversando. Al final 6 × 20 s de aceleraciones sueltas, recuperando 60–90 s trotando.'],
      rodaje: ['Trote Z2', 'Z2', 'Ritmo cómodo: tienes que poder conversar. Si la FC sube de Z2, baja el ritmo.'],
      largo: ['Tirada larga', 'Z2', 'Todo en Z2. Importa el tiempo en pie, no el ritmo. Lleva agua si hace calor.'],
      cambios: ['Trote con cambios', 'Ritmo 10K en los cambios', '15 min suave, 5 × 3 min a ritmo de 10K con 2 min trotando, 10 min suave.'],
      tempo: ['Trote tempo', 'Umbral en el bloque', '15 min suave, 20 min a ritmo umbral (cómodamente duro), 10 min suave.'],
      brick: ['Trote al bajar de la bici', 'Z2', 'Apenas termines la bici: cámbiate rápido y trota suave. Es para que las piernas aprendan la transición.'],
      carrera: ['Trote a ritmo de 70.3', 'Ritmo de carrera', '15 min suave y el resto a tu ritmo objetivo del medio maratón de la 70.3.']
    },
    bike: {
      base: ['Bici Z2', 'Z2 · cadencia 85–95', 'Rodar cómodo y constante. Practica comer y tomar agua andando cada 20–30 min.'],
      basetri: ['Bici larga Z2', 'Z2 · cadencia 85–95', 'Rodaje largo y constante. Incluye alguna subida larga sin pasarte de Z3.'],
      espec: ['Bici larga con subidas', 'Z2 + subidas a ritmo de carrera', 'Busca subidas largas como la de Curarrehue y súbelas a ritmo de carrera. Ensaya la alimentación de la 70.3.'],
      afina: ['Simulacro de bici', 'Ritmo de carrera', 'A ritmo de carrera, con la nutrición y el equipo del día de la carrera.'],
      activacion: ['Bici de activación', 'Suave + 3 aceleraciones', '20–30 min suave con 3 aceleraciones cortas. Revisa la bici, cambios y frenos.'],
      rodillo: ['Rodillo', 'Z2 + cadencia', '10 min suave, 4 × 5 min con cadencia alta (100+) y 3 min suave entre cada uno, 10 min suave.']
    },
    swim: {
      tecnica: ['Natación técnica', 'Técnica', 'Calentar 200 m. Ejercicios: patada de lado, brazada alterna y respiración cada 3. Series de 8 × 50 m cómodo y luego un tramo continuo. Soltar 100 m.'],
      aerobica: ['Natación aeróbica', 'Cómodo y constante', 'Calentar 200 m. Series de 200 m cómodo con 20 s de pausa. Soltar 100 m.'],
      series: ['Natación en series', 'Ritmo de carrera', 'Calentar 300 m. Series de 100 m a ritmo de carrera con 15 s de pausa. Soltar 200 m.'],
      continuo: ['Natación continua', 'Cómodo', 'Nadar seguido, sin parar, mirando al frente cada tanto como en el lago.'],
      activacion: ['Natación de activación', 'Suave', '15 min suave, si puedes en el lago de Pucón, con 4 tramos cortos a ritmo de carrera.'],
      lago: ['Natación en aguas abiertas', 'Ritmo de carrera', 'Si puedes, en lago o mar con traje de neopreno. Si no, continuo en piscina mirando al frente.']
    },
    gym: {
      fuerza: ['Gym: fuerza general', 'Fuerza', 'Sentadilla, peso muerto rumano, estocadas, remo, press y core. 3 × 8–10, sin llegar al fallo.'],
      mantencion: ['Gym: mantención', 'Mantención', 'Lo mismo pero 2 series y más liviano. No debe dejarte las piernas cansadas.']
    }
  };

  /* Carreras B y C */
  const RUN_DIST = { '5': 5, '10': 10, '21.1': 21.1, '42.2': 42.2 };
  function parseTime(t) {
    const p = String(t || '').trim().split(':').map(Number);
    if (!p.length || p.some(isNaN)) return null;
    return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p.length === 2 ? p[0] * 60 + p[1] : null;
  }
  function goalPace(r) { const km = RUN_DIST[String(r.distance)], t = parseTime(r.goal); return km && t ? t / km : null; }
  function hms(sec) { sec = Math.round(sec); const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60; return (h ? h + ':' + pad(m) : m) + ':' + pad(s); }
  const REPS21 = { 6: '3 × 8', 5: '3 × 10', 4: '2 × 15', 3: '3 × 12', 2: '2 × 20', 1: '2 × 10' };
  const LONG21 = { 6: 13, 5: 14, 4: 15, 3: 16, 2: 17, 1: 14 };

  function applySecondary(S, races, ws, deload, id) {
    const end = addDays(ws, 6), all = (races || []).filter(r => r.priority === 'B' || r.priority === 'C');
    const byDate = (a, b) => a.date < b.date ? -1 : 1;
    // Preparación de una B de trote larga (21K o más): 6 semanas de ritmo de carrera y test 10K 9 semanas antes
    const nb = all.filter(r => r.priority === 'B' && r.date >= ws && (RUN_DIST[String(r.distance)] || 0) >= 21).sort(byDate)[0];
    if (nb) {
      const wb = weeksTo(ws, nb.date), gp = goalPace(nb);
      const jue = S.find(s => s.id === id('run3')), dom = S.find(s => s.id === id('run6'));
      if (wb >= 1 && wb <= 6) {
        if (jue && !deload) Object.assign(jue, { type: 'ritmo21', title: 'Trote a ritmo de ' + nb.name.replace(/^Marat[oó]n de /i, ''), target: gp ? fmtPace(gp) + ' /km (meta)' : 'Ritmo meta de 21K',
          desc: '15 min suave, ' + REPS21[wb] + ' min a tu ritmo meta con 2–3 min suave entre cada uno, 10 min suave.', qty: Math.max(jue.qty, half(jue.qty * 1.15)) });
        if (dom) dom.qty = Math.max(dom.qty, deload ? half(LONG21[wb] * 0.8) : LONG21[wb]);
      }
      if (wb === 9 && dom) {
        const ref = gp ? hms(gp * 21.1 * Math.pow(10 / 21.1, 1.06)) : null;
        Object.assign(dom, { type: 'test10k', title: 'Test 10K', qty: 10, target: ref ? 'Referencia ' + ref : 'A tope, parejo',
          desc: 'Calienta 15 min, corre 10K a tope pero parejo y suelta 10 min. Con este tiempo vemos si la meta de ' + nb.name + ' va bien' + (ref ? ' (' + ref + ' o menos = vas en camino).' : '.') });
      }
    }
    // Semana de la carrera
    all.filter(r => r.date >= ws && r.date <= end).forEach(r => {
      const km = RUN_DIST[String(r.distance)], gp = goalPace(r);
      let drop = s => s.date === r.date;
      if (r.priority === 'B') {
        const prev = addDays(r.date, -1), near = addDays(r.date, -3);
        drop = s => s.date === r.date || s.date === prev || (s.sport === 'gym' && s.date >= near && s.date < r.date);
        S.forEach(s => { if (s.sport === 'run' && s.date >= near && s.date < prev) s.qty = half(s.qty * 0.6); });
      }
      for (let k = S.length - 1; k >= 0; k--) if (drop(S[k])) S.splice(k, 1);
      if (r.priority === 'B' && addDays(r.date, -1) >= ws)
        S.push({ id: id('act' + dow(r.date)), date: addDays(r.date, -1), sport: 'run', type: 'suave', slot: 'tarde', title: 'Trote de activación', target: 'Muy suave + 4 aceleraciones',
          desc: '20–25 min muy suave y 4 aceleraciones de 15 s. Deja listo todo para mañana.', qty: 4, unit: 'km', status: 'pendiente' });
      S.push({ id: id('race' + dow(r.date)), date: r.date, sport: km ? 'run' : 'race', type: 'carrera', slot: 'mañana', title: r.name,
        target: gp ? 'Meta ' + r.goal + ' · ' + fmtPace(gp) + ' /km' : (r.priority === 'C' ? 'Como entrenamiento de calidad' : 'A tu mejor ritmo'),
        desc: r.priority === 'B' ? 'Carrera B. Sal parejo a tu ritmo meta los primeros km y aprieta solo desde el km 15.' : 'Carrera C: córrela como un entrenamiento de calidad, sin vaciarte.',
        qty: km || null, unit: km ? 'km' : '', status: 'pendiente' });
    });
    // Semana siguiente a una B: lunes sin gym y martes suave
    all.filter(r => r.priority === 'B' && r.date < ws && r.date >= addDays(ws, -2)).forEach(() => {
      for (let k = S.length - 1; k >= 0; k--) if (S[k].sport === 'gym' && S[k].date === ws) S.splice(k, 1);
      const mar = S.find(s => s.id === id('run1'));
      if (mar) Object.assign(mar, { type: 'suave', title: 'Trote de recuperación', target: 'Muy suave', desc: 'Recuperación de la carrera: muy suave, sin reloj. Si hay dolor, camina.', qty: half(mar.qty * 0.6) });
    });
  }

  function sess(id, date, sport, kind, slot, qty) {
    const t = TXT[sport][kind];
    return { id, date, sport, type: kind, slot, title: t[0], target: t[1], desc: t[2], qty, unit: SPORTS[sport].unit, status: 'pendiente' };
  }

  /*
   cfg: { runKm (km/semana), bikeMin (salida larga), swimM (metros por sesión), rodilloMin, rodillo (bool),
          gym (veces/semana, máx), restDay (0–6), umbral (seg/km o null) }
   Devuelve 4 semanas (o menos si llega la carrera) a partir del lunes `start`.
  */
  function generateBlock(cfg, races, start, blockNo, nStart) {
    start = monday(start);
    const raceA = (races || []).filter(r => r.priority === 'A' && r.date >= start).sort((a, b) => a.date < b.date ? -1 : 1)[0];
    const race = raceA ? raceA.date : null;
    const weeks = [];
    const rest = cfg.restDay == null ? 4 : cfg.restDay;
    for (let i = 0; i < 4; i++) {
      const ws = addDays(start, i * 7);
      if (race && ws > race) break;
      const ph = phaseOf(ws, race);
      const wtr = race ? weeksTo(ws, race) : 99;
      const taper = wtr <= 1;
      const deload = i === 3 && !taper;
      const f = taper ? (wtr === 1 ? 0.7 : 0.45) : [1, 1.07, 1.14, 0.72][i];
      const cap = { base: [40, 150], basetri: [48, 210], espec: [55, 270], afina: [55, 240] }[ph.id];
      const runKm = Math.min(cap[0], cfg.runKm * f);
      const bikeMin = Math.min(cap[1], cfg.bikeMin * f);
      const swimM = Math.min(2600, cfg.swimM * f);
      const id = k => 'b' + pad(blockNo) + 'w' + (i + 1) + '-' + k;
      const day = k => addDays(ws, k);
      const S = [];
      const ok = k => k !== rest && (!race || day(k) < race);

      // Gym (mañana)
      let gymN = { base: 2, basetri: 2, espec: 1, afina: 1 }[ph.id];
      if (cfg.gym != null) gymN = Math.min(gymN, cfg.gym);
      if (taper) gymN = 0;
      [0, 2].slice(0, gymN).forEach(k => { if (ok(k)) S.push(sess(id('gym' + k), day(k), 'gym', ph.id === 'base' || ph.id === 'basetri' ? 'fuerza' : 'mantencion', 'mañana', deload ? 35 : 45)); });

      // Trote (tarde): martes, jueves y tirada larga el domingo
      const espec = ph.id === 'espec' || ph.id === 'afina';
      const brickKm = espec && !taper ? half(Math.min(5, runKm * 0.12)) : 0;
      const longKm = half((runKm - brickKm) * 0.42);
      const midKm = half((runKm - brickKm - longKm) / 2);
      const kMar = ph.id === 'base' || ph.id === 'basetri' ? 'strides' : (ph.id === 'espec' ? 'cambios' : 'carrera');
      const kJue = ph.id === 'espec' && !deload ? 'tempo' : 'rodaje';
      if (ok(1)) S.push(sess(id('run1'), day(1), 'run', deload ? 'strides' : kMar, 'tarde', midKm));
      if (ok(3)) S.push(sess(id('run3'), day(3), 'run', kJue, 'tarde', race && race <= addDays(ws, 6) ? Math.min(5, midKm) : midKm));
      if (ok(6)) S.push(sess(id('run6'), day(6), 'run', 'largo', 'mañana', longKm));

      // Rodillo entre semana (si hay)
      if (cfg.rodillo && ok(2)) S.push(sess(id('rod2'), day(2), 'bike', 'rodillo', 'tarde', r5((cfg.rodilloMin || 45) * f)));

      const raceWeek = race && race >= ws && race <= addDays(ws, 6);
      // Fin de semana: bici larga el sábado (+ trote al bajar en fase específica), natación sábado y domingo
      if (ok(5)) {
        if (raceWeek) {
          S.push(sess(id('bike5'), day(5), 'bike', 'activacion', 'mañana', 30));
          S.push(sess(id('swim5'), day(5), 'swim', 'activacion', 'tarde', 400));
        } else {
          S.push(sess(id('bike5'), day(5), 'bike', ph.id, 'mañana', r5(bikeMin)));
          if (brickKm) S.push(sess(id('brick5'), day(5), 'run', 'brick', 'mañana', brickKm));
          const kSat = { base: 'tecnica', basetri: 'series', espec: 'series', afina: 'series' }[ph.id];
          S.push(sess(id('swim5'), day(5), 'swim', kSat, 'tarde', r100(swimM * 0.9)));
        }
      }
      if (ok(6)) {
        const kSun = { base: 'aerobica', basetri: 'continuo', espec: 'lago', afina: 'lago' }[ph.id];
        S.push(sess(id('swim6'), day(6), 'swim', kSun, 'tarde', r100(swimM * 1.1)));
      }
      applySecondary(S, races, ws, deload, id);
      // Día de carrera
      if (raceWeek) {
        S.push({ id: id('race'), date: race, sport: 'race', type: 'carrera', slot: 'mañana', title: raceA.name, target: '1,9 km · 90 km · 21,1 km',
          desc: 'Día de carrera. Disfrútala: llevas meses preparándola.', qty: null, unit: '', status: 'pendiente' });
      }
      const order = { 'mañana': 0, 'tarde': 1 };
      S.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : order[a.slot] - order[b.slot]);
      weeks.push({ id: 'b' + pad(blockNo) + 'w' + (i + 1), n: nStart + i, block: blockNo, start: ws, phase: ph.id, deload, taper, sessions: S });
    }
    return weeks;
  }

  /* Ajusta los volumenes base para el siguiente bloque según lo que cumpliste */
  function nextBase(cfg, sessions, today) {
    const past = sessions.filter(s => s.date < today && s.sport !== 'race');
    const done = past.filter(s => s.status === 'hecho').length;
    const r = past.length ? done / past.length : 1;
    const k = r >= 0.9 ? 1.12 : r >= 0.7 ? 1.06 : 1;
    return {
      compliance: Math.round(r * 100),
      runKm: Math.round(cfg.runKm * k * 2) / 2,
      bikeMin: r5(cfg.bikeMin * k),
      swimM: r100(cfg.swimM * k),
      rodilloMin: r5((cfg.rodilloMin || 45) * k)
    };
  }

  const api = { generateBlock, nextBase, goalPace, parseTime, phaseOf, phaseRanges, PHASES, SPORTS, ritmos, fmtPace, addDays, dow, monday, weeksTo, DIAS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PlanGen = api;
})(this);
