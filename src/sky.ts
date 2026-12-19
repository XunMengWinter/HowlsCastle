import type { RangeArt } from './pasture/explore'
import * as T from 'three'
import type { SceneProgress } from './journey'
import { v, lerp, damp, cos, sin, noise, tau } from './math'
export type Atmos = {
  time: number
  weather: number
  night: number
  rain: number
  mist: number
  snow: number
  sunset: number
  dawn: number
}
// Reuse the painted sky for a small reflection map. Three prefilters it once.
function reflections(map: T.Texture) {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  const valley = ctx.createLinearGradient(0, 0, 0, 128)
  valley.addColorStop(0, '#77b4ed')
  valley.addColorStop(0.5, '#dbe5f4')
  valley.addColorStop(0.55, '#858a79')
  valley.addColorStop(1, '#534637')
  ctx.fillStyle = valley
  ctx.fillRect(0, 0, 256, 128)
  ctx.drawImage(map.image, 0, 0, 256, 64)
  const texture = new T.CanvasTexture(canvas)
  texture.mapping = T.EquirectangularReflectionMapping
  texture.colorSpace = T.SRGBColorSpace
  return texture
}

export function sky(scene: T.Scene, map: T.Texture, alpine: T.Texture, env: Atmos, journey: SceneProgress, art: RangeArt) {
  alpine.wrapS = T.MirroredRepeatWrapping
  const sun = new T.DirectionalLight(),
    hemi = new T.HemisphereLight()
  sun.castShadow = true
  sun.shadow.mapSize.setScalar(2048)
  Object.assign(sun.shadow.camera, { left: -25, right: 25, bottom: -25, top: 25, near: 0.5, far: 110 })
  sun.shadow.bias = -0.00029
  sun.shadow.normalBias = 0.044
  sun.shadow.radius = 2
  const fog = (scene.fog = new T.FogExp2(0xc8e6ef, 0.005))
  scene.add(sun, sun.target, hemi)
  sun.layers.enable(2)
  hemi.layers.enable(2)
  scene.environment = reflections(map)
  map.wrapS = T.MirroredRepeatWrapping
  const u = {
    cloud: { value: map },
    alpine: { value: alpine },
    lake: { value: 0 },
    pastureSky: art.peaks,
    valley: { value: 0 },
    highlands: { value: 0 },
    coast: { value: 0 },
    clock: { value: 0 },
    night: { value: 0 },
    dawn: { value: 0 },
    dusk: { value: 0 },
    storm: { value: 0 },
    haze: { value: 0 },
    snow: { value: 0 },
    horizon: { value: new T.Color() },
  }
  const dome = new T.Mesh(
    new T.SphereGeometry(750, 64, 36),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: u,
      vertexShader: `varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);}`,
      fragmentShader: `
  uniform sampler2D pastureSky;uniform float valley,highlands,coast;
  uniform sampler2D cloud,alpine;uniform float lake;uniform float clock,night,dawn,dusk,storm,haze;
  uniform float snow;
  uniform vec3 horizon;
  varying vec3 ray;
  float rand(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
  void main(){
    vec3 d=normalize(ray);
    float a=atan(-d.x,-d.z);
    float h=max(0.,asin(d.y));
    vec2 uv=vec2(.5+(a-.89)*.63662+clock*.00165,h*1.56+.017);
    vec3 day=textureLod(cloud,uv,1.).rgb;
    day=mix(day,vec3(.066,.32,.74),smoothstep(.48,.638,h));
    day=mix(day,vec3(.56,.78,.90),1.-smoothstep(-.06,.035,d.y));
    // Two mirrored repeats around the horizon, fixed to the compass.
    float presence=lake*(1.-smoothstep(.25,.42,h));
    vec3 ridge=texture2D(alpine,vec2(.965-.63661977*a,clamp((d.y+.052)*2.71,0.,1.))).rgb;
    ridge=mix(ridge,vec3(.82,.91,.97),.09+.24*(1.-smoothstep(.0,.24,h)));
    if(highlands>.001) {
      float sweep=.59-.63661977*a+.065*sin(3.*a);
      float v=.521+1.37*d.y+.024*sin(5.*a);
      vec3 horizonSnow=texture2D(pastureSky,vec2(sweep,clamp(v,.03,.999))).rgb;
      horizonSnow=mix(horizonSnow,vec3(.86,.91,.985),.07+.43*(1.-smoothstep(-.18,.18,d.y)));
      ridge=mix(ridge,horizonSnow,highlands);
    }
    if(valley>.001 && d.z<-.42) {
      vec2 slope=d.xy/(-d.z);
      float north=valley*(1.-smoothstep(.275,.62,abs(slope.x)))*(1.-smoothstep(.14,.211,slope.y));
      vec2 coords=vec2(.5,1.-406./724.)+slope*vec2(2350./1340.,2350./724.);
      vec3 alpineSky=texture2D(pastureSky,vec2(coords.x,clamp(coords.y,.04,.998))).rgb;
      ridge=mix(ridge,alpineSky,north);
      presence=max(north,presence);
    }
    presence*=1.-coast*smoothstep(-.68,.32,d.x);
    day=mix(day,ridge,presence);
    day=mix(day,vec3(.74,.864,.95),coast*(1.-smoothstep(.002,.056,d.y)));
    float c=smoothstep(.39,1.,day.r);
    float low=exp(-h*4.);
    vec3 sky=mix(vec3(.205,.24,.55),vec3(1.,.55,.32),low);
    vec3 pink=mix(vec3(.99,.49,.50),vec3(1.,.9,.55),low);
    vec3 evening=mix(sky,pink,c)*(.4+day.g*.74);
    day=mix(day,evening,dusk);
    day=mix(day,mix(vec3(.50,.67,.89),vec3(1.,.84,.71),low)+day.r*.16,dawn);
    day=mix(day,ridge*vec3(1.04,.93,.88)+vec3(.05,.02,.01),dawn*presence*.68);
    vec3 dark=mix(vec3(.031,.051,.17),vec3(.15,.28,.48),low)+vec3(.11,.11,.20)*c*(.25+low);
    dark=mix(dark,ridge*vec3(.25,.38,.59),presence*.89);
    vec2 st=vec2(a*106.,h*106.);
    float n=rand(floor(st));
    float star=1.-smoothstep(.008,.095,length(fract(st)-.5));
    dark+=step(.935,n)*star*(.64+.34*sin(clock*1.7+n*500.))*(1.-.84*c);
    vec3 col=mix(day,dark,night);
    float m=distance(d,normalize(mix(vec3(-.934,.24,-.36),vec3(.946,.128,.30),coast)));
    col+=vec3(1.,.81,.45)*(dusk+dawn)*(.8*exp(-m*4.)+.78*(1.-smoothstep(.026,.029,m)));
    col+=vec3(.85,.94,1.)*night*(.26*exp(-m*10.)+1.-smoothstep(.021,.022,m));
    col=mix(col,vec3(.37,.49,.59)*(.6+.5*day.g)*(1.-.68*night),storm*.9);
    col=mix(col,vec3(.88,.92,.94)*(1.-.69*night),haze*.78);
    float seaHaze=coast*min(1.,storm+haze)*(1.-smoothstep(.0,.14,d.y));
    col=mix(col,horizon,max(seaHaze,snow*(1.-smoothstep(.01,.23,d.y))));
    gl_FragColor=sRGBTransferEOTF(vec4(col,1.));
    #include <colorspace_fragment>
  }`,
    }),
  )
  dome.layers.enable(2)
  dome.renderOrder = -5
  scene.add(dome)
  const peaks = new T.Group()
  const ridges: T.MeshLambertMaterial[] = []
  scene.add(peaks)
  for (let layer = 0; layer < 2; layer++) {
    const n = 1430,
      m = 45,
      geo = new T.PlaneGeometry(1, 1, n, m),
      pos = geo.attributes.position,
      colors = []
    for (let j = 0; j <= m; j++) {
      const f = j / m
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * tau,
          x = cos(a),
          z = sin(a)
        const k = layer * 16
        const N = (s: number) => noise(x * s + k + f * s * 0.24, z * s + f * s * 0.32)
        const h = 14 + N(5) * 68 + N(13) * 21 + N(29) * 14 + N(75) * 6 + N(140) * 7 + N(320) * 4
        const r = (layer ? 325 : 406) - f * 139
        const y = h * (layer ? 0.48 : 1) * (1 - f) - 16
        pos.setXYZ(j * (n + 1) + i, x * r, y, z * r)
        const col = new T.Color(layer ? 0x367c83 : 0x53739b)
        if (!layer)
          col.lerp(
            new T.Color(0xf6faff),
            T.MathUtils.smoothstep(y + N(120) * 13 + N(40) * 14 + N(310) * 5, 64, 68),
          )
        else col.lerp(new T.Color(0x7eaa60), N(35) * 0.39)
        col.multiplyScalar(0.75 + N(94) * 0.25 + N(237) * 0.24)
        colors.push(...col.toArray())
      }
    }
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    geo.computeVertexNormals()
    // A complete 360° ring always intersects both cameras. Keep the same
    // normals and vertices but cull the sectors behind each view independently.
    const material = new T.MeshLambertMaterial({
      side: T.DoubleSide, vertexColors: true, fog: false, transparent: true, forceSinglePass: true,
    })
    material.onBeforeCompile = (s) => {
      s.uniforms.valley = u.valley
      s.vertexShader = 'varying vec3 mountainRay;\n' + s.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\nmountainRay=position;')
      s.fragmentShader = 'varying vec3 mountainRay; uniform float valley;\n' + s.fragmentShader.replace(
        '#include <opaque_fragment>', `
          float north=smoothstep(.74,.97,-normalize(mountainRay).z);
          diffuseColor.a*=1.-valley*north;
          #include <opaque_fragment>
        `)
    }
    ridges.push(material)
    const sectors = 13, span = n / sectors
    const point = v()
    for (let start = 0; start < n; start += span) {
      const arc = new T.BufferGeometry(), indices = new Uint32Array(span * m * 6)
      const bounds = new T.Box3()
      for (let row = 0; row <= m; row++) {
        const first = (row * n + start) * 6
        if (row < m) indices.set(geo.index!.array.subarray(first, first + span * 6), row * span * 6)
        for (let col = start; col <= start + span; col++) {
          bounds.expandByPoint(point.fromBufferAttribute(pos, row * (n + 1) + col))
        }
      }
      for (const key of ['position', 'normal', 'color']) arc.setAttribute(key, geo.getAttribute(key))
      arc.setIndex(new T.BufferAttribute(indices, 1))
      arc.boundingSphere = bounds.getBoundingSphere(new T.Sphere())
      peaks.add(new T.Mesh(arc, material))
    }
  }
  const palettes = [
    [0xffdcb8, 0xfff0df, 0xd0baca, 0xffead4, 1.57, 1.62, 0.009],
    [0xffeed0, 0xf3faff, 0xa79eae, 0xbfe3ee, 2.43, 1.89, 0.0054],
    [0xff9953, 0xffcac6, 0xa586a4, 0xf4ac81, 2.68, 1.21, 0.0065],
    [0x9ab6ff, 0x7395ef, 0x846583, 0x36568b, 0.72, 0.72, 0.007],
  ]
  const c = (i: number) => new T.Color(palettes[env.time][i])
  const snowDay = new T.Color(0xd2e2f0), snowNight = new T.Color(0x304364)
  return (dt: number, t: number, cam: T.Camera, p: T.Vector3, crossing = 0) => {
    const k = 1 - Math.exp(-dt * 2)
    env.night = damp(env.night, +(env.time === 3), 2, dt)
    env.sunset = damp(env.sunset, +(env.time === 2), 2, dt)
    env.dawn = damp(env.dawn, +(env.time === 0), 2, dt)
    env.rain = damp(env.rain, +(env.weather === 1), 2, dt)
    env.mist = damp(env.mist, +(env.weather === 2), 2, dt)
    env.snow = damp(env.snow, +(env.weather === 3), 2, dt)
    const { night, sunset, dawn, rain, mist, snow } = env
    scene.environmentIntensity = (0.58 - 0.46 * night - 0.32 * sunset - 0.16 * dawn) *
      (1 - 0.32 * rain - 0.18 * mist - 0.12 * snow)
    u.clock.value = t
    u.dawn.value = dawn
    u.night.value = night
    u.dusk.value = sunset
    u.storm.value = rain + snow * 0.59
    u.haze.value = mist + snow * 0.38
    const coast = journey.active ? T.MathUtils.smoothstep(Math.max(cam.position.x, p.x), 305, 389) : 0
    u.coast.value = coast
    const highlands = journey.active ? T.MathUtils.smoothstep(-cam.position.z, 101, 184) * (1 - T.MathUtils.smoothstep(cam.position.x, 145, 230)) : 0
    u.highlands.value = highlands * art.amount.value
    u.lake.value = journey.active ? Math.max(highlands, 1 - T.MathUtils.smoothstep(
      Math.hypot(cam.position.x - 184, cam.position.z - 63), 64, 125)) : 0
    u.valley.value = journey.active ? (1 - u.lake.value) * art.amount.value * (1 - T.MathUtils.smoothstep(
      Math.min(Math.hypot(cam.position.x+24,cam.position.z+71),Math.hypot(p.x+24,p.z+76)), 47, 93)) : 0
    dome.position.copy(cam.position)
    peaks.position.set(cam.position.x, 0, cam.position.z)
    const pal = palettes[env.time]
    sun.target.position.copy(p)
    sun.position.copy(p).add(v(-9 - 23 * sunset, 34 - 18 * sunset - 13 * dawn, 38 - 46 * sunset))
    sun.color.lerp(c(0), k)
    hemi.color.lerp(c(1), k)
    hemi.groundColor.lerp(c(2), k)
    sun.intensity = lerp(sun.intensity, pal[4] * (1 - 0.8 * rain - 0.51 * mist - 0.6 * snow), k)
    hemi.intensity = lerp(hemi.intensity, pal[5], k)
    const horizon = c(3).lerp(new T.Color(0x8096a9).multiplyScalar(1 - 0.75 * night), rain)
    horizon.lerp(snowDay, snow * 0.84).lerp(snowNight, snow * night)
    fog.color.lerp(horizon, k)
    u.snow.value = snow
    u.horizon.value.copy(fog.color).convertLinearToSRGB()
    const longLens = cam instanceof T.PerspectiveCamera && cam.view?.enabled
    const weather = mist * .01 + rain * .0065 + snow * .008
    // The harbour camera is across the water, nearly twice as far from
    // the castle as the driving camera. Keep its silhouette legible in fog.
    const acrossBay = coast * T.MathUtils.smoothstep(cam.position.distanceTo(p), 49, 93)
    const exposure = longLens ? .5 : 1 - .78 * acrossBay
    const haze = pal[6] + .003 * u.lake.value - .0037 * highlands + exposure * weather
    // A whale spans more than a hundred metres. Thin the foreground veil
    // through the pullback, including the longer portrait camera distance.
    const clear = (.00235 + .08 * weather) * Math.min(1, 83 / Math.max(1,cam.position.distanceTo(p)))
    fog.density = lerp(fog.density, lerp(haze, clear, crossing), k)
    peaks.visible = u.lake.value < 1 && coast < 1
    ridges.forEach((mat, i) => {
      mat.color.setScalar(0.65 - 0.22 * night)
      mat.emissive.copy(fog.color).multiplyScalar((i ? 0.31 : 0.405) + snow * 0.4)
      mat.opacity = (1 - coast) * (1 - u.lake.value) * (i ? 0.81 : 0.82) * Math.max(0, 1 - 0.96 * mist - 0.8 * rain - 0.32 * dawn - 0.66 * snow)
    })
  }
}
