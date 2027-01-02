const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');

function openRoom(name, storage = new Map()) {
  const window = { innerHeight: 800, addEventListener() {} };
  const status = {};
  const area = {
    clientLeft: 8, clientTop: 8, clientWidth: 600, clientHeight: 400,
    getBoundingClientRect: () => ({ left: 100, top: 120, width: 616, height: 416 }),
  };
  const toy = { addEventListener() {}, dataset: {}, style: {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 12, height: 12 }) };
  const elements = { 'room-status': status, 'daisy-park': area, 'pakku-sandbox': area };
  const context = vm.createContext({
    window, isAppAuthenticated: () => false,
    document: { getElementById: id => elements[id] || toy },
    appStorage: { getJson: (key, fallback) => storage.get(key) ?? fallback, setJson: (key, state) => storage.set(key, state) },
  });
  for (const script of [name === 'house' ? 'pakku-sandbox' : 'daisy-park', 'pixel-companions']) {
    vm.runInContext(readFileSync('assets/js/' + script + '.js', 'utf8'), context);
  }
  function createPet(key) {
    const catDrag = { dragged: true, render() {}, save() {}, setPosition(x, bottom) { this.x = x; this.bottom = bottom; } };
    const cat = {
      offsetWidth: 80, offsetHeight: 80, setAttribute() {}, style: { setProperty() {} },
      classList: { add() {}, remove() {} }, dataset: {},
      getBoundingClientRect: () => ({ left: catDrag.x, top: 720 - catDrag.bottom, width: 80, height: 80 }),
    };
    const pet = { cat, catDrag, reducedMotion: { matches: false }, direction: 1 };
    pet.sandbox = window.attachPetRoom(pet, key);
    return { cat, drop(x) { catDrag.setPosition(x, 320); return window.dropPet(pet); } };
  }
  return { pakku: createPet('ily:pakkuSandbox'), daisy: createPet('ily:daisyPark'), status };
}

for (const name of ['house', 'park']) {
  test('either pet can stay in the ' + name + ' alone or together', () => {
    const storage = new Map();
    const { pakku, daisy, status } = openRoom(name, storage);
    assert.equal(status.textContent, 'pakku and daisy are out exploring');
    pakku.drop(140);
    assert.equal(status.textContent, 'pakku is in the ' + name);
    daisy.drop(430);
    assert.equal(status.textContent, 'pakku and daisy are in the ' + name);
    assert.equal(openRoom(name, storage).status.textContent, status.textContent);
    const elsewhere = openRoom(name === 'house' ? 'park' : 'house', storage);
    assert(elsewhere.pakku.cat.hidden && elsewhere.daisy.cat.hidden);
    pakku.drop(10);
    assert.equal(status.textContent, 'daisy is in the ' + name);
    daisy.drop(10);
    assert.equal(status.textContent, 'pakku and daisy are out exploring');
  });
}
test('older saved locations still resolve to the original house and park', () => {
  const storage = new Map([['ily:pakkuSandbox', { inside: true }], ['ily:daisyPark', { inside: true }]]);
  assert.equal(openRoom('house', storage).status.textContent, 'pakku is in the house');
  assert.equal(openRoom('park', storage).status.textContent, 'daisy is in the park');
});
