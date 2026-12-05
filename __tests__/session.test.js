import {
  createSession, start, pause, resume, reset, setDuration,
  remainingSec, progress, settle, endsAt,
} from '../src/engine/session';

const T0 = 1_000_000;
const sec = (n) => n * 1000;

describe('engine session', () => {
  test('createSession : au repos, durée pleine', () => {
    const s = createSession('focus', 1800);
    expect(s).toMatchObject({ world: 'focus', durationSec: 1800, status: 'idle', startedAt: null, finishedAt: null });
    expect(remainingSec(s, T0)).toBe(1800);
    expect(progress(s, T0)).toBe(0);
    expect(endsAt(s)).toBeNull();
  });

  test('start puis temps qui passe', () => {
    const s = start(createSession('limit', 1800), T0);
    expect(s.status).toBe('running');
    expect(endsAt(s)).toBe(T0 + sec(1800));
    expect(remainingSec(s, T0)).toBe(1800);
    expect(remainingSec(s, T0 + sec(60))).toBe(1740);
    expect(remainingSec(s, T0 + 1500)).toBe(1799);
    expect(progress(s, T0 + sec(900))).toBeCloseTo(0.5);
  });

  test('start ignoré hors repos', () => {
    const s = start(createSession('limit', 60), T0);
    expect(start(s, T0 + 5000)).toBe(s);
  });

  test('pause fige le restant, resume repart de là', () => {
    const s = start(createSession('focus', 600), T0);
    const p = pause(s, T0 + sec(100));
    expect(p.status).toBe('paused');
    expect(remainingSec(p, T0 + sec(9999))).toBe(500);
    expect(endsAt(p)).toBeNull();
    const r = resume(p, T0 + sec(1000));
    expect(r.status).toBe('running');
    expect(endsAt(r)).toBe(T0 + sec(1000) + sec(500));
    expect(remainingSec(r, T0 + sec(1100))).toBe(400);
  });

  test('pause / resume ignorés dans le mauvais état', () => {
    const idle = createSession('focus', 60);
    expect(pause(idle, T0)).toBe(idle);
    expect(resume(idle, T0)).toBe(idle);
    const running = start(idle, T0);
    expect(resume(running, T0 + 1000)).toBe(running);
  });

  test('settle : inchangé avant la fin, fini à la fin', () => {
    const s = start(createSession('limit', 60), T0);
    expect(settle(s, T0 + sec(59))).toBe(s);
    const f = settle(s, T0 + sec(60));
    expect(f.status).toBe('finished');
    expect(f.finishedAt).toBe(T0 + sec(60));
    expect(remainingSec(f, T0 + sec(99999))).toBe(0);
    expect(progress(f, T0 + sec(99999))).toBe(1);
  });

  test('settle tardif : finishedAt reste l instant exact de fin', () => {
    const s = start(createSession('limit', 60), T0);
    expect(settle(s, T0 + sec(3600)).finishedAt).toBe(T0 + sec(60));
  });

  test('settle ne touche ni idle ni paused', () => {
    const idle = createSession('limit', 60);
    expect(settle(idle, T0 + sec(9999))).toBe(idle);
    const p = pause(start(idle, T0), T0 + sec(10));
    expect(settle(p, T0 + sec(9999))).toBe(p);
  });

  test('pause à 0 (temps écoulé) : finit au lieu de se mettre en pause', () => {
    const s = start(createSession('focus', 60), T0);
    const p = pause(s, T0 + sec(60));
    expect(p.status).toBe('finished');
    expect(pause(s, T0 + sec(500)).status).toBe('finished');
  });

  test('resume après la fin : ignoré', () => {
    const f = settle(start(createSession('focus', 60), T0), T0 + sec(61));
    expect(resume(f, T0 + sec(70))).toBe(f);
    expect(start(f, T0 + sec(70))).toBe(f);
  });

  test('reset remet au repos en gardant monde et durée', () => {
    const f = settle(start(createSession('focus', 120), T0), T0 + sec(200));
    const r = reset(f);
    expect(r).toEqual(createSession('focus', 120));
  });

  test('setDuration seulement au repos', () => {
    const idle = createSession('limit', 1800);
    const d = setDuration(idle, 900);
    expect(d.durationSec).toBe(900);
    expect(remainingSec(d, T0)).toBe(900);
    const running = start(d, T0);
    expect(setDuration(running, 60)).toBe(running);
    const paused = pause(running, T0 + 1000);
    expect(setDuration(paused, 60)).toBe(paused);
    expect(setDuration(idle, 0)).toBe(idle);
  });

  test('durées de 1 minute et de 60 minutes', () => {
    const one = start(createSession('focus', 60), T0);
    expect(remainingSec(one, T0 + sec(30))).toBe(30);
    expect(settle(one, T0 + sec(60)).status).toBe('finished');
    const hour = start(createSession('limit', 3600), T0);
    expect(remainingSec(hour, T0 + sec(1))).toBe(3599);
    expect(progress(hour, T0 + sec(1800))).toBeCloseTo(0.5);
    expect(settle(hour, T0 + sec(3599)).status).toBe('running');
    expect(settle(hour, T0 + sec(3600)).status).toBe('finished');
  });

  test('plusieurs pauses cumulées', () => {
    let s = start(createSession('focus', 600), T0);
    s = pause(s, T0 + sec(100));
    s = resume(s, T0 + sec(200));
    s = pause(s, T0 + sec(250));
    expect(remainingSec(s, T0 + sec(999))).toBe(450);
    s = resume(s, T0 + sec(300));
    expect(endsAt(s)).toBe(T0 + sec(300) + sec(450));
  });
});
