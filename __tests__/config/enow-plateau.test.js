import { PANEL_POS, neighbours, pickAxis, dragOffset, pickTarget } from '../../src/config/enow-plateau';

const W = 400;
const H = 870;

describe('le plateau (T3-4) — quatre panneaux en croix', () => {
  it('soutenir à gauche, contenir à droite, libre en dessous', () => {
    expect(PANEL_POS.maintain[0]).toBeLessThan(0);
    expect(PANEL_POS.limit[0]).toBeGreaterThan(0);
    expect(PANEL_POS.free[1]).toBeGreaterThan(0);
  });

  it('depuis l’accueil : doigt à droite → soutenir, à gauche → contenir, vers le haut → libre', () => {
    expect(pickTarget('home', 'x', 200, 0, W)).toBe('maintain');
    expect(pickTarget('home', 'x', -200, 0, W)).toBe('limit');
    expect(pickTarget('home', 'y', -300, 0, H)).toBe('free');
    expect(pickTarget('home', 'y', 300, 0, H)).toBe('home'); // rien au-dessus
  });

  it('le retour est le geste inverse de l’arrivée', () => {
    expect(pickTarget('maintain', 'x', -200, 0, W)).toBe('home');
    expect(pickTarget('limit', 'x', 200, 0, W)).toBe('home');
    expect(pickTarget('free', 'y', 300, 0, H)).toBe('home');
    expect(pickTarget('maintain', 'x', 200, 0, W)).toBe('maintain'); // pas de panneau plus à gauche
    expect(pickTarget('maintain', 'y', 300, 0, H)).toBe('maintain'); // axe verrouillé
  });

  it('un geste court revient au départ ; un geste court mais vif change de panneau', () => {
    expect(pickTarget('home', 'x', 40, 0, W)).toBe('home');
    expect(pickTarget('home', 'x', 40, 900, W)).toBe('maintain');
  });

  it('un élan qui repart en sens inverse annule le changement', () => {
    expect(pickTarget('home', 'x', 200, -900, W)).toBe('home');
  });

  it('pendant le geste : libre vers un voisin, élastique vers un côté vide, borné à un écran', () => {
    expect(dragOffset('home', 'x', 150, W)).toBe(150);
    expect(dragOffset('home', 'x', 900, W)).toBe(W);
    expect(dragOffset('maintain', 'x', 100, W)).toBeCloseTo(15);
    expect(dragOffset('home', 'y', 100, H)).toBeCloseTo(15); // rien au-dessus de l'accueil
  });

  it('l’axe est celui du plus grand déplacement', () => {
    expect(pickAxis(30, 10)).toBe('x');
    expect(pickAxis(5, -40)).toBe('y');
  });

  it('chaque régime n’a qu’un voisin : l’accueil', () => {
    ['maintain', 'limit', 'free'].forEach((r) => {
      expect(neighbours(r).map((n) => n.target)).toEqual(['home']);
    });
  });
});
