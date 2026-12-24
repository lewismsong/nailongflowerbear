const assert = require('node:assert/strict');
const test = require('node:test');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');

function setup() {
  const elements = {};
  const context = vm.createContext({
    window: {},
    document: {
      getElementById: id => elements[id] ??= { addEventListener(type, callback) { this[type] = callback; } },
      addEventListener() {},
    },
    setInterval(callback, delay) { assert.equal(delay, 60000); },
  });
  vm.runInContext(readFileSync('assets/js/canada-trip.js', 'utf8'), context);
  return { context, elements, trip: context.window.canadaTrip };
}

test('canada counts down to jan 13 in toronto without assuming a departure', () => {
  const { trip } = setup();
  const arrival = Date.parse('2027-01-13T05:00:00Z');
  assert.equal(trip.countdown(arrival - 86400000), '1d 0h 0m until canada 🇨🇦');
  assert.equal(trip.countdown(arrival - 1), '0d 0h 1m until canada 🇨🇦');
  assert.equal(trip.countdown(arrival), 'khali arrives today 🇨🇦');
  assert.equal(trip.countdown(arrival + 86400000), 'together in canada 🇨🇦');
  assert.equal(trip.day(0).label, 'wed, jan 13 · khali arrives');
  assert.equal(trip.day(19).label, 'mon, feb 1');
});

test('canada adds days on demand and keeps existing days on a remote update', async () => {
  const { context, elements } = setup();
  const days = [];
  let receive;
  let count = null;
  const ref = {
    child(name) { assert.equal(name, '_dayCount'); return this; },
    on(type, callback) { receive = value => callback({ val: () => value }); receive(count); },
    async transaction(update) { count = update(count); receive(count); },
  };
  Object.assign(context, {
    requireAuthenticatedUser() {},
    initializeFirebaseDatabase: () => ({ ref: () => ref }),
    initializeTripDates() {},
    initializeTripReservations() {},
    initializeTripItinerary(reference, initial) {
      days.push(...initial);
      return day => days.push(day);
    },
  });
  vm.runInContext(readFileSync('assets/js/toronto.js', 'utf8'), context);
  assert.equal(days.length, 1);
  await elements['add-day'].click();
  assert.equal(count, 2);
  receive(2);
  receive(3);
  assert.deepEqual(days.map(day => day.key), ['day-1', 'day-2', 'day-3']);
  assert.equal(days[2].label, 'fri, jan 15');
});
