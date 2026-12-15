import { addDays, dayRange, daysBetween, isDay, logicalDay, weekStart, weekday } from '../day';

// Tests run with TZ=Asia/Jerusalem (see package.json), so local times below are Israel time.
const at = (y: number, mo: number, d: number, h: number, mi = 0) => new Date(y, mo - 1, d, h, mi);

describe('logicalDay (day starts at 04:00)', () => {
  it('keeps daytime on the calendar day', () => {
    expect(logicalDay(at(2026, 12, 15, 4, 0))).toBe('2026-12-15');
    expect(logicalDay(at(2026, 12, 15, 13, 0))).toBe('2026-12-15');
    expect(logicalDay(at(2026, 12, 15, 23, 59))).toBe('2026-12-15');
  });

  it('puts after-midnight entries on the previous day', () => {
    expect(logicalDay(at(2026, 12, 16, 0, 0))).toBe('2026-12-15');
    expect(logicalDay(at(2026, 12, 16, 1, 30))).toBe('2026-12-15');
    expect(logicalDay(at(2026, 12, 16, 3, 59))).toBe('2026-12-15');
  });

  it('crosses month and year boundaries', () => {
    expect(logicalDay(at(2027, 1, 1, 2, 0))).toBe('2026-12-31');
    expect(logicalDay(at(2026, 3, 1, 2, 0))).toBe('2026-02-28');
    expect(logicalDay(at(2028, 3, 1, 2, 0))).toBe('2028-02-29');
  });

  it('is not shifted by daylight saving changes', () => {
    // Israel: clocks go forward 2026-03-27 02:00, back 2026-10-25 02:00.
    expect(logicalDay(at(2026, 3, 27, 3, 30))).toBe('2026-03-26');
    expect(logicalDay(at(2026, 3, 27, 4, 0))).toBe('2026-03-27');
    expect(logicalDay(at(2026, 10, 25, 1, 30))).toBe('2026-10-24');
    expect(logicalDay(at(2026, 10, 25, 5, 0))).toBe('2026-10-25');
  });
});

describe('day arithmetic', () => {
  it('validates days', () => {
    expect(isDay('2026-12-15')).toBe(true);
    expect(isDay('2026-02-30')).toBe(false);
    expect(isDay('2026-12-5')).toBe(false);
  });

  it('adds days and counts between them', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(daysBetween('2026-12-01', '2026-12-15')).toBe(14);
    expect(daysBetween('2026-03-20', '2026-03-30')).toBe(10); // across DST
    expect(dayRange('2026-12-30', '2027-01-02')).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
    expect(dayRange('2026-12-02', '2026-12-01')).toEqual([]);
  });

  it('throws on bad input', () => {
    expect(() => addDays('nope', 1)).toThrow();
  });
});

describe('weeks start on Sunday', () => {
  it('finds the Sunday on or before a day', () => {
    expect(weekday('2026-12-13')).toBe(0); // Sunday
    expect(weekStart('2026-12-13')).toBe('2026-12-13');
    expect(weekStart('2026-12-15')).toBe('2026-12-13'); // Tuesday
    expect(weekStart('2026-12-19')).toBe('2026-12-13'); // Saturday
    expect(weekStart('2026-12-20')).toBe('2026-12-20');
    expect(weekStart('2027-01-01')).toBe('2026-12-27'); // across the year
  });
});
