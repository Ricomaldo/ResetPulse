// src/ui/breath.js — le souffle à l'accueil : la bille, le ping du tap, l'écart des deux mondes.
// Modèle pur, porté de maquettes-2026-12-06-souffle/souffle-accueil.html (réglages validés en dur).
// Tout vit dans un état immuable : les gestes l'alimentent (touchDown, touchMove, touchUp,
// settleState), la boucle d'images l'avance (step), la scène le lit (view).
// Les directives 'worklet' permettent de l'appeler depuis l'interface animée.

// Repère 402 × 874 (voir tokens.js).
export const BREATH = {
  R: 236, // rayon des mondes ; la bille finit aussi grande
  CX: 201,
  CY: 560,
  LENS: 53, // demi-largeur de l'intersection
  GAP: 6,
  DOFF: -(201 + 40), // bord intérieur quand les mondes sont sortis
  HIT: 46, // zone du point, autour du centre
  HOLD_MS: 380,
  MOVE_TOL: 10,
  GROW_MS: 12000,
  SHRINK_MS: 7000,
  START_D: 106, // diamètre de la bille qui lance les mondes
  OUT_MS: 6000,
  BACK_MS: 7000,
  TAU: 450,
  BIRTH_BOOST: 2.5, // dans la lentille (br < LENS) le pouce cache la bille : elle naît plus vite
  BIRTH_TAU: 200,
  SLOW: 0.45,
  DENSE: 0.85,
  OP: 0.4,
  PING_R: 9,
  PING_MS: 700,
  AMP: 10,
  PULSE_MS: 3200,
  ROUNDS: 1,
  DT_MAX: 64,
  SETTLE_MS: 110, // constante de temps du retour express (~400 ms pour tout éteindre)
  WAVE_OUT_MS: 5000, // souffle intérieur : inspire, du centre au bord de la bille
  WAVE_PAUSE_MS: 600, // pause au bord
  WAVE_BACK_MS: 5000, // expire, du bord au centre
  WAVE_FADE_MS: 600, // fondu d'entrée et de sortie
};

// Opacité de crête de la vague intérieure (encre sur la crème). Premier jet, à juger sur l'appareil.
export const WAVE_OPACITY = 0.07;
export const WAVE_INK = '#2C2620';

const WORLD_TRAVEL = 201 + 40 + 53; // course du bord intérieur : de +53 à -(201+40)

// Un monde en séance ne quitte jamais tout à fait l'écran : son bord intérieur reste à
// VISIBLE pt du bord de l'écran (course maximale = LENS + CX - VISIBLE). Au repos / fini : pas de plafond.
export const VISIBLE = { running: 70, paused: 30 };

// Plafond de course (en points) d'un monde selon l'état de sa séance ; Infinity = sorti en entier.
export function capOf(status) {
  'worklet';
  if (status !== 'running' && status !== 'paused') {return Infinity;}
  const vis = status === 'running' ? VISIBLE.running : VISIBLE.paused;
  return BREATH.LENS + BREATH.CX - vis;
}

// Course effective : identique jusqu'à cap - CAP_SOFT, puis exponentielle douce vers cap
// (dérivée continue, vitesse qui s'éteint : pas d'arrêt sec). Ne dépasse jamais cap.
export function softCap(off, cap) {
  'worklet';
  if (!(cap < Infinity)) {return off;}
  const k = 40; // longueur sur laquelle le monde ralentit avant son plafond
  const a = cap - k;
  if (off <= a) {return off;}
  return a + k * (1 - Math.exp(-(off - a) / k));
}

// caps : { l, f } plafonds de course des deux mondes (voir capOf) ; absent = pas de plafond.
function offsets(q, caps) {
  'worklet';
  const off = WORLD_TRAVEL * q;
  return {
    l: caps ? softCap(off, caps.l) : off,
    f: caps ? softCap(off, caps.f) : off,
  };
}

export function ease(x) {
  'worklet';
  const k = Math.min(1, Math.max(0, x));
  return 0.5 - 0.5 * Math.cos(Math.PI * k);
}

export function initialBreath() {
  'worklet';
  return {
    br: 0, v: 0, q: 0, vq: 0, launched: false, op: BREATH.OP,
    down: false, held: false, downT: 0, restAtDown: false,
    tapT: -1, gain: 1, settle: false, wt: 0, wa: 0,
  };
}

// d : bord intérieur des mondes, compté depuis le centre.
export function innerEdge(q) {
  'worklet';
  return BREATH.LENS + (BREATH.DOFF - BREATH.LENS) * q;
}

// Les mondes touchent-ils la bille ? Toujours sur les positions NON plafonnées : le plafond
// ne change que le dessin (un monde resté à l'écran laisse sa transparence à la bille).
export function worldsTouch(q, br) {
  'worklet';
  return innerEdge(q) > -(br + BREATH.GAP);
}

// Le point est-il au repos complet ? (seul cas où un tap court répond)
export function atRest(s) {
  'worklet';
  return s.br === 0 && s.q === 0 && s.tapT < 0;
}

// Quelque chose bouge-t-il ? Sinon la boucle ne réécrit rien.
export function isActive(s) {
  'worklet';
  return s.down || s.br > 0 || s.q > 0 || s.tapT >= 0 || s.v !== 0 || s.vq !== 0
    || Math.abs(s.op - BREATH.OP) > 0.002 || s.settle || s.wa > 0 || s.wt > 0;
}

// Rayon de la vague intérieure à l'instant wt (ms) : 0 → R (inspire), pause au bord, R → 0 (expire),
// en boucle. Éasé (0,5 − 0,5 cos). Ne dépasse jamais R, le rayon de la bille à son maximum.
export function waveRadius(wt) {
  'worklet';
  const B = BREATH;
  const cycle = B.WAVE_OUT_MS + B.WAVE_PAUSE_MS + B.WAVE_BACK_MS;
  const t = ((wt % cycle) + cycle) % cycle;
  if (t < B.WAVE_OUT_MS) {return B.R * ease(t / B.WAVE_OUT_MS);}
  if (t < B.WAVE_OUT_MS + B.WAVE_PAUSE_MS) {return B.R;}
  return B.R * (1 - ease((t - B.WAVE_OUT_MS - B.WAVE_PAUSE_MS) / B.WAVE_BACK_MS));
}

// --- Gestes (coordonnées en repère maquette) ---------------------------------------------

// Doigt posé. Hors zone, ou doigt déjà posé : rien. Au-delà de l'intersection, toute la bille répond.
export function touchDown(s, fx, fy) {
  'worklet';
  if (s.down) {return s;}
  const dx = fx - BREATH.CX;
  const dy = fy - BREATH.CY;
  const reach = s.br > BREATH.LENS ? s.br : BREATH.HIT;
  if (dx * dx + dy * dy > reach * reach) {return s;}
  return {
    ...s, down: true, held: s.br > BREATH.LENS, downT: 0, restAtDown: atRest(s), settle: false,
  };
}

// Doigt déplacé de dist points depuis la pose : avant « tenu », au-delà de 10 pt c'est un
// glissement — la pression est abandonnée (pas de tap), la bille retombe.
export function touchMove(s, dist) {
  'worklet';
  if (!s.down || s.held || dist <= BREATH.MOVE_TOL) {return s;}
  return { ...s, down: false, held: false, downT: 0, restAtDown: false };
}

// Doigt levé. Court (avant « tenu ») et parti du repos : le ping et la réponse démarrent.
export function touchUp(s) {
  'worklet';
  if (!s.down) {return s;}
  const fire = !s.held && s.restAtDown;
  return {
    ...s, down: false, held: false, downT: 0, restAtDown: false,
    tapT: fire ? 0 : s.tapT, gain: fire ? 1 : s.gain,
  };
}

// Annulation du toucher : pas de tap.
export function touchCancel(s) {
  'worklet';
  if (!s.down) {return s;}
  return { ...s, down: false, held: false, downT: 0, restAtDown: false };
}

// Un glissement commence : bille, mondes et tap retombent vite au repos (~400 ms).
export function settleState(s) {
  'worklet';
  if (!isActive(s)) {return s;}
  return { ...s, down: false, held: false, downT: 0, restAtDown: false, settle: true };
}

// --- Le pas ------------------------------------------------------------------------------

// dtMs : temps réel depuis l'image précédente (les minuteries l'utilisent tel quel ;
// les mouvements le plafonnent à DT_MAX comme la maquette).
export function step(s, dtMs) {
  'worklet';
  if (!isActive(s)) {return s;}
  const B = BREATH;
  const raw = dtMs > 0 ? dtMs : 0;
  const dt = Math.min(B.DT_MAX, raw);
  const n = { ...s };

  // 1. « tenu » : 380 ms sans bouger (touchMove abandonne la pression avant)
  if (n.down && !n.held) {
    n.downT += raw;
    if (n.downT >= B.HOLD_MS) {n.held = true;}
  }

  if (n.settle) {
    // retour express : tout décroît ensemble, sans à-coup
    const f = Math.exp(-dt / B.SETTLE_MS);
    n.br *= f; n.q *= f; n.v = 0; n.vq = 0; n.launched = false;
    if (n.br < 0.05) {n.br = 0;}
    if (n.q < 0.0005) {n.q = 0;}
  } else {
    const holding = n.down; // la bille commence dès que le doigt se pose
    let target;
    let tau = B.TAU;
    if (holding) {
      target = (B.R * Math.PI) / (2 * B.GROW_MS)
        * Math.max(0.06, Math.sqrt(Math.max(0, 1 - (n.br / B.R) ** 2)));
      // ralenti pendant le passage : de l'intersection remplie jusqu'à ce que les mondes la lâchent
      if (n.br >= B.LENS && worldsTouch(n.q, n.br)) {target *= B.SLOW;}
      // naissance : vitesse cible et constante de temps raccourcies (la vitesse reste continue à 53)
      if (n.br < B.LENS) {target *= B.BIRTH_BOOST; tau = B.BIRTH_TAU;}
    } else {
      if (n.br < B.LENS) {tau = B.BIRTH_TAU;} // un tap court : la bille retombe sans dépasser le ping
      target = -((B.R * 1.25) / B.SHRINK_MS) * Math.max(0.12, Math.min(1, Math.sqrt(n.br / 70)));
    }
    n.v += (target - n.v) * Math.min(1, dt / tau);
    n.br = Math.min(B.R, Math.max(0, n.br + n.v * dt));
    if (n.br === 0 && !holding) {n.v = 0;}

    // les mondes ont leur propre mouvement : ils partent à 106 pt de bille, reviennent au relâché
    if (holding && n.br * 2 >= B.START_D) {n.launched = true;}
    if (!holding) {n.launched = false;}
    const dir = n.launched ? 1 : -1;
    const dur = n.launched ? B.OUT_MS : B.BACK_MS;
    const left = n.launched ? 1 - n.q : n.q;
    const tq = dir * (1 / dur) * Math.max(0.04, Math.min(1, left / 0.12)); // arrivée adoucie
    n.vq += (tq - n.vq) * Math.min(1, dt / B.TAU); // départ adouci
    n.q = Math.min(1, Math.max(0, n.q + n.vq * dt));
    if ((n.q === 0 && dir < 0) || (n.q === 1 && dir > 0)) {n.vq = 0;}
  }

  // 2. le tap court : l'appui long (ou un glissement) l'éteint en douceur (~0,4 s)
  if (n.tapT >= 0) {
    if ((n.down && n.held) || n.settle) {n.gain = Math.max(0, n.gain - dt / 400);}
    if (n.gain === 0) {
      n.tapT = -1; n.gain = 1;
    } else {
      n.tapT += raw;
      if (n.tapT - B.PING_MS * 0.6 >= B.PULSE_MS * 2 * B.ROUNDS) {n.tapT = -1; n.gain = 1;}
    }
  }

  // 3. densité : dense pendant le passage, translucide sinon
  const passing = n.q > 0 && n.br >= B.LENS && worldsTouch(n.q, n.br);
  const opTarget = passing ? B.DENSE : B.OP;
  n.op += (opTarget - n.op) * Math.min(1, dt / 350);
  if (!passing && Math.abs(n.op - B.OP) < 0.002) {n.op = B.OP;}

  // 3 bis. souffle intérieur (Eric, 06/12) : tant que le doigt reste posé et que la bille a atteint
  // sa taille maximale, une vague respire à l'intérieur ; elle s'estompe (600 ms) au relâché,
  // à l'annulation ou quand un glissement règle le souffle. Rien avant le maximum.
  const waving = n.down && !n.settle && n.br >= B.R - 0.5;
  const fade = raw / B.WAVE_FADE_MS;
  n.wa = waving ? Math.min(1, n.wa + fade) : Math.max(0, n.wa - fade);
  if (n.wa > 0) {n.wt += raw;} else {n.wt = 0;}

  // 4. fin du retour express
  if (n.settle && n.br === 0 && n.q === 0 && n.tapT < 0) {n.settle = false;}
  return n;
}

// --- Ce qu'on dessine --------------------------------------------------------------------

// ballR : rayon de la bille (ping compris) ; ballOpacity ; dotOpacity ;
// limitDx / focusDx : décalage des deux disques (et de leurs mots) ; limitDr / focusDr : rayon en plus.
export function view(s, caps) {
  'worklet';
  const B = BREATH;
  let ballR = s.br;
  let limitDr = 0;
  let focusDr = 0;
  if (s.tapT >= 0) {
    if (s.tapT < B.PING_MS) {
      ballR = Math.max(ballR, s.gain * B.PING_R * Math.sin((Math.PI * s.tapT) / B.PING_MS));
    }
    const t = s.tapT - B.PING_MS * 0.6; // la réponse arrive juste après le ping
    const i = Math.floor(t / B.PULSE_MS);
    if (t >= 0 && i < 2 * B.ROUNDS) {
      const k = Math.sin(Math.PI * ease((t % B.PULSE_MS) / B.PULSE_MS));
      // limit d'abord, il se rétracte ; puis focus s'élargit — Eric, 06/12
      if (i % 2 === 0) {limitDr = -B.AMP * k * s.gain;} else {focusDr = B.AMP * k * s.gain;}
    }
  }
  const o = offsets(s.q, caps);
  return {
    ballR: Math.max(0, ballR),
    ballOpacity: s.op,
    dotOpacity: Math.max(0, 1 - s.br / 14),
    limitDx: -o.l,
    focusDx: o.f,
    limitDr,
    focusDr,
    waveR: Math.min(B.R, waveRadius(s.wt)),
    waveOpacity: WAVE_OPACITY * s.wa,
  };
}
