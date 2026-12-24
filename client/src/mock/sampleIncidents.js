// Sample incidents. Scores, points and reasons are written by hand here: the real server works them out.
import { duration, minutesBetween } from '../helpers/time.js';

export function sampleIncidents(at) {
  const today = (time) => at(0, time);

  return [
    {
      id: 'search-empty',
      title: 'Room search returns no hotels',
      serviceId: 'room-search',
      severity: 1,
      status: 'investigating',
      leadId: 'maya',
      startedAt: today('14:00'),
      resolvedAt: null,
      causeChangeId: null,
      causeNote: '',
      timeline: [
        entry(today('14:06'), 'maya', 'opened', 'opened a sev 1 incident'),
        entry(today('14:09'), 'maya', 'note', 'Every city comes back empty. Direct hotel links still work.'),
        entry(today('14:12'), 'maya', 'investigating', 'started investigating'),
        entry(today('14:16'), 'daniel', 'note', 'Checking the sold-out filter now. A rollback takes 5 minutes.'),
      ],
      suspects: [
        suspect('hide-sold-out', 80, ['20 min before', 50], ['The broken service', 30], ['Tests passed', 0]),
        suspect('refresh-counts', 60, ['4 h before', 35], ['Room Search uses it', 20], ['Config change', 5]),
        suspect('new-index', 50, ['30 h before', 5], ['The broken service', 30], ['Tests skipped, 500 lines', 15]),
      ],
    },
    {
      id: 'wrong-prices',
      title: 'Long stays show the price of one night',
      serviceId: 'room-rates',
      severity: 2,
      status: 'open',
      leadId: 'priya',
      startedAt: today('13:10'),
      resolvedAt: null,
      causeChangeId: null,
      causeNote: '',
      timeline: [
        entry(today('13:22'), 'priya', 'opened', 'opened a sev 2 incident'),
        entry(today('13:31'), 'priya', 'note', 'Only stays of two nights or more.'),
      ],
      suspects: [suspect('prices-per-night', 70, ['1 h 55 min before', 35], ['The broken service', 30], ['Migration', 5])],
    },
    {
      id: 'late-emails',
      title: 'Confirmation emails arriving an hour late',
      serviceId: 'email',
      severity: 3,
      status: 'investigating',
      leadId: 'tom',
      startedAt: today('09:30'),
      resolvedAt: null,
      causeChangeId: null,
      causeNote: '',
      timeline: [
        entry(today('09:48'), 'tom', 'opened', 'opened a sev 3 incident'),
        entry(today('10:05'), 'tom', 'investigating', 'started investigating'),
        entry(today('10:20'), 'tom', 'note', 'The queue is growing slowly. Nothing is lost.'),
      ],
      suspects: [suspect('email-batches', 65, ['16 h before', 20], ['The broken service', 30], ['Tests skipped, config', 15])],
    },

    resolved(at, {
      id: 'cancel-blocked', title: 'Guests can’t cancel bookings', serviceId: 'bookings', severity: 2, leadId: 'maya',
      daysAgo: 1, started: '15:20', opened: '15:24', investigating: '15:27', ended: '16:05',
      causeChangeId: 'cancel-window',
      suspects: [
        suspect('cancel-window', 85, ['30 min before', 50], ['The broken service', 30], ['Config change', 5]),
        suspect('reset-links', 30, ['29 h before', 5], ['Bookings uses it', 20], ['Config change', 5]),
      ],
    }),
    resolved(at, {
      id: 'sign-in-loop', title: 'Sign-in loops on older phones', serviceId: 'guest-accounts', severity: 2, leadId: 'liam',
      daysAgo: 5, started: '09:55', opened: '10:02', investigating: '10:08', ended: '11:20',
      causeChangeId: 'strict-cookies',
      suspects: [suspect('strict-cookies', 80, ['25 min before', 50], ['The broken service', 30], ['Tests passed', 0])],
    }),
    resolved(at, {
      id: 'slow-photos', title: 'Hotel photos load slowly', serviceId: 'hotel-directory', severity: 3, leadId: 'sofia',
      daysAgo: 6, started: '10:10', opened: '10:31', investigating: '10:40', ended: '13:40',
      causeChangeId: null, causeNote: 'The image host had an outage.',
      suspects: [suspect('photo-captions', 50, ['18 h before', 20], ['The broken service', 30], ['Tests passed', 0])],
    }),
    resolved(at, {
      id: 'discounts-rejected', title: 'Discount codes rejected', serviceId: 'room-rates', severity: 2, leadId: 'priya',
      daysAgo: 8, started: '11:08', opened: '11:11', investigating: '11:15', ended: '11:50',
      causeChangeId: 'round-prices',
      suspects: [suspect('round-prices', 80, ['23 min before', 50], ['The broken service', 30], ['Tests passed', 0])],
    }),
    // The top suspect was not the cause here. The second one was.
    resolved(at, {
      id: 'double-reminders', title: 'Reminder emails sent twice', serviceId: 'email', severity: 3, leadId: 'tom',
      daysAgo: 12, started: '16:20', opened: '16:32', investigating: '16:35', ended: '17:40',
      causeChangeId: 'email-retries',
      suspects: [
        suspect('reminder-template', 80, ['30 min before', 50], ['The broken service', 30], ['Tests passed', 0]),
        suspect('email-retries', 70, ['3 h 20 min before', 35], ['The broken service', 30], ['Config change', 5]),
      ],
    }),
    resolved(at, {
      id: 'form-stuck', title: 'Booking form stuck on guest details', serviceId: 'bookings', severity: 1, leadId: 'maya',
      daysAgo: 14, started: '08:56', opened: '08:59', investigating: '09:01', ended: '09:30',
      causeChangeId: 'phone-check',
      suspects: [suspect('phone-check', 80, ['16 min before', 50], ['The broken service', 30], ['Tests passed', 0])],
    }),
    resolved(at, {
      id: 'cities-missing', title: 'No results for some cities', serviceId: 'room-search', severity: 1, leadId: 'daniel',
      daysAgo: 16, started: '13:02', opened: '13:05', investigating: '13:06', ended: '13:40',
      causeChangeId: 'city-names',
      suspects: [suspect('city-names', 95, ['42 min before', 50], ['The broken service', 30], ['Tests failed, 350 lines', 15])],
    }),
    resolved(at, {
      id: 'full-rooms-free', title: 'Full hotels shown as free', serviceId: 'availability', severity: 2, leadId: 'priya',
      daysAgo: 19, started: '14:40', opened: '14:52', investigating: '14:55', ended: '16:10',
      causeChangeId: 'nightly-counts',
      suspects: [suspect('nightly-counts', 85, ['45 min before', 50], ['The broken service', 30], ['Migration', 5])],
    }),
    resolved(at, {
      id: 'map-pins', title: 'Hotel map pins in the wrong place', serviceId: 'website', severity: 3, leadId: 'maya',
      daysAgo: 22, started: '12:00', opened: '12:15', investigating: '12:20', ended: '14:14',
      causeChangeId: null, causeNote: 'The map provider changed its format.',
      suspects: [suspect('page-header', 50, ['21 h before', 20], ['The broken service', 30], ['Tests passed', 0])],
    }),
    resolved(at, {
      id: 'app-closes', title: 'App closes when opening a booking', serviceId: 'mobile-app', severity: 2, leadId: 'daniel',
      daysAgo: 24, started: '09:30', opened: '09:36', investigating: '09:40', ended: '10:45',
      causeChangeId: 'offline-trips',
      suspects: [
        suspect('offline-trips', 95, ['25 min before', 50], ['The broken service', 30], ['Tests skipped, 720 lines', 15]),
        suspect('sign-in-limit', 20, ['47 h before', 5], ['One step further', 10], ['Config change', 5]),
      ],
    }),
    resolved(at, {
      id: 'reviews-missing', title: 'New reviews not showing', serviceId: 'reviews', severity: 3, leadId: 'liam',
      daysAgo: 26, started: '15:10', opened: '15:30', investigating: '15:41', ended: '17:40',
      causeChangeId: 'sign-in-limit',
      suspects: [
        suspect('review-order', 80, ['50 min before', 50], ['The broken service', 30], ['Tests passed', 0]),
        suspect('sign-in-limit', 60, ['4 h 10 min before', 35], ['Reviews uses it', 20], ['Config change', 5]),
      ],
    }),
    // Caused by a change from three days earlier, too old to be ranked.
    resolved(at, {
      id: 'button-dead', title: 'Booking button does nothing', serviceId: 'bookings', severity: 1, leadId: 'maya',
      daysAgo: 28, started: '19:33', opened: '19:35', investigating: '19:36', ended: '20:01',
      causeChangeId: 'old-fields',
      suspects: [suspect('total-price', 80, ['23 min before', 50], ['The broken service', 30], ['Tests passed', 0])],
    }),
  ];
}

function entry(at, byId, kind, text) {
  return { at, byId, kind, text };
}

function suspect(changeId, score, timing, closeness, risk) {
  return {
    changeId,
    score,
    reasons: [
      { kind: 'timing', text: timing[0], points: timing[1], max: 50 },
      { kind: 'closeness', text: closeness[0], points: closeness[1], max: 30 },
      { kind: 'risk', text: risk[0], points: risk[1], max: 20 },
    ],
  };
}

// Fills in the parts that every resolved incident has in common.
function resolved(at, { daysAgo, started, opened, investigating, ended, causeNote = '', ...incident }) {
  const startedAt = at(daysAgo, started);
  const resolvedAt = at(daysAgo, ended);
  return {
    ...incident,
    status: 'resolved',
    startedAt,
    resolvedAt,
    causeNote,
    timeline: [
      entry(at(daysAgo, opened), incident.leadId, 'opened', `opened a sev ${incident.severity} incident`),
      entry(at(daysAgo, investigating), incident.leadId, 'investigating', 'started investigating'),
      entry(resolvedAt, incident.leadId, 'resolved', `resolved it in ${duration(minutesBetween(startedAt, resolvedAt))}`),
    ],
  };
}
