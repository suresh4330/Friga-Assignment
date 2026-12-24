// The demo hotel booking company. All people are invented.
// Records point at each other by the short ids used here, such as 'room-search'. seed.js swaps
// them for real ones. The suspect rankings are not here, because the server works them out.
import { duration } from '../src/helpers/duration.js';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

// Every date counts back from `reference`, which is 14:20 on the demo day.
export function demoData(reference) {
  // at(1, '08:00') is 08:00 on the day before the demo day.
  const at = (daysBefore, time) => {
    const [hours, minutes] = time.split(':');
    const date = new Date(reference);
    date.setDate(date.getDate() - daysBefore);
    date.setHours(hours, minutes);
    return date;
  };
  return { people, services, changes: changes(at), incidents: [...unresolvedIncidents(at), ...resolvedIncidents(at)] };
}

const people = [
  { id: 'nora', name: 'Nora Lindqvist', role: 'admin' },
  { id: 'maya', name: 'Maya Okafor', role: 'engineer' },
  { id: 'daniel', name: 'Daniel Reyes', role: 'engineer' },
  { id: 'priya', name: 'Priya Nair', role: 'engineer' },
  { id: 'tom', name: 'Tom Becker', role: 'engineer' },
  { id: 'sofia', name: 'Sofia Marino', role: 'engineer' },
  { id: 'liam', name: 'Liam Walsh', role: 'engineer' },
];

const services = [
  service('website', 'Website', 'The booking site', ['maya'], ['room-search', 'bookings', 'reviews']),
  service('mobile-app', 'Mobile App', 'Booking on phones', ['daniel'], ['room-search', 'bookings']),
  service('room-search', 'Room Search', 'Finds free rooms by city and date', ['daniel', 'sofia'], ['availability']),
  service('bookings', 'Bookings', 'Makes, changes and cancels bookings', ['maya'], ['room-rates', 'guest-accounts']),
  service('reviews', 'Reviews', 'Guest ratings and comments', ['liam'], ['guest-accounts']),
  service('availability', 'Availability', 'Which rooms are free on which nights', ['priya'], ['hotel-directory']),
  service('room-rates', 'Room Rates', 'Prices per night and offers', ['priya'], ['hotel-directory']),
  service('guest-accounts', 'Guest Accounts', 'Guest sign-in and profiles', ['liam'], ['email']),
  service('hotel-directory', 'Hotel Directory', 'Hotel names, photos and room types', ['sofia'], []),
  service('email', 'Email', 'Confirmations and reminders', ['tom'], []),
];

function service(id, name, description, owners, dependsOn) {
  return { id, name, description, owners, dependsOn };
}

function changes(at) {
  const thirtyHoursBeforeMainIncident = new Date(at(0, '14:00') - 30 * HOUR);

  return [
    // The three suspects of the main incident
    change('hide-sold-out', 'room-search', 'deploy', 'Hide sold-out hotels from results', 'daniel', at(0, '13:40'), 'passed', 40),
    change('refresh-counts', 'availability', 'config', 'Refresh room counts every 10 minutes', 'priya', at(0, '10:00'), 'passed', 5),
    change('new-index', 'room-search', 'deploy', 'Move search to the new index', 'sofia', thirtyHoursBeforeMainIncident, 'skipped', 500),

    // The rest of the last few days
    change('last-city', 'website', 'deploy', 'Remember the last city searched', 'maya', at(0, '11:40'), 'passed', 96),
    change('prices-per-night', 'room-rates', 'migration', 'Store prices per night, not per stay', 'priya', at(0, '11:15'), 'passed', 180),
    change('arrival-time', 'bookings', 'deploy', 'Ask guests for their arrival time', 'maya', at(0, '09:20'), 'passed', 130),
    change('email-batches', 'email', 'config', 'Send emails in smaller batches', 'tom', at(1, '17:45'), 'skipped', 2),
    change('cancel-window', 'bookings', 'config', 'Shorten the cancel window to 24 hours', 'maya', at(1, '14:50'), 'passed', 12),
    change('booking-history', 'mobile-app', 'deploy', 'New booking history screen', 'daniel', at(1, '11:05'), 'passed', 640),
    change('review-photos', 'reviews', 'deploy', 'Show guest photos in reviews', 'liam', at(2, '16:20'), 'passed', 210),
    change('reset-links', 'guest-accounts', 'config', 'Shorten how long reset links last', 'liam', at(2, '10:40'), 'passed', 6),

    // Older ones, most of them behind a resolved incident
    change('strict-cookies', 'guest-accounts', 'deploy', 'Stricter sign-in cookies', 'liam', at(5, '09:30'), 'passed', 120),
    change('photo-captions', 'hotel-directory', 'deploy', 'Add captions to hotel photos', 'sofia', at(7, '16:00'), 'passed', 75),
    change('round-prices', 'room-rates', 'deploy', 'Round prices after discounts', 'priya', at(8, '10:45'), 'passed', 60),
    change('reminder-template', 'email', 'deploy', 'New reminder email', 'tom', at(12, '15:50'), 'passed', 210),
    change('email-retries', 'email', 'config', 'Retry unsent emails after 1 minute', 'tom', at(12, '13:00'), 'passed', 3),
    change('phone-check', 'bookings', 'deploy', 'Check phone numbers by country', 'maya', at(14, '08:40'), 'passed', 88),
    change('city-names', 'room-search', 'deploy', 'Match city names in any language', 'daniel', at(16, '12:20'), 'failed', 350),
    change('nightly-counts', 'availability', 'migration', 'Store room counts per night', 'priya', at(19, '13:55'), 'passed', 210),
    change('page-header', 'website', 'deploy', 'New header on hotel pages', 'maya', at(23, '15:00'), 'passed', 140),
    change('offline-trips', 'mobile-app', 'deploy', 'Save trips for offline use', 'daniel', at(24, '09:05'), 'skipped', 720),
    change('review-order', 'reviews', 'deploy', 'Show newest reviews first', 'liam', at(26, '14:20'), 'passed', 45),
    change('sign-in-limit', 'guest-accounts', 'config', 'Limit sign-in checks to 5 a minute', 'liam', at(26, '11:00'), 'passed', 4),
    change('total-price', 'bookings', 'deploy', 'Show the total price earlier', 'maya', at(28, '19:10'), 'passed', 160),
    change('old-fields', 'bookings', 'migration', 'Drop old booking fields', 'maya', at(31, '10:00'), 'passed', 90),
  ];
}

function change(id, service, type, title, createdBy, deployedAt, tests, linesChanged) {
  const url = `https://git.example.com/${service}/changes/${id}`;
  return { id, service, type, title, createdBy, deployedAt, tests, linesChanged, url };
}

function unresolvedIncidents(at) {
  const today = (time) => at(0, time);

  return [
    // The main incident, used as the worked example: its suspects score 80, 60 and 50.
    {
      title: 'Room search returns no hotels', service: 'room-search', severity: 1, lead: 'maya',
      status: 'investigating',
      startedAt: today('14:00'),
      timeline: [
        entry(today('14:06'), 'maya', 'opened', 'opened a sev 1 incident'),
        entry(today('14:09'), 'maya', 'note', 'Every city comes back empty. Direct hotel links still work.'),
        entry(today('14:12'), 'maya', 'investigating', 'started investigating'),
        entry(today('14:16'), 'daniel', 'note', 'Checking the sold-out filter now. A rollback takes 5 minutes.'),
      ],
    },
    {
      title: 'Long stays show the price of one night', service: 'room-rates', severity: 2, lead: 'priya',
      status: 'open',
      startedAt: today('13:10'),
      timeline: [
        entry(today('13:22'), 'priya', 'opened', 'opened a sev 2 incident'),
        entry(today('13:31'), 'priya', 'note', 'Only stays of two nights or more.'),
      ],
    },
    {
      title: 'Confirmation emails arriving an hour late', service: 'email', severity: 3, lead: 'tom',
      status: 'investigating',
      startedAt: today('09:30'),
      timeline: [
        entry(today('09:48'), 'tom', 'opened', 'opened a sev 3 incident'),
        entry(today('10:05'), 'tom', 'investigating', 'started investigating'),
        entry(today('10:20'), 'tom', 'note', 'The queue is growing slowly. Nothing is lost.'),
      ],
    },
  ];
}

function resolvedIncidents(at) {
  return [
    resolved(at, {
      title: 'Guests can’t cancel bookings', service: 'bookings', severity: 2, lead: 'maya',
      daysAgo: 1, started: '15:20', opened: '15:24', investigating: '15:27', ended: '16:05',
      causeChange: 'cancel-window',
    }),
    resolved(at, {
      title: 'Sign-in loops on older phones', service: 'guest-accounts', severity: 2, lead: 'liam',
      daysAgo: 5, started: '09:55', opened: '10:02', investigating: '10:08', ended: '11:20',
      causeChange: 'strict-cookies',
    }),
    resolved(at, {
      title: 'Hotel photos load slowly', service: 'hotel-directory', severity: 3, lead: 'sofia',
      daysAgo: 6, started: '10:10', opened: '10:31', investigating: '10:40', ended: '13:40',
      causeNote: 'The image host had an outage.',
    }),
    resolved(at, {
      title: 'Discount codes rejected', service: 'room-rates', severity: 2, lead: 'priya',
      daysAgo: 8, started: '11:08', opened: '11:11', investigating: '11:15', ended: '11:50',
      causeChange: 'round-prices',
    }),
    // The top suspect was not the cause here. The second one was.
    resolved(at, {
      title: 'Reminder emails sent twice', service: 'email', severity: 3, lead: 'tom',
      daysAgo: 12, started: '16:20', opened: '16:32', investigating: '16:35', ended: '17:40',
      causeChange: 'email-retries',
    }),
    resolved(at, {
      title: 'Booking form stuck on guest details', service: 'bookings', severity: 1, lead: 'maya',
      daysAgo: 14, started: '08:56', opened: '08:59', investigating: '09:01', ended: '09:30',
      causeChange: 'phone-check',
    }),
    resolved(at, {
      title: 'No results for some cities', service: 'room-search', severity: 1, lead: 'daniel',
      daysAgo: 16, started: '13:02', opened: '13:05', investigating: '13:06', ended: '13:40',
      causeChange: 'city-names',
    }),
    resolved(at, {
      title: 'Full hotels shown as free', service: 'availability', severity: 2, lead: 'priya',
      daysAgo: 19, started: '14:40', opened: '14:52', investigating: '14:55', ended: '16:10',
      causeChange: 'nightly-counts',
    }),
    resolved(at, {
      title: 'Hotel map pins in the wrong place', service: 'website', severity: 3, lead: 'maya',
      daysAgo: 22, started: '12:00', opened: '12:15', investigating: '12:20', ended: '14:14',
      causeNote: 'The map provider changed its format.',
    }),
    resolved(at, {
      title: 'App closes when opening a booking', service: 'mobile-app', severity: 2, lead: 'daniel',
      daysAgo: 24, started: '09:30', opened: '09:36', investigating: '09:40', ended: '10:45',
      causeChange: 'offline-trips',
    }),
    // Here too, the cause was the second suspect.
    resolved(at, {
      title: 'New reviews not showing', service: 'reviews', severity: 3, lead: 'liam',
      daysAgo: 26, started: '15:10', opened: '15:30', investigating: '15:41', ended: '17:40',
      causeChange: 'sign-in-limit',
    }),
    // Caused by a change from three days earlier, too old to be ranked.
    resolved(at, {
      title: 'Booking button does nothing', service: 'bookings', severity: 1, lead: 'maya',
      daysAgo: 28, started: '19:33', opened: '19:35', investigating: '19:36', ended: '20:01',
      causeChange: 'old-fields',
    }),
  ];
}

// Fills in the parts that every resolved incident has in common.
function resolved(at, { daysAgo, started, opened, investigating, ended, ...incident }) {
  const { severity, lead } = incident;
  const startedAt = at(daysAgo, started);
  const resolvedAt = at(daysAgo, ended);
  return {
    ...incident,
    status: 'resolved',
    startedAt,
    resolvedAt,
    timeline: [
      entry(at(daysAgo, opened), lead, 'opened', `opened a sev ${severity} incident`),
      entry(at(daysAgo, investigating), lead, 'investigating', 'started investigating'),
      entry(resolvedAt, lead, 'resolved', `resolved it in ${duration((resolvedAt - startedAt) / MINUTE)}`),
    ],
  };
}

function entry(at, by, kind, text) {
  return { at, by, kind, text };
}
