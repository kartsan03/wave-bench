// Runs the vendored SDK against a small stand-in for the PICO OS shell. Only the
// shell and the DOM are fakes. Node 22.15 or newer provides registerHooks.
import { registerHooks } from 'node:module';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';

const repo = new URL('../', import.meta.url);
const text = path => readFile(new URL(path, repo), 'utf8');
const html = await text('index.html');
const { imports } = JSON.parse(html.match(/<script type="importmap">([^]*?)<\/script>/)[1]);
registerHooks({
  resolve(specifier, context, next) {
    if (!imports[specifier]) return next(specifier, context);
    return { shortCircuit: true, url: new URL(imports[specifier], repo).href };
  }
});

const DESKTOP = 'Mozilla/5.0 (X11; Linux x86_64) Chrome/138.0.0.0 Safari/537.36';
const PICO = 'Mozilla/5.0 (Linux; Android 14) Chrome/138.0.0.0 PicoWebApp/0.4.90 WebSpatial/2.0.0';

class Element {
  constructor(tag, box = {}) { Object.assign(this, { tag, children: [], style: {}, className: '' }, box); }
  get classList() {
    const names = () => new Set(this.className.split(' ').filter(Boolean));
    const save = set => { this.className = [...set].join(' '); };
    return {
      add: name => save(names().add(name)),
      remove: name => { const set = names(); set.delete(name); save(set); },
      contains: name => names().has(name)
    };
  }
  cloneNode() { return new Element(this.tag, { ...this, children: [], style: {}, parent: null }); }
  append(node) { node.detach(); node.parent = this; this.children.push(node); }
  detach() {
    this.parent?.children.splice(this.parent.children.indexOf(this), 1);
    this.parent = null;
  }
  replaceWith(node) {
    node.detach();
    node.parent = this.parent;
    this.parent.children[this.parent.children.indexOf(this)] = node;
    this.parent = null;
  }
}
class Page extends EventTarget {
  constructor() {
    super();
    Object.assign(this, { documentElement: new Element('html'), head: new Element('head'),
      body: new Element('body'), readyState: 'complete', styleSheets: [], baseURI: 'https://bench.test/' });
  }
  createElement(tag) { return new Element(tag); }
  querySelector() { return null; }
  querySelectorAll() { return this.body.children.filter(node => node.spatial); }
}

const css = {
  getPropertyValue: name => ({ '--xr-back': ' 56px', '--xr-background-material': ' translucent', opacity: '1' })[name] ?? '',
  transform: 'matrix(1, 0, 0, 1, 0, 0)'
};
for (const corner of ['TopLeft', 'TopRight', 'BottomLeft', 'BottomRight']) css[`border${corner}Radius`] = '26px';
const rule = cssText => ({ cssText });
const media = (mediaText, ...cssRules) => ({ media: { mediaText }, cssRules });

Object.assign(globalThis, {
  window: globalThis,
  location: new URL('https://bench.test/'),
  isSecureContext: true,
  MutationObserver: class { observe() {} },
  DOMMatrix: class { toFloat64Array() { return new Float64Array(16); } },
  getComputedStyle: () => css,
  matchMedia: query => ({ matches: query === 'wide' })
});
const { Spatial, resetRuntimeCacheForTests } = await import('@webspatial/core-sdk');
const { webSpatialBridge } = await import('../src/xr/webSpatialBridge.js');

function boot(userAgent, { refuse, hold } = {}) {
  const page = new Page(), target = new EventTarget();
  const shell = { calls: [], windows: [], replies: [], refuse };
  const named = name => shell.calls.filter(call => call.name === name);
  Object.defineProperty(globalThis, 'navigator', { value: { userAgent }, configurable: true });
  Object.assign(globalThis, {
    document: page,
    addEventListener: target.addEventListener.bind(target),
    webSpatial: { genToken: () => 'token' },
    webspatialBridge: {
      postMessage(request, name, body) {
        shell.calls.push({ name, ...JSON.parse(body || '{}') });
        return JSON.stringify(name === shell.refuse
          ? { success: false, data: { code: 'E', message: 'refused' } } : { success: true, data: {} });
      }
    }
  });
  shell.open = url => {
    const view = Object.assign(new EventTarget(), { document: new Page() });
    const id = new URL(url).searchParams.get('rid');
    const spatialId = 'panel-' + shell.windows.push({ url, view });
    const reply = () => window.__SpatialWebEvent({ id, data: { spatialId } });
    if (hold) shell.replies.push(reply);
    else queueMicrotask(reply);
    return view;
  };
  resetRuntimeCacheForTests();
  page.styleSheets = [{ cssRules: [rule('main{}'), media('wide', rule('.wide{}')), media('narrow', rule('.narrow{}'))] }];
  const deck = new Element('main', { id: 'deck', spatial: true, offsetLeft: 80, offsetTop: 700, offsetWidth: 1120, offsetHeight: 112 });
  const plaque = new Element('div', { id: 'status', spatial: true, offsetLeft: 495, offsetTop: 24, offsetWidth: 290, offsetHeight: 78 });
  page.body.append(plaque);
  page.body.append(deck);
  const modes = [], views = [];
  const bridge = webSpatialBridge(new Spatial(), { onPanel: view => views.push(view), onChange: mode => modes.push(mode) });
  return { bridge, page, target, shell, named, deck, plaque, modes, views };
}

// The scene hook wraps window.open once, so one opener serves every test.
let current;
globalThis.open = url => current.shell.open(url);
const run = (...args) => (current = boot(...args));

test('The import map serves the SDK version that package.json declares', async () => {
  const { dependencies } = JSON.parse(await text('package.json'));
  run(PICO); // The hooks module installs itself on import, only in this runtime.
  assert.equal(new Spatial().getClientVersion(), dependencies['@webspatial/core-sdk']);
  for (const [name, path] of Object.entries(imports)) {
    if (!path.endsWith('/')) await assert.doesNotReject(import(name), name);
  }
  assert.match(html, /<div id="status"[^>]* enable-xr>/);
  assert.match(html, /<main [^>]*enable-xr>/);
});

test('A desktop browser keeps the flat page without opening panels or logging errors', async t => {
  const error = t.mock.method(console, 'error', () => {});
  const { bridge, page, shell, deck, plaque, modes } = run(DESKTOP);
  assert.equal(await bridge.start(), false);
  bridge.suspend(true);
  bridge.suspend(false);
  bridge.stop();
  assert.deepEqual(bridge.snapshot(), { mode: 'flat', runtime: null, shell: null, panels: 0 });
  assert.deepEqual([page.body.children, shell.calls, shell.windows, modes], [[plaque, deck], [], [], []]);
  assert.equal(error.mock.callCount(), 0);
});

test('A PICO OS web app lifts the deck and the status plaque into spatial panels', async () => {
  const { bridge, page, shell, named, deck, plaque, modes, views } = run(PICO);
  assert.equal(await bridge.start(), true);
  assert.deepEqual(bridge.snapshot(), { mode: 'webspatial', runtime: 'picoos', shell: '0.4.90', panels: 2 });
  assert.deepEqual(modes, ['starting', 'webspatial']);
  assert.ok(shell.windows.every(({ url }) => url.startsWith('https://bench.test/token/?command=createSpatialized2DElement&rid=')));

  // The live nodes moved. Hidden stand-ins keep their place in the page.
  const [first, second] = shell.windows.map(({ view }) => view.document);
  assert.deepEqual([first.body.children, second.body.children], [[plaque], [deck]]);
  assert.deepEqual(page.body.children.map(node => [node.id, node.style.visibility]), [['status', 'hidden'], ['deck', 'hidden']]);
  assert.ok(page.documentElement.classList.contains('is-spatial'));
  assert.ok(second.documentElement.classList.contains('is-panel'));
  assert.match(second.head.children.at(-1).textContent, /main\{\}\s+\.wide\{\}/);
  assert.doesNotMatch(second.head.children.at(-1).textContent, /narrow/);
  assert.deepEqual(views, shell.windows.map(({ view }) => view));

  const frame = named('UpdateSpatialized2DElementProperties').find(call => call.width === 1120);
  assert.deepEqual([frame.clientX, frame.clientY, frame.height, frame.backOffset, frame.material, frame.visible],
    [80, 700, 112, 56, 'translucent', true]);
  assert.equal(frame.cornerRadius.topLeading, 26);
  assert.equal(named('UpdateSpatializedElementTransform').length, 2);
  assert.deepEqual(named('AddSpatializedElementToSpatialScene').map(call => call.spatializedElementId), ['panel-1', 'panel-2']);
});

test('Resizing updates the panels, leaving the page releases them', async () => {
  const { bridge, page, target, named, deck, plaque } = run(PICO);
  await bridge.start();
  page.body.children[1].offsetTop = 560;
  target.dispatchEvent(new Event('resize'));
  await new Promise(setImmediate);
  assert.equal(named('UpdateSpatialized2DElementProperties').at(-1).clientY, 560);
  target.dispatchEvent(new Event('pagehide'));
  await new Promise(setImmediate);
  assert.deepEqual(page.body.children, [plaque, deck]);
  assert.ok(!page.documentElement.classList.contains('is-spatial'));
  assert.deepEqual(named('Destroy').map(call => call.id), ['panel-1', 'panel-2']);
  assert.equal(bridge.snapshot().mode, 'flat');
});

test('A refused command returns the controls to the page', async () => {
  const { bridge, page, named, deck, plaque, modes } = run(PICO, { refuse: 'AddSpatializedElementToSpatialScene' });
  assert.equal(await bridge.start(), false);
  assert.deepEqual(page.body.children, [plaque, deck]);
  assert.deepEqual(modes, ['starting', 'flat']);
  assert.equal(named('Destroy').length, 2);
});

test('Stopping during startup releases panels that arrive late', async () => {
  const { bridge, page, shell, named, deck, plaque } = run(PICO, { hold: true });
  const started = bridge.start();
  while (shell.replies.length < 2) await new Promise(setImmediate);
  bridge.stop();
  shell.replies.forEach(reply => reply());
  assert.equal(await started, false);
  assert.deepEqual(page.body.children, [plaque, deck]);
  assert.equal(named('Destroy').length, 2);
  assert.equal(bridge.snapshot().mode, 'flat');
});

test('If the shell refuses to show panels after XR, the page gets its controls back', async () => {
  const { bridge, shell, page, plaque, deck, named } = run(PICO);
  assert.equal(await bridge.start(), true);
  bridge.suspend(true);
  await new Promise(setImmediate);
  assert.equal(bridge.snapshot().mode, 'suspended');

  shell.refuse = 'UpdateSpatialized2DElementProperties';
  bridge.suspend(false);
  await new Promise(setImmediate);

  assert.equal(bridge.snapshot().mode, 'flat');
  assert.equal(page.body.children[0], plaque);
  assert.equal(page.body.children[1], deck);
  assert.deepEqual(named('Destroy').map(call => call.id), ['panel-1', 'panel-2']);
});

test('A failed visibility update from an old session leaves new panels alone', async () => {
  const { bridge, shell, named } = run(PICO);
  assert.equal(await bridge.start(), true);
  shell.refuse = 'UpdateSpatialized2DElementProperties';
  bridge.suspend(true);
  bridge.stop();
  shell.refuse = undefined;
  bridge.suspend(false);

  assert.equal(await bridge.start(), true);
  await new Promise(setImmediate);
  assert.equal(bridge.snapshot().mode, 'webspatial');
  assert.equal(named('Destroy').length, 2);
});

test('An immersive session hides the panels and brings them back on exit', async () => {
  const T = await import('three');
  const { xrRig } = await import('../src/xr/xrRig.js');
  const { bridge, named } = run(PICO);
  await bridge.start();
  const manager = Object.assign(new T.EventDispatcher(), {
    getController: () => new T.Group(), setReferenceSpaceType() {}, setSession: async () => {}
  });
  const session = { end: async () => manager.dispatchEvent({ type: 'sessionend' }) };
  let available = true;
  navigator.xr = {
    isSessionSupported: async () => true,
    requestSession: async () => { if (available) return session; throw new DOMException('No', 'NotSupportedError'); }
  };
  const bench = { scene: new T.Scene(), world: new T.Group(), room: new T.Group() };
  const messages = [];
  const rig = xrRig({ xr: manager }, bench, {}, () => {}, note => messages.push(note), bridge);
  const visible = () => named('UpdateSpatialized2DElementProperties').slice(-2).map(call => call.visible);
  await rig.enter();
  assert.deepEqual([bridge.snapshot().mode, ...visible()], ['suspended', false, false]);
  await rig.exit();
  assert.deepEqual([bridge.snapshot().mode, ...visible()], ['webspatial', true, true]);
  available = false;
  await rig.enter();
  assert.deepEqual(messages, ['XR unavailable. Spatial window controls are active.']);
  assert.equal(bridge.snapshot().mode, 'webspatial');
});
