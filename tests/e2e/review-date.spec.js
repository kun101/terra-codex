import { expect, test } from '@playwright/test';
import moment from 'moment';
import { reviewDate } from '../../src/lib/reviewDate.js';

test('review labels preserve calendar dates, days of use and relative time', () => {
  // Keep Moment as a test oracle only. Cover month ends, leap years,
  // future dates and both sides of the relative-time thresholds.
  const dates = ['2024-02-29', '2025-01-31', '2025-12-31', '2026-03-08'];
  const offsets = [
    -400, -31, -1, 0, 1, 25, 26, 28, 45, 46, 59, 318, 325, 365, 549, 730,
  ].map((days) => days * 86400).concat([44, 45, 90, 2670, 5400, 77400]);
  for (const day of dates) {
    const date = moment(day);
    for (const seconds of offsets) {
      const now = date.clone().add(seconds, 'seconds');
      expect(reviewDate(day, now.toDate())).toEqual({
        label: date.format('dddd, MMMM D, YYYY'),
        relative: date.from(now),
        days: now.diff(date, 'days'),
      });
    }
  }
});
