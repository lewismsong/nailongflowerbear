const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');

function classroom(storage = new Map()) {
  const room = { getBoundingClientRect: () => ({ left: 100, top: 100, width: 600, height: 420 }) };
  const status = { childNodes: [], replaceChildren() {}, append() {}, prepend() {} };
  const window = { innerHeight: 800, addEventListener() {} };
  const context = vm.createContext({
    window, isAppAuthenticated: () => false,
    document: { getElementById: id => id === 'classroom' ? room : status, createElement: () => ({}) },
    appStorage: { getJson: (key, fallback) => storage.get(key) ?? fallback, setJson: (key, value) => storage.set(key, value) },
  });
  for (const file of ['classroom', 'pixel-companions']) {
    vm.runInContext(readFileSync('assets/js/' + file + '.js', 'utf8'), context);
  }
  function pet(key) {
    const catDrag = { render() {}, setPosition(x, bottom) { this.x = x; this.bottom = bottom; } };
    const cat = {
      dataset: {}, style: { setProperty() {} }, getAttribute() {}, setAttribute() {}, offsetWidth: 80,
      getBoundingClientRect: () => ({ left: catDrag.x, top: 720 - catDrag.bottom, width: 80, height: 80 }),
    };
    const seat = window.attachPetRoom({ cat, catDrag }, key, null);
    return { cat, seat, drop(x, y) { catDrag.setPosition(x - 40, 760 - y); return seat.drop(); } };
  }
  return { pakku: pet('ily:pakkuSandbox'), daisy: pet('ily:daisyPark'), storage };
}

test('a classroom drop chooses a free chair and dragging out releases it', () => {
  const { pakku, daisy, storage } = classroom();
  assert.equal(pakku.seat.inside, false);
  assert.equal(daisy.seat.inside, false);
  assert.equal(pakku.drop(40, 40), false);
  assert.equal(storage.size, 0);
  pakku.drop(180, 400);
  daisy.drop(180, 400);
  assert.equal(pakku.seat.seat, 0);
  assert.equal(daisy.seat.seat, 1);
  assert.equal(pakku.cat.dataset.behavior, 'sitting');
  pakku.drop(640, 400);
  const restored = classroom(storage);
  assert.equal(restored.pakku.seat.seat, 2);
  assert.equal(restored.daisy.seat.seat, 1);
  restored.pakku.drop(120, 620);
  assert.equal(restored.pakku.seat.inside, false);
  assert.equal(classroom(storage).pakku.seat.inside, false);
  assert.equal(classroom(storage).daisy.seat.inside, true);
});

test('visiting the classroom leaves pets in their own rooms until dragged out', () => {
  const storage = new Map([['ily:pakkuSandbox', { inside: true }], ['ily:daisyPark', { inside: true }]]);
  const { pakku, daisy } = classroom(storage);
  for (const pet of [pakku, daisy]) {
    assert.equal(pet.cat.hidden, true);
    assert.equal(pet.seat, null);
  }
});

test('the apple classroom tab sits between pakku and daisy at the end', () => {
  const tabs = vm.runInNewContext(readFileSync('assets/js/navigation.js', 'utf8') + '\nbearTabs', {
    HTMLElement: class {}, customElements: { define() {} },
  });
  assert.equal(tabs.slice(-3).map(tab => tab.id).join(','), 'pakku,classroom,daisy');
  assert.equal(tabs.at(-2).icon, '🍎');
  assert.match(readFileSync(tabs.at(-2).href, 'utf8'), /bear-tab-nav current="classroom"/);
});
