const assert = require('node:assert/strict');
const test = require('node:test');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const model = require('../assets/js/settings-model.js');

test('dark mode applies immediately and persists in local storage', () => {
  const stored = new Map();
  const sessionStored = new Map();
  const events = [];
  const window = { dispatchEvent: event => events.push(event) };
  const context = vm.createContext({
    window, console,
    document: { documentElement: { dataset: {} } },
    localStorage: {
      getItem: key => stored.get(key) ?? null,
      setItem: (key, value) => stored.set(key, value),
    },
    sessionStorage: { getItem: key => sessionStored.get(key) ?? null },
    CustomEvent: class { constructor(type, options) { this.type = type; this.detail = options.detail; } },
  });
  vm.runInContext(readFileSync('assets/js/session-appearance.js', 'utf8'), context);
  assert.equal(window.SessionAppearance.current, 'light');
  window.SessionAppearance.set('dark');
  assert.equal(context.document.documentElement.dataset.appearance, 'dark');
  assert.equal(stored.get('ily:appearance'), 'dark');
  assert.equal(events.at(-1).type, 'session-appearance-change');

  context.document.documentElement.dataset.appearance = '';
  vm.runInContext(readFileSync('assets/js/session-appearance.js', 'utf8'), context);
  assert.equal(window.SessionAppearance.current, 'dark');

  stored.clear();
  sessionStored.set('ily:sessionAppearance', 'dark');
  context.document.documentElement.dataset.appearance = '';
  vm.runInContext(readFileSync('assets/js/session-appearance.js', 'utf8'), context);
  assert.equal(window.SessionAppearance.current, 'dark');
  assert.equal(stored.get('ily:appearance'), 'dark');
});

test('settings validate hex colours and keep supported house selections', () => {
  assert.equal(model.normalizeHex('  abc123 '), '#ABC123');
  assert.equal(model.normalizeHex('#aBcDeF'), '#ABCDEF');
  for (const value of ['', '#abc', '#GGGGGG', 'red', null, 12]) assert.equal(model.normalizeHex(value), null);
  assert.deepEqual(model.normalize({ colors: { khali: 'abc123', lewis: 'bad' }, house: '__proto__' }), {
    colors: { khali: '#ABC123', lewis: '#63977B', base: '#719783' }, house: 'christmas-tree',
  });
  assert.equal(model.normalize({ house: 'temple' }).house, 'temple');
});

test('settings save only changed fields to preserve unrelated edits from other devices', () => {
  const previous = model.normalize(null);
  const next = model.normalize({ colors: { khali: '#123456' }, house: 'temple' });
  assert.deepEqual(model.changes(previous, next), { 'colors/khali': '#123456', house: 'temple' });
  assert.deepEqual(model.changes(previous, previous), {});
});

test('shared settings only write on explicit apply, propagate subscriptions, and surface failed writes', async () => {
  let subscription;
  let failWrite = false;
  const writes = [];
  const styles = new Map();
  const events = [];
  const reference = {
    on: (event, handler) => { subscription = handler; },
    update: async updates => {
      if (failWrite) throw new Error('permission denied');
      writes.push(updates);
    },
  };
  let appearanceHandler;
  const window = {
    dispatchEvent: event => events.push(event),
    addEventListener: (type, handler) => { if (type === 'session-appearance-change') appearanceHandler = handler; },
  };
  const context = vm.createContext({
    window, SettingsModel: model, console,
    getComputedStyle: () => ({ getPropertyValue: property => property === "--yellow" ? "#EDB878" : "#EF948F" }),
    isAppAuthenticated: () => true,
    initializeFirebaseDatabase: () => ({ ref: path => { assert.equal(path, 'settings'); return reference; } }),
    document: {
      documentElement: { dataset: {}, style: { setProperty: (key, value) => styles.set(key, value), removeProperty: key => styles.delete(key) } },
      getElementById: () => null,
    },
    CustomEvent: class { constructor(type, options) { this.type = type; this.detail = options.detail; } },
  });
  vm.runInContext(readFileSync('assets/js/shared-settings.js', 'utf8'), context);
  subscription({ val: () => null });
  await window.appSettings.ready;
  assert.deepEqual(writes, []);
  assert.deepEqual(window.appSettings.current, model.MEADOW);
  assert.equal(styles.get('--yellow'), model.MEADOW.colors.khali);
  subscription({ val: () => ({ activeTheme: 'christmas' }) });
  assert.equal(styles.get('--site-bg-bottom'), '#e4eae0');
  subscription({ val: () => ({ activeTheme: 'christmas', colors: { khali: '#112233', lewis: '#AABBCC' }, house: 'cat-house' }) });
  assert.equal(window.appSettings.current.house, 'cat-house');
  assert.equal(styles.get('--yellow'), '#112233');
  assert.equal(styles.get('--lewis-rgb'), '170, 187, 204');
  assert.equal(events.at(-1).type, 'app-settings-change');
  assert.deepEqual(writes, []);
  context.document.documentElement.dataset.appearance = 'dark';
  appearanceHandler();
  assert.notEqual(styles.get('--yellow'), '#112233');
  await window.appSettings.apply({ house: 'temple' });
  assert.deepEqual(writes, [{ house: 'temple' }]);
  failWrite = true;
  await assert.rejects(window.appSettings.apply({ house: 'koala-tree' }), /permission denied/);
});

test('base colour changes preserve personal accents and other settings', () => {
 const previous = model.normalize(null);
 const next = model.normalize({ colors: { base: '#336699' } });
 assert.deepEqual(model.changes(previous, next), { 'colors/base': '#336699' });
 assert.equal(model.normalize({colors:{base:'invalid'}}).colors.base, '#719783');
});

test('winter starts separately from the existing christmas colours and portal', () => {
  const stored = { activeTheme: 'winter', colors: { base: '#427C78', khali: '#C75678' }, house: 'temple' };
  const previous = model.presets(stored);
  assert.equal(previous.season, 'winter');
  assert.deepEqual(previous.christmas, model.normalize(stored));
  assert.deepEqual(previous.winter, model.WINTER);
  const draft = model.presets(stored);
  draft.winter.colors.base = '#ACEAFF';
  draft.winter.house = 'cat-house';
  assert.deepEqual(model.presetChanges(previous, draft), {
    'winter/colors/base': '#ACEAFF', 'winter/house': 'cat-house',
  });
  draft.season = 'christmas';
  assert.deepEqual(model.presetChanges(previous, draft), { activeTheme: 'christmas' });
});

test('switching back restores winter customizations and leaves christmas intact', () => {
  const stored = { activeTheme: 'christmas', winter: { colors: { lewis: '#4488FF' }, house: 'cat-house' } };
  const previous = model.presets(stored);
  const draft = model.presets(stored);
  assert.deepEqual(model.presetChanges(previous, draft), {});
  draft.christmas.colors.base = '#456654';
  assert.deepEqual(model.presetChanges(previous, draft), { 'colors/base': '#456654' });
  draft.season = 'winter';
  const updates = model.presetChanges(previous, draft);
  assert.deepEqual(updates, { activeTheme: 'winter' });
  const restored = model.presets({ ...stored, ...updates });
  assert.equal(restored.winter.colors.lewis, '#4488FF');
  assert.equal(restored.winter.house, 'cat-house');
  assert.deepEqual(restored.christmas, model.DEFAULTS);
});

test('winter and saved palace selections use the igloo without changing other houses', () => {
  assert.equal(model.presets(null).winter.house, 'igloo');
  const saved = { house: 'christmas-tree', winter: { house: 'ice-palace' } };
  const themes = model.presets(saved);
  assert.equal(themes.winter.house, 'igloo');
  assert.equal(themes.christmas.house, 'christmas-tree');
  assert.equal(model.normalize({ house: 'ice-palace' }).house, 'igloo');
  assert.equal(model.presets({ winter: { house: 'temple' } }).winter.house, 'temple');
  assert.deepEqual(model.presetChanges(themes, model.presets(saved)), {});
});

test('meadow replaces the old winter default without modifying either saved theme', () => {
  const stored = { season: 'winter', winter: { house: 'igloo' }, colors: { base: '#123456' } };
  const previous = model.presets(stored);
  assert.equal(previous.season, 'meadow');
  assert.equal(previous.meadow.house, 'bonfire');
  const draft = model.presets(stored);
  draft.meadow.colors.base = '#98CD67';
  draft.meadow.house = 'temple';
  assert.deepEqual(model.presetChanges(previous, draft), {
    'meadow/colors/base': '#98CD67', 'meadow/house': 'temple',
  });
  const restored = model.presets({ ...stored, activeTheme: 'winter', meadow: draft.meadow });
  assert.equal(restored.winter.house, 'igloo');
  assert.equal(restored.christmas.colors.base, '#123456');
  assert.deepEqual(model.presetChanges(restored, draft), { activeTheme: 'meadow' });
});

test('january uses the birthday lamb without touching the usual house or colours', () => {
  const saved = { activeTheme: 'meadow', meadow: { house: 'bonfire', colors: { base: '#ABCC88' } } };
  const january = model.presets(saved, '2027');
  assert.equal(january.season, 'party');
  assert.equal(january.party.house, 'birthday-lamb');
  assert.deepEqual(model.presetChanges(january, model.presets(saved, '2027')), {});
  const draft = model.presets(saved, '2027');
  draft.party.colors.base = '#CC8888';
  assert.deepEqual(model.presetChanges(january, draft), { 'party/colors/base': '#CC8888' });
  draft.season = 'winter';
  const updates = model.presetChanges(january, draft);
  assert.deepEqual(updates, { januaryChoice: { year: '2027', theme: 'winter' } });
  const changed = { ...saved, ...updates };
  assert.equal(model.presets(changed, '2027').season, 'winter');
  assert.equal(model.presets(changed, '2028').season, 'party');
  const february = model.presets(changed);
  assert.equal(february.season, 'meadow');
  assert.equal(february.meadow.house, 'bonfire');
  assert.equal(february.meadow.colors.base, '#ABCC88');
});

test('the birthday month follows toronto midnight and keeps pakku’s day separate', () => {
  let now = '2027-01-01T04:59:59Z';
  let tick;
  const stored = new Map([['ily:activeTheme', 'winter']]);
  const dataset = {};
  const window = { dispatchEvent() {} };
  const context = vm.createContext({
    window, Event,
    Date: class extends Date { constructor() { super(now); } },
    document: { documentElement: { dataset }, querySelector() {}, addEventListener() {} },
    localStorage: { getItem: key => stored.get(key) ?? null, setItem: (key, value) => stored.set(key, value) },
    setInterval(callback) { tick = callback; },
  });
  vm.runInContext(readFileSync('assets/js/seasonal-theme.js', 'utf8'), context);
  assert.equal(dataset.season, 'winter');
  now = '2027-01-01T05:00:00Z';
  tick();
  assert.equal(dataset.season, 'party');
  assert.equal(window.januaryYear, '2027');
  window.setSiteSeason('party');
  assert.equal(stored.get('ily:activeTheme'), 'winter');
  now = '2027-02-01T04:59:59Z';
  tick();
  assert.equal(dataset.season, 'party');
  now = '2027-02-01T05:00:00Z';
  tick();
  assert.equal(window.januaryYear, null);
  assert.equal(dataset.season, 'winter');
  now = '2027-11-30T12:00:00Z';
  tick();
  assert.equal(dataset.season, 'birthday');
});

test('the edition flag follows its configured window without saving over anything', () => {
  let now = '2027-01-14T04:59:59Z';
  let tick;
  const stored = new Map();
  const dataset = {};
  const events = [];
  const window = { dispatchEvent: event => events.push([event.type, dataset.edition]) };
  const context = vm.createContext({
    window, Event,
    Date: class extends Date { constructor() { super(now); } },
    document: { documentElement: { dataset }, querySelector() {}, addEventListener() {} },
    localStorage: { getItem: key => stored.get(key) ?? null, setItem: (key, value) => stored.set(key, value) },
    setInterval(callback) { tick = callback; },
  });
  vm.runInContext(readFileSync('assets/js/seasonal-theme.js', 'utf8'), context);
  const at = time => { now = time; tick(); return [dataset.season, dataset.edition]; };
  assert.deepEqual([dataset.season, dataset.edition], ['party', undefined]);
  assert.deepEqual(at('2027-01-14T05:00:00Z'), ['party', 'blue']);
  assert.deepEqual(events.at(-1), ['january-change', 'blue']);
  assert.equal(stored.size, 0);
  window.setSiteSeason('winter');
  assert.deepEqual([dataset.season, dataset.edition], ['party', 'blue']);
  assert.deepEqual(at('2027-01-15T05:00:00Z'), ['winter', undefined]);
  window.setSiteSeason('party');
  assert.deepEqual(at('2027-01-18T04:59:59Z'), ['party', 'blue']);
  assert.deepEqual(at('2027-01-18T05:00:00Z'), ['party', undefined]);
  assert.deepEqual(events.at(-1), ['january-change', undefined]);
  assert.deepEqual(at('2027-02-01T05:00:00Z'), ['meadow', undefined]);
});

test('editions change the live palette and house but not the saved presets', () => {
  let subscription;
  const styles = new Map();
  const window = { januaryYear: '2027', dispatchEvent() {}, addEventListener() {} };
  const context = vm.createContext({
    window, SettingsModel: model, console,
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    isAppAuthenticated: () => true,
    initializeFirebaseDatabase: () => ({ ref: () => ({ on: (event, handler) => { subscription = handler; } }) }),
    document: {
      documentElement: { dataset: { edition: 'blue' }, style: { setProperty: (key, value) => styles.set(key, value), removeProperty: key => styles.delete(key) } },
      getElementById: () => null,
    },
    CustomEvent: class {},
  });
  vm.runInContext(readFileSync('assets/js/shared-settings.js', 'utf8'), context);
  subscription({ val: () => ({ party: { house: 'temple', colors: { khali: '#112233' } } }) });
  assert.deepEqual(window.appSettings.current, model.BLUE);
  assert.equal(styles.get('--yellow'), model.BLUE.colors.khali);
  assert.equal(window.appSettings.presets.party.house, 'temple');
  assert.equal(window.appSettings.presets.party.colors.khali, '#112233');
});
