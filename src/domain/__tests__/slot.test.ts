import { guessSlot } from '../slot';

const at = (h: number, m = 0) => new Date(2026, 11, 15, h, m);

describe('guessSlot', () => {
  it.each([
    [4, 0, 'breakfast'],
    [7, 30, 'breakfast'],
    [11, 29, 'breakfast'],
    [11, 30, 'lunch'],
    [16, 59, 'lunch'],
    [17, 0, 'dinner'],
    [23, 45, 'dinner'],
    [0, 0, 'dinner'],
    [3, 59, 'dinner'],
  ])('%i:%i is %s', (h, m, slot) => {
    expect(guessSlot(at(h, m))).toBe(slot);
  });

  it('never guesses snack, pre-workout or post-workout', () => {
    const seen = new Set<string>();
    for (let mins = 0; mins < 24 * 60; mins++) seen.add(guessSlot(at(Math.floor(mins / 60), mins % 60)));
    expect([...seen].sort()).toEqual(['breakfast', 'dinner', 'lunch']);
  });
});
