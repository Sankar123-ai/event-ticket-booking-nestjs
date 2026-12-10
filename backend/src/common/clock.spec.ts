import { FakeClock, SystemClock } from './clock';

describe('SystemClock', () => {
  it('returns the current time', () => {
    const before = Date.now();
    const value = new SystemClock().now().getTime();
    expect(value).toBeGreaterThanOrEqual(before);
    expect(value).toBeLessThanOrEqual(Date.now());
  });
});

describe('FakeClock', () => {
  it('returns the fixed time it was set to, and can be advanced', () => {
    const clock = new FakeClock(new Date('2026-12-10T12:00:00.000Z'));
    expect(clock.now().toISOString()).toBe('2026-12-10T12:00:00.000Z');
    clock.set(new Date('2026-12-11T12:00:00.000Z'));
    expect(clock.now().toISOString()).toBe('2026-12-11T12:00:00.000Z');
  });

  it('returns a copy so callers cannot mutate the fixed time', () => {
    const clock = new FakeClock(new Date('2026-12-10T12:00:00.000Z'));
    clock.now().setFullYear(2030);
    expect(clock.now().getFullYear()).toBe(2026);
  });
});
