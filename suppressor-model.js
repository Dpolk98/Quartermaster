// Quartermaster: the suppressed AR-15 gas model behind a rifle's Suppressor
// page. No page code, so the tests can load it in Node as well.
//
// A lumped-parameter model of the barrel, suppressor, gas tube and carrier,
// from Daniel's "Suppressed AR Gas Simulator". It works out when the bolt
// unlocks, whether the rifle cycles, and how much propellant gas comes back
// into the upper receiver per shot. Carbine buffer tube; 5.56 or .223 loads.
// All internal units SI. Exposed helpers take inches / oz / lb / psi.
//
// A rifle's saved setup (firearm.suppressor) holds the page's choices as
// strings, the way the page's fields give them; normalizeSuppressor checks it.

(function (root) {
  // Load pressure scales, fitted to published velocities (see LOADS).
  const K_M193 = 1.0647, K_OTM77 = 1.0515, K_R223 = 0.9716;
  const IN = 0.0254, IN2 = IN * IN, IN3 = IN2 * IN, OZ = 0.0283495, LBF = 4.44822, PSI = 6894.76;
  const P0 = 101325, T0 = 300, GAM = 1.25, RG = 332, CV = RG / (GAM - 1), CP = CV + RG;
  const CRIT = Math.pow(2 / (GAM + 1), GAM / (GAM - 1));
  const CHOKE = Math.pow(2 / (GAM + 1), (GAM + 1) / (2 * (GAM - 1)));

  function mflow(Pu, Tu, Pd, A, Cd) {
    if (Pu <= Pd || A <= 0) return 0;
    const r = Pd / Pu;
    if (r < CRIT) return Cd * A * Pu * Math.sqrt(GAM / (RG * Tu)) * CHOKE;
    return Cd * A * Pu * Math.sqrt(2 * GAM / (RG * Tu * (GAM - 1)) * (Math.pow(r, 2 / GAM) - Math.pow(r, (GAM + 1) / GAM)));
  }

  // ---------- interior ballistics ----------
  // Pressure-travel law through the published M855 gas-port pressures: carbine 33,000 psi,
  // mid-length 27,000 psi and rifle 19,000 psi (SSUSA, "AR-15 Architecture: The Key To Function"),
  // at 7.8, 9.8 and 12.8 in from the bolt face. Between and beyond those points pressure falls as a
  // power of the bore volume behind the bullet, with the power of the nearest pair of points.
  // Capped at 55,000 psi, the SAAMI maximum for .223 Rem (SADJ measured 55,744 psi for M855 3 in
  // from the bolt face). The energy efficiency ETA fits the published Swedish SS109/M855 velocity
  // table (8.3 to 20 in, Wikipedia "5.56x45mm NATO"); each other load scales the curve (k) to fit
  // its own published velocity. Bore area: .219/.224 in land/groove; case capacity 1.85 cm3 (28.5 gr
  // of water). Powder charges are estimates.
  const BORE_A = 0.038 * IN2, CASE_V = 0.113 * IN3, GR = 64.79891e-6, ETA = 0.7455;
  // Effective flow coefficient of the gas path (port, gas block, gas tube, key), from the barrel into
  // the carrier. Calibrated, not measured: at 0.45 the peak carrier-key pressure comes out at about
  // 2,300 to 3,500 psi with carbine, mid-length and rifle gas and the four loads. The Army Ballistic Research Laboratory
  // measured 17.31 and 18.48 MPa (2,510 and 2,680 psi) peak bolt-cavity pressure in the M231, an
  // M16-derived 5.56 weapon (BRL-MR-3599, 1987). The plain 0.85 gave 4,500 to 5,150 psi and made
  // every rifle read two to three times the gas it needs, even unsuppressed.
  const CD_GAS = 0.45;
  // k fitted to: M193 3,250 fps from 20 in (1963 specification); M855 is the curve itself;
  // Mk 262 2,750 fps from 18 in (Mk 12 SPR); Federal AE223 3,240 fps from its 24 in test barrel.
  const LOADS = {
    m193: { name: '5.56 M193, 55 gr FMJ', bullet: 55, charge: 26.0, k: K_M193 },
    m855: { name: '5.56 M855, 62 gr FMJ', bullet: 62, charge: 25.8, k: 1.0 },
    otm77: { name: '5.56 77 gr OTM (Mk 262 type)', bullet: 77, charge: 24.0, k: K_OTM77 },
    r223: { name: '.223 Rem 55 gr FMJ (AE223 type)', bullet: 55, charge: 25.0, k: K_R223 },
  };
  const PORT_PRESSURES = [[7.8, 33000], [9.8, 27000], [12.8, 19000]]; // in from bolt face, psi (M855)
  function boreVol(xin) { return CASE_V + BORE_A * xin * IN; }
  function m855P(xin) {
    const V = boreVol(xin), pts = PORT_PRESSURES;
    let i = 0;
    while (i < pts.length - 2 && V > boreVol(pts[i + 1][0])) i++;
    const [x1, p1] = pts[i], [x2, p2] = pts[i + 1];
    const n = Math.log(p1 / p2) / Math.log(boreVol(x2) / boreVol(x1));
    return Math.min(55000, p1 * Math.pow(boreVol(x1) / V, n));
  }
  function boreP(xin, ld) { const k = (ld || LOADS.m193).k; return Math.min(55000, m855P(xin) * k) * PSI; }
  function boreT(xin, ld) { return boreP(xin, ld) * boreVol(xin) / (ld.charge * GR * RG); }
  const ballCache = {};
  function ballistics(L, loadKey) {
    const ld = LOADS[loadKey || 'm193'], key = L + '|' + (loadKey || 'm193');
    if (ballCache[key]) return ballCache[key];
    const N = 4000, xs = new Float64Array(N + 1), ts = new Float64Array(N + 1), vs = new Float64Array(N + 1);
    const meff = ld.bullet * GR + ld.charge * GR / 3;
    let W = 0, t = 0;
    for (let i = 0; i <= N; i++) {
      const x = L * i / N; xs[i] = x;
      if (i > 0) {
        const xm = (xs[i - 1] + x) / 2;
        W += ETA * boreP(xm, ld) * BORE_A * (x - xs[i - 1]) * IN;
        const v = Math.sqrt(2 * W / meff); vs[i] = v;
        const vm = (vs[i - 1] + v) / 2 || v;
        t += (x - xs[i - 1]) * IN / Math.max(vm, 1);
      }
      ts[i] = t;
    }
    const res = { L, ld, xs, ts, vs, muzzleFps: vs[N] / 0.3048, tExit: ts[N] };
    res.timeAt = (xin) => { const kk = Math.min(N, Math.max(0, xin / L * N)); const i = Math.floor(kk), f = kk - i; return i >= N ? ts[N] : ts[i] + (ts[i + 1] - ts[i]) * f; };
    ballCache[key] = res; return res;
  }

  // ---------- catalog ----------
  const GAS = { // port location from bolt face (in), gas tube length (in)
    pistol: { name: 'Pistol', port: 4.8, tube: 6.75 },
    carbine: { name: 'Carbine', port: 7.8, tube: 9.75 },
    mid: { name: 'Mid-length', port: 9.8, tube: 11.75 },
    intermediate: { name: 'Intermediate', port: 11.8, tube: 13.75 },
    rifle: { name: 'Rifle', port: 12.8, tube: 15.0 },
  };
  // Typical factory gas-port diameters (in). Published (Soldier Systems, "Fighting Gun 101: Gas
  // Ports"): TDP Mk18 10.3 carbine .070, M4 14.5 carbine .0625, Mk12 18 rifle .0995, M16 20 rifle
  // .093; SOLGW 10.5 carbine .073, 11.5 .071, 12.5 .068, 16 carbine .0625, 13.7 mid .0785,
  // 14.5 mid .077, 16 mid .076. Pistol, intermediate and the lengths not listed are estimates;
  // intermediate sizes are set to give the same margin over the minimum (about 1.45 times, with M193
  // and a carbine buffer) as the published mid-length and rifle ports.
  function typicalPort(barrel, gas) {
    if (gas === 'pistol') return 0.060;
    if (gas === 'carbine') return barrel <= 10.3 ? 0.070 : barrel <= 10.5 ? 0.073 : barrel <= 11.5 ? 0.071 : barrel <= 12.5 ? 0.068 : 0.0625;
    if (gas === 'mid') return barrel <= 13.7 ? 0.0785 : barrel <= 14.5 ? 0.077 : 0.076;
    if (gas === 'intermediate') return barrel <= 14.5 ? 0.099 : barrel <= 16 ? 0.093 : barrel <= 18 ? 0.088 : 0.085;
    if (gas === 'rifle') return barrel <= 18 ? 0.0995 : 0.093;
    return 0.07;
  }
  const CAN = {
    hole: { '556': 0.049, '30': 0.080 },           // effective bore-hole area (in^2)
    design: { conventional: 1.0, rbp: 1.65, flow: 5.0 }, // exit-area multiplier
    volume: { compact: 6, standard: 9, large: 13 },  // free volume (in^3) for a 5.56 can
    volMult30: 1.35,
  };
  function canParams(s) {
    if (!s || s.type === 'none') return { exit: 5.0, vol: 8.0, none: true };
    const exit = s.exitOverride || CAN.hole[s.caliber] * CAN.design[s.design];
    const vol = s.volOverride || CAN.volume[s.size] * (s.caliber === '30' ? CAN.volMult30 : 1);
    return { exit, vol, none: false };
  }

  // ---------- parameter vector ----------
  function makeParams(cfg) {
    const g = GAS[cfg.gas];
    const B = ballistics(cfg.barrel, cfg.load); const ld = B.ld;
    const tPort = B.timeAt(g.port), tExit = B.tExit;
    const can = canParams(cfg.can);
    // prescribed bore state between port passage (t=0) and bullet exit
    const NS = 60, preT = new Float64Array(NS + 1), preP = new Float64Array(NS + 1), preTemp = new Float64Array(NS + 1);
    for (let i = 0; i <= NS; i++) {
      const x = g.port + (cfg.barrel - g.port) * i / NS;
      preT[i] = B.timeAt(x) - tPort; preP[i] = boreP(x, ld); preTemp[i] = boreT(x, ld);
    }
    // Spring rate: measured for the listed springs; for a custom spring, the mil-spec carbine
    // spring's 1.57 lb/in scaled by its bolt-closed force.
    const sprF1 = cfg.springF1, sprK = cfg.springK || 1.571 * cfg.springF1 / 6.2;
    const dth = (22.5 * Math.PI / 180) / (0.213 * IN);
    return {
      m_front: (cfg.bcg - 2.0) * OZ, m_bolt: 2.0 * OZ, m_buf: cfg.buffer * OZ, m_spr: 0.2 * OZ, m_case: 0.22 * OZ,
      F1: sprF1 * LBF, k: sprK * LBF / IN, x_full: 3.77 * IN, x_dwell: 0.070 * IN, x_unlock: 0.283 * IN, x_key: 0.60 * IN,
      A_p: 0.186 * IN2, A_head: 0.09 * IN2, mu_lug_k: 0.15 * 0.25 * IN * dth, F_fric: 1.5 * LBF, F_ham: 3.0 * LBF,
      V_bore: boreVol(cfg.barrel), V_can: can.vol * IN3, A_bore: BORE_A, A_exit: can.exit * IN2, A_muz: BORE_A * 3.0,
      preT, preP, preTemp, t_exit: tExit - tPort, P_exit: boreP(cfg.barrel, ld), T_exit: boreT(cfg.barrel, ld),
      V_gs0: (0.0079 * g.tube + 0.018) * IN3, A_vent: 0.0139 * IN2, A_tube: 0.0079 * IN2,
      tau_d: 0.25e-3 * g.tube / 11.75, tau_h_can: 2e-3, tau_h_bore: 5e-3, tau_h_gs: 2e-3, T_wall: 400, Cd: 0.85, Cd_g: CD_GAS,
      t_end: 60e-3, tPortAfterIgnition: tPort, tExitAfterIgnition: tExit, muzzleFps: B.muzzleFps, can,
    };
  }

  function prescribed(p, t) {
    const a = p.preT; let lo = 0, hi = a.length - 1;
    if (t <= a[0]) return [p.preP[0], p.preTemp[0]];
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (a[m] <= t) lo = m; else hi = m; }
    const f = (t - a[lo]) / (a[hi] - a[lo]);
    return [p.preP[lo] + (p.preP[hi] - p.preP[lo]) * f, p.preTemp[lo] + (p.preTemp[hi] - p.preTemp[lo]) * f];
  }

  // a_g: effective gas-block flow area (m^2). opts.record: keep traces for charting.
  function simulate(a_g, p, opts) {
    opts = opts || {};
    const rec = opts.record ? { t: [], Pb: [], x: [] } : null;
    const DT1 = opts.dt1 || 0.5e-6, DT2 = opts.dt2 || 4e-6, TSW = 6e-3;
    // history for gas-tube transit delay
    const hT = [], hP = [], hTemp = []; let hj = 0;
    let m_b = 0, U_b = 0;
    let m_s = P0 * p.V_can / (RG * T0), U_s = m_s * CV * T0;
    let V_g = p.V_gs0, m_g = P0 * V_g / (RG * T0), U_g = m_g * CV * T0;
    let x = 0, v = 0; const m1 = p.m_front + p.m_buf + p.m_spr;
    let joined = false, reached = false, stopped = false;
    let t_dwell = -1, t_unl = -1, t_full = -1, P_unl = 0, v_unl = 0, vmax = 0, v_full = 0;
    let G_gs = 0, G_ch = 0, G_in = 0, G_out = 0, pgMax = 0;
    let t = 0, lastRec = -1;
    while (t < p.t_end) {
      const dt = t < TSW ? DT1 : DT2;
      let Pb, Tb;
      if (t < p.t_exit) { [Pb, Tb] = prescribed(p, t); }
      else {
        if (m_b === 0) { m_b = p.P_exit * p.V_bore / (RG * p.T_exit); U_b = m_b * CV * p.T_exit; }
        Tb = U_b / (m_b * CV); Pb = m_b * RG * Tb / p.V_bore;
      }
      hT.push(t); hP.push(Pb); hTemp.push(Tb);
      const td = t - p.tau_d; let Pbd = P0, Tbd = T0;
      if (td >= 0) { while (hj + 1 < hT.length && hT[hj + 1] <= td) hj++; Pbd = hP[hj]; Tbd = hTemp[hj]; }
      const Ts = U_s / (m_s * CV), Ps = m_s * RG * Ts / p.V_can;
      const Tg = U_g / (m_g * CV), Pg = m_g * RG * Tg / V_g;
      if (Pg > pgMax) pgMax = Pg;
      let mg_in, Tin;
      if (Pbd >= Pg) { mg_in = mflow(Pbd, Tbd, Pg, a_g, p.Cd_g); Tin = Tbd; }
      else { mg_in = -mflow(Pg, Tg, Pb, a_g, p.Cd_g); Tin = Tg; }
      let Av = x < p.x_unlock ? 0 : p.A_vent; if (x >= p.x_key) Av += p.A_tube;
      const mg_out = mflow(Pg, Tg, P0, Av, p.Cd);
      let mb_can = 0, Tbc = Tb, mb_leak = 0, m_exit = 0;
      if (t >= p.t_exit) {
        if (Pb >= Ps) { mb_can = mflow(Pb, Tb, Ps, p.A_muz, p.Cd); Tbc = Tb; } else { mb_can = -mflow(Ps, Ts, Pb, p.A_muz, p.Cd); Tbc = Ts; }
        m_exit = mflow(Ps, Ts, P0, p.A_exit, p.Cd);
        if (joined) {
          const d = (x - p.x_unlock) / IN;
          const Al = (reached || d >= 1.76) ? p.A_bore : (0.0017 + 0.0097 * d) * IN2;
          mb_leak = mflow(Pb, Tb, P0, Al, p.Cd);
        }
        const dmb = -mb_can - mb_leak - mg_in;
        const dUb = -mb_can * CP * Tbc - mb_leak * CP * Tb - (mg_in > 0 ? mg_in * CP * Tbd : mg_in * CP * Tg) - m_b * CV * (Tb - p.T_wall) / p.tau_h_bore;
        m_b += dmb * dt; U_b += dUb * dt; if (m_b < 1e-9) { m_b = 1e-9; U_b = m_b * CV * T0; }
        const dms = mb_can - m_exit;
        const dUs = mb_can * CP * Tbc - m_exit * CP * Ts - m_s * CV * (Ts - p.T_wall) / p.tau_h_can;
        m_s += dms * dt; U_s += dUs * dt; if (m_s < 1e-9) { m_s = 1e-9; U_s = m_s * CV * T0; }
      }
      const dVg = (x < p.x_key && !stopped) ? p.A_p * v : 0;
      const dUg = mg_in * CP * Tin - mg_out * CP * Tg - Pg * dVg - m_g * CV * (Tg - p.T_wall) / p.tau_h_gs;
      m_g += (mg_in - mg_out) * dt; U_g += dUg * dt; V_g += dVg * dt;
      if (m_g < 1e-10) { m_g = 1e-10; U_g = m_g * CV * T0; }
      G_gs += mg_out * dt; G_ch += mb_leak * dt; G_out += m_exit * dt; if (mg_in > 0) G_in += mg_in * dt;
      if (!stopped) {
        let F = 0;
        if (!joined) { F += (Pg - P0) * p.A_p; if (x > p.x_dwell) F -= p.mu_lug_k * Math.max(Pb - P0, 0) * p.A_head; }
        else if ((x - p.x_unlock) / IN < 1.76 && !reached) F += Math.max(Pb - P0, 0) * p.A_head;
        F -= p.F1 + p.k * x;
        if (v > 0) F -= p.F_fric;
        if (x > 0.3 * IN && x < 2.0 * IN && v > 0) F -= p.F_ham;
        const m = joined ? m1 + p.m_bolt + p.m_case : m1;
        if (!joined && F < 0 && v <= 0 && x <= 0) F = 0;
        v += F / m * dt; x += v * dt;
        if (x < 0) { x = 0; v = Math.max(v, 0); }
        if (v > vmax) vmax = v;
        if (t_dwell < 0 && x >= p.x_dwell) t_dwell = t;
        if (!joined && x >= p.x_unlock) { joined = true; t_unl = t; P_unl = Pb; v = v * m1 / (m1 + p.m_bolt + p.m_case); v_unl = v; }
        if (x >= p.x_full) { reached = true; stopped = true; t_full = t; v_full = v; }
        if (joined && v <= 0 && !reached) stopped = true;
      }
      if (rec && (t - lastRec >= 10e-6 || lastRec < 0)) { rec.t.push(t); rec.Pb.push(Pb); rec.x.push(x); lastRec = t; }
      t += dt;
      if (stopped && t > 25e-3 && Pb < P0 * 1.02 && Ps < P0 * 1.02 && Pg < P0 * 1.02) break;
    }
    return { reached, t_dwell, t_unl, t_full, P_unl, v_unl, vmax, v_full, G_gs, G_ch, G_in, G_out, pgMax, x, rec };
  }

  function ok(a, p, vreq) { const r = simulate(a, p); return r.reached && r.v_full >= vreq; }
  // smallest gas-block area (in^2) that brings the carrier to full stroke at >= vreq ft/s
  function minGas(p, vreqFps, hiIn2) {
    const vreq = (vreqFps || 3) * 0.3048;
    let lo = 2e-5 * IN2, hi = (hiIn2 || 0.03) * IN2;
    if (!ok(hi, p, vreq)) return NaN;
    for (let i = 0; i < 22; i++) { const mid = Math.sqrt(lo * hi); if (ok(mid, p, vreq)) hi = mid; else lo = mid; }
    return hi / IN2;
  }

  // ---------- The page's choices ----------
  const BARRELS = [7.5, 8.5, 10.3, 10.5, 11.5, 12.5, 13.7, 14.5, 16, 18, 20];
  const BUFFERS = [['Carbine (3.0 oz)', 3.0], ['H / H1 (3.8 oz)', 3.8], ['H2 (4.6 oz)', 4.6], ['H3 (5.2 oz)', 5.2], ['Custom', 0]];
  // Carbine action springs: [label, id, lb with the bolt closed (6.75 in), lb locked back (3.0 in)].
  // Mil-spec: 1.57 lb/in, 10.7 in free length, from the mil-spec analysis in Blowback9's carbine
  // spring tests (mil-spec target 11 to 13 lb at 3.0 in). Sprinco White: Sprinco states it equals a
  // new mil-spec M4 carbine spring. Blue and Red: measured by Blowback9 (Blue 7.0 and 7.9 lb closed
  // in two tests, 14.5 lb locked back; Red 8.5 lb closed in two of three tests, 15.0 lb locked back).
  // White Hot: Sprinco states it falls between White and Blue; the midpoint is an estimate.
  const SPRINGS = [
    ['Mil-spec (6.2 lb)', 'milspec', 6.2, 12.1],
    ['Sprinco White (6.2 lb)', 'white', 6.2, 12.1],
    ['Sprinco White Hot (6.9 lb)', 'whitehot', 6.9, 13.3],
    ['Sprinco Blue (7.5 lb)', 'blue', 7.5, 14.5],
    ['Sprinco Red (8.5 lb)', 'red', 8.5, 15.0],
    ['Custom', 'custom', 0, 0],
  ];
  const SPRING_TRAVEL = 3.75; // in, bolt closed to locked back (6.75 to 3.0 in)
  // Setups saved before springs had ids stored the closed force instead.
  const OLD_SPRINGS = { '6.2': 'milspec', '6.9': 'white', '7.4': 'whitehot', '7.9': 'blue', '8.6': 'red', '0': 'custom' };
  // (A 'dedicated suppressed setting' block was removed: Daniel found it inaccurate. A setup
  // saved with it loads as a fixed block.)
  const BLOCKS = { fixed: 'Fixed (full gas port)', adj: 'Set screw adjustable' };
  const BCGS = { '11.6': 'Standard (11.6 oz)', '8.5': 'Lightweight (8.5 oz)' };
  const BORES = { '556': '5.56 bore', '30': '.30 cal bore on a 5.56 rifle' };
  const SIZES = { compact: 'Compact (about 6 in³ inside)', standard: 'Standard (about 9 in³ inside)', large: 'Large (about 13 in³ inside)' };
  const DESIGNS = { conventional: 'Conventional baffles (high backpressure)', rbp: 'Reduced backpressure', flow: 'Flow-through' };
  // Where a new setup starts (Daniel's defaults, 2026-12-06): M193 from a
  // 16 in carbine-gas barrel, fixed gas block, carbine buffer, mil-spec
  // carbine spring, standard 5.56 can with conventional baffles.
  const DEFAULT_SETUP = { load: 'm193', barrel: '16', gas: 'carbine', port: '', block: 'fixed', margin: '5', bcg: '11.6', buffer: '3', spring: 'milspec', bufc: '3', sprc: '6.2', cal: '556', size: 'standard', design: 'conventional' };

  const pick = (v, allowed, fallback) => (allowed.includes(String(v)) ? String(v) : fallback);
  const inRange = (v, lo, hi, fallback) => {
    const n = Number(v);
    return v !== '' && v !== null && Number.isFinite(n) && n >= lo && n <= hi ? String(n) : fallback;
  };
  // A saved setup with anything missing or out of range set back to the
  // default's value; null when there's no suppressor.
  function normalizeSuppressor(s) {
    if (!s || typeof s !== 'object' || Array.isArray(s)) return null;
    const D = DEFAULT_SETUP;
    return {
      load: pick(s.load, Object.keys(LOADS), D.load),
      barrel: pick(s.barrel, BARRELS.map(String), D.barrel),
      gas: pick(s.gas, Object.keys(GAS), D.gas),
      port: inRange(s.port, 0.03, 0.15, ''),
      block: pick(s.block, Object.keys(BLOCKS), D.block),
      margin: pick(s.margin, Array.from({ length: 13 }, (_, i) => String(i * 5)), D.margin),
      bcg: pick(s.bcg, Object.keys(BCGS), D.bcg),
      buffer: pick(s.buffer, BUFFERS.map((b) => String(b[1])), D.buffer),
      spring: pick(OLD_SPRINGS[s.spring] || s.spring, SPRINGS.map((b) => b[1]), D.spring),
      bufc: inRange(s.bufc, 2, 10, D.bufc),
      sprc: inRange(s.sprc, 4, 14, D.sprc),
      cal: pick(s.cal, Object.keys(BORES), D.cal),
      size: pick(s.size, Object.keys(SIZES), D.size),
      design: pick(s.design, Object.keys(DESIGNS), D.design),
    };
  }

  // Whether the gas port sits far enough back from the muzzle.
  function validGas(barrel, gas) { return barrel - GAS[gas].port >= 1.5; }

  function configFrom(s, over) {
    const buf = parseFloat(s.buffer) || parseFloat(s.bufc) || 5.2;
    const sp = SPRINGS.find((x) => x[1] === s.spring);
    const custom = !sp || sp[1] === 'custom';
    const spr = custom ? parseFloat(s.sprc) || 6.2 : sp[2];
    const rate = custom ? undefined : (sp[3] - sp[2]) / SPRING_TRAVEL;
    const cfg = { barrel: parseFloat(s.barrel), gas: s.gas, load: s.load, bcg: parseFloat(s.bcg), buffer: buf, springF1: spr, springK: rate,
      can: { type: 'can', caliber: s.cal, design: s.design, size: s.size } };
    return Object.assign(cfg, over || {});
  }

  // One configuration: the gas opening used, the minimum that cycles, the
  // simulation, and the gas to face in milligrams per shot.
  function evaluate(cfg, s, record, needMin) {
    const p = makeParams(cfg);
    const pd = parseFloat(s.port) || typicalPort(cfg.barrel, cfg.gas);
    const portA = Math.PI / 4 * pd * pd;
    const amin = (needMin || s.block === 'adj') ? minGas(p) : NaN;
    let a = portA, capped = false;
    if (s.block === 'adj') { a = amin * (1 + parseFloat(s.margin) / 100); if (!(a <= portA)) { a = portA; capped = true; } }
    const r = simulate(a * IN2, p, { record });
    const cycles = r.reached && r.v_full >= 0.9144;
    return { p, a, amin, portA, capped, r, cycles, face: (r.G_gs + r.G_ch) * 1e6 };
  }

  // Gas against the minimum that locks the bolt back. The ideal range is 1 to 1.25 times the
  // minimum. Up to twice the minimum reads "Moderately overgassed" (Daniel, 2026-12-06: a rifle a
  // little over the ideal shouldn't read as one that will run poorly); twice or more, "Overgassed".
  const IDEAL = [1, 1.25], OVERGASSED = 2;
  // A short verdict and its tone: bad, good, or '' for in between.
  function verdict(e) {
    if (!e.cycles) return ['Short-strokes: will not lock back', 'bad'];
    if (e.capped) return ['Gas block wide open', 'bad'];
    const k = e.a / e.amin;
    if (!isFinite(k)) return ['Cycles', ''];
    if (k < IDEAL[1]) return ['Tuned close to minimum', 'good'];
    if (k < OVERGASSED) return ['Moderately overgassed', ''];
    return ['Overgassed', 'bad'];
  }

  // Barrel pressure (psi above atmosphere) and time (s) at unlock across the ideal range: with
  // exactly the minimum gas, and with 1.25 times it. Null when there is no minimum to go by.
  function idealBand(e) {
    if (!(e && isFinite(e.amin))) return null;
    const at = (f) => simulate(e.amin * f * IN2, e.p);
    const lo = at(IDEAL[0]), hi = at(IDEAL[1]);
    if (!(lo.t_unl > 0 && hi.t_unl > 0)) return null;
    return { pLo: lo.P_unl / PSI - 14.7, pHi: hi.P_unl / PSI - 14.7, tLo: hi.t_unl, tHi: lo.t_unl };
  }

  const api = {
    IN, IN2, IN3, OZ, LBF, PSI, P0, GAS, CAN, LOADS, typicalPort, canParams, ballistics, boreP, makeParams, simulate, minGas, mflow,
    PORT_PRESSURES, ETA, CD_GAS, IDEAL, OVERGASSED, idealBand, BARRELS, BUFFERS, SPRINGS, SPRING_TRAVEL, BLOCKS, BCGS, BORES, SIZES, DESIGNS, DEFAULT_SETUP,
    normalizeSuppressor, validGas, configFrom, evaluate, verdict,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ARModel = api;
})(this);
