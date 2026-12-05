/**
 * @fileoverview Interrupteurs du SKETCH enow — temps 3, l'épreuve (arc enow).
 * @created 2026-09-21
 *
 * Ce fichier est JETABLE, comme le build qu'il configure. Il porte la seule
 * chose que le temps 3 change sur le cadran de la 3.0 :
 *   - le rendu s'inverse : l'arc part vide et SE REMPLIT pendant la séance
 *     (la cible réglée reste visible en fantôme) ;
 *   - l'échelle du cadran est VERROUILLÉE : plus d'auto-scale (ADR-011),
 *     un tour = ENOW_LOCKED_SCALE minutes.
 * Tout à false / null → comportement 3.0 intact.
 * Voir _cockpit/missions/active/arc-enow.md, « Temps 3 — la porte ».
 */

/** L'arc se remplit au lieu de se vider. */
export const ENOW_FILL_UP = true;

/** Échelle verrouillée en minutes (null = auto-scale 3.0). */
export const ENOW_LOCKED_SCALE = 60;

/** Opacité du fantôme de la cible (gris clair du thème, brand.neutral) — teintes Eric 21/09 :
 *  nombres et bordure en encre, poignée gris foncé, fantôme gris clair. */
export const ENOW_GHOST_OPACITY = 0.45;

/** Au lancement, durée à zéro : repos sans preset (retour Eric 21/09).
 *  Coupé en T3-4 (03/12) : chaque régime garde sa mémoire, le lancement ne l'efface plus. */
export const ENOW_START_EMPTY = false;

/** Tap central = pause / reprise ; double tap = réinitialisation (retour Eric 21/09). */
export const ENOW_TAP_PAUSE = true;

/** Drag lent = durée fine à la seconde ; l'aimantage à la minute ne joue que sur un drag rapide. */
export const ENOW_FINE_DRAG = true;
/** Vitesse (minutes/s) à partir de laquelle le relâcher aimante à la minute. */
export const ENOW_SNAP_MIN_VELOCITY = 10;

// --- Build T3-2 : le cadran entier vaut la séance ---

/** Le cadran entier = la séance : l'arc monte de 0 au plein quelle que soit la durée, plus de fantôme. */
export const ENOW_SESSION_DIAL = true;

/** Poignée de durée et halo de drag rendus (false = invisibles, le pan reste câblé). */
export const ENOW_HANDLE = false;

/** Graduations et nombres du cadran rendus (false = cadran nu, bordure en encre). */
export const ENOW_GRADUATIONS = false;

/** Opacité de l'emoji fantôme du moyeu, derrière la couche en couleur traversée par le front. */
export const ENOW_HUB_GHOST_OPACITY = 0.3;

/** Durée par défaut au démarrage et après double tap sur le compteur, en secondes (60 min). */
export const ENOW_DEFAULT_DURATION = 3600;

/** Bouton dé 🎲 (Distraction) rendu à l'écran ; false = masqué, le tirage reste intact. */
export const ENOW_DICE = false;

/** Chip « aucune activité » (puce •) en tête de la rangée d'accueil. */
export const ENOW_NONE_CHIP = true;

/** Sans emoji, le moyeu montre une puce ronde (pivot d'aiguille) au lieu des icônes play/stop/reset. */
export const ENOW_HUB_PIVOT = true;

/** Le moyeu est transparent : le secteur écoulé le traverse, continu du pivot à la bordure. */
export const ENOW_HUB_TRANSPARENT = true;

/** Chip d'activité sélectionnée : anneau encre épais au lieu du fond sombre. */
export const ENOW_CHIP_RING = true;

/** Encre échangée : bordure du cadran à la couleur active, pivot du moyeu en encre. */
export const ENOW_SWAP_INK = true;

/** Gestes d'écran : le cadran ne réagit plus au doigt ; tap = start/pause, double = Focus, triple = reset (hors compteur et barre). */
export const ENOW_SCREEN_TAPS = true;

/** Textes d'indication (swipe up, rituals & settings) en encre, comme le pivot. */
export const ENOW_INK_LABELS = true;

/** Opacité de la bordure du cadran quand elle porte la couleur active (ENOW_SWAP_INK) ; 1 = pleine. */
export const ENOW_BORDER_OPACITY = 0.3;

/** Token `theme.colors.*` du mobilier : pivot du moyeu et textes d'indication ('text' = encre pleine). */
export const ENOW_FURNITURE_INK = 'textSecondary';

/** Double bordure : anneau fin extérieur, détaché de la bordure du cadran. */
export const ENOW_OUTER_RING = true;
/** Écart entre bordure et anneau extérieur, en fraction de strokeWidth (négatif = léger recouvrement, anti-filet). */
export const ENOW_OUTER_RING_GAP = -0.1;
/** Épaisseur de l'anneau extérieur, en fraction de strokeWidth. */
export const ENOW_OUTER_RING_WIDTH = 0.8;

/** Halo en onde : part du centre, grandit jusqu'à la bordure du cadran et revient (période réglable). */
export const ENOW_HALO_WAVE = true;

// --- Build T3-3 : l'accueil et les deux outils (collecteur T3-3, 11/11) ---

/** Écran d'accueil dédié (HomeScreen) à chaque ouverture : bonjour + trois modes (libre, limiter, maintenir).
 *  false = l'app s'ouvre sur le minuteur, mode « maintenir ». (Accueil dédié, 03/12.) */
export const ENOW_HOME = true;

/** Mémoire par régime (T3-4, 03/12, Eric : « les valeurs des modes doivent être distinctes ») :
 *  valeurs de départ de chaque régime — durée (minutes) et couleur (palette serenity), sans activité.
 *  « 6 et 60, 37 en libre ». null = un seul réglage partagé (T3-3). */
export const ENOW_REGIME_DEFAULTS = {
  limit: { durationMin: 6, color: '#D4A853' }, // or
  maintain: { durationMin: 60, color: '#8FB77F' }, // vert de marque (ex-menthe, branche logo 04/12)
  free: { durationMin: 37, color: '#7D9B5E' }, // vert sauge
};

/** Le cœur de chaque lieu (T3-4, Eric 04/12 nuit) : « dans un cas il faut le calmer et dans
 *  l'autre il faut le soutenir ». Focus = smooth, soutient le cœur (~60/min, discret) ; limit =
 *  rush, le calme (~6/min : 5 s qui montent, 5 s qui descendent). En séance, le halo du moyeu
 *  bat à `periodMs` jusqu'à `scale` × le moyeu. Au lancement, quelques battements en vibration
 *  (`beats`, délais en ms), puis l'image prend le relais. Valeurs à juger à l'œil et à la main. */
export const ENOW_HEART = {
  maintain: { periodMs: 1000, scale: 1.25, beats: [0, 1000, 2000, 3000] },
  limit: { periodMs: 10000, scale: 2.2, beats: [0, 5000] },
};

/** Le son de fin, fixé par lieu (Eric 04/12 nuit) — proposition, à juger à l'oreille. */
export const ENOW_REGIME_SOUND = { maintain: 'singing_bowl', limit: 'contrabass_pluck' }; // deux sons gratuits : hors du garde-fou premium

/** Plafond de durée de chaque régime, en secondes (cadran-horloge de 60). Au chargement, une
 *  mémoire au-delà y est ramenée (le 118:53 de T3-3 venait de l'auto-échelle 2 h de libre). */
export const ENOW_REGIME_MAX_DURATION = 3600;

/** Cercle de respiration de l'écran d'accueil (T3-4, Eric 04/12) : « une sorte d'exercice de
 *  cohérence cardiaque. C'est un jeu. C'est un temps de centrage et de respiration. »
 *  Tap sur le moyeu = une pulsation en onde creuse ; appui long = onde pleine, lente, en boucle
 *  tant que le doigt reste posé. Durées en ms (aller au bord + retour au moyeu). */
export const ENOW_BREATH = true;
export const ENOW_BREATH_TAP_MS = 2000;
export const ENOW_BREATH_HOLD_MS = 10000; // 5 s d'inspiration, 5 s d'expiration
/** Pause de l'onde à sa taille max, avant le retour (Eric 04/12 : « pour imprimer la taille max
 *  dans le cerveau »). Au tap comme à l'appui long. */
export const ENOW_BREATH_PEAK_MS = 600;
/** Démo-invitation du cercle : sans contact depuis ce délai (ms), une onde creuse part seule
 *  du moyeu. 0 = pas de démo. (Eric 04/12 : « une démo qui se joue toute seule comme une
 *  invitation ».) */
export const ENOW_BREATH_DEMO_MS = 15000;
/** Bordure du grand cercle visible. Masquée « pour voir » (Eric 04/12) : l'onde s'arrête
 *  toujours au même endroit, seul le trait disparaît. */
export const ENOW_BREATH_BORDER = false;

/** Phrases tournantes sous « bonjour » (src/config/enow-lines.js), avec de longs silences
 *  entre elles (Eric 04/12 : « les phrases tournantes avec des longs silences entre »).
 *  Une phrase reste ENOW_LINE_SHOW_MS, puis rien pendant ENOW_LINE_SILENCE_MS, puis une
 *  autre. L'astuce du moyeu est retirée (« je ne veux pas d'injonction »). */
export const ENOW_LINE_SHOW_MS = 6000;
export const ENOW_LINE_SILENCE_MS = 20000;

/** Libellé du régime « limit » à l'écran (Eric 04/12 : « essaye aussi contenir à la place de
 *  limiter »). Le code garde l'identifiant 'limit'. */
export const ENOW_LIMIT_LABEL = 'limit'; // 04/12 soir : « je veux voir l'effet de ces mots à l'écran »
/** Libellé du régime « maintain » à l'écran (Eric 04/12 : « soutenir » à la place de
 *  « maintenir »). Le code garde l'identifiant 'maintain'. */
export const ENOW_MAINTAIN_LABEL = 'focus';
/** Libellé du régime « free » (ex-libre) et du bouton qui le remplace sur l'accueil quand il
 *  est affiché (Eric 04/12 soir). */
export const ENOW_FREE_LABEL = 'classic';
export const ENOW_BREATH_LABEL = 'breath';
/** Libellé de la bande fermée du volet (ex « Rituals & settings »). null = traduction. */
export const ENOW_SHEET_LABEL = 'personalize';

/** Premium d'abord (Eric 04/12 : « on dev le premium d'abord ») : l'app se comporte comme
 *  pour un utilisateur premium — toutes les palettes, sons et activités ouverts.
 *  usePremiumStatus renvoie isPremium = true. false = statut RevenueCat réel. */
export const ENOW_PREMIUM_DEV = true;

/** CompactRow sur l'écran d'accueil : toutes les activités, en défilement horizontal par
 *  pages de trois (comme les palettes), au lieu des trois rituels favoris. */
export const ENOW_ROW_ALL_ACTIVITIES = true;

/** Présentation (seuil + tips de première fois) sautée : obsolète, à refaire avec la thèse produit (03/12). */
export const ENOW_SKIP_ONBOARDING = true;

/** Cadran à l'accueil au repos : 'empty' (vide) ou 'full' (plein). */
export const ENOW_HOME_DIAL = 'empty';

/** Presets de durée de l'accueil, en minutes. */
// T3-4 (Eric 04/12) : « Enlève les pastilles de preset de temps partout ». null = aucun preset ;
// l'ancienne liste : [5, 15, 25, 45, 60].
export const ENOW_PRESETS_MIN = null;

/** Outil gauche « limiter » : le cadran-séance part plein et se vide (butée = vide). */
export const ENOW_DRAIN_TOOL = true;

/** Moyeu plein, partout (Eric 04/12 : « essayons le moyeu plein tout le temps pour la
 *  continuité et on enlève le symbole play ») : dans les régimes, le moyeu est le même disque
 *  que celui du cercle de respiration de l'accueil — la couleur choisie, l'emoji de l'activité,
 *  sans bordure ni triangle de lecture. En séance, une petite icône pause ; à la fin, reset.
 *  Prime sur ENOW_HUB_LAYOUT. */
export const ENOW_HUB_FILLED = true;
/** Le temps en rayon (Eric 04/12 soir) : dans focus et limit, plus de secteur d'horloge —
 *  un disque plein grandit du moyeu à la bordure (focus) ou rétrécit de la bordure au moyeu
 *  (limit). Le bord avance à vitesse constante (rayon linéaire dans le temps). Classic (free)
 *  garde son cadran-horloge : booléen neutralisé dans ce régime. false = secteur. */
export const ENOW_RADIAL = true;
/** Liseré du moyeu plein, en fraction du moyeu, couleur du fond (04/12) : invisible à
 *  l'accueil (crème sur crème), il détache le moyeu du secteur de même couleur dans les
 *  régimes — sans lui, cadran plein, le moyeu disparaît. 0 = pas de liseré. */
export const ENOW_HUB_RIM = 0; // retiré (Eric 04/12 nuit) : moyeu plein, disque du temps plus clair

/** Disposition du moyeu : 'stacked' = disque + emoji (fantôme/front) en haut + icône lecture/pause en bas ; 'legacy' = pivot T3-2. */
export const ENOW_HUB_LAYOUT = 'stacked';

/** Un tap hors zones actives = bascule zen / complet ; double et triple tap retirés. */
export const ENOW_ZEN = true;

/** Durée d'affichage du message « mode zen » / « mode complet », en ms. */
export const ENOW_ZEN_TOAST_MS = 2500;

/** Swipe verrouillé pendant une séance ; false depuis le 05/12 (Eric) : on glisse
 *  d'un lieu à l'autre quand le temps tourne — deux séances peuvent vivre ensemble. */
export const ENOW_SWIPE_LOCK_IN_SESSION = false;

/** Roue de durée au compteur autorisée en séance (T3-2) ; false = l'accueil seulement. */
export const ENOW_WHEEL_IN_SESSION = false;

/** En outil, la barre d'activité ne touche jamais la durée (rituels : activité, couleur, son seulement). */
export const ENOW_TOOL_DURATION_LOCKED = true;

/** Reset (visible en pause seulement) ramène à l'accueil ; false depuis le 05/12
 *  (Eric) : le reset remet au repos, sans changer d'écran. */
export const ENOW_RESET_GOES_HOME = false;

/** Immersion auto (chrome effacé après 10 s) conservée ; elle n'affiche pas le message zen. */
export const ENOW_IMMERSION_KEEP = true;

/** Halo visible par défaut : onde creuse, période en secondes (config neuve seulement). */
export const ENOW_HALO_DEFAULT_ON = true;
export const ENOW_HALO_RIPPLE_DEFAULT = true;
export const ENOW_HALO_PERIOD_DEFAULT = 6;
