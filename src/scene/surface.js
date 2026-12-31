import * as T from 'three';
import { createField, GRID, FIELD } from '../core/waveEngine.js';

// The mesh carries the displacement. Derivatives give its illuminated
// contours a consistent line width from either eye and at grazing angles.
export function waveSurface(parent) {
  const field = createField();
  const geometry = new T.PlaneGeometry(2 * FIELD.x, 2 * FIELD.z, GRID - 1, GRID - 1);
  geometry.rotateX(-Math.PI / 2);
  const position = geometry.getAttribute('position');
  position.setUsage(T.DynamicDrawUsage);
  geometry.boundingSphere = new T.Sphere(new T.Vector3(), 4);
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true,
    vertexShader: `
      varying vec3 vPos;
      varying vec3 vNormal;
      varying vec3 vEye;
      void main() {
        vPos = position;
        vNormal = normal;
        vEye = (inverse(modelMatrix) * vec4(cameraPosition,1.)).xyz - position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }
    `,
    fragmentShader: `
      varying vec3 vPos;
      varying vec3 vNormal;
      varying vec3 vEye;
      float line(float p, float w) {
        float d = abs(fract(p - .5) - .5) / max(fwidth(p), .00001);
        return 1. - smoothstep(w - .45, w + .45, d);
      }
      void main() {
        vec3 n = normalize(vNormal);
        float h = vPos.y / .43;
        float rim = pow(1. - abs(dot(n,normalize(vEye))), 2.);
        float key = max(0., dot(n, normalize(vec3(-.6,.68,-.45))));
        float contour = line(h * 6., .52);
        float ribs = line(vPos.z * 24., .48);
        float crossline = line(vPos.x * 12., .36);
        float hot = smoothstep(.37, .82, h);
        vec3 sea = mix(vec3(.001,.009,.023), vec3(.003,.40,.42), smoothstep(-.65,.46,h));
        vec3 ink = mix(vec3(.025, .81, .74), vec3(1.,.61,.12), hot);
        vec3 col = mix(sea, vec3(1.05,.36,.027),hot);
        col *= .44 + key * .53;
        col += ink * (.041 * crossline + .24 * ribs + .25 * contour + .78 * rim);
        col += vec3(.30,.26,.16) * (smoothstep(.75,.9,h) + .55 * pow(key,14.));
        vec2 edge = vec2(3.,1.88) - abs(vPos.xz);
        float border = 1. - smoothstep(.0,.018,min(edge.x,edge.y));
        col += border * ink * .42;
        gl_FragColor = vec4(col, min(.96, .67 + .18 * ribs + .17 * contour + .33 * rim + .22 * hot + .18 * border));
        #include <colorspace_fragment>
      }
    `
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.position.y = 0.48;
  mesh.renderOrder = 2;
  parent.add(mesh);
  let sampledAt;
  return {
    rebuild(state) {
      field.rebuild(state);
      sampledAt = undefined;
    },
    update(seconds) {
      if (sampledAt === seconds) return;
      sampledAt = seconds;
      const heights = field.sample(seconds);
      for (let i = 0; i < heights.length; i++) position.setY(i, 0.43 * heights[i]);
      position.needsUpdate = true;
      geometry.computeVertexNormals();
    }
  };
}
