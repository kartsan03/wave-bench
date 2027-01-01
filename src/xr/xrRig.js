import * as T from 'three';
import { getRuntime } from '@webspatial/core-sdk';

export function xrRig(renderer, bench, input, onMode, message, panels) {
  const xr = renderer.xr;
  xr.enabled = true;
  xr.setReferenceSpaceType('local');
  const modes = ['immersive-ar', 'immersive-vr'];
  const support = new Map();
  let active, placing = false, entering = false;
  if (navigator.xr) {
    for (const name of modes) {
      navigator.xr.isSessionSupported(name).then(ok => support.set(name, ok)).catch(() => {});
    }
  }

  const hands = [0, 1].map(index => {
    const hand = xr.getController(index);
    bench.scene.add(hand);
    const line = new T.Line(
      new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3(0, 0, -1)]),
      new T.LineBasicMaterial({ color: 0xffd489, transparent: true, opacity: 0.78 })
    );
    const dot = new T.Mesh(new T.SphereGeometry(0.0045, 10, 8), new T.MeshBasicMaterial({color: 0x85ffdb}));
    hand.add(line, dot);
    const ray = new T.Raycaster();
    const updateRay = () => {
      hand.updateWorldMatrix(true, false);
      ray.setFromXRController(hand);
      return ray;
    };
    let source, resetDown = false;
    hand.addEventListener('connected', event => { source = event.data; });
    hand.addEventListener('disconnected', () => {
      input.cancel(hand);
      source = undefined;
      resetDown = false;
    });
    hand.addEventListener('selectstart', () => input.start(hand, updateRay()));
    hand.addEventListener('selectend', () => input.end(hand, updateRay()));
    hand.addEventListener('squeezestart', () => {
      const hit = bench.pick(updateRay());
      if (hit?.id != null) input.action('phase', hit.id);
      else input.action('baffles');
    });
    return () => {
      if (!source || !hand.visible) return;
      const pressed = !!source.gamepad?.buttons[5]?.pressed;
      if (pressed && !resetDown) input.action('reset');
      resetDown = pressed;
      updateRay();
      const hit = bench.pick(ray);
      input.drag(hand, ray);
      const point = bench.project(ray);
      const distance = hit?.distance ?? (point ? ray.ray.origin.distanceTo(bench.world.localToWorld(point)) : 3);
      dot.position.z = -Math.min(distance, 3);
      line.scale.z = -dot.position.z;
      dot.visible = !!hit || distance < 3;
      line.material.color.set(hit ? 0x85ffdb : 0xffd489);
    };
  });

  xr.addEventListener('sessionend', () => {
    active = null;
    placing = false;
    bench.world.position.set(0, 0, 0);
    bench.world.rotation.set(0, 0, 0);
    bench.world.scale.setScalar(1);
    bench.room.visible = true;
    panels?.suspend(false);
    onMode(null);
  });

  async function enter() {
    if (active || entering) return;
    entering = true;
    try {
      if (navigator.xr) {
        for (const mode of modes) {
          if (support.get(mode) === false) continue;
          let session;
          try {
            session = await navigator.xr.requestSession(mode);
            await xr.setSession(session);
            active = session;
            placing = true;
            bench.room.visible = mode !== 'immersive-ar';
            panels?.suspend(true);
            onMode(mode);
            return;
          } catch (error) {
            if (session) await session.end().catch(() => {});
            if (error.name === 'NotSupportedError') support.set(mode, false);
          }
        }
      }
      const host = getRuntime().type ? 'Spatial window' : 'Desktop';
      message(window.isSecureContext ? `XR unavailable. ${host} controls are active.` : 'XR needs HTTPS or localhost.');
    } finally {
      entering = false;
    }
  }

  function tick(frame) {
    if (!frame || !active) return;
    if (placing) {
      const pose = frame.getViewerPose(xr.getReferenceSpace());
      if (!pose) return;
      const {position, orientation} = pose.transform;
      const forward = new T.Vector3(0, 0, -1).applyQuaternion(orientation);
      forward.y = 0;
      if (forward.lengthSq() < 0.001) forward.z = -1;
      forward.normalize();
      bench.world.position.copy(position).addScaledVector(forward, 0.79);
      bench.world.position.y -= 0.43;
      bench.world.rotation.y = Math.atan2(-forward.x, -forward.z);
      bench.world.scale.setScalar(0.135);
      bench.world.updateMatrixWorld(true);
      placing = false;
    }
    for (const update of hands) update();
  }
  return { enter, tick, exit: () => active?.end() };
}
