import * as T from 'three';
import { randomSequence, studioMap } from './materials.js';

export function laboratory(scene, world, halo) {
  scene.environment = studioMap();
  scene.environmentIntensity = 0.72;
  const room = new T.Group();
  world.add(room);
  const lamp = (color, intensity, x, y, z) => {
    const light = new T.DirectionalLight(color, intensity);
    light.position.set(x, y, z);
    world.add(light, light.target);
  };
  lamp(0xffdfae, 2.05, -4, 6, 2);
  lamp(0x9deff7, 1.85, 2, 4, -4);
  lamp(0xffc28b, 0.34, 3, 1, 4);
  world.add(new T.HemisphereLight(0xffeee0, 0x946749, 0.29));

  // Far wall with fluted acoustic panels falling out of focus behind the bench.
  const lining = new T.Mesh(new T.SphereGeometry(45, 40, 24), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false,
    vertexShader: `
      varying vec3 v;
      void main() {
        v = (modelMatrix * vec4(position,1.)).xyz - cameraPosition;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 v;
      void main() {
        vec3 d=normalize(v);
        float a=atan(d.x,-d.z);
        float grooves = .54 + .23*sin(80.*a) + .12*sin(160.*a) + .1*cos(4.*a);
        float warmth=exp(-19.*pow(length(d-normalize(vec3(-.65,-.29,-1.))),2.));
        float cool=exp(-12.*pow(length(d-normalize(vec3(.24,-.26,-1.))),2.));
        vec3 light=vec3(.47,.265,.11)*warmth+vec3(.055,.25,.29)*cool;
        float falloff=smoothstep(-.86,-.18,d.y);
        vec3 color=vec3(.032,.046,.054)+light*(.28+grooves*.72)*falloff;
        color+=vec3(.019,.028,.034)*smoothstep(-.91,-.44,d.y);
        color+=.014*(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5);
        gl_FragColor=vec4(color,1.);
      }`
  }));
  lining.renderOrder = 5;
  room.add(lining);
  const shadow = new T.Mesh(new T.PlaneGeometry(13, 9), new T.MeshBasicMaterial({
    map: halo, color: 0x010407, transparent: true, depthWrite: false, opacity: 0.96
  }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -0.91;
  room.add(shadow);
  const rng = randomSequence(724);
  const xyz = [];
  for (let i = 0; i < 600; i++) {
    xyz.push(25 * rng() - 12.5, 9 * rng() - 4.5, -12 * rng() - 1);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  const motes = new T.Points(geometry, new T.PointsMaterial({
    color: 0xffdd9c, map: halo, size: 0.061, depthWrite: false, transparent: true, opacity: 0.48
  }));
  room.add(motes);
  return { room, motes };
}
