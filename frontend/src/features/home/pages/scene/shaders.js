// Original volumetric field and particle shaders, composed from the LuxAlgo visual reference.
export const volumeVertex = /* glsl */`
  varying vec3 vWorldPosition;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorldPosition = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`

export const volumeFragment = /* glsl */`
  precision highp float;
  varying vec3 vWorldPosition;
  uniform float uTime;
  uniform vec2 uViewHalf;
  uniform vec2 uHead;
  uniform vec3 uTail;
  uniform vec3 uWarm;
  uniform vec3 uHot;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + vec3(.17, .31, .43));
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float noise3(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x),
                   mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
                   mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) {
    float value = .56 * noise3(p);
    p = p * 2.04 + vec3(1.7, 9.2, 4.1);
    value += .28 * noise3(p);
    p = p * 2.01 + vec3(8.3, 2.8, 5.4);
    return value + .14 * noise3(p);
  }
  vec4 cloud(vec3 world) {
    vec3 q = vec3(world.xy / uViewHalf, world.z * .32);
    float d = uHead.x - q.x;
    if (d < -.09 || d > 2.5) return vec4(0);
    float tail = max(d, 0.0);
    float flow = uTime * .058;
    vec3 field = vec3(q.x * 3.7 + flow, q.y * 6.5, q.z * 3.0);
    float billow = fbm(field);
    float warp = (billow - .48) * (.12 + tail * .28);
    float center = uHead.y + tail * .62 + sin(tail * 3.3 - flow * .28) * .07;
    float width = .024 + pow(tail, .78) * .195;
    float y = q.y - center + warp;
    float z = q.z + tail * .18;
    float body = exp(-y*y/(width*width)) * exp(-z*z/(.12 + tail*.42));
    float detail = fbm(vec3(q.x * 6.2 + flow * 1.3, y * 20.0, q.z * 7.0));
    float wisps = pow(clamp((detail - .14) * 1.72, 0.0, 1.0), 2.5);
    float core = exp(-y*y/(width*width*.14)) * exp(-z*z/.08);

    // Secondary curling streamer and smooth lower-sky warm dust veil bounded inside d.
    float other = uHead.y + tail * .16 + sin(tail * 2.75 - .2 + flow * .18) * tail * .13;
    float dy = q.y - other + warp * .55;
    float filament = exp(-dy*dy/(.0006 + tail*tail*.0026)) * exp(-pow(q.z + tail*.25 + .13, 2.0)/.14);
    float veilNoise = fbm(vec3(q.x * 1.8 + flow * .7, q.y * 2.6, q.z * 1.6));
    float lowerVeil = exp(-pow(q.y + .42 + (veilNoise - .5) * .28, 2.0) / .28) * exp(-pow(q.z + .4, 2.0) / .65) * (.024 + veilNoise * .085) * smoothstep(.04, .75, d);
    float cutoff = smoothstep(-.005, .055, d) * (1.0 - smoothstep(1.7,2.5,d));
    float density = (body * (.045 + wisps * 1.75) + core * .13 + filament * .22 + lowerVeil) * cutoff;
    vec3 heat = mix(uHot, uWarm, smoothstep(.04,.62,tail));
    heat = mix(heat, uTail, smoothstep(.6,1.75,tail));
    heat += uWarm * core * .24;
    return vec4(heat, density);
  }
  void main() {
    vec3 ro = cameraPosition;
    vec3 rd = normalize(vWorldPosition - ro);
    float start = max(0.0, (2.0 - ro.z) / rd.z);
    float end = (-8.0 - ro.z) / rd.z;
    float stepSize = (end - start) / 30.0;
    float jitter = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233))) * 43758.5453);
    vec3 light = vec3(0.0);
    float transmission = 1.0;
    for (int i=0; i<30; i++) {
      vec3 p = ro + rd * (start + (float(i) + jitter) * stepSize);
      vec4 sampleCloud = cloud(p);
      float alpha = 1.0 - exp(-sampleCloud.a * stepSize * .46);
      light += sampleCloud.rgb * alpha * transmission * 1.38;
      transmission *= 1.0 - alpha * .24;
    }
    gl_FragColor = vec4(light, 1.0);
    #include <colorspace_fragment>
  }
`

export const starVertex = /* glsl */`
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uDensity;
  uniform float uDust;
  uniform vec2 uViewHalf;
  uniform vec2 uHead;
  attribute float aSize;
  attribute float aPhase;
  attribute float aBrightness;
  attribute float aSeed;
  varying vec3 vColor;
  varying float vBrightness;
  varying float vSpike;
  void main() {
    vec3 p = position;
    if (uDust > .5) {
      float d = mod(aSeed * 2.15 + uTime * .012, 2.15);
      p.x = (uHead.x - d) * uViewHalf.x;
      p.y = (uHead.y + d * .65 + sin(d*3.3-uTime*.0126)*.065 + position.y*(.015+d*.10)) * uViewHalf.y;
      p.z = position.z * .07 - d * .7;
    } else {
      float depth = (12.0 - p.z) / 12.0;
      p.xy *= uViewHalf * depth;
      p.x += sin(uTime * .035 + aPhase) * .065;
      p.y += cos(uTime * .025 + aPhase) * .04;
    }
    vec4 view = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * view;
    gl_PointSize = aSize * uPixelRatio * clamp(16.0 / -view.z, .65, 1.5);
    vBrightness = aBrightness * (.83 + .17 * sin(uTime * (.35+aSeed*.4) + aPhase)) * step(aSeed, uDensity);
    vColor = color;
    vSpike = smoothstep(5.0, 8.0, aSize);
  }
`

export const starFragment = /* glsl */`
  varying vec3 vColor;
  varying float vBrightness;
  varying float vSpike;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float radius = dot(p,p);
    float glow = exp(-radius*6.5)*.3 + exp(-radius*32.0)*1.2;
    float crossLight = exp(-abs(p.x)*50.0-abs(p.y)*4.0) + exp(-abs(p.y)*50.0-abs(p.x)*4.0);
    float alpha = (glow + crossLight*vSpike*.35) * vBrightness;
    if(alpha<.008) discard;
    gl_FragColor = vec4(vColor,alpha);
    #include <colorspace_fragment>
  }
`

export const flareVertex = /* glsl */`
  varying vec2 vUv;
  void main() { vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }
`

export const flareFragment = /* glsl */`
  varying vec2 vUv;
  uniform float uTime;
  uniform vec3 uHot;
  void main() {
    vec2 p = (vUv-.5)*2.0;
    float r=length(p);
    float glow = exp(-r*8.0)*.32 + exp(-r*r*100.0)*.62;
    float core = exp(-r*r*1700.0)*2.5;
    float horizontal = exp(-abs(p.y)*380.0-abs(p.x)*5.5)*.48;
    float vertical = exp(-abs(p.x)*380.0-abs(p.y)*17.0)*.13;
    float breath=.97+.03*sin(uTime*.45);
    vec3 result = uHot*glow + vec3(1.0,.98,.91)*(core+horizontal+vertical);
    gl_FragColor=vec4(result*breath,1.0);
    #include <colorspace_fragment>
  }
`
