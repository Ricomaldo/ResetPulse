// src/styles/responsive.js
import { Dimensions, Platform } from 'react-native';

// Base dimensions (iPhone 13/14)
const BASE_WIDTH = 390;
const BASE_HEIGHT = 844;

// Get device info — lu à CHAQUE appel (pas de capture au chargement du
// module). Un `Dimensions.get('window')` figé au niveau module devient
// périmé (Fast Refresh, rotation, relance simulateur sans reset complet du
// contexte JS) sans jamais se corriger ensuite — cause probable du
// décalage de taille du dial signalé par Eric (Focus/Standard tantôt plus,
// tantôt moins, d'une session à l'autre). `Dimensions.get` est un appel
// natif synchrone bon marché, sûr à refaire à chaque render.
export const getDeviceInfo = () => {
  const { width, height } = Dimensions.get('window');
  const isLandscape = width > height;
  const aspectRatio = width / height;

  return {
    width,
    height,
    isLandscape,
    aspectRatio,
    isTablet: width >= 768,
    isSmallPhone: width < 375,
  };
};

// Responsive sizing based on both width and height
export const rs = (size, based = 'width') => {
  const { width, height } = getDeviceInfo();

  if (based === 'width') {
    return Math.round((size * width) / BASE_WIDTH);
  } else if (based === 'height') {
    return Math.round((size * height) / BASE_HEIGHT);
  } else if (based === 'min') {
    // Use the smaller dimension for consistent sizing. Indépendant de
    // l'orientation (T3-4, règle du 20/09 : en tournant le téléphone, rien ne
    // change de taille) : le petit côté se compare à la largeur de base, le
    // grand à la hauteur de base. En portrait, inchangé.
    const short = Math.min(width, height);
    const long = Math.max(width, height);
    const scale = Math.min(short / BASE_WIDTH, long / BASE_HEIGHT);
    return Math.round(size * scale);
  } else if (based === 'max') {
    // Use the larger dimension
    const scale = Math.max(width / BASE_WIDTH, height / BASE_HEIGHT);
    return Math.round(size * scale);
  }

  return size;
};

// Responsive font size (always based on width for consistency)
export const rf = (fontSize) => {
  const { width, isTablet } = getDeviceInfo();
  const scale = width / BASE_WIDTH;
  const newSize = fontSize * scale;

  if (isTablet) {
    // Limit font scaling on tablets
    return Math.round(Math.min(newSize, fontSize * 1.3));
  }

  return Math.round(newSize);
};

// Responsive spacing
export const spacing = {
  xs: rs(4, 'min'),
  sm: rs(8, 'min'),
  md: rs(13, 'min'),
  lg: rs(21, 'min'),
  xl: rs(34, 'min'),
  xxl: rs(55, 'min'),
};

// Layout helpers for orientation
export const getLayout = () => {
  const { isLandscape, width, height } = getDeviceInfo();

  if (isLandscape) {
    return {
      // Landscape layout
      activitySection: {
        flex: 0,
        width: width * 0.15,
        height: '100%',
      },
      timerSection: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
      },
      paletteSection: {
        flex: 0,
        width: width * 0.15,
        height: '100%',
      },
    };
  }

  // Portrait layout
  return {
    activitySection: {
      flex: 0,
      height: height * 0.12,
      width: '100%',
    },
    timerSection: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: height * 0.4,
    },
    paletteSection: {
      flex: 0,
      height: height * 0.08,
      width: '100%',
      alignItems: 'center',
    },
  };
};

// Safe area padding
export const getSafeAreaPadding = () => {
  const { isLandscape } = getDeviceInfo();

  // These values should come from react-native-safe-area-context
  // For now, using approximate values
  const statusBarHeight = Platform.OS === 'ios' ? 44 : 0;
  const bottomInset = Platform.OS === 'ios' ? 34 : 0;

  return {
    top: isLandscape ? 0 : statusBarHeight,
    bottom: isLandscape ? 0 : bottomInset,
    left: isLandscape ? 44 : 0,
    right: isLandscape ? 44 : 0,
  };
};

// Component size calculators
export const getComponentSizes = (mode = 'mixte') => {
  const { width, height, isLandscape, isTablet } = getDeviceInfo();
  // Focus (C4, affûté C6.2) : zéro chrome sous le disque, nettement plus
  // grand qu'en standard (fidélité au rendu, maquettes CD : ~88%).
  const portraitRatio = mode === 'focus' ? 0.88 : 0.8;

  // Timer circle size - Adapté aux différentes tailles d'écran
  let timerCircle;
  // `isTablet` lit la largeur : un téléphone en paysage (874 pt) y passe pour
  // une tablette. Pour le rond, on regarde le petit côté.
  const isPhone = Math.min(width, height) < 600;
  if (isLandscape && isPhone) {
    // T3-4 (règle du 20/09, Eric 04/12) : « le passage du téléphone à la
    // verticale ne déplace en rien le rond, ni centre ni diamètre » — même
    // diamètre qu'en portrait (petit côté × ratio), borné à la hauteur.
    timerCircle = Math.min(Math.min(width, height) * portraitRatio, height * 0.88);
  } else if (isLandscape) {
    // porte-2 : le disque doit tenir dans la hauteur RESTANTE (TopTime +
    // paddings mangent ~110pt) — 0.9×height débordait et clippait le haut.
    timerCircle = Math.min(width * 0.45, height * 0.68);
  } else if (isTablet) {
    // iPad portrait: ratio de largeur OU plafond px (bon équilibre)
    timerCircle = Math.min(width * portraitRatio, mode === 'focus' ? 690 : 650);
  } else {
    // iPhone portrait: ratio de largeur (ADR-014 recentrage — le disque
    // est le produit, mais ne doit pas écraser le chrome sous lui)
    timerCircle = width * portraitRatio;
  }

  return {
    timerCircle,

    // Activity button size
    activityButton: rs(isLandscape ? 60 : 65, 'min'),

    // Palette button size
    paletteButton: rs(40, 'min'),

    // Settings button
    settingsButton: rs(44, 'min'),
  };
};

// Export old function name for backward compatibility
export const responsiveSize = (size) => rs(size, 'width');