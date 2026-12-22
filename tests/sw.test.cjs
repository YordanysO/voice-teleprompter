const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('navigation revalidates the page and retains the latest copy offline', async () => {
  const handlers = {};
  const href = 'https://example.org/app/sw.js';
  const pages = new Map();
  let offline = false;
  vm.runInNewContext(fs.readFileSync(require.resolve('../sw.js'), 'utf8'), {
    URL, Response,
    self: {location: {href}, addEventListener: (type, fn) => handlers[type] = fn},
    caches: {
      open: async () => ({put: (key, response) => pages.set(key, response)}),
      match: async key => pages.get(key)?.clone()
    },
    fetch: async (req, options) => {
      if (offline) throw new TypeError('Offline');
      const fresh = ['no-cache', 'reload'].includes(options?.cache ?? req.cache);
      return new Response(fresh ? 'updated' : 'old', {headers: {'Content-Type':'text/html'}});
    }
  });
  async function navigate(path) {
    const request = {method:'GET', mode:'navigate', url:new URL(path, href).href};
    let result;
    handlers.fetch({request, respondWith: promise => result = promise});
    return (await result).text();
  }
  assert.equal(await navigate('./'), 'updated');
  offline = true;
  assert.equal(await navigate('./index.html?v=10'), 'updated');
});
