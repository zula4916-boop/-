import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMainContestSession,
  calculateRaffleTickets,
  calculateRemainingSeconds,
  computeSessionStatus,
  getActiveOrUpcomingSaturday,
  getIranWeekdayIndex,
  isValidIranPhone,
  normalizeIranPhone,
  shuffleWithSeed,
  tehranDateTimeToIso,
  toEnglishDigits,
  toPersianDigits,
  QUESTION_DURATION_SECONDS,
  QUESTIONS_PER_SESSION,
  RAFFLE_MIN_SCORE,
} from './contestRules';

test('contest constants match updated user requirements', () => {
  assert.equal(QUESTIONS_PER_SESSION, 40);
  assert.equal(QUESTION_DURATION_SECONDS, 25);
  assert.equal(RAFFLE_MIN_SCORE, 30);
});

test('raffle eligibility requires at least 30 correct answers out of 40', () => {
  assert.equal(calculateRaffleTickets(0), 0);
  assert.equal(calculateRaffleTickets(29), 0);
  assert.equal(calculateRaffleTickets(30), 1);
  assert.equal(calculateRaffleTickets(35), 1);
  assert.equal(calculateRaffleTickets(40), 1);
  assert.equal(calculateRaffleTickets(50), 1);
  assert.equal(calculateRaffleTickets(-2), 0);
});

test('phone normalization and validation handles Persian digits and country codes', () => {
  assert.equal(toEnglishDigits('۰۹۱۲۳۴۵۶۷۸۹'), '09123456789');
  assert.equal(normalizeIranPhone('+98 912 345 6789'), '09123456789');
  assert.equal(normalizeIranPhone('00989123456789'), '09123456789');
  assert.equal(normalizeIranPhone('۰۹۳۵-۱۱۱-۲۲۳۳'), '09351112233');
  assert.equal(isValidIranPhone('09123456789'), true);
  assert.equal(isValidIranPhone('۰۹۱۲۳۴۵۶۷۸۹'), true);
  assert.equal(isValidIranPhone('08123456789'), false);
  assert.equal(toPersianDigits(40), '۴۰');
});

test('single continuous window runs Saturday 01:00 to Tuesday 23:59 Tehran time', () => {
  // 2027-01-02 is Saturday, 2027-01-05 is Tuesday
  assert.equal(getIranWeekdayIndex('2027-01-02'), 0);
  assert.equal(getActiveOrUpcomingSaturday('2027-01-02'), '2027-01-02');
  assert.equal(getActiveOrUpcomingSaturday('2027-01-04'), '2027-01-02'); // Monday maps back to Saturday
  assert.equal(getActiveOrUpcomingSaturday('2027-01-01'), '2027-01-02'); // Friday snaps forward

  const session = buildMainContestSession('2027-01-02');
  assert.equal(session.openTime, '01:00');
  assert.equal(session.closeTime, '23:59');
  assert.equal(session.date, '2027-01-05'); // Tuesday end date

  // 01:00 Tehran (UTC+03:30) == previous day 21:30 UTC
  assert.equal(tehranDateTimeToIso('2027-01-02', '01:00'), '2027-01-01T21:30:00.000Z');
  // 23:59 Tehran == 20:29 UTC
  assert.equal(tehranDateTimeToIso('2027-01-05', '23:59'), '2027-01-05T20:29:00.000Z');

  const before = Date.parse('2027-01-01T21:00:00.000Z');
  const during = Date.parse('2027-01-03T12:00:00.000Z');
  const after = Date.parse('2027-01-05T21:00:00.000Z');

  assert.equal(computeSessionStatus(session, before, false), 'upcoming');
  assert.equal(computeSessionStatus(session, during, false), 'active');
  assert.equal(computeSessionStatus(session, after, false), 'closed');
  assert.equal(computeSessionStatus(session, during, true), 'paused');
});

test('server-side 25s timer remaining seconds never goes negative', () => {
  const now = Date.parse('2027-01-02T08:00:00.000Z');
  assert.equal(calculateRemainingSeconds('2027-01-02T08:00:25.000Z', now), 25);
  assert.equal(calculateRemainingSeconds('2027-01-02T08:00:00.500Z', now), 1);
  assert.equal(calculateRemainingSeconds('2027-01-02T07:59:59.000Z', now), 0);
});

test('seeded shuffle is deterministic and preserves all elements', () => {
  const base = Array.from({ length: 40 }, (_, i) => `Q-${i + 1}`);
  const s1 = shuffleWithSeed(base, 'user-1:main-contest');
  const s2 = shuffleWithSeed(base, 'user-1:main-contest');
  const s3 = shuffleWithSeed(base, 'user-2:main-contest');

  assert.deepEqual(s1, s2);
  assert.equal(s1.length, 40);
  assert.deepEqual([...s1].sort(), [...base].sort());
  assert.notDeepEqual(s1, s3);
});
