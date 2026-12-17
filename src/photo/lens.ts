import * as T from 'three'

// The depth buffer comes from the same camera as the colour image. A tap
// reads just one pixel from a small packing pass, never a CPU mesh trace.
export function optics(renderer: T.WebGLRenderer) {
  let negative: T.WebGLRenderTarget<T.Texture> | undefined
  const picker = new T.WebGLRenderTarget(1, 1, { depthBuffer: false })
  const quadCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const uniforms = {
    picture: { value: null as T.Texture | null },
    distances: { value: null as T.Texture | null },
    screen: { value: new T.Vector2() },
    sampleAt: { value: new T.Vector2() },
    limits: { value: new T.Vector2() },
    pick: { value: false },
    focus: { value: 0 },
    iris: { value: 0 },
  }
  const material = new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms,
    vertexShader: `
      varying vec2 coord;
      void main(){ coord=uv; gl_Position=vec4(position.xy,0.,1.); }
    `,
    fragmentShader: `
      varying vec2 coord;
      uniform sampler2D picture, distances;
      uniform vec2 screen, limits, sampleAt;
      uniform bool pick;
      uniform float focus, iris;
      float metres(vec2 p) {
        float z=texture2D(distances,p).x;
        return limits.x*limits.y/(limits.y-z*(limits.y-limits.x));
      }
      float coc(float z) {
        return min(1.,abs(1.-focus/max(.1,z))*1.75);
      }
      void main() {
        if(pick) {
          float n=clamp(metres(sampleAt)/limits.y,0.,1.)*255.;
          gl_FragColor=vec4(floor(n)/255.,fract(n),0.,1.);
          return;
        }
        float z=metres(coord);
        float radius=iris*coc(z);
        vec3 col=texture2D(picture,coord).rgb;
        if(radius>.32) {
          float sum=1.;
          // A disk, not a horizontal/vertical smear. Reject sharp foreground
          // taps behind the silhouette to keep the subject's outline clean.
          vec2 turn=vec2(1.,0.);
          for(int i=0;i<36;i++) {
            turn=mat2(-.73737,.67549,-.67549,-.73737)*turn;
            vec2 p=coord+turn*(radius*sqrt((float(i)+.5)/36.))/screen;
            float d=metres(p);
            float w=d<z*.97 ? smoothstep(.025,.46,coc(d)) : 1.;
            col+=w*texture2D(picture,p).rgb;
            sum+=w;
          }
          col/=sum;
        }
        gl_FragColor=sRGBTransferOETF(vec4(col,1.));
      }
    `,
  })
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), material)
  quad.frustumCulled = false
  const pass = new T.Scene()
  pass.add(quad)
  const targetSize = new T.Vector2()
  function expose(scene: T.Scene, cam: T.PerspectiveCamera, focus: number, blur: number, capture = false) {
    const { x, y } = renderer.getDrawingBufferSize(targetSize)
    // A print keeps the viewfinder ratio even on a narrow phone. Cap the
    // temporary buffers independently of the game's adaptive resolution.
    const limit = Math.min(3072, renderer.capabilities.maxTextureSize)
    const scale = capture
      ? Math.min(Math.max(1, 1920 / Math.max(x, y)), limit / Math.max(x, y), Math.sqrt(4_000_000 / (x * y)))
      : 1
    const w = Math.max(1, Math.round(x * scale)),
      h = Math.max(1, Math.round(y * scale))
    if (!negative) {
      negative = new T.WebGLRenderTarget(w, h, {
        samples: Math.min(2, renderer.capabilities.maxSamples),
        colorSpace: T.SRGBColorSpace,
        depthTexture: new T.DepthTexture(w, h, T.UnsignedIntType),
      })
    }
    negative.setSize(w, h)
    uniforms.picture.value = negative.texture
    uniforms.distances.value = negative.depthTexture
    uniforms.screen.value.set(w, h)
    uniforms.limits.value.set(cam.near, cam.far)
    uniforms.focus.value = focus
    uniforms.iris.value = blur * Math.min(w, h) * 0.000143
    const previous = renderer.getRenderTarget()
    const result = capture ? new T.WebGLRenderTarget(w, h, { depthBuffer: false }) : null
    try {
      renderer.setRenderTarget(negative)
      renderer.render(scene, cam)
      renderer.setRenderTarget(result)
      renderer.render(pass, quadCam)
      if (!result) return
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')!
      const image = ctx.createImageData(w, h)
      const pixels = new Uint8Array(w * h * 4)
      renderer.readRenderTargetPixels(result, 0, 0, w, h, pixels)
      if (renderer.getContext().isContextLost() || !pixels[3]) throw Error('读图失败')
      for (let i = 0; i < h; i++) {
        const start = (h - 1 - i) * w * 4
        image.data.set(pixels.subarray(start, start + w * 4), i * w * 4)
      }
      ctx.putImageData(image, 0, 0)
      return canvas
    } finally {
      renderer.setRenderTarget(previous)
      result?.dispose()
    }
  }
  function focusAt(x: number, y: number) {
    if (!negative) return
    const previous = renderer.getRenderTarget()
    try {
      uniforms.pick.value = true
      uniforms.sampleAt.value.set(x, 1 - y)
      const pixel = new Uint8Array(4)
      renderer.setRenderTarget(picker)
      renderer.render(pass, quadCam)
      renderer.readRenderTargetPixels(picker, 0, 0, 1, 1, pixel)
      return ((pixel[0] + pixel[1] / 255) / 255) * uniforms.limits.value.y
    } finally {
      uniforms.pick.value = false
      renderer.setRenderTarget(previous)
    }
  }
  function release() {
    negative?.dispose()
    negative = undefined
    picker.dispose()
    uniforms.picture.value = uniforms.distances.value = null
  }
  return { expose, focusAt, release }
}
