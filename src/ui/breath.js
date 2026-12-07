// src/ui/breath.js — le souffle à l'accueil : la bille, l'écart des deux mondes, la respiration ambiante.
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
  // Eric, 07/12 : le crème foncé devient l'ouverture — la bille est la matière du cadre de séance
  // (colors.frame). OP : opacité tant que les mondes la touchent (au repos, dans la lentille, pendant le
  // passage : elle est dessinée au-dessus d'eux) ; VOID : pleinement opaque une fois qu'ils l'ont lâchée.
  OP: 0.85,
  VOID: 1.0,
  AMP: 10,
  // Eric, 06/12 : la manifestation joue seule, à l'accueil au repos, en boucle de 16 s :
  // 9,6 s de silence, limit se retire (3,2 s), focus s'élargit (3,2 s), puis on recommence.
  AMBIENT_LIMIT_MS: 3200,
  AMBIENT_FOCUS_MS: 3200,
  AMBIENT_SILENCE_MS: 9600,
  AMBIENT_FADE_MS: 400, // fondu de sortie dès que la bille naît
  DT_MAX: 64,
  SETTLE_MS: 110, // constante de temps du retour express (~400 ms pour tout éteindre)
  WAVE_OUT_MS: 5000, // souffle intérieur : inspire, du centre au bord de la bille
  WAVE_PAUSE_MS: 600, // pause au bord
  WAVE_BACK_MS: 5000, // expire, du bord au centre
  WAVE_FADE_MS: 600, // fondu d'entrée
  WAVE_FADE_OUT_MS: 250, // fondu de sortie, au relâché / annulation / glissement
};

// Eric, 07/12 : le crème foncé devient l'ouverture — la vague intérieure prend le style du « battement »
// de séance : crème #FFFDF8, crête 0,40 ; son opacité monte avec le rayon (smoothstep sur les premiers
// WAVE_RISE du rayon max) à l'aller et redescend au retour. À juger sur l'appareil.
export const WAVE_OPACITY = 0.4;
export const WAVE_FILL = '#FFFDF8';
export const WAVE_RISE = 0.3;

function smoothstep(x) {
  'worklet';
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
}

// Eric, 06/12 : à l'appui long, les mondes s'écartent ET rétrécissent un peu : leur rayon passe de
// R (236) à WORLD_SHRINK_R (190) avec l'avancement q, et revient quand q revient à 0.
export const WORLD_SHRINK_R = 190;
BREATH.WORLD_SHRINK_R = WORLD_SHRINK_R;

// Rayon d'un monde pour l'avancement q (0 → 236, 1 → 190), même progression que q.
export function worldRadius(q) {
  'worklet';
  const k = Math.min(1, Math.max(0, q));
  return BREATH.R - (BREATH.R - WORLD_SHRINK_R) * k;
}

// Eric, 06/12 : les mots reculent avec leur monde, sinon on voit le volet.
// Échelle d'un groupe de mots : rayon dessiné du disque / 236 (le décalage ambiant ±10 pt est inclus :
// les mots respirent avec leur disque). dr = rayon en plus du disque (view().limitDr / focusDr).
export function wordScale(dr) {
  'worklet';
  return (BREATH.R + dr) / BREATH.R;
}

// Transformation du groupe de mots (calque REF.width x REF.height, origine RN = centre du calque).
// Le point d'ancrage du mot, relatif au centre du disque, est mis à l'échelle aussi :
// nouveau centre du mot = centre du disque + (centre du mot à l'accueil - centre du disque à l'accueil) * s.
// Équivaut à { translate: (Dn - Dh) + (1 - s)(Dh - C) } puis scale s autour de C (centre du calque).
// dx : décalage du disque ; homeCx / homeCy : centre du disque à l'accueil ; layer : { w, h } du calque.
export function wordGroupTransform(dx, dr, homeCx, homeCy, layerW, layerH) {
  'worklet';
  const s = wordScale(dr);
  return {
    s,
    tx: dx + (1 - s) * (homeCx - layerW / 2),
    ty: (1 - s) * (homeCy - layerH / 2),
  };
}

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
// Eric, 06/12 : le plafond se calcule avec le rayon rétréci — le bord intérieur dessiné reste à
// VISIBLE pt du bord de l'écran : bord = 18 + rayon - course, donc plafond = capOf + (rayon - R).
function offsets(q, caps) {
  'worklet';
  const off = WORLD_TRAVEL * q;
  const dr = worldRadius(q) - BREATH.R;
  return {
    l: caps ? softCap(off, caps.l + dr) : off,
    f: caps ? softCap(off, caps.f + dr) : off,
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
    down: false, held: false, downT: 0,
    am: -1, ag: 1, // horloge de la respiration ambiante (ms, -1 = éteinte) et son gain
    settle: false, wt: 0, wa: 0,
  };
}

// d : bord intérieur des mondes, compté depuis le centre. Eric, 06/12 : les mondes rétrécissent
// en s'écartant, donc le bord rentre d'autant (R - rayon courant).
export function innerEdge(q) {
  'worklet';
  return BREATH.LENS + (BREATH.DOFF - BREATH.LENS) * q - (BREATH.R - worldRadius(q));
}

// Les mondes touchent-ils la bille ? Toujours sur les positions NON plafonnées : le plafond
// ne change que le dessin (un monde resté à l'écran laisse sa transparence à la bille).
export function worldsTouch(q, br) {
  'worklet';
  return innerEdge(q) > -(br + BREATH.GAP);
}

// Le point est-il au repos complet ? La respiration ambiante ne compte pas : elle joue au repos.
export function atRest(s) {
  'worklet';
  return s.br === 0 && s.q === 0;
}

// Quelque chose bouge-t-il ? Sinon la boucle ne réécrit rien.
export function isActive(s) {
  'worklet';
  return s.down || s.br > 0 || s.q > 0 || s.v !== 0 || s.vq !== 0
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

// Durée d'un tour de la respiration ambiante (16 s) : silence, limit, focus.
export function ambientCycle() {
  'worklet';
  return BREATH.AMBIENT_SILENCE_MS + BREATH.AMBIENT_LIMIT_MS + BREATH.AMBIENT_FOCUS_MS;
}

// Rayons en plus à l'instant am de la respiration ambiante : { limitDr, focusDr }.
// limit d'abord (se rétracte, -10 pt, crête à mi-phase), puis focus (s'élargit, +10 pt) — même courbe
// qu'avant (sin(π·ease)). Éteinte (am < 0) : rien.
export function ambientDr(am, gain) {
  'worklet';
  const B = BREATH;
  if (am < 0) {return { limitDr: 0, focusDr: 0 };}
  const t = am - B.AMBIENT_SILENCE_MS;
  if (t < 0) {return { limitDr: 0, focusDr: 0 };}
  if (t < B.AMBIENT_LIMIT_MS) {
    return { limitDr: -B.AMP * gain * Math.sin(Math.PI * ease(t / B.AMBIENT_LIMIT_MS)), focusDr: 0 };
  }
  const f = t - B.AMBIENT_LIMIT_MS;
  if (f < B.AMBIENT_FOCUS_MS) {
    return { limitDr: 0, focusDr: B.AMP * gain * Math.sin(Math.PI * ease(f / B.AMBIENT_FOCUS_MS)) };
  }
  return { limitDr: 0, focusDr: 0 };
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
    ...s, down: true, held: s.br > BREATH.LENS, downT: 0, settle: false,
  };
}

// Doigt déplacé de dist points depuis la pose : avant « tenu », au-delà de 10 pt c'est un
// glissement — la pression est abandonnée, la bille retombe.
export function touchMove(s, dist) {
  'worklet';
  if (!s.down || s.held || dist <= BREATH.MOVE_TOL) {return s;}
  return { ...s, down: false, held: false, downT: 0 };
}

// Doigt levé. Eric, 06/12 : le tap court n'existe plus (ni ping ni réponse) ; on relâche, c'est tout.
export function touchUp(s) {
  'worklet';
  if (!s.down) {return s;}
  return { ...s, down: false, held: false, downT: 0 };
}

// Annulation du toucher.
export function touchCancel(s) {
  'worklet';
  if (!s.down) {return s;}
  return { ...s, down: false, held: false, downT: 0 };
}

// Un glissement commence : bille et mondes retombent vite au repos (~400 ms).
export function settleState(s) {
  'worklet';
  if (!isActive(s)) {return s;}
  return { ...s, down: false, held: false, downT: 0, settle: true };
}

// --- Le pas ------------------------------------------------------------------------------

// dtMs : temps réel depuis l'image précédente (les minuteries l'utilisent tel quel ;
// les mouvements le plafonnent à DT_MAX comme la maquette).
// ambientOn (Eric, 06/12) : l'écran est-il à l'accueil, sans « Reduce Motion » ? Faux (défaut) :
// la respiration ambiante s'efface puis reste éteinte.
export function step(s, dtMs, ambientOn = false) {
  'worklet';
  if (!isActive(s) && !ambientOn && s.am < 0) {return s;}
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
      if (n.br < B.LENS) {tau = B.BIRTH_TAU;} // un doigt levé tôt : la bille retombe vite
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

  // 3. densité (Eric, 07/12 : le crème foncé devient l'ouverture) : OP tant que les mondes touchent la
  // bille, VOID (opaque) dès qu'ils l'ont lâchée
  const inVoid = n.q > 0 && n.br >= B.LENS && !worldsTouch(n.q, n.br);
  const opTarget = inVoid ? B.VOID : B.OP;
  n.op += (opTarget - n.op) * Math.min(1, dt / 350);
  if (!inVoid && Math.abs(n.op - B.OP) < 0.002) {n.op = B.OP;}

  // 3 bis. souffle intérieur — Eric, 07/12 : la vague naît avec la bille et meurt avec le relâché.
  // Elle vit dès que le doigt est posé (l'appui compte comme tenu) et que la bille existe (br > 0), du
  // centre au bord ACTUEL de la bille. Entrée en 600 ms ; sortie en 250 ms au relâché, à l'annulation
  // ou quand un glissement règle le souffle. Cause du bug « elle survit au relâché » : le fondu de
  // sortie réutilisait les 600 ms de l'entrée (vague encore bien visible pendant que la bille
  // rétrécit) ; et « elle démarre tard » : la condition exigeait le vide. Le relâché met down à faux,
  // donc la vague ne repart pas pendant le retour.
  const waving = n.down && !n.settle && n.br > 0;
  n.wa = waving
    ? Math.min(1, n.wa + raw / B.WAVE_FADE_MS)
    : Math.max(0, n.wa - raw / B.WAVE_FADE_OUT_MS);
  if (n.wa > 0) {n.wt += raw;} else {n.wt = 0;}

  // 4. fin du retour express
  if (n.settle && n.br === 0 && n.q === 0) {n.settle = false;}

  // 5. respiration ambiante (Eric, 06/12) : elle ne tourne qu'au repos complet (bille 0, mondes 0,
  // doigt levé). Elle repart de son silence à chaque retour au repos ; dès que la bille naît (ou
  // qu'on quitte l'accueil), son gain fond en ~400 ms puis elle s'éteint.
  if (ambientOn && !isActive(n)) {
    if (n.am < 0) {n.am = 0; n.ag = 1;} else {n.am = (n.am + raw) % ambientCycle();}
  } else if (n.am >= 0) {
    n.ag = Math.max(0, n.ag - dt / B.AMBIENT_FADE_MS);
    if (n.ag === 0) {n.am = -1; n.ag = 1;}
  }
  return n;
}

// --- Ce qu'on dessine --------------------------------------------------------------------

// ballR : rayon de la bille ; ballOpacity ; dotOpacity ;
// limitDx / focusDx : décalage des deux disques (et de leurs mots) ; limitDr / focusDr : rayon en plus
// (rétrécissement des mondes qui s'écartent + respiration ambiante).
export function view(s, caps) {
  'worklet';
  const B = BREATH;
  const amb = ambientDr(s.am, s.ag);
  // Eric, 06/12 : le rayon des mondes rétrécit de 236 à 190 avec q
  const shrink = worldRadius(s.q) - B.R;
  const o = offsets(s.q, caps);
  return {
    ballR: Math.max(0, s.br),
    ballOpacity: s.op,
    dotOpacity: Math.max(0, 1 - s.br / 14),
    limitDx: -o.l,
    focusDx: o.f,
    limitDr: amb.limitDr + shrink,
    focusDr: amb.focusDr + shrink,
    // Eric, 07/12 : la vague vit dès le vide, dans la bille telle qu'elle est : du centre au bord
    // ACTUEL de la bille (elle la suit tant qu'elle grandit), jamais au-delà
    waveR: Math.max(0, s.br) * (waveRadius(s.wt) / B.R),
    // opacité qui suit la progression du rayon : monte à l'aller, redescend au retour
    waveOpacity: WAVE_OPACITY * smoothstep(waveRadius(s.wt) / (B.R * WAVE_RISE)) * s.wa,
  };
}
