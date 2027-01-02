// Lifts page elements marked `enable-xr` into native panels when the app runs in
// a WebSpatial runtime, such as an installed web app on PICO OS 6. Any other
// browser keeps the flat page and never downloads the runtime hooks.
import { getRuntime, supports } from '@webspatial/core-sdk';

const px = value => Number.parseFloat(value) || 0;

// A panel is a small window of its own, so its viewport would match the wrong
// media queries. Settle them against the page and copy the rules that apply.
function pageStyles() {
  const settle = rules => Array.from(rules, rule => {
    if (!rule.media) return rule.cssText;
    return matchMedia(rule.media.mediaText).matches ? settle(rule.cssRules) : '';
  }).join('\n');
  return Array.from(document.styleSheets, sheet => settle(sheet.cssRules)).join('\n');
}

export function webSpatialBridge(spatial, { onPanel, onChange }) {
  const root = document.documentElement;
  const panels = new Map();
  const released = new WeakSet();
  let mode = 'flat', run = 0, hidden = false;

  function setMode(next) {
    mode = next;
    onChange(mode);
  }

  function release(surface) {
    if (released.has(surface)) return;
    released.add(surface);
    surface.destroy().catch(() => {});
  }

  // Move the live node, listeners included. A hidden stand-in with the same id
  // holds its place, so page CSS still decides where the panel floats.
  function lift(node, surface) {
    const view = surface.windowProxy;
    const anchor = node.cloneNode(false);
    anchor.style.visibility = 'hidden';
    node.replaceWith(anchor);
    const style = view.document.createElement('style');
    view.document.head.append(style);
    view.document.documentElement.lang = root.lang;
    view.document.documentElement.className = 'is-spatial is-panel';
    view.document.body.append(node);
    panels.set(node, { anchor, style, surface });
    onPanel(view);
  }

  function place({ anchor, style, surface }, sheet) {
    style.textContent = sheet;
    const css = getComputedStyle(anchor);
    return [
      surface.updateProperties({
        clientX: anchor.offsetLeft, clientY: anchor.offsetTop,
        width: anchor.offsetWidth, height: anchor.offsetHeight, depth: 0,
        backOffset: px(css.getPropertyValue('--xr-back')),
        material: css.getPropertyValue('--xr-background-material').trim() || 'none',
        cornerRadius: {
          topLeading: px(css.borderTopLeftRadius), topTrailing: px(css.borderTopRightRadius),
          bottomLeading: px(css.borderBottomLeftRadius), bottomTrailing: px(css.borderBottomRightRadius)
        },
        rotationAnchor: { x: 0.5, y: 0.5, z: 0.5 },
        opacity: 1, zIndex: 0, visible: !hidden,
        scrollWithParent: false, scrollPageEnabled: true
      }),
      surface.updateTransform(new DOMMatrix(css.transform))
    ];
  }

  // SDK commands report refusal in their reply instead of throwing.
  async function settled(commands) {
    const replies = await Promise.all(commands);
    if (!replies.every(reply => reply.success)) throw new Error('Spatial panel command refused');
  }

  function layout() {
    const sheet = pageStyles();
    return settled(Array.from(panels.values(), panel => place(panel, sheet)).flat());
  }

  async function start() {
    if (mode !== 'flat' || !spatial.runInSpatialWeb() || !supports('-xr-back')) return false;
    const ticket = ++run;
    let surfaces = [];
    setMode('starting');
    try {
      await import('@webspatial/core-sdk/install-polyfills');
      const session = spatial.requestSession();
      const nodes = Array.from(document.querySelectorAll('[enable-xr]'));
      const created = await Promise.allSettled(nodes.map(() => session.createSpatialized2DElement()));
      surfaces = created.filter(item => item.status === 'fulfilled').map(item => item.value);
      if (ticket !== run || surfaces.length < nodes.length) throw new Error('Spatial panels unavailable');
      root.classList.add('is-spatial');
      nodes.forEach((node, i) => lift(node, surfaces[i]));
      await layout();
      const scene = session.getSpatialScene();
      await settled(surfaces.map(surface => scene.addSpatializedElement(surface)));
      if (ticket !== run) throw new Error('Spatial session closed');
      setMode(hidden ? 'suspended' : 'webspatial');
      return true;
    } catch (error) {
      if (ticket === run) {
        console.warn('Spatial panels closed, using the flat page.', error);
        stop();
      }
      surfaces.forEach(release);
      return false;
    }
  }

  // Return every control to the page, then let go of its native panel.
  function stop() {
    if (mode === 'flat') return;
    run++;
    for (const [node, { anchor, surface }] of panels) {
      anchor.replaceWith(node);
      release(surface);
    }
    panels.clear();
    root.classList.remove('is-spatial');
    setMode('flat');
  }

  // A late failure must never tear down a newer set of panels.
  function recoverOnFailure(update) {
    const ticket = run;
    update.catch(() => { if (ticket === run) stop(); });
  }

  // An immersive session owns the view, so the floating panels step aside.
  function suspend(value) {
    hidden = value;
    if (!panels.size) return;
    const updates = Array.from(panels.values(), ({ surface }) => surface.updateProperties({ visible: !value }));
    recoverOnFailure(settled(updates));
    if (mode === 'webspatial' || mode === 'suspended') setMode(value ? 'suspended' : 'webspatial');
  }

  function refit() {
    if (mode !== 'webspatial' && mode !== 'suspended') return;
    recoverOnFailure(layout());
  }
  window.addEventListener('resize', refit);
  document.addEventListener('visibilitychange', refit);
  window.addEventListener('pagehide', stop);
  window.addEventListener('pageshow', event => { if (event.persisted) start(); });

  return {
    start, stop, suspend,
    snapshot() {
      const { type, shellVersion } = getRuntime();
      return { mode, runtime: type, shell: shellVersion, panels: panels.size };
    }
  };
}
