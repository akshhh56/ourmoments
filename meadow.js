// ============================================================
// LIVING 3D FLOWER MEADOW — Full Meadow Background
// Supports Morning (6am–5pm), Golden Hour (5pm–7pm), Night (7pm–6am)
// ============================================================
(function () {
  'use strict';

  function getAutoMood() {
    const h = new Date().getHours();
    if (h >= 19 || h < 6) return 'night';
    if (h >= 17 && h < 19) return 'golden';
    return 'morning';
  }

  function hasWebGL() {
    try {
      const c = document.createElement('canvas');
      return !!(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl')));
    } catch (e) { return false; }
  }

  window.initFullMeadow = function (containerId) {
    const container = document.getElementById(containerId || 'meadow-bg');
    if (!container || !hasWebGL() || typeof THREE === 'undefined') return null;

    function hash2(x, z) {
      const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
      return s - Math.floor(s);
    }
    function valueNoise(x, z) {
      const ix = Math.floor(x), iz = Math.floor(z);
      const fx = x - ix, fz = z - iz;
      const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
      const a = hash2(ix, iz), b = hash2(ix + 1, iz), c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
      return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
    }
    function fbm(x, z) {
      return valueNoise(x, z) * 0.58 + valueNoise(x * 2.1 + 11.4, z * 2.1 - 7.3) * 0.28 + valueNoise(x * 4.3 - 3.2, z * 4.3 + 5.7) * 0.14;
    }
    function getTerrainHeight(x, z) {
      return Math.sin(x * 0.032) * Math.cos(z * 0.028) * 1.45 +
             Math.sin(x * 0.07 + 1.2) * Math.sin(z * 0.06 - 0.8) * 0.55 +
             (fbm(x * 0.08, z * 0.08) - 0.5) * 0.45;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.15, 520);
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const MOODS = {
      golden: {
        zenith: new THREE.Color('#4d6fa6'), mid: new THREE.Color('#e8b2a2'), horizon: new THREE.Color('#ffebb8'),
        sunColor: new THREE.Color('#fff7d6'), sunDir: new THREE.Vector3(0.08, 0.16, -1.0).normalize(),
        fogColor: new THREE.Color('#f7d5b2'), fogDensity: 0.0068,
        hemiSky: 0xffe8c8, hemiGround: 0x3b5822, hemiInt: 1.05,
        dirColor: 0xffd79e, dirInt: 1.15, cloudOpacity: 0.58, cloudTint: 0xffe6d2, moteColor: 0xfff0b8, exposure: 1.08
      },
      morning: {
        zenith: new THREE.Color('#4993d8'), mid: new THREE.Color('#9fd1f5'), horizon: new THREE.Color('#f5fbff'),
        sunColor: new THREE.Color('#fffef2'), sunDir: new THREE.Vector3(0.28, 0.34, -0.9).normalize(),
        fogColor: new THREE.Color('#dceef8'), fogDensity: 0.0058,
        hemiSky: 0xeaf6ff, hemiGround: 0x456b2b, hemiInt: 1.15,
        dirColor: 0xfff7e0, dirInt: 1.1, cloudOpacity: 0.65, cloudTint: 0xffffff, moteColor: 0xffffff, exposure: 1.05
      },
      night: {
        zenith: new THREE.Color('#1d1e4a'), mid: new THREE.Color('#70487d'), horizon: new THREE.Color('#f29c83'),
        sunColor: new THREE.Color('#ffd3a3'), sunDir: new THREE.Vector3(-0.06, 0.08, -1.0).normalize(),
        fogColor: new THREE.Color('#8e6485'), fogDensity: 0.0078,
        hemiSky: 0xc29bd6, hemiGround: 0x20331e, hemiInt: 0.85,
        dirColor: 0xffa88a, dirInt: 0.9, cloudOpacity: 0.42, cloudTint: 0xdba0b0, moteColor: 0xffe19c, exposure: 0.98
      }
    };

    let targetMood = MOODS[getAutoMood()] || MOODS.golden;
    const fog = new THREE.FogExp2(targetMood.fogColor.getHex(), targetMood.fogDensity);
    scene.fog = fog;
    const hemiLight = new THREE.HemisphereLight(targetMood.hemiSky, targetMood.hemiGround, targetMood.hemiInt);
    scene.add(hemiLight);
    const dirLight = new THREE.DirectionalLight(targetMood.dirColor, targetMood.dirInt);
    dirLight.position.set(12, 26, -60);
    scene.add(dirLight);

    const skyUniforms = {
      uZenith: { value: targetMood.zenith.clone() },
      uMid: { value: targetMood.mid.clone() },
      uHorizon: { value: targetMood.horizon.clone() },
      uSunColor: { value: targetMood.sunColor.clone() },
      uSunDir: { value: targetMood.sunDir.clone() }
    };
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: skyUniforms,
      vertexShader: 'varying vec3 vWorldDir; void main(){ vec4 wp=modelMatrix*vec4(position,1.0); vWorldDir=normalize(position); gl_Position=projectionMatrix*viewMatrix*wp; }',
      fragmentShader: `
        uniform vec3 uZenith, uMid, uHorizon, uSunColor, uSunDir;
        varying vec3 vWorldDir;
        void main() {
          vec3 d = normalize(vWorldDir);
          float h = clamp(d.y, 0.0, 1.0);
          vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.28, h));
          col = mix(col, uZenith, smoothstep(0.22, 0.85, h));
          float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
          col += uSunColor * (pow(sunDot, 7.0) * 0.65 + smoothstep(0.992, 0.9985, sunDot) * 1.15);
          gl_FragColor = vec4(col, 1.0);
        }`
    });
    scene.add(new THREE.Mesh(new THREE.SphereGeometry(440, 32, 20), skyMat));

    function createCloudTexture() {
      const c = document.createElement('canvas'); c.width = 256; c.height = 128;
      const ctx = c.getContext('2d');
      [[75,76,42],[118,60,52],[164,70,44],[194,80,32],[50,84,28],[138,82,42]].forEach(([x,y,r]) => {
        const g = ctx.createRadialGradient(x,y,r*0.1,x,y,r);
        g.addColorStop(0,'rgba(255,255,255,0.85)'); g.addColorStop(0.55,'rgba(255,250,245,0.42)'); g.addColorStop(1,'rgba(255,255,255,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.fill();
      });
      return new THREE.CanvasTexture(c);
    }
    const cloudMat = new THREE.MeshBasicMaterial({ map: createCloudTexture(), transparent: true, opacity: targetMood.cloudOpacity, color: targetMood.cloudTint, depthWrite: false, fog: false });
    const cloudGroup = new THREE.Group();
    for (let i = 0; i < 16; i++) {
      const w = 44 + Math.random() * 74, h = w * (0.38 + Math.random() * 0.14);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), cloudMat);
      const angle = (i / 16) * Math.PI * 2 + (Math.random() - 0.5) * 0.28, dist = 200 + Math.random() * 90;
      m.position.set(Math.cos(angle) * dist, 28 + Math.random() * 44, Math.sin(angle) * dist);
      m.lookAt(0, m.position.y * 0.5, 0);
      m.userData = { angle, dist, speed: 0.004 + Math.random() * 0.005 };
      cloudGroup.add(m);
    }
    scene.add(cloudGroup);

    const groundGeo = new THREE.PlaneGeometry(340, 340, 100, 100);
    groundGeo.rotateX(-Math.PI / 2);
    const posAttr = groundGeo.attributes.position, colors = [], col = new THREE.Color();
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i), z = posAttr.getZ(i);
      posAttr.setY(i, getTerrainHeight(x, z));
      const n = fbm(x * 0.055 + 4.1, z * 0.055 - 2.3);
      col.setHSL(0.24 + (n - 0.5) * 0.055, 0.52 + n * 0.14, 0.17 + n * 0.13);
      colors.push(col.r, col.g, col.b);
    }
    groundGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    groundGeo.computeVertexNormals();
    scene.add(new THREE.Mesh(groundGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0.0 })));

    function createPoppyTexture(inner, outer, center) {
      const c = document.createElement('canvas'); c.width = c.height = 256;
      const ctx = c.getContext('2d'), cx = 128, cy = 128;
      for (let i = 0; i < 5; i++) {
        ctx.save(); ctx.translate(cx, cy); ctx.rotate((i / 5) * Math.PI * 2);
        const g = ctx.createRadialGradient(0,-14,6,0,-56,76); g.addColorStop(0,inner); g.addColorStop(0.65,outer); g.addColorStop(1,outer);
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0,0); ctx.bezierCurveTo(-56,-18,-68,-96,-12,-108); ctx.quadraticCurveTo(0,-112,12,-108); ctx.bezierCurveTo(68,-96,56,-18,0,0); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      const cg = ctx.createRadialGradient(cx,cy,4,cx,cy,28); cg.addColorStop(0,center); cg.addColorStop(1,'rgba(20,10,8,0)');
      ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(cx,cy,28,0,Math.PI*2); ctx.fill();
      ctx.fillStyle = '#f8d26a';
      for (let s = 0; s < 14; s++) { const a = (s/14)*Math.PI*2; ctx.beginPath(); ctx.arc(cx+Math.cos(a)*18, cy+Math.sin(a)*18, 3, 0, Math.PI*2); ctx.fill(); }
      const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding; return tex;
    }
    function createDaisyTexture(p1, p2, center) {
      const c = document.createElement('canvas'); c.width = c.height = 256;
      const ctx = c.getContext('2d'), cx = 128, cy = 128;
      for (let i = 0; i < 14; i++) {
        ctx.save(); ctx.translate(cx, cy); ctx.rotate((i/14)*Math.PI*2);
        const g = ctx.createLinearGradient(0,-12,0,-112); g.addColorStop(0,p1); g.addColorStop(1,p2);
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0,-10); ctx.quadraticCurveTo(-20,-68,-5,-110); ctx.quadraticCurveTo(0,-116,5,-110); ctx.quadraticCurveTo(20,-68,0,-10); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      const cg = ctx.createRadialGradient(cx,cy,4,cx,cy,32); cg.addColorStop(0,'#ffe378'); cg.addColorStop(1,center);
      ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(cx,cy,30,0,Math.PI*2); ctx.fill();
      const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding; return tex;
    }
    function createSunflowerTexture() {
      const c = document.createElement('canvas'); c.width = c.height = 256;
      const ctx = c.getContext('2d'), cx = 128, cy = 128;
      for (let layer = 0; layer < 2; layer++) {
        for (let i = 0; i < 20; i++) {
          ctx.save(); ctx.translate(cx, cy); ctx.rotate((i/20)*Math.PI*2 + layer*0.15);
          const g = ctx.createLinearGradient(0,-34,0,-118); g.addColorStop(0,'#d47c08'); g.addColorStop(0.5,'#ffbe1a'); g.addColorStop(1,'#ffde47');
          ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0,-30); ctx.quadraticCurveTo(-16,-78,0,-120); ctx.quadraticCurveTo(16,-78,0,-30); ctx.closePath(); ctx.fill();
          ctx.restore();
        }
      }
      const cg = ctx.createRadialGradient(cx,cy,6,cx,cy,50); cg.addColorStop(0,'#4a2912'); cg.addColorStop(1,'#2d180a');
      ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(cx,cy,48,0,Math.PI*2); ctx.fill();
      const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding; return tex;
    }
    function createLavenderTexture() {
      const c = document.createElement('canvas'); c.width = 128; c.height = 384;
      const ctx = c.getContext('2d');
      ctx.strokeStyle = '#3b7328'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(64,382); ctx.quadraticCurveTo(60,210,64,24); ctx.stroke();
      const shades = ['#6d3fa8','#8d5bd4','#b487f5','#7e4dc2','#9d6ee3'];
      for (let y = 26; y <= 248; y += 12) {
        const p = (y-26)/222, spread = 8 + Math.sin(p*Math.PI*0.92)*28;
        for (let i = 0; i < 4; i++) {
          ctx.fillStyle = shades[Math.floor(Math.random()*shades.length)];
          ctx.beginPath(); ctx.ellipse(64+(Math.random()-0.5)*spread*1.8, y+(Math.random()-0.5)*10, 9, 12, 0, 0, Math.PI*2); ctx.fill();
        }
      }
      const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding; return tex;
    }
    function createGrassTexture() {
      const c = document.createElement('canvas'); c.width = 128; c.height = 192;
      const ctx = c.getContext('2d');
      [[22,-16,12,130],[42,-8,10,152],[64,4,11,178],[82,14,10,148],[104,22,11,124]].forEach(([x,lean,w,h]) => {
        const g = ctx.createLinearGradient(x,192,x+lean,192-h); g.addColorStop(0,'#1e4a16'); g.addColorStop(0.55,'#468a29'); g.addColorStop(1,'#8cc94e');
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x-w/2,192); ctx.quadraticCurveTo(x+lean*0.45,192-h*0.55,x+lean,192-h); ctx.quadraticCurveTo(x+lean*0.45,192-h*0.55,x+w/2,192); ctx.closePath(); ctx.fill();
      });
      const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding; return tex;
    }

    const windUniforms = { uTime: { value: 0 }, uWindStrength: { value: 1.0 } };
    function makeWindMaterial(tex, opts = {}) {
      const mat = new THREE.MeshBasicMaterial({ map: tex, alphaTest: opts.alphaTest || 0.4, side: THREE.DoubleSide, color: opts.color || 0xffffff });
      const amp = opts.swayAmp !== undefined ? opts.swayAmp : 0.16, base = opts.swayBase || 0.0;
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uTime = windUniforms.uTime;
        shader.uniforms.uWindStrength = windUniforms.uWindStrength;
        shader.vertexShader = 'uniform float uTime; uniform float uWindStrength;\n' + shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `
          #include <begin_vertex>
          vec4 ip = vec4(0.0,0.0,0.0,1.0);
          #ifdef USE_INSTANCING
            ip = instanceMatrix * ip;
          #endif
          float f = max(0.0, transformed.y + ${base.toFixed(2)});
          float ph = ip.x * 0.18 + ip.z * 0.14;
          float sw = (sin(uTime * 1.45 + ph) * 0.7 + sin(uTime * 2.6 + ph * 1.7) * 0.3) * ${amp.toFixed(3)} * uWindStrength * f;
          transformed.x += sw; transformed.z += sw * 0.45;
        `);
      };
      return mat;
    }

    const dummy = new THREE.Object3D();
    function createCuppedHeadGeo(r) {
      const g = new THREE.PlaneGeometry(r*2, r*2, 2, 2);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setZ(i, Math.hypot(p.getX(i), p.getY(i)) * 0.24);
      g.computeVertexNormals(); return g;
    }
    function createCrossedGeo(w, h) {
      const p1 = new THREE.PlaneGeometry(w, h); p1.translate(0, h/2, 0);
      const p2 = new THREE.PlaneGeometry(w, h); p2.rotateY(Math.PI/2); p2.translate(0, h/2, 0);
      const pos = new Float32Array(p1.attributes.position.array.length + p2.attributes.position.array.length);
      pos.set(p1.attributes.position.array, 0); pos.set(p2.attributes.position.array, p1.attributes.position.array.length);
      const uv = new Float32Array(p1.attributes.uv.array.length + p2.attributes.uv.array.length);
      uv.set(p1.attributes.uv.array, 0); uv.set(p2.attributes.uv.array, p1.attributes.uv.array.length);
      const o = p1.attributes.position.count, idx = new Uint16Array(p1.index.array.length + p2.index.array.length);
      idx.set(p1.index.array, 0); for (let i=0;i<p2.index.array.length;i++) idx[p1.index.array.length+i] = p2.index.array[i] + o;
      const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.BufferAttribute(pos, 3)); m.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); m.setIndex(new THREE.BufferAttribute(idx, 1)); m.computeVertexNormals(); return m;
    }

    // Grass
    const grassMesh = new THREE.InstancedMesh(createCrossedGeo(0.75, 0.95), makeWindMaterial(createGrassTexture(), { alphaTest: 0.35, swayAmp: 0.22 }), 6500);
    for (let i = 0; i < 6500; i++) {
      const r = Math.pow(Math.random(), 0.72) * 110, a = Math.random() * Math.PI * 2, x = Math.cos(a)*r, z = Math.sin(a)*r;
      dummy.position.set(x, getTerrainHeight(x, z) - 0.06, z); dummy.rotation.set(0, Math.random()*Math.PI, 0);
      const s = 0.7 + Math.random()*1.1; dummy.scale.set(s, 0.65+Math.random()*0.85, s); dummy.updateMatrix(); grassMesh.setMatrixAt(i, dummy.matrix);
    }
    grassMesh.instanceMatrix.needsUpdate = true; scene.add(grassMesh);

    // Poppies, Cosmos, Daisies
    const stemGeo = new THREE.PlaneGeometry(0.065, 1.0); stemGeo.translate(0, 0.5, 0);
    const stemMat = makeWindMaterial(null, { alphaTest: 0, color: 0x3b7826, swayAmp: 0.16 }); stemMat.map = null;
    const STYLES = [
      { tex: createPoppyTexture('#5e0d0c','#eb3b2d','#1c0e0c'), count: 1600, r: 0.40, minH: 0.7, maxH: 1.35 },
      { tex: createPoppyTexture('#9c220c','#ff7b3b','#331208'), count: 1100, r: 0.38, minH: 0.65, maxH: 1.3 },
      { tex: createPoppyTexture('#d94689','#ff9ecc','#d48d11'), count: 1200, r: 0.39, minH: 0.85, maxH: 1.55 },
      { tex: createPoppyTexture('#cc7c08','#ffe14a','#59330a'), count: 1000, r: 0.36, minH: 0.6, maxH: 1.25 },
      { tex: createDaisyTexture('#fffdf9','#eef1f5','#f5a918'), count: 1100, r: 0.35, minH: 0.55, maxH: 1.2 }
    ];
    const totalStems = STYLES.reduce((s, f) => s + f.count, 0);
    const stemMesh = new THREE.InstancedMesh(stemGeo, stemMat, totalStems);
    let si = 0; const headGeo = createCuppedHeadGeo(1.0);
    STYLES.forEach(st => {
      const hm = new THREE.InstancedMesh(headGeo, makeWindMaterial(st.tex, { alphaTest: 0.4, swayAmp: 0.12, swayBase: 1.0 }), st.count);
      for (let i = 0; i < st.count; i++) {
        const rad = Math.pow(Math.random(), 0.78) * 110, a = Math.random()*Math.PI*2, x = Math.cos(a)*rad, z = Math.sin(a)*rad;
        const by = getTerrainHeight(x, z), h = st.minH + Math.random()*(st.maxH-st.minH), hs = st.r*(0.8+Math.random()*0.5);
        dummy.position.set(x, by-0.05, z); dummy.rotation.set((Math.random()-0.5)*0.12, Math.random()*Math.PI, (Math.random()-0.5)*0.12); dummy.scale.set(1, h, 1); dummy.updateMatrix(); stemMesh.setMatrixAt(si++, dummy.matrix);
        dummy.position.set(x, by+h-0.03, z); dummy.rotation.set(-Math.PI*0.34+(Math.random()-0.5)*0.35, Math.random()*Math.PI*2, 0); dummy.scale.set(hs, hs, hs); dummy.updateMatrix(); hm.setMatrixAt(i, dummy.matrix);
      }
      hm.instanceMatrix.needsUpdate = true; scene.add(hm);
    });
    stemMesh.instanceMatrix.needsUpdate = true; scene.add(stemMesh);

    // Lavender
    const lavMesh = new THREE.InstancedMesh(createCrossedGeo(0.56, 2.05), makeWindMaterial(createLavenderTexture(), { alphaTest: 0.35, swayAmp: 0.15 }), 950);
    for (let i = 0; i < 950; i++) {
      const r = Math.pow(Math.random(), 0.78) * 105, a = Math.random()*Math.PI*2, x = Math.cos(a)*r, z = Math.sin(a)*r;
      dummy.position.set(x, getTerrainHeight(x, z)-0.06, z); dummy.rotation.set(0, Math.random()*Math.PI, 0);
      const sc = 0.75 + Math.random()*0.7; dummy.scale.set(sc, 0.8+Math.random()*0.6, sc); dummy.updateMatrix(); lavMesh.setMatrixAt(i, dummy.matrix);
    }
    lavMesh.instanceMatrix.needsUpdate = true; scene.add(lavMesh);

    // Sunflowers
    const sunStem = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.11, 1.0).translate(0,0.5,0), stemMat, 360);
    const sunHead = new THREE.InstancedMesh(createCuppedHeadGeo(0.72), makeWindMaterial(createSunflowerTexture(), { alphaTest: 0.42, swayAmp: 0.08, swayBase: 2.2 }), 360);
    for (let i = 0; i < 360; i++) {
      const isH = i < 220, r = isH ? 42+Math.random()*60 : 12+Math.random()*38, a = Math.random()*Math.PI*2;
      const x = Math.cos(a)*r, z = Math.sin(a)*r, y = getTerrainHeight(x, z), h = 2.4+Math.random()*1.5, hs = 0.78+Math.random()*0.48;
      dummy.position.set(x, y-0.08, z); dummy.rotation.set(0, Math.random()*Math.PI, 0); dummy.scale.set(1, h, 1); dummy.updateMatrix(); sunStem.setMatrixAt(i, dummy.matrix);
      dummy.position.set(x, y+h-0.08, z); dummy.rotation.set(-0.18, Math.atan2(-x,-z), 0); dummy.scale.set(hs, hs, hs); dummy.updateMatrix(); sunHead.setMatrixAt(i, dummy.matrix);
    }
    sunStem.instanceMatrix.needsUpdate = true; sunHead.instanceMatrix.needsUpdate = true;
    scene.add(sunStem); scene.add(sunHead);

    // Golden pollen motes
    const mc = 360, mp = new Float32Array(mc*3), ms = new Float32Array(mc);
    for (let i=0;i<mc;i++) { mp[i*3]=(Math.random()-0.5)*120; mp[i*3+1]=1.2+Math.random()*9; mp[i*3+2]=(Math.random()-0.5)*120; ms[i]=Math.random()*6.28; }
    const mGeo = new THREE.BufferGeometry(); mGeo.setAttribute('position', new THREE.BufferAttribute(mp, 3));
    const mMat = new THREE.PointsMaterial({ size: 0.36, transparent: true, opacity: 0.72, depthWrite: false, blending: THREE.AdditiveBlending, color: targetMood.moteColor });
    scene.add(new THREE.Points(mGeo, mMat));

    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });

    const tmpCol = new THREE.Color();
    let glideT = 0, last = performance.now();
    function animate(now) {
      requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - last) * 0.001); last = now;
      windUniforms.uTime.value += dt * 1.1; glideT += dt * 0.14;
      const k = Math.min(1, dt * 2.2);
      skyUniforms.uZenith.value.lerp(targetMood.zenith, k); skyUniforms.uMid.value.lerp(targetMood.mid, k);
      skyUniforms.uHorizon.value.lerp(targetMood.horizon, k); skyUniforms.uSunColor.value.lerp(targetMood.sunColor, k);
      skyUniforms.uSunDir.value.lerp(targetMood.sunDir, k).normalize();
      fog.color.lerp(targetMood.fogColor, k); fog.density = THREE.MathUtils.lerp(fog.density, targetMood.fogDensity, k);
      hemiLight.color.lerp(tmpCol.setHex(targetMood.hemiSky), k); hemiLight.groundColor.lerp(tmpCol.setHex(targetMood.hemiGround), k);
      hemiLight.intensity = THREE.MathUtils.lerp(hemiLight.intensity, targetMood.hemiInt, k);
      cloudMat.opacity = THREE.MathUtils.lerp(cloudMat.opacity, targetMood.cloudOpacity, k);
      mMat.color.lerp(tmpCol.setHex(targetMood.moteColor), k);

      const x = Math.sin(glideT) * 32, z = 18 + Math.cos(glideT * 2) * 22;
      const gy = getTerrainHeight(x, z);
      camera.position.set(x, gy + 2.2 + Math.sin(glideT * 1.5) * 0.5, z);
      camera.lookAt(Math.sin(glideT + 0.2) * 32, gy + 1.15, z - 12);

      const arr = mGeo.attributes.position.array;
      for (let i = 0; i < mc; i++) arr[i*3+1] += Math.sin(windUniforms.uTime.value * 0.9 + ms[i]) * 0.004;
      mGeo.attributes.position.needsUpdate = true;
      renderer.render(scene, camera);
    }
    requestAnimationFrame(animate);

    return {
      setMood(key) { if (MOODS[key]) targetMood = MOODS[key]; }
    };
  };
})();