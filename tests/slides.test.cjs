const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('each slide cue fires once, only when enabled and crossed', () => {
  const html = fs.readFileSync(require.resolve('../index.html'), 'utf8');
  const code = html.match(/const RELAY =[\s\S]*?(?=\n\s*\/\/ Speech Recognition)/)[0];
  const urls = [], bodies = [];
  const el = {classList:{toggle() {}}};
  const context = vm.createContext({
    prefs: {slideCues:true, slideCode:'ABCDEFGHJK'}, $: () => el, setStatus() {}, AbortSignal,
    fetch: async (url, {body}) => { urls.push(url); bodies.push(body); return {ok:true, json: async () => ({receivers:1})}; }
  });
  const cross = vm.runInContext(code + `
    slideCues = [{index:1, offset:0, command:'next'}, {index:5, offset:20, command:'5'}, {index:9, offset:40, command:'back'}, {index:9, offset:46, command:'2'}];
    fireSlides`, context);
  const sent = (from, to) => { urls.length = 0; cross(from, to); return urls.length; };

  assert.equal(sent(0, 1), 1);
  assert.match(urls[0], /\/ABCDEFGHJK$/);
  assert.equal(sent(1, 4), 0);
  assert.equal(sent(4, 5), 1);
  assert.equal(sent(2, 6), 0, 'repeating a passage must not change slides again');
  context.prefs.slideCues = false;
  assert.equal(sent(6, 10), 0);
  context.prefs.slideCues = true;
  assert.equal(sent(0, 12), 1);
  assert.deepEqual(bodies, ['next', '5', 'back 2']);

  const parse = vm.runInContext('slideCommand', context);
  for (const [cue, command] of [['[SLIDE]','next'], ['[slide: verse]','next'], ['[SLIDE 5]','5'], ['[Slide #12: map]','12'], ['[BACK]','back'], ['[ITEM 3]','item3'], ['[Item 3, slide 5]','item3 5'], ['[ITEM 3 SLIDE 5]','item3 5']]) {
    assert.equal(parse(cue), command, cue);
  }
  for (const cue of ['[back to the pulpit]', '[slides]', '[item]', '[STOP]']) assert.ok(!parse(cue), cue);
});
