// App.js
import React, { useCallback, useEffect, useState } from 'react';
import { LogBox, StatusBar, View, StyleSheet } from 'react-native';
import PropTypes from 'prop-types';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

// ========== DEV MODE ==========
import { DEV_MODE, SHOW_DEV_FAB } from './src/config/test-mode';
import DevFab from './src/dev/components/DevFab';
import { DevPremiumProvider } from './src/dev/DevPremiumContext';
// ==============================
import { ThemeProvider, useTheme } from './src/theme/ThemeProvider';
import { PurchaseProvider } from './src/contexts/PurchaseContext';
import { TimerConfigProvider } from './src/contexts/TimerConfigContext';
import { CustomActivitiesProvider } from './src/contexts/CustomActivitiesContext';
import { SessionCountProvider } from './src/contexts/SessionCountContext';
import { RitualsProvider } from './src/contexts/RitualsContext';
import { ModalStackProvider } from './src/contexts/ModalStackContext';
import ModalStackRenderer from './src/components/modals/ModalStackRenderer';
import TimerScreen from './src/screens/TimerScreen';
import { ENOW_HOME } from './src/config/enow-sketch';
import { ErrorBoundary } from './src/components/layout';
import Analytics from './src/services/analytics';
import logger from './src/utils/logger';

// Storage key legacy onboarding V2 (nettoyage Vanilla uniquement — mort, cf. Première fois Lot 2)
const ONBOARDING_COMPLETED_KEY = 'onboarding_v2_completed';
// Première fois (Lot 2, C7) — cf. src/hooks/useFirstRun.js
const FIRST_RUN_COMPLETED_KEY = '@ResetPulse:hasSeenFirstRun';
// Seuil (ADR-016 §1, 2 écrans chaleureux) — cf. src/hooks/useFirstRun.js
const THRESHOLD_COMPLETED_KEY = '@ResetPulse:hasSeenThreshold';

// Debug au simulateur (T3-4, 04/12) : RevenueCat n'a pas de boutique au
// simulateur et remplit la bannière d'erreurs qui recouvre le bas de l'écran.
if (__DEV__) {
  LogBox.ignoreLogs([/RevenueCat|Purchases|\[RC\]|offerings/i]);
}

// Accueil et régimes (T3-4, 03/12) : un seul écran. L'accueil est le centre de
// TimerScreen (régime null) ; la barre et le volet restent fixes, seul le
// plateau glisse (TimerScreen, 04/12). L'état de navigation vit
// dans App pour que le provider de config, au-dessus, suive le régime : chaque
// régime a sa mémoire (TimerConfigContext, mémoire par régime).
function AppContent({ nav, onOpenRegime, onHome, onToggleClassic }) {
  const theme = useTheme();

  useEffect(() => {
    logger.boot.visible();
  }, []);

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <StatusBar
        barStyle={theme.isDark ? 'light-content' : 'dark-content'}
        backgroundColor={theme.colors.background}
      />
      {/* Le plateau (T3-4, 04/12) : TimerScreen n'est plus jamais remonté ; il
          glisse d'un panneau à l'autre (src/config/enow-plateau.js). */}
      <TimerScreen
        regime={nav.screen === 'home' ? null : nav.screen}
        autoStart={nav.autoStart}
        launchId={nav.launchId}
        classicOn={nav.classicOn}
        onToggleClassic={ENOW_HOME ? onToggleClassic : undefined}
        onOpenRegime={ENOW_HOME ? onOpenRegime : undefined}
        onHome={ENOW_HOME ? onHome : undefined}
      />
    </View>
  );
}

AppContent.propTypes = {
  nav: PropTypes.shape({
    screen: PropTypes.string.isRequired,
    autoStart: PropTypes.bool,
    classicOn: PropTypes.bool,
    launchId: PropTypes.number,
  }).isRequired,
  onHome: PropTypes.func.isRequired,
  onOpenRegime: PropTypes.func.isRequired,
  onToggleClassic: PropTypes.func.isRequired,
};

export default function App() {
  // ========== DEV MODE STATE ==========
  const [resetTrigger, setResetTrigger] = useState(0);

  // Navigation (T3-4) : 'home' ou un régime. Sur l'accueil, la config est le
  // pré-réglage de l'accueil (TimerConfigContext, regime 'home').
  // classicOn (04/12 soir) : le centre de la croix affiche classic (free) à la
  // place du cercle de respiration ; le bouton classic / breath le bascule.
  const [nav, setNav] = useState({ screen: ENOW_HOME ? 'home' : 'maintain', classicOn: false, autoStart: false, launchId: 0 });
  const openRegime = useCallback((regime, { launch = false } = {}) => {
    setNav((prev) => ({ ...prev, screen: regime, autoStart: launch, launchId: prev.launchId + 1 }));
  }, []);
  const goHome = useCallback(() => {
    setNav((prev) => {
      const centre = prev.classicOn ? 'free' : 'home';
      return prev.screen === centre
        ? prev
        : { ...prev, screen: centre, autoStart: false, launchId: prev.launchId + 1 };
    });
  }, []);
  const toggleClassic = useCallback(() => {
    setNav((prev) => {
      const classicOn = !prev.classicOn;
      return { ...prev, classicOn, screen: classicOn ? 'free' : 'home', autoStart: false, launchId: prev.launchId + 1 };
    });
  }, []);
  const configRegime = nav.screen;

  // Initialize Analytics (M7.5)
  // Note: Apple Search Ads attribution is now handled by RevenueCat in PurchaseContext
  useEffect(() => {
    const initAnalytics = async () => {
      logger.boot.start();
      await Analytics.init();

      const hasLaunched = await AsyncStorage.getItem('has_launched_before');
      Analytics.trackAppOpened(!hasLaunched);

      if (!hasLaunched) {
        await AsyncStorage.setItem('has_launched_before', 'true');
      }
    };

    initAnalytics();
  }, []);

  // ========== DEV: Rejouer la Première fois ==========
  // Seuil (2 écrans) + tips C7 — cf. src/hooks/useFirstRun.js, monté dans
  // TimerScreen (sous AppContent) : le remount recharge le hook depuis un
  // storage vidé, effet immédiat.
  const handleReplayFirstRun = async () => {
    try {
      await AsyncStorage.multiRemove([THRESHOLD_COMPLETED_KEY, FIRST_RUN_COMPLETED_KEY]);
      setResetTrigger(prev => prev + 1); // Force AppContent remount
      logger.log('DevFab: Première fois rejouée');
    } catch (error) {
      logger.warn('DevFab: failed to replay Première fois', error.message);
    }
  };

  // ========== DEV: Rejouer la découverte ==========
  // One-shots (pastille dé, invitation respirer, « garde ce moment ? »,
  // astuces dormantes, indice AsideZone) — tous montés sous AppContent
  // (TimerScreen/AsideZone/useDormantTips), remount = rechargement depuis
  // storage vidé. completedSessions vit dans SessionCountContext, un
  // Provider AU-DESSUS d'AppContent (piège central du mandat) : DevFab
  // appelle resetSessionCount() en plus de ce handler pour l'effet immédiat.
  const handleReplayDiscovery = async () => {
    try {
      await AsyncStorage.multiRemove([
        '@ResetPulse:hasSeenKeepMoment',
        '@ResetPulse:hasSeenBreatheInvitation',
        '@ResetPulse:hasSeenDistractionLabel',
        '@ResetPulse:tipShown.palettes',
        '@ResetPulse:tipShown.focus',
        '@ResetPulse:tipShown.ritualsRow',
        '@ResetPulse:hasOpenedPalettes',
        '@ResetPulse:hasTriedFocus',
        '@ResetPulse:hadLongSession',
        '@ResetPulse:asideOpenCount',
        '@ResetPulse:hasRenamedRitual',
      ]);
      setResetTrigger(prev => prev + 1); // Force AppContent remount
      logger.log('DevFab: découverte rejouée');
    } catch (error) {
      logger.warn('DevFab: failed to replay découverte', error.message);
    }
  };

  // ========== DEV: Reset to Vanilla (Full Reset) ==========
  const handleResetToVanilla = async () => {
    try {
      // Remove ALL app-related AsyncStorage keys to restore vanilla state
      await AsyncStorage.multiRemove([
        // === NEW UNIFIED ARCHITECTURE (Dec 2024) ===
        // Unified config (timer + palette + layout + onboarding)
        '@ResetPulse:config',
        // Mémoire par régime (T3-4)
        '@ResetPulse:config:limit',
        '@ResetPulse:config:maintain',
        '@ResetPulse:config:free',

        // Onboarding
        ONBOARDING_COMPLETED_KEY,
        'onboarding_v2_config',
        FIRST_RUN_COMPLETED_KEY,
        THRESHOLD_COMPLETED_KEY,

        // App state
        'has_launched_before',
        '@ResetPulse:hasSeenDrawerHint',
        '@ResetPulse:paywallSkipDate',
        '@ResetPulse:reminderScheduled',
        '@ResetPulse:onboardingCustomActivity',

        // Rituels & activités (ADR-015, contextes partagés — DevFab appelle
        // aussi resetRituals()/resetActivities()/resetSessionCount() pour
        // l'effet immédiat, cf. commentaire dans handleOptionPress)
        '@ResetPulse:rituals',
        '@ResetPulse:customActivities',
        '@ResetPulse:completedSessions',
        '@ResetPulse:lastIncludedPalette',
        '@ResetPulse:lastIncludedSound',

        // Découverte (Lambda C, one-shots) — cf. handleReplayDiscovery
        '@ResetPulse:hasSeenKeepMoment',
        '@ResetPulse:hasSeenBreatheInvitation',
        '@ResetPulse:hasSeenDistractionLabel',
        '@ResetPulse:tipShown.palettes',
        '@ResetPulse:tipShown.focus',
        '@ResetPulse:tipShown.ritualsRow',
        '@ResetPulse:hasOpenedPalettes',
        '@ResetPulse:hasTriedFocus',
        '@ResetPulse:hadLongSession',
        '@ResetPulse:asideOpenCount',
        '@ResetPulse:hasRenamedRitual',

        // === LEGACY KEYS (for cleanup after migration) ===
        // Old onboarding (pre-v2.1)
        '@ResetPulse:onboardingStep',
        '@ResetPulse:onboardingData',
        'user_timer_config',
        'user_sound_config',
        'user_interface_config',

        // Old timer/palette keys (pre-unified)
        '@ResetPulse:timerOptions',
        '@ResetPulse:timerPalette',
        '@ResetPulse:selectedColor',

        // Old UI state
        '@ResetPulse:themeMode',

        // === PRESERVE (optional) ===
        // RevenueCat cache - uncomment to preserve premium status
        // 'revenuecat_customer_info',
      ]);
      setResetTrigger(prev => prev + 1); // Force AppContent remount
      logger.log('DevFab: app reset to vanilla state');
    } catch (error) {
      logger.warn('DevFab: failed to reset to vanilla', error.message);
    }
  };

  // Contenu principal
  const renderContent = () => (
    <ErrorBoundary>
      <ThemeProvider>
        <PurchaseProvider>
          <ModalStackProvider>
            <AppContent key={resetTrigger} nav={nav} onOpenRegime={openRegime} onHome={goHome}
              onToggleClassic={toggleClassic} />
            <ModalStackRenderer />
          </ModalStackProvider>
        </PurchaseProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );

  // En mode dev avec FAB activé, afficher le FAB + contenu
  if (DEV_MODE && SHOW_DEV_FAB) {
    return (
      <TimerConfigProvider regime={configRegime}>
        <CustomActivitiesProvider>
          <SessionCountProvider>
            <RitualsProvider>
              <DevPremiumProvider>
                <GestureHandlerRootView style={styles.container}>
                  {renderContent()}
                  <DevFab
                    onReplayFirstRun={handleReplayFirstRun}
                    onReplayDiscovery={handleReplayDiscovery}
                    onResetToVanilla={handleResetToVanilla}
                  />
                </GestureHandlerRootView>
              </DevPremiumProvider>
            </RitualsProvider>
          </SessionCountProvider>
        </CustomActivitiesProvider>
      </TimerConfigProvider>
    );
  }

  // Production ou dev sans FAB: app normale (pas de DevDragScaleProvider —
  // useDevDragScale retombe sur OFF, comportement actuel)
  return (
    <TimerConfigProvider regime={configRegime}>
      <CustomActivitiesProvider>
        <SessionCountProvider>
          <RitualsProvider>
            <DevPremiumProvider>
              <GestureHandlerRootView style={styles.container}>
                {renderContent()}
              </GestureHandlerRootView>
            </DevPremiumProvider>
          </RitualsProvider>
        </SessionCountProvider>
      </CustomActivitiesProvider>
    </TimerConfigProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
