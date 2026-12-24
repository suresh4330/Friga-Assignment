// The sample hotel booking site: people, services and changes.
// All people are invented. Every date counts back from one reference date.
import { sampleIncidents } from './sampleIncidents.js';

export const SAMPLE_PASSWORD = 'sample-login';

// 14:20 today, or 14:20 yesterday if it isn't that late yet. So no sample date is ever in the future.
function referenceDate() {
  const reference = new Date();
  reference.setHours(14, 20, 0, 0);
  if (reference > Date.now()) reference.setDate(reference.getDate() - 1);
  return reference;
}

const people = [
  { id: 'nora', name: 'Nora Lindqvist', role: 'admin' },
  { id: 'maya', name: 'Maya Okafor', role: 'engineer' },
  { id: 'daniel', name: 'Daniel Reyes', role: 'engineer' },
  { id: 'priya', name: 'Priya Nair', role: 'engineer' },
  { id: 'tom', name: 'Tom Becker', role: 'engineer' },
  { id: 'sofia', name: 'Sofia Marino', role: 'engineer' },
  { id: 'liam', name: 'Liam Walsh', role: 'engineer' },
].map((person) => ({ ...person, email: `${person.id}@example.com`, password: SAMPLE_PASSWORD }));

const services = [
  { id: 'website', name: 'Website', description: 'The booking site', ownerIds: ['maya'], dependsOnIds: ['room-search', 'bookings', 'reviews'] },
  { id: 'mobile-app', name: 'Mobile App', description: 'Booking on phones', ownerIds: ['daniel'], dependsOnIds: ['room-search', 'bookings'] },
  { id: 'room-search', name: 'Room Search', description: 'Finds free rooms by city and date', ownerIds: ['daniel', 'sofia'], dependsOnIds: ['availability'] },
  { id: 'bookings', name: 'Bookings', description: 'Makes, changes and cancels bookings', ownerIds: ['maya'], dependsOnIds: ['room-rates', 'guest-accounts'] },
  { id: 'reviews', name: 'Reviews', description: 'Guest ratings and comments', ownerIds: ['liam'], dependsOnIds: ['guest-accounts'] },
  { id: 'availability', name: 'Availability', description: 'Which rooms are free on which nights', ownerIds: ['priya'], dependsOnIds: ['hotel-directory'] },
  { id: 'room-rates', name: 'Room Rates', description: 'Prices per night and offers', ownerIds: ['priya'], dependsOnIds: ['hotel-directory'] },
  { id: 'guest-accounts', name: 'Guest Accounts', description: 'Guest sign-in and profiles', ownerIds: ['liam'], dependsOnIds: ['email'] },
  { id: 'hotel-directory', name: 'Hotel Directory', description: 'Hotel names, photos and room types', ownerIds: ['sofia'], dependsOnIds: [] },
  { id: 'email', name: 'Email', description: 'Confirmations and reminders', ownerIds: ['tom'], dependsOnIds: [] },
];

function changes(at, hoursBeforeMainIncident) {
  return [
    // The three suspects of the main incident
    change('hide-sold-out', 'room-search', 'deploy', 'Hide sold-out hotels from results', 'daniel', at(0, '13:40'), 'passed', 40),
    change('refresh-counts', 'availability', 'config', 'Refresh room counts every 10 minutes', 'priya', at(0, '10:00'), 'passed', 5),
    change('new-index', 'room-search', 'deploy', 'Move search to the new index', 'sofia', hoursBeforeMainIncident(30), 'skipped', 500),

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

function change(id, serviceId, type, title, createdById, deployedAt, tests, linesChanged) {
  const url = `https://git.example.com/${serviceId}/changes/${id}`;
  return { id, serviceId, type, title, createdById, deployedAt, tests, linesChanged, url };
}

export function sampleDatabase() {
  const reference = referenceDate();

  // at(1, '08:00') is 08:00 on the day before the reference date.
  const at = (daysBefore, time) => {
    const [hours, minutes] = time.split(':');
    const date = new Date(reference);
    date.setDate(date.getDate() - daysBefore);
    date.setHours(hours, minutes);
    return date.toISOString();
  };
  const hoursBeforeMainIncident = (hours) => new Date(new Date(at(0, '14:00')) - hours * 60 * 60 * 1000).toISOString();

  return { users: people, services, changes: changes(at, hoursBeforeMainIncident), incidents: sampleIncidents(at) };
}

// Only an admin, like a real database right after the seed script. Shows the first-use steps.
export function emptyDatabase() {
  return { users: people.filter((person) => person.role === 'admin'), services: [], changes: [], incidents: [] };
}
