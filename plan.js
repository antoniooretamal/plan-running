/* Generador del plan de base. Funciona en el navegador (window.PlanGen) y en Node (module.exports). */
(function (root) {
  const DIAS = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];

  function addDays(iso, n) {
    const d = new Date(iso + 'T12:00:00Z');
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }
  function dow(iso) { return (new Date(iso + 'T12:00:00Z').getUTCDay() + 6) % 7; } // 0 = lunes
  function monday(iso) { return addDays(iso, -dow(iso)); }
  function half(x) { return Math.max(3, Math.round(x * 2) / 2); }
  function pad(n) { return String(n).padStart(2, '0'); }

  const TIPOS = {
    rodaje: { title: 'Rodaje Z2', desc: 'Ritmo cómodo: tienes que poder conversar. Si la FC sube de Z2, baja el ritmo.' },
    strides: { title: 'Rodaje Z2 + strides', desc: 'Rodaje cómodo y al final 6 × 20 s de aceleraciones progresivas, rápidas pero sueltas, sin esprintar. Recupera 60–90 s trotando entre cada una.' },
    largo: { title: 'Tirada larga', desc: 'Todo en Z2. Lo que importa es el tiempo en pie, no el ritmo: si la FC se dispara, baja.' },
    suave: { title: 'Rodaje suave', desc: 'Recuperación, más lento que tu Z2. Si llegas cansado, esta es la que se salta.' },
    carrera: { title: 'Carrera', desc: 'Día de carrera.' }
  };

  /* Ritmos derivados del umbral (seg/km): Z2 ≈ umbral + 60–90 s, suave ≈ umbral + 90–120 s. */
  function ritmos(umbral) {
    if (!umbral) return null;
    return {
      rodaje: [umbral + 60, umbral + 90],
      strides: [umbral + 60, umbral + 90],
      largo: [umbral + 65, umbral + 95],
      suave: [umbral + 90, umbral + 120]
    };
  }
  function fmtPace(s) { s = Math.round(s); return Math.floor(s / 60) + ':' + pad(s % 60); }

  /*
   cfg: { start (ISO, se ajusta al lunes), weeks, days [0-6], longDay, extraDay|null, extraFrom,
          kmNow, kmTarget, deloadEvery, stridesFrom }
   races: [{ id, name, date, distance, priority }]
   Devuelve [{ id:'w01', n, start, deload, taper, targetKm, sessions:[...] }]
  */
  function generate(cfg, races) {
    const start = monday(cfg.start);
    let weeks = Math.max(2, Math.min(24, cfg.weeks | 0));
    const raceA = (races || [])
      .filter(r => r.priority === 'A' && r.date >= start)
      .sort((a, b) => a.date < b.date ? -1 : 1)[0];
    let raceWeek = null;
    if (raceA) {
      const w = Math.floor((new Date(raceA.date) - new Date(start)) / 864e5 / 7) + 1;
      if (w <= weeks) { weeks = Math.max(2, w); raceWeek = weeks; }
    }

    const deloadEvery = cfg.deloadEvery || 4;
    const flags = [];
    for (let w = 1; w <= weeks; w++) {
      const taper = raceWeek === w;
      const preTaper = raceWeek && w === raceWeek - 1;
      const deload = !taper && !preTaper && w % deloadEvery === 0 && w !== weeks;
      flags.push({ w, taper, preTaper, deload });
    }
    const build = flags.filter(f => !f.deload && !f.taper && !f.preTaper);
    const first = cfg.kmNow * 1.05;
    const vols = {};
    let last = null;
    build.forEach((f, k) => {
      const lin = build.length > 1 ? first + (cfg.kmTarget - first) * k / (build.length - 1) : cfg.kmTarget;
      vols[f.w] = last == null ? lin : Math.min(lin, last * 1.1); // máx. +10 % por semana
      last = vols[f.w];
    });
    let prev = first;
    flags.forEach(f => {
      if (vols[f.w] != null) { prev = vols[f.w]; return; }
      if (f.deload) vols[f.w] = prev * 0.75;
      else if (f.preTaper) vols[f.w] = prev * 0.85;
      else if (f.taper) vols[f.w] = prev * 0.6;
    });

    return flags.map(f => {
      const wkStart = addDays(start, (f.w - 1) * 7);
      let days = cfg.days.slice().sort((a, b) => a - b);
      const useExtra = cfg.extraDay != null && f.w >= (cfg.extraFrom || 1) && !days.includes(cfg.extraDay);
      if (useExtra) days.push(cfg.extraDay);
      days = days.sort((a, b) => a - b);
      let raceDay = null;
      if (f.taper && raceA) {
        raceDay = dow(raceA.date);
        days = days.filter(d => d < raceDay - 1);
      }
      const longDay = days.includes(cfg.longDay) && !f.taper ? cfg.longDay : (f.taper ? null : days[days.length - 1]);
      const total = vols[f.w];
      const plan = [];
      const others = days.filter(d => d !== longDay && !(useExtra && d === cfg.extraDay));
      const longShare = f.taper ? 0 : (useExtra ? 0.32 : 0.36);
      const extraShare = useExtra ? 0.15 : 0;
      let km = {};
      if (longDay != null) km[longDay] = half(total * longShare);
      if (useExtra) km[cfg.extraDay] = half(total * extraShare);
      const rest = total - Object.values(km).reduce((a, b) => a + b, 0);
      others.forEach(d => { km[d] = half(rest / Math.max(1, others.length)); });

      let stridesSet = false;
      days.forEach(d => {
        let tipo = 'rodaje';
        if (d === longDay) tipo = 'largo';
        else if (useExtra && d === cfg.extraDay) tipo = 'suave';
        else if (!stridesSet && f.w >= (cfg.stridesFrom || 2)) { tipo = 'strides'; stridesSet = true; }
        plan.push({ d, tipo, km: km[d] });
      });
      if (raceDay != null) plan.push({ d: raceDay, tipo: 'carrera', km: raceA.distance || 0, race: raceA });

      const sessions = plan.sort((a, b) => a.d - b.d).map((p, i) => {
        const t = TIPOS[p.tipo];
        return {
          id: 'w' + pad(f.w) + '-' + p.d,
          date: addDays(wkStart, p.d),
          type: p.tipo,
          title: p.tipo === 'carrera' ? 'Carrera: ' + p.race.name : t.title,
          km: p.km,
          desc: f.deload && p.tipo !== 'carrera' ? t.desc + ' Semana de descarga: acorta si hace falta.' : t.desc,
          status: 'pendiente'
        };
      });
      return {
        id: 'w' + pad(f.w), n: f.w, start: wkStart,
        deload: f.deload, taper: !!f.taper,
        targetKm: Math.round(sessions.reduce((a, s) => a + (s.type === 'carrera' ? 0 : s.km), 0) * 10) / 10,
        sessions
      };
    });
  }

  const api = { generate, ritmos, fmtPace, addDays, dow, monday, DIAS, TIPOS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PlanGen = api;
})(this);
