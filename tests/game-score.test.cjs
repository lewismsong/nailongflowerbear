const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { readFileSync } = require('node:fs');
const score = vm.runInNewContext(readFileSync('assets/js/game-score.js', 'utf8') + ';GameScore');

test('all fifteen france days count for both players without a switch', () => {
  const days = {};
  for (let day = 13; day <= 27; day++) {
    days['2026-08-' + day] = day % 2 ? { k: 2, l: 1 } : { k: 1, l: 2 };
  }
  assert.deepEqual({ ...score.tally(days, '2026-08-28') }, { khali: 8, lewis: 7 });
  assert.doesNotMatch(readFileSync('index.html', 'utf8'), /count-france/);
  assert.doesNotMatch(readFileSync('assets/js/app.js', 'utf8'), /ily:countFrance/);
});

test('ties and unfinished days do not win and the original counts stay intact', () => {
  const days = {
    '2026-08-12': { k: 3, l: 1 },
    '2026-08-28': { k: 1, l: 7 },
    '2026-08-29': { k: 4, l: 4 },
    '2026-10-15': { k: 99, l: 0 },
    '2026-10-16': { k: 0, l: 99 },
  };
  const before = JSON.stringify(days);
  assert.deepEqual({ ...score.tally(days, '2026-10-15') }, { khali: 1, lewis: 1 });
  assert.equal(JSON.stringify(days), before);
});
