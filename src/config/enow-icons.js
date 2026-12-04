/**
 * @fileoverview Icônes d'app au choix (branche logo, Eric 04/12).
 *
 * « Timer personnel » : l'utilisateur choisit son icône, comme dans Arc. Les
 * variantes sont embarquées dans le build (expo-alternate-app-icons, déclarées
 * dans app.json) ; `name: null` = l'icône principale (le vert de marque).
 * Règles : deux formes — les ondes (sens de la 3.0) et les boules (la petite
 * devant, toujours foncées) ; encre K2 #2C3A27 ; un rayon « histoire ».
 */
export const APP_ICONS = [
  { name: null, label: 'marque', family: 'boules', thumb: require('../../assets/icon-enow-marque.png') },
  { name: 'BoulesMenthe', label: 'menthe', family: 'boules', thumb: require('../../assets/app-icons-alt/BoulesMenthe.png') },
  { name: 'BoulesMoutarde', label: 'moutarde', family: 'boules', thumb: require('../../assets/app-icons-alt/BoulesMoutarde.png') },
  { name: 'BoulesViolet', label: 'violet', family: 'boules', thumb: require('../../assets/app-icons-alt/BoulesViolet.png') },
  { name: 'BoulesRose', label: 'rose', family: 'boules', thumb: require('../../assets/app-icons-alt/BoulesRose.png') },
  { name: 'BoulesNoirBlanc', label: 'noir', family: 'boules', thumb: require('../../assets/app-icons-alt/BoulesNoirBlanc.png') },
  { name: 'OndesSauge', label: 'sauge', family: 'ondes', thumb: require('../../assets/app-icons-alt/OndesSauge.png') },
  { name: 'OndesForet', label: 'forêt', family: 'ondes', thumb: require('../../assets/app-icons-alt/OndesForet.png') },
  { name: 'OndesCreme', label: 'crème', family: 'ondes', thumb: require('../../assets/app-icons-alt/OndesCreme.png') },
  { name: 'OndesNoirBlanc', label: 'noir', family: 'ondes', thumb: require('../../assets/app-icons-alt/OndesNoirBlanc.png') },
  { name: 'Heritage30', label: '3.0', family: 'histoire', thumb: require('../../assets/app-icons-alt/Heritage30.png') },
];
