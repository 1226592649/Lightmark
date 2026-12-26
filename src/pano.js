'use strict'
// The original camera projection covers the full sphere. Render only on interaction.
function mountain(stage, src, alt) {
  const signaler = new AbortController(),
    signal = signaler.signal
  const on = (el, event, fn, opts = {}) => el.addEventListener(event, fn, { signal, ...opts })
  const TAU = Math.PI * 2,
    canvas = document.createElement('canvas'),
    dock = document.createElement('div')
  const hint = document.createElement('div'),
    viewport = document.createElement('div')
  viewport.className = 'expanse'
  viewport.setAttribute('role', 'img')
  viewport.setAttribute('aria-label', alt)
  dock.className = 'pano-tools'
  hint.className = 'pano-note'
  hint.textContent = '全景载入中'
  dock.innerHTML =
    '<button aria-label="缩小全景">−</button><button title="回到初始视角" aria-label="回到初始视角">复位</button><button aria-label="放大全景">＋</button>'
  stage.append(viewport, hint, dock)
  let yaw = 0.28,
    pitch = -0.21,
    angle = 71,
    ready = false,
    draw,
    dispose,
    frame = 0
  const img = new Image(),
    points = new Map()
  function resize() {
    const w = viewport.clientWidth,
      h = viewport.clientHeight
    if (!w || !h) return
    const resolution = Math.min(devicePixelRatio || 1, 2, 3840 / Math.max(w, h))
    canvas.width = Math.round(w * resolution)
    canvas.height = Math.round(h * resolution)
    paint()
  }
  function paint() {
    if (frame || !ready || signal.aborted) return
    frame = requestAnimationFrame(() => {
      frame = 0
      draw()
    })
  }
  function install() {
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, depth: false })
    if (!gl) throw Error()
    const program = gl.createProgram()
    function compile(type, source) {
      const shader = gl.createShader(type)
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error()
      gl.attachShader(program, shader)
      gl.deleteShader(shader)
    }
    compile(gl.VERTEX_SHADER, 'attribute vec2 a;varying vec2 p;void main(){p=a;gl_Position=vec4(a,0.,1.);}')
    compile(
      gl.FRAGMENT_SHADER,
      `precision highp float;
   varying vec2 p;
   uniform sampler2D panorama;
   uniform vec4 lens;
   void main(){
    vec3 v=normalize(vec3(p.x*lens.w*lens.z,p.y*lens.z,1.0));
    float c=cos(lens.y),s=sin(lens.y);
    v.yz=mat2(c,-s,s,c)*v.yz;
    vec2 uv=vec2(fract(.5+(atan(v.x,v.z)+lens.x)/6.28318530718),.5-asin(clamp(v.y,-1.,1.))/3.14159265359);
    gl_FragColor=texture2D(panorama,uv);
   }`,
    )
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error()
    gl.useProgram(program)
    const quad = gl.createBuffer(),
      attr = gl.getAttribLocation(program, 'a'),
      lens = gl.getUniformLocation(program, 'lens')
    gl.bindBuffer(gl.ARRAY_BUFFER, quad)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(attr)
    gl.vertexAttribPointer(attr, 2, gl.FLOAT, false, 0, 0)
    const texture = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, texture)
    for (const param of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(gl.TEXTURE_2D, param, gl.LINEAR)
    for (const param of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, param, gl.CLAMP_TO_EDGE)
    let source = img
    const max = gl.getParameter(gl.MAX_TEXTURE_SIZE)
    if (max < img.naturalWidth) {
      source = document.createElement('canvas')
      source.width = max
      source.height = max / 2
      source.getContext('2d').drawImage(img, 0, 0, max, max / 2)
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
    if (gl.getError() !== gl.NO_ERROR) throw Error()
    draw = () => {
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.uniform4f(lens, yaw, pitch, Math.tan((angle * TAU) / 720), canvas.width / canvas.height)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    }
    dispose = () => {
      gl.deleteTexture(texture)
      gl.deleteBuffer(quad)
      gl.deleteProgram(program)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
    on(canvas, 'webglcontextlost', fallback)
    viewport.append(canvas)
    viewport.dataset.mode = 'sphere'
  }
  function fallback() {
    if (signal.aborted) return
    canvas.remove()
    viewport.dataset.mode = 'cylinder'
    viewport.style.backgroundImage = 'url("' + src + '")'
    draw = () => {
      const h = Math.max((viewport.clientHeight * 180) / angle, viewport.clientWidth * 0.5)
      viewport.style.backgroundSize = 'auto ' + h + 'px'
      viewport.style.backgroundPosition =
        viewport.clientWidth / 2 -
        h * (1 + (2 * yaw) / TAU) +
        'px ' +
        Math.min(
          0,
          Math.max(viewport.clientHeight - h, (viewport.clientHeight - h) / 2 + (pitch * h) / Math.PI),
        ) +
        'px'
    }
    paint()
  }
  function loaded() {
    if (signal.aborted) return
    try {
      install()
    } catch {
      fallback()
    }
    ready = true
    resize()
    hint.textContent = '拖动环顾 · 缩放看细节'
  }
  img.onload = loaded
  img.onerror = () => {
    if (!signal.aborted) {
      fallback()
      ready = true
      resize()
      hint.textContent = '拖动环顾'
    }
  }
  if (location.protocol === 'file:' && !window.summitTexture) {
    const script = document.createElement('script')
    script.src = 'globe.js'
    script.onload = () => {
      if (!signal.aborted) img.src = window.summitTexture || src
      script.remove()
    }
    script.onerror = () => {
      img.src = src
      script.remove()
    }
    document.head.append(script)
  } else img.src = window.summitTexture || src
  function change(x = 0, y = 0, z = 1) {
    hint.hidden = true
    yaw = (yaw + x) % TAU
    pitch = Math.max(-1.54, Math.min(1.54, pitch + y))
    angle = Math.max(29, Math.min(97, angle * z))
    paint()
  }
  dock.children[0].onclick = () => change(0, 0, 1.18)
  dock.children[1].onclick = () => {
    yaw = 0.28
    pitch = -0.21
    angle = 71
    change()
  }
  dock.children[2].onclick = () => change(0, 0, 1 / 1.18)
  on(window, 'resize', resize)
  on(
    window,
    'keydown',
    (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const moves = {
        ArrowLeft: [-0.12],
        ArrowRight: [0.12],
        ArrowUp: [0, 0.1],
        ArrowDown: [0, -0.1],
        '+': [0, 0, 0.85],
        '-': [0, 0, 1.18],
      }
      if (moves[e.key]) {
        e.preventDefault()
        e.stopPropagation()
        change(...moves[e.key])
      }
    },
    { capture: true },
  )
  on(
    viewport,
    'wheel',
    (e) => {
      e.preventDefault()
      change(0, 0, Math.exp(Math.min(0.17, Math.max(-0.17, e.deltaY * 0.0015))))
    },
    { passive: false },
  )
  on(viewport, 'pointerdown', (e) => {
    viewport.setPointerCapture(e.pointerId)
    points.set(e.pointerId, [e.clientX, e.clientY])
  })
  function spread() {
    const [a, b] = points.values()
    return Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1]))
  }
  on(viewport, 'pointermove', (e) => {
    const prev = points.get(e.pointerId)
    if (!prev) return
    const multi = points.size > 1,
      dist = multi ? spread() : 0
    points.set(e.pointerId, [e.clientX, e.clientY])
    const r = (angle * TAU) / 360 / viewport.clientHeight
    if (multi) change(0, 0, dist / spread())
    else change((prev[0] - e.clientX) * r, (e.clientY - prev[1]) * r)
  })
  for (const name of ['lostpointercapture', 'pointerup', 'pointercancel'])
    on(viewport, name, (e) => points.delete(e.pointerId))
  return () => {
    signaler.abort()
    cancelAnimationFrame(frame)
    img.onload = img.onerror = null
    dispose?.()
  }
}
