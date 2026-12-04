import { PANEL_POS, neighbours, pickAxis, dragOffset, pickTarget } from '../../src/config/enow-plateau';

const W = 400;
const H = 870;

describe('le plateau (T3-4, 04/12 soir) — focus · centre · limit, personalize vers le haut', () => {
  it('focus à gauche, limit à droite ; classic au centre, à la place de l’accueil', () => {
    expect(PANEL_POS.maintain[0]).toBeLessThan(0);
    expect(PANEL_POS.limit[0]).toBeGreaterThan(0);
    expect(PANEL_POS.free).toEqual(PANEL_POS.home);
  });

  it.each(['home', 'free'])('depuis le centre (%s) : doigt à droite → focus, à gauche → limit, vers le haut → personalize', (centre) => {
    expect(pickTarget(centre, 'x', 200, 0, W)).toBe('maintain');
    expect(pickTarget(centre, 'x', -200, 0, W)).toBe('limit');
    expect(pickTarget(centre, 'y', -300, 0, H)).toBe('sheet');
    expect(pickTarget(centre, 'y', 300, 0, H)).toBe(centre); // rien en dessous
  });

  it('le retour est le geste inverse de l’arrivée', () => {
    expect(pickTarget('maintain', 'x', -200, 0, W)).toBe('home');
    expect(pickTarget('limit', 'x', 200, 0, W)).toBe('home');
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

  it('pendant le geste : libre vers un panneau, élastique vers le volet et les côtés vides', () => {
    expect(dragOffset('home', 'x', 150, W)).toBe(150);
    expect(dragOffset('home', 'x', 900, W)).toBe(W);
    expect(dragOffset('maintain', 'x', 100, W)).toBeCloseTo(15);
    expect(dragOffset('home', 'y', -100, H)).toBeCloseTo(-15); // personalize n'est pas un panneau
    expect(dragOffset('home', 'y', 100, H)).toBeCloseTo(15);
  });

  it('l’axe est celui du plus grand déplacement', () => {
    expect(pickAxis(30, 10)).toBe('x');
    expect(pickAxis(5, -40)).toBe('y');
  });

  it('focus et limit n’ont qu’un voisin : le centre', () => {
    ['maintain', 'limit'].forEach((r) => {
      expect(neighbours(r).map((n) => n.target)).toEqual(['home']);
    });
  });
});
