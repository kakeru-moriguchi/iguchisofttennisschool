// 2〜3階調のアニメ塗りと、画面上の太さが変わらない黒い輪郭線。
// どちらも Mesh / SkinnedMesh の両方で使える。
import * as THREE from 'three';

export const lightDir = { value: new THREE.Vector3(0.5, 0.8, 0.6).normalize() }; // ワールド座標。全材質で共有
export const resolution = { value: new THREE.Vector2(1080, 1920) };

// base=明るい色, shade=影の色（黒を混ぜず、色相を青紫へ少しずらすときれい）
export function toon(base, shade, { threshold = 0.05, softness = 0.015, rim = 0, side = THREE.FrontSide } = {}) {
  return new THREE.ShaderMaterial({
    side,
    uniforms: {
      base: { value: new THREE.Color(base) }, shade: { value: new THREE.Color(shade) },
      lightDir, threshold: { value: threshold }, softness: { value: softness }, rim: { value: rim },
    },
    vertexShader: `
      #include <common>
      #include <skinning_pars_vertex>
      varying vec3 vN; varying vec3 vV;
      void main(){
        #include <beginnormal_vertex>
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        // 拡大率が縦横で違う部品でも正しい向きになるよう、逆転置行列を使う
        vN = normalize(transpose(inverse(mat3(modelMatrix))) * objectNormal);
        vec4 w = modelMatrix * vec4(transformed, 1.0);
        vV = cameraPosition - w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      uniform vec3 base, shade, lightDir; uniform float threshold, softness, rim;
      varying vec3 vN; varying vec3 vV;
      void main(){
        vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
        float lit = smoothstep(threshold - softness, threshold + softness, dot(n, lightDir));
        vec3 c = mix(shade, base, lit);
        float r = step(0.72, 1.0 - max(dot(n, normalize(vV)), 0.0)) * lit * rim;
        gl_FragColor = vec4(mix(c, vec3(1.0), r), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// 裏返しの外側メッシュ（inverted hull）。px は完成画面での線の太さ
export function outlineMaterial(px = 4, color = '#1a1420') {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { color: { value: new THREE.Color(color) }, px: { value: px }, resolution },
    vertexShader: `
      #include <common>
      #include <skinning_pars_vertex>
      uniform float px; uniform vec2 resolution;
      void main(){
        #include <beginnormal_vertex>
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        gl_Position = projectionMatrix * modelViewMatrix * vec4(transformed, 1.0);
        vec3 n = transpose(inverse(mat3(modelViewMatrix))) * objectNormal;
        vec2 d = (projectionMatrix * vec4(n, 0.0)).xy * resolution;
        // w を掛けると、近くても遠くても px の太さになる
        gl_Position.xy += d / max(length(d), 1e-6) * px * 2.0 / resolution * gl_Position.w;
      }`,
    fragmentShader: `
      uniform vec3 color;
      void main(){ gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

const shared = new Map();
// 部品に輪郭線を付ける。箱のような角ばった形は法線が割れて線が切れるので、
// 頂点をまとめて（mergeVertices）なめらかな法線にした形を hullGeometry に渡す。
export function outlined(mesh, px = 4, hullGeometry = mesh.geometry) {
  if (!shared.has(px)) shared.set(px, outlineMaterial(px));
  let hull;
  if (mesh.isSkinnedMesh) {
    hull = new THREE.SkinnedMesh(hullGeometry, shared.get(px));
    hull.bind(mesh.skeleton, mesh.bindMatrix);
  } else hull = new THREE.Mesh(hullGeometry, shared.get(px));
  hull.frustumCulled = false;
  hull.name = 'outline';
  mesh.add(hull);
  return mesh;
}
