const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('no page exposes manual miss edits or a daily reset', () => {
  for (const file of fs.readdirSync('.').filter(name => name.endsWith('.html'))) {
    assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /all-time-adjustments|data-all-time-delta|refresh-btn/, file);
  }
  const app = fs.readFileSync('assets/js/app.js', 'utf8');
  assert.doesNotMatch(app, /refresh-btn|prompt\(|allTimeAdjustment|\.ref\(\)\.update/);
  assert.doesNotMatch(fs.readFileSync('assets/js/navigation.js', 'utf8'), /adjust all-time misses/);
});

test('only normal sends change the game and historical corrections apply once', async () => {
  const nodes = {}, writes = [], store = new Map();
  function node() {
    return {
      classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
      setAttribute() {}, removeAttribute() {}, append() {}, appendChild() {}, replaceChildren() {},
      addEventListener(event, handler) { this[event] = handler; }, style: {}, dataset: {},
    };
  }
  const now = Date.parse('2026-12-29T01:00:00+08:00');
  const history = {
    a: { from: 'lewis', at: now - 86400000 },
    b: { from: 'lewis', at: now - 86500000 },
    c: { from: 'khali', at: now - 86400000 },
    d: { from: 'khali', at: now - 86500000 },
    e: { from: 'khali', at: now - 60000 },
  };
  const ledger = { '2026-12-28': { lewis: -1 }, '2026-12-29': { khali: 500 }, allTime: 10, lewis: 20 };
  const mock = {
    ref(path) {
      return {
        on(event, fn) { if (path === '.info/serverTimeOffset') fn({ val: () => 0 }); },
        async once() {
          return { forEach: callback => Object.entries(path === 'misses' ? history : ledger)
            .forEach(([key, value]) => callback({ key, val: () => value })) };
        },
        async push(value) { writes.push([path, value.from, value.at]); },
      };
    },
  };
  const ctx = vm.createContext({
    document: { getElementById: id => nodes[id] ??= node(), createElement: node, createDocumentFragment: node, addEventListener() {} },
    window: { matchMedia: () => ({ matches: true }) }, setInterval() {}, console,
    Date: class extends Date { static now() { return now; } },
    currentAuthenticatedUser: () => 'lewis', initializeFirebaseDatabase: () => mock,
    appStorage: { get: (key, fallback) => store.get(key) ?? fallback, set: (key, value) => store.set(key, value) },
    firebase: { database: { ServerValue: { TIMESTAMP: 'server' } } },
  });
  for (const script of ['config', 'game-score', 'miss-history', 'app']) {
    vm.runInContext(fs.readFileSync('assets/js/' + script + '.js', 'utf8'), ctx);
  }
  assert.equal(nodes.beacon.disabled, true);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(nodes['yesterday-lewis-count'].textContent, 1);
  assert.equal(nodes['yesterday-khali-count'].textContent, 2);
  assert.equal(nodes['total-count'].textContent, 3);
  assert.equal(nodes.streak.textContent, '🏆 khali 1 – 0 lewis');
  assert.equal(writes.length, 0);
  await nodes.beacon.click();
  await nodes.beacon.click();
  assert.deepEqual(writes, [['misses', 'lewis', 'server']]);
});

test('editions still send one miss per cooldown', async () => {
  const nodes = {}, writes = [], store = new Map();
  let bursts = 0;
  function node() {
    return {
      classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
      setAttribute() {}, removeAttribute() {}, append() {}, appendChild() {}, replaceChildren() {},
      addEventListener(event, handler) { this[event] = handler; }, style: {}, dataset: {},
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 250, height: 250 }),
    };
  }
  const now = Date.parse('2027-01-14T12:00:00-05:00');
  const mock = { ref: path => ({
    on(event, fn) { if (path === '.info/serverTimeOffset') fn({ val: () => 0 }); },
    async once() { return { forEach() {} }; },
    async push(value) { writes.push(value.from); },
  }) };
  const ctx = vm.createContext({
    document: {
      documentElement: { dataset: { season: 'party', edition: 'blue' } },
      getElementById: id => nodes[id] ??= node(), createElement: node, createDocumentFragment: node, addEventListener() {},
    },
    window: { matchMedia: () => ({ matches: true }), launchBurst() { bursts++; } }, setInterval() {}, console,
    Date: class extends Date { static now() { return now; } },
    currentAuthenticatedUser: () => 'lewis', initializeFirebaseDatabase: () => mock,
    appStorage: { get: (key, fallback) => store.get(key) ?? fallback, set: (key, value) => store.set(key, value) },
    firebase: { database: { ServerValue: { TIMESTAMP: 'server' } } },
  });
  for (const script of ['config', 'game-score', 'miss-history', 'app']) {
    vm.runInContext(fs.readFileSync('assets/js/' + script + '.js', 'utf8'), ctx);
  }
  assert.equal(nodes.beacon.disabled, true);
  await new Promise(resolve => setImmediate(resolve));
  for (let tap = 0; tap < 3; tap++) await nodes.beacon.click();
  assert.equal(bursts, 3);
  assert.equal(nodes.beacon.disabled, false);
  assert.deepEqual(writes, ['lewis']);
});
