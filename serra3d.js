/* PhytoSight · modelli 3D della serra (prototipo, modulo 1.000 m², campo da 1 ettaro).
   Usato sia dall'app (vista 3D) sia dal renderer del video. Richiede THREE r128 globale. */
(function (root) {
  'use strict';

  const DEG = Math.PI / 180;

  function M(color, o) {
    return new THREE.MeshStandardMaterial(Object.assign({ color: color, roughness: 0.82, metalness: 0 }, o || {}));
  }
  function glassMat(o) {
    return new THREE.MeshPhysicalMaterial(Object.assign({
      color: 0xdff2ff, transparent: true, opacity: 0.16, roughness: 0.08, metalness: 0,
      side: THREE.DoubleSide, depthWrite: false
    }, o || {}));
  }
  function mesh(geo, mat, shadow) {
    const m = new THREE.Mesh(geo, mat);
    if (shadow !== false) { m.castShadow = true; m.receiveShadow = true; }
    return m;
  }
  function box(w, h, d, mat, x, y, z) {
    const m = mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x || 0, y || 0, z || 0);
    return m;
  }
  function cyl(rt, rb, h, mat, seg) {
    return mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 16), mat);
  }
  /* barra tra due punti (per telai, tubi) */
  function bar(a, b, r, mat, square) {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    const geo = square ? new THREE.BoxGeometry(r * 2, len, r * 2) : new THREE.CylinderGeometry(r, r, len, 8);
    const m = mesh(geo, mat);
    m.position.copy(a).addScaledVector(dir, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return m;
  }
  function tag(obj, id) {
    obj.traverse(function (o) { o.userData.hotspot = id; });
    return obj;
  }
  function rand(seed) {
    let s = seed >>> 0;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }

  /* ---------- texture generate al volo ---------- */
  let _pvTex = null;
  function pvTexture() {
    if (_pvTex) return _pvTex;
    const c = document.createElement('canvas'); c.width = 256; c.height = 160;
    const g = c.getContext('2d');
    g.fillStyle = '#0e1f3d'; g.fillRect(0, 0, 256, 160);
    for (let i = 0; i < 10; i++) for (let j = 0; j < 6; j++) {
      const grd = g.createLinearGradient(0, j * 26, 0, j * 26 + 24);
      grd.addColorStop(0, '#1d3d78'); grd.addColorStop(1, '#13295a');
      g.fillStyle = grd; g.fillRect(4 + i * 25, 4 + j * 26, 23, 24);
    }
    g.strokeStyle = 'rgba(210,225,255,.35)'; g.lineWidth = 1;
    for (let i = 0; i <= 10; i++) { g.beginPath(); g.moveTo(3 + i * 25, 2); g.lineTo(3 + i * 25, 158); g.stroke(); }
    g.strokeStyle = '#c9d3df'; g.lineWidth = 4; g.strokeRect(1, 1, 254, 158);
    _pvTex = new THREE.CanvasTexture(c);
    return _pvTex;
  }
  function skyTexture(top, mid, bottom) {
    const c = document.createElement('canvas'); c.width = 2; c.height = 256;
    const g = c.getContext('2d');
    const grd = g.createLinearGradient(0, 0, 0, 256);
    grd.addColorStop(0, top); grd.addColorStop(0.62, mid); grd.addColorStop(1, bottom);
    g.fillStyle = grd; g.fillRect(0, 0, 2, 256);
    const t = new THREE.CanvasTexture(c);
    return t;
  }
  function grassTexture(seed) {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d'); const r = rand(seed || 7);
    g.fillStyle = '#638a49'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) {
      const v = r();
      g.fillStyle = v < 0.5 ? 'rgba(96,135,62,.55)' : (v < 0.8 ? 'rgba(140,170,92,.5)' : 'rgba(170,160,110,.35)');
      g.fillRect(r() * 256, r() * 256, 2 + r() * 3, 2 + r() * 3);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }

  /* ---------- ambiente: cielo, luci, terreno ---------- */
  function environment(scene, opts) {
    opts = opts || {};
    const night = !!opts.night;
    const golden = !!opts.golden;
    const size = opts.ground || 400;
    const env = { lights: {} };
    if (night) {
      scene.background = skyTexture('#050b1c', '#0f1f3c', '#1d2c48');
      scene.fog = new THREE.Fog(0x16233d, size * 0.25, size * 1.1);
    } else if (golden) {
      scene.background = skyTexture('#5f9fe3', '#bcd6ec', '#e3ebe6');
      scene.fog = new THREE.Fog(0xd8e3e2, size * 0.4, size * 1.35);
    } else {
      scene.background = skyTexture('#5d9be0', '#bcd8f2', '#e6f0f6');
      scene.fog = new THREE.Fog(0xdbe8f1, size * 0.35, size * 1.3);
    }
    const hemi = new THREE.HemisphereLight(night ? 0x2a3d66 : 0xdcecff, night ? 0x0b0f14 : 0x5a6b3c, night ? 0.35 : 0.72);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(night ? 0x8fa8ff : (golden ? 0xffcf94 : 0xfff3dc), night ? 0.25 : (golden ? 1.25 : 1.05));
    const sp = opts.sunPos || (golden ? [ -60, 38, -70 ] : [ 30, 60, -40 ]);
    sun.position.set(sp[0], sp[1], sp[2]);
    sun.castShadow = true;
    const sh = opts.shadowSize || 30;
    sun.shadow.mapSize.set(opts.shadowRes || 2048, opts.shadowRes || 2048);
    sun.shadow.camera.left = -sh; sun.shadow.camera.right = sh;
    sun.shadow.camera.top = sh; sun.shadow.camera.bottom = -sh;
    sun.shadow.camera.near = 1; sun.shadow.camera.far = 400;
    sun.shadow.bias = -0.0006;
    scene.add(sun); scene.add(sun.target);
    env.lights.hemi = hemi; env.lights.sun = sun;

    const gt = grassTexture(11);
    gt.repeat.set(size / 6, size / 6);
    const ground = mesh(new THREE.PlaneGeometry(size * 2.4, size * 2.4), M(night ? 0x2b3a2a : 0xffffff, { map: gt, roughness: 1 }), false);
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
    scene.add(ground);
    env.ground = ground;
    return env;
  }

  /* ---------- piante ---------- */
  const LEAF = [0x4caf50, 0x5cbd5a, 0x3e9c48, 0x6cc65f];
  function lettuce(r, sick) {
    const g = new THREE.Group();
    const n = 7;
    for (let i = 0; i < n; i++) {
      const col = sick ? 0xc9b237 : LEAF[i % LEAF.length];
      const leaf = mesh(new THREE.SphereGeometry(0.06, 10, 8), M(col, { roughness: 0.6 }));
      const a = (i / n) * Math.PI * 2 + r() * 0.4;
      leaf.scale.set(1.25, 0.42, 0.75);
      leaf.position.set(Math.cos(a) * 0.045, 0.03 + r() * 0.01, Math.sin(a) * 0.045);
      leaf.rotation.y = -a;
      leaf.rotation.z = 0.35;
      g.add(leaf);
    }
    const heart = mesh(new THREE.SphereGeometry(0.04, 10, 8), M(sick ? 0xd8c64e : 0x8fd96d, { roughness: 0.6 }));
    heart.position.y = 0.05; heart.scale.y = 0.8; g.add(heart);
    return g;
  }
  function basil(r) {
    const g = new THREE.Group();
    const stem = cyl(0.006, 0.008, 0.12, M(0x4f7d33)); stem.position.y = 0.06; g.add(stem);
    for (let i = 0; i < 9; i++) {
      const leaf = mesh(new THREE.SphereGeometry(0.03, 8, 6), M(i % 2 ? 0x2f8f3d : 0x3aa046, { roughness: 0.5 }));
      const a = i * 2.4;
      leaf.position.set(Math.cos(a) * 0.04, 0.05 + (i / 9) * 0.1, Math.sin(a) * 0.04);
      leaf.scale.set(1.2, 0.45, 0.8);
      g.add(leaf);
    }
    return g;
  }
  function tomato(r, sick) {
    const g = new THREE.Group();
    const stake = cyl(0.006, 0.006, 0.7, M(0xb08a5a)); stake.position.set(0.05, 0.35, 0); g.add(stake);
    const stem = cyl(0.008, 0.011, 0.55, M(0x4d7a2c)); stem.position.y = 0.275; g.add(stem);
    const leafMat = M(sick ? 0xc7b03a : 0x3f9a45, { roughness: 0.6 });
    const sickMat = M(0x8a6a2a, { roughness: 0.9 });
    for (let i = 0; i < 12; i++) {
      const leaf = mesh(new THREE.SphereGeometry(0.05, 8, 6), (sick && i % 3 === 0) ? sickMat : leafMat);
      const a = i * 2.1;
      leaf.position.set(Math.cos(a) * 0.08, 0.12 + (i / 12) * 0.42, Math.sin(a) * 0.08);
      leaf.scale.set(1.3, 0.4, 0.8);
      g.add(leaf);
    }
    if (!sick) for (let i = 0; i < 5; i++) {
      const f = mesh(new THREE.SphereGeometry(0.022, 10, 8), M(i < 3 ? 0xd7322a : 0xe7a03a, { roughness: 0.35 }));
      f.position.set(Math.cos(i * 1.9) * 0.07, 0.2 + i * 0.06, Math.sin(i * 1.9) * 0.07);
      g.add(f);
    }
    return g;
  }

  /* =======================================================================
     PROTOTIPO (la serra del team): 2,4 × 1,6 m
     ======================================================================= */
  function buildPrototype(opts) {
    opts = opts || {};
    const g = new THREE.Group();
    const L = 2.4, W = 1.6, H = 1.2, R = 1.75;
    const alu = M(0xc8d0d6, { metalness: 0.6, roughness: 0.35 });
    const dark = M(0x1d2329, { roughness: 0.5 });
    const parts = {};

    // basamento
    const slab = box(L + 0.3, 0.06, W + 0.3, M(0xbdb6aa), 0, 0.03, 0);
    g.add(slab);

    // telaio
    const xs = [-1.2, -0.4, 0.4, 1.2];
    xs.forEach(function (x) {
      [-W / 2, W / 2].forEach(function (z) { g.add(box(0.035, H, 0.035, alu, x, 0.06 + H / 2, z)); });
      g.add(bar(new THREE.Vector3(x, H + 0.06, -W / 2), new THREE.Vector3(x, R + 0.06, 0), 0.017, alu, true));
      g.add(bar(new THREE.Vector3(x, H + 0.06, W / 2), new THREE.Vector3(x, R + 0.06, 0), 0.017, alu, true));
    });
    [-W / 2, W / 2].forEach(function (z) {
      g.add(box(L, 0.035, 0.035, alu, 0, H + 0.06, z));
      g.add(box(L, 0.035, 0.035, alu, 0, 0.08, z));
    });
    g.add(box(L, 0.04, 0.04, alu, 0, R + 0.06, 0));

    // pannelli in policarbonato
    const gm = glassMat();
    [-W / 2, W / 2].forEach(function (z) {
      const p = mesh(new THREE.PlaneGeometry(L, H), gm, false); p.position.set(0, 0.06 + H / 2, z); g.add(p);
    });
    const shape = new THREE.Shape();
    shape.moveTo(-W / 2, 0); shape.lineTo(W / 2, 0); shape.lineTo(W / 2, H); shape.lineTo(0, R); shape.lineTo(-W / 2, H); shape.lineTo(-W / 2, 0);
    [-L / 2, L / 2].forEach(function (x) {
      const p = mesh(new THREE.ShapeGeometry(shape), gm, false);
      p.rotation.y = Math.PI / 2; p.position.set(x, 0.06, 0); g.add(p);
    });
    const slope = Math.sqrt((W / 2) * (W / 2) + (R - H) * (R - H));
    const ang = Math.atan2(R - H, W / 2);
    [-1, 1].forEach(function (s) {
      const p = mesh(new THREE.PlaneGeometry(L, slope), gm, false);
      p.rotation.x = s > 0 ? (-Math.PI / 2 + ang) : (-Math.PI / 2 - ang);
      p.position.set(0, 0.06 + (H + R) / 2, s * W / 4);
      g.add(p);
    });

    // bancali + piante
    const wood = M(0x9a6b43, { roughness: 0.9 });
    const soil = M(0x4a3426, { roughness: 1 });
    const beds = [{ id: 'A', z: -0.5, kind: 'lettuce' }, { id: 'B', z: 0, kind: 'basil' }, { id: 'C', z: 0.5, kind: 'tomato' }];
    const r = rand(42);
    parts.plants = {};
    beds.forEach(function (b) {
      const bed = new THREE.Group();
      bed.add(box(2.0, 0.26, 0.36, wood, 0, 0.19, b.z));
      bed.add(box(1.96, 0.02, 0.32, soil, 0, 0.32, b.z));
      tag(bed, 'bed' + b.id);
      g.add(bed);
      const n = b.kind === 'tomato' ? 4 : 6;
      for (let i = 0; i < n; i++) {
        const x = -0.8 + (1.6 / (n - 1)) * i;
        const sick = b.id === 'C' && i === 2;
        const p = b.kind === 'lettuce' ? lettuce(r, false) : (b.kind === 'basil' ? basil(r) : tomato(r, sick));
        p.position.set(x, 0.33, b.z + (r() - 0.5) * 0.04);
        p.rotation.y = r() * 6;
        const pid = b.id + (i + 1);
        tag(p, sick ? 'plantC3' : 'bed' + b.id);
        parts.plants[pid] = p;
        g.add(p);
      }
      // linea a goccia
      const line = bar(new THREE.Vector3(-0.98, 0.345, b.z + 0.1), new THREE.Vector3(0.98, 0.345, b.z + 0.1), 0.007, dark);
      tag(line, 'valve' + b.id); g.add(line);
      for (let i = 0; i < 7; i++) {
        const d = mesh(new THREE.SphereGeometry(0.012, 8, 6), M(0x2f8fd8));
        d.position.set(-0.9 + i * 0.3, 0.345, b.z + 0.1); tag(d, 'valve' + b.id); g.add(d);
      }
      // nodo irrigatore (valvola con batteria tampone)
      const valve = new THREE.Group();
      valve.add(box(0.09, 0.08, 0.07, M(0x2c7a4b, { roughness: 0.4 }), 0, 0, 0));
      const vled = mesh(new THREE.SphereGeometry(0.008, 8, 6), new THREE.MeshBasicMaterial({ color: 0x6dff8a }), false);
      vled.position.set(0.046, 0.02, 0); valve.add(vled);
      valve.position.set(-1.06, 0.37, b.z + 0.1);
      tag(valve, 'valve' + b.id); g.add(valve);
      parts['valveLed' + b.id] = vled;
      // sensore di umidità del terreno
      const stake = new THREE.Group();
      stake.add(box(0.016, 0.16, 0.006, M(0xf2f2ee), 0, 0.06, 0));
      stake.add(box(0.05, 0.035, 0.025, M(0xf2f2ee), 0, 0.15, 0));
      const sl = mesh(new THREE.SphereGeometry(0.007, 8, 6), new THREE.MeshBasicMaterial({ color: 0x5fd4ff }), false);
      sl.position.set(0, 0.155, 0.014); stake.add(sl);
      stake.position.set(0.15, 0.3, b.z - 0.08);
      tag(stake, 'soil' + b.id); g.add(stake);
    });

    // telecamere AI sul colmo
    parts.cones = [];
    parts.camLeds = [];
    [-0.6, 0.6].forEach(function (x, i) {
      const cam = new THREE.Group();
      cam.add(box(0.07, 0.05, 0.09, dark, 0, 0, 0));
      const lens = cyl(0.018, 0.022, 0.025, M(0x0a0c10, { metalness: 0.4, roughness: 0.2 }));
      lens.position.y = -0.035; cam.add(lens);
      const led = mesh(new THREE.SphereGeometry(0.008, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff4a3d }), false);
      led.position.set(0.025, 0, 0.046); cam.add(led);
      parts.camLeds.push(led);
      // mini batteria tampone sulla telecamera
      cam.add(box(0.05, 0.02, 0.07, M(0x2a6fd1), 0, 0.035, 0));
      cam.position.set(x, R + 0.0, 0);
      tag(cam, 'cam' + (i + 1));
      g.add(cam);
      const cone = mesh(new THREE.ConeGeometry(0.72, 1.36, 32, 1, true),
        new THREE.MeshBasicMaterial({ color: 0x3fe6ff, transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), false);
      cone.position.set(x, R - 0.68, 0);
      tag(cone, 'cam' + (i + 1));
      g.add(cone);
      parts.cones.push(cone);
    });

    // barra LED di crescita
    const ledMat = new THREE.MeshStandardMaterial({ color: 0x2a2030, emissive: 0xff3cc8, emissiveIntensity: 0.0 });
    const ledBar = box(1.8, 0.03, 0.07, ledMat, 0, 1.5, 0.32);
    tag(ledBar, 'led'); g.add(ledBar);
    parts.ledMat = ledMat;
    const ledLight = new THREE.PointLight(0xff5ad2, 0, 3.2);
    ledLight.position.set(0, 1.42, 0.32); g.add(ledLight);
    parts.ledLight = ledLight;

    // ventola sulla testata
    const fan = new THREE.Group();
    const ring = mesh(new THREE.TorusGeometry(0.15, 0.018, 8, 28), M(0x3a4650, { metalness: 0.4 }));
    fan.add(ring);
    const blades = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const bl = box(0.12, 0.05, 0.008, M(0x9fb0bb, { metalness: 0.3 }), 0.06, 0, 0);
      const holder = new THREE.Group(); holder.rotation.z = i * Math.PI / 2; holder.add(bl); blades.add(holder);
    }
    fan.add(blades);
    fan.rotation.y = Math.PI / 2;
    fan.position.set(-L / 2 - 0.01, 1.38, 0);
    tag(fan, 'fan'); g.add(fan);
    parts.blades = blades;

    // centralina (ESP32 + sensore aria)
    const ctrl = new THREE.Group();
    ctrl.add(box(0.06, 0.24, 0.18, M(0xeef1ee, { roughness: 0.5 }), 0, 0, 0));
    const scr = mesh(new THREE.PlaneGeometry(0.12, 0.07), new THREE.MeshBasicMaterial({ color: 0x47e08a }), false);
    scr.rotation.y = Math.PI / 2; scr.position.set(0.032, 0.05, 0); ctrl.add(scr);
    ctrl.position.set(-L / 2 + 0.06, 0.9, 0.58);
    tag(ctrl, 'controller'); g.add(ctrl);

    // serbatoio + pompa (ciclo chiuso)
    const tank = cyl(0.3, 0.3, 0.72, M(0x2f8fd8, { roughness: 0.4 }), 28);
    tank.position.set(L / 2 + 0.55, 0.36, -0.25); tag(tank, 'tank'); g.add(tank);
    const lid = cyl(0.31, 0.31, 0.04, M(0x1f6aa8), 28); lid.position.set(L / 2 + 0.55, 0.74, -0.25); tag(lid, 'tank'); g.add(lid);
    const pump = box(0.2, 0.14, 0.14, M(0x56616b, { metalness: 0.5, roughness: 0.4 }), L / 2 + 0.45, 0.07, 0.25);
    tag(pump, 'pump'); g.add(pump);
    g.add(bar(new THREE.Vector3(L / 2 + 0.35, 0.1, 0.25), new THREE.Vector3(L / 2 + 0.02, 0.1, 0.25), 0.015, dark));
    g.add(bar(new THREE.Vector3(L / 2 + 0.55, 0.14, 0.0), new THREE.Vector3(L / 2 + 0.55, 0.14, 0.18), 0.015, dark));

    // gocce animate
    parts.drops = [];
    const dropMat = new THREE.MeshBasicMaterial({ color: 0x5ec8ff, transparent: true, opacity: 0.9 });
    for (let i = 0; i < 21; i++) {
      const d = mesh(new THREE.SphereGeometry(0.008, 6, 5), dropMat, false);
      const bz = [-0.5, 0, 0.5][i % 3] + 0.1;
      d.position.set(-0.9 + Math.floor(i / 3) * 0.3, 0.34, bz);
      d.visible = false; d.userData.phase = (i * 0.37) % 1;
      g.add(d); parts.drops.push(d);
    }

    // 2 pannelli solari + batteria centrale (lato sud)
    const pv = new THREE.Group();
    const pvMat = M(0xffffff, { map: pvTexture(), roughness: 0.25, metalness: 0.25 });
    [-0.56, 0.56].forEach(function (x) {
      const panel = box(1.0, 0.035, 0.62, [M(0x9aa6b2), M(0x9aa6b2), pvMat, M(0x2b333b), M(0x9aa6b2), M(0x9aa6b2)]);
      panel.position.set(x, 0.78, 0); panel.rotation.x = -35 * DEG;
      pv.add(panel);
      pv.add(bar(new THREE.Vector3(x - 0.42, 0, 0.24), new THREE.Vector3(x - 0.42, 0.93, 0.24), 0.016, alu));
      pv.add(bar(new THREE.Vector3(x + 0.42, 0, 0.24), new THREE.Vector3(x + 0.42, 0.93, 0.24), 0.016, alu));
      pv.add(bar(new THREE.Vector3(x - 0.42, 0, -0.24), new THREE.Vector3(x - 0.42, 0.6, -0.24), 0.016, alu));
      pv.add(bar(new THREE.Vector3(x + 0.42, 0, -0.24), new THREE.Vector3(x + 0.42, 0.6, -0.24), 0.016, alu));
    });
    pv.position.set(-0.1, 0, -W / 2 - 1.05);
    tag(pv, 'pv'); g.add(pv);
    const batt = new THREE.Group();
    batt.add(box(0.42, 0.36, 0.3, M(0x5b6670, { roughness: 0.45, metalness: 0.3 }), 0, 0.18, 0));
    batt.add(box(0.36, 0.06, 0.008, M(0x3dd27a, { emissive: 0x1d8a49, emissiveIntensity: 0.6 }), 0, 0.27, 0.152));
    batt.position.set(1.15, 0, -W / 2 - 0.95);
    tag(batt, 'battery'); g.add(batt);
    g.add(bar(new THREE.Vector3(1.15, 0.03, -W / 2 - 0.8), new THREE.Vector3(1.15, 0.03, -W / 2 - 0.02), 0.012, dark));
    g.add(bar(new THREE.Vector3(0.6, 0.03, -W / 2 - 0.95), new THREE.Vector3(0.95, 0.03, -W / 2 - 0.95), 0.012, dark));

    // animazione
    function update(t, s) {
      s = s || {};
      parts.blades.rotation.z = s.fanOn === false ? parts.blades.rotation.z : t * 9;
      const pulse = 0.05 + 0.04 * (0.5 + 0.5 * Math.sin(t * 2.2));
      parts.cones.forEach(function (c, i) { c.material.opacity = s.scanning ? pulse + 0.05 : pulse; c.visible = s.showCones !== false; });
      parts.camLeds.forEach(function (l, i) { l.material.color.setHex(((t * 1.4 + i * 0.5) % 1) < 0.5 ? 0xff4a3d : 0x5a1410); });
      const on = !!s.lights;
      parts.ledMat.emissiveIntensity = on ? 1.6 : 0;
      parts.ledLight.intensity = on ? 1.4 : 0;
      parts.drops.forEach(function (d) {
        d.visible = !!s.irrigating;
        if (!d.visible) return;
        const p = (t * 1.6 + d.userData.phase) % 1;
        d.position.y = 0.34 - p * 0.03;
        d.scale.setScalar(1 - p * 0.6);
      });
      ['A', 'B', 'C'].forEach(function (b) {
        const v = parts['valveLed' + b];
        if (v) v.material.color.setHex(s.irrigating ? (((t * 3) % 1) < 0.5 ? 0x5ec8ff : 0x1c4f70) : 0x6dff8a);
      });
    }

    return { group: g, parts: parts, update: update, center: new THREE.Vector3(0, 0.8, -0.4) };
  }

  /* =======================================================================
     MODULO DI PRODUZIONE: 40 × 25 m = 1.000 m², 5 campate, idroponica NFT
     ======================================================================= */
  function buildModule(opts) {
    opts = opts || {};
    const detail = opts.detail !== false;
    const g = new THREE.Group();
    const L = 40, W = 25, H = 4.5, R = 5.6, SP = 5;
    const steel = M(0xd5dade, { metalness: 0.55, roughness: 0.4 });
    const parts = {};

    // pavimento
    const floor = box(L, 0.1, W, M(0xcfcac0, { roughness: 1 }), 0, 0.05, 0);
    floor.castShadow = false; g.add(floor);

    // pilastri (instanced)
    const postsX = []; for (let x = -L / 2; x <= L / 2 + 0.01; x += SP) postsX.push(x);
    const postsZ = []; for (let z = -W / 2; z <= W / 2 + 0.01; z += SP) postsZ.push(z);
    const pgeo = new THREE.BoxGeometry(0.14, H, 0.14);
    const posts = new THREE.InstancedMesh(pgeo, steel, postsX.length * postsZ.length);
    let k = 0; const m4 = new THREE.Matrix4();
    postsX.forEach(function (x) { postsZ.forEach(function (z) { m4.makeTranslation(x, H / 2, z); posts.setMatrixAt(k++, m4); }); });
    posts.castShadow = true; g.add(posts);
    // grondaie e colmi
    postsZ.forEach(function (z) { g.add(box(L, 0.16, 0.3, steel, 0, H, z)); });
    for (let i = 0; i < W / SP; i++) {
      const zc = -W / 2 + SP / 2 + i * SP;
      g.add(box(L, 0.1, 0.1, steel, 0, R, zc));
    }

    // vetri: tetti a falde (Venlo), pareti e testate
    const gm = glassMat({ opacity: opts.glassOpacity || 0.14 });
    const half = SP / 2, rise = R - H;
    const sl = Math.sqrt(half * half + rise * rise), a = Math.atan2(rise, half);
    for (let i = 0; i < W / SP; i++) {
      const zc = -W / 2 + SP / 2 + i * SP;
      [-1, 1].forEach(function (s) {
        const p = mesh(new THREE.PlaneGeometry(L, sl), gm, false);
        p.rotation.x = s > 0 ? (-Math.PI / 2 + a) : (-Math.PI / 2 - a);
        p.position.set(0, (H + R) / 2, zc + s * half / 2);
        g.add(p);
      });
    }
    [-W / 2, W / 2].forEach(function (z) {
      const p = mesh(new THREE.PlaneGeometry(L, H), gm, false); p.position.set(0, H / 2, z); g.add(p);
    });
    const end = new THREE.Shape();
    end.moveTo(-W / 2, 0); end.lineTo(W / 2, 0); end.lineTo(W / 2, H);
    for (let i = W / SP - 1; i >= 0; i--) { const zc = -W / 2 + SP / 2 + i * SP; end.lineTo(zc, R); end.lineTo(zc - half, H); }
    end.lineTo(-W / 2, 0);
    [-L / 2, L / 2].forEach(function (x) {
      const p = mesh(new THREE.ShapeGeometry(end), gm, false); p.rotation.y = Math.PI / 2; p.position.set(x, 0, 0); g.add(p);
    });

    // listelli dei vetri (linee leggere)
    const pts = [];
    for (let x = -L / 2; x <= L / 2 + 0.01; x += 1.25) {
      pts.push(x, 0.1, -W / 2, x, H, -W / 2, x, 0.1, W / 2, x, H, W / 2);
      for (let i = 0; i < W / SP; i++) {
        const z0 = -W / 2 + i * SP;
        pts.push(x, H, z0, x, R, z0 + half, x, R, z0 + half, x, H, z0 + SP);
      }
    }
    for (let y = 1.5; y < H; y += 1.5) pts.push(-L / 2, y, -W / 2, L / 2, y, -W / 2, -L / 2, y, W / 2, L / 2, y, W / 2);
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    g.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xe9eef2, transparent: true, opacity: 0.55 })));

    // file idroponiche NFT
    const rows = 18, rowLen = 36;
    const rowZ = []; for (let i = 0; i < rows; i++) rowZ.push(-10.6 + i * 1.25);
    const table = new THREE.InstancedMesh(new THREE.BoxGeometry(rowLen, 0.07, 0.62), M(0xf4f5f2, { roughness: 0.5 }), rows);
    rowZ.forEach(function (z, i) { m4.makeTranslation(0, 0.95, z); table.setMatrixAt(i, m4); });
    table.castShadow = true; table.receiveShadow = true;
    tag(table, 'nft'); g.add(table);
    const legs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.9, 0.5), M(0x9aa3aa, { metalness: 0.4 }), rows * 10);
    k = 0; rowZ.forEach(function (z) { for (let j = 0; j < 10; j++) { m4.makeTranslation(-17 + j * 3.78, 0.5, z); legs.setMatrixAt(k++, m4); } });
    g.add(legs);
    parts.sick = [];
    if (detail) {
      const per = 180, lines = 4, total = rows * per * lines;
      const pg = new THREE.IcosahedronGeometry(0.1, opts.lowPoly ? 0 : 1);
      const plants = new THREE.InstancedMesh(pg, M(0xffffff, { roughness: 0.7, flatShading: true }), total);
      const col = new THREE.Color(); const rr = rand(9);
      const dummy = new THREE.Object3D();
      const sickSet = {}; [ [6, 62], [6, 66], [11, 132], [3, 22], [14, 153] ].forEach(function (p) { sickSet[p[0] + ':' + p[1]] = true; });
      k = 0;
      rowZ.forEach(function (z, ri) {
        for (let side = 0; side < lines; side++) for (let j = 0; j < per; j++) {
          const x = -rowLen / 2 + 0.1 + j * 0.2;
          const s = 0.8 + rr() * 0.4;
          dummy.position.set(x, 1.03, z - 0.24 + side * 0.16);
          dummy.scale.set(s, s * 0.55, s);
          dummy.rotation.y = rr() * 6;
          dummy.updateMatrix();
          plants.setMatrixAt(k, dummy.matrix);
          const sick = side === 0 && sickSet[ri + ':' + j];
          if (sick) { col.setHex(0xd2b13a); parts.sick.push({ x: x, z: z - 0.24, i: k }); }
          else col.setHSL(0.26 + rr() * 0.06, 0.42 + rr() * 0.14, 0.3 + rr() * 0.1);
          plants.setColorAt(k, col);
          k++;
        }
      });
      plants.instanceColor.needsUpdate = true;
      plants.castShadow = true; plants.receiveShadow = true;
      tag(plants, 'nft'); g.add(plants);
      parts.plants = plants;
    } else {
      const strips = new THREE.InstancedMesh(new THREE.BoxGeometry(rowLen, 0.16, 0.5), M(0x4f9a45, { roughness: 0.9 }), rows);
      rowZ.forEach(function (z, i) { m4.makeTranslation(0, 1.07, z); strips.setMatrixAt(i, m4); });
      g.add(strips);
    }

    // carrello AI su binario (una telecamera controlla tutte le file)
    [-W / 2 + 0.35, W / 2 - 0.35].forEach(function (z) { g.add(box(L - 0.4, 0.12, 0.12, M(0x60707d, { metalness: 0.6 }), 0, 3.25, z)); });
    const gantry = new THREE.Group();
    gantry.add(box(0.3, 0.26, W - 0.6, M(0x1f6f4a, { roughness: 0.4, metalness: 0.3 }), 0, 3.35, 0));
    for (let i = 0; i < 6; i++) {
      const z = -10 + i * 4;
      const pod = box(0.22, 0.18, 0.22, M(0x14181c, { roughness: 0.3 }), 0, 3.12, z);
      gantry.add(pod);
      const l = mesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshBasicMaterial({ color: 0x3fe6ff }), false);
      l.position.set(0, 3.02, z); gantry.add(l);
    }
    const curtain = mesh(new THREE.PlaneGeometry(W - 0.8, 2.0), new THREE.MeshBasicMaterial({
      color: 0x3fe6ff, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
    }), false);
    curtain.rotation.y = Math.PI / 2; curtain.position.set(0, 2.05, 0);
    gantry.add(curtain);
    tag(gantry, 'gantry'); g.add(gantry);
    parts.gantry = gantry; parts.curtain = curtain;

    // anelli di allerta sopra le piante malate
    parts.alerts = [];
    parts.sick.forEach(function (s) {
      const ringM = mesh(new THREE.TorusGeometry(0.28, 0.035, 8, 28), new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0 }), false);
      ringM.rotation.x = Math.PI / 2; ringM.position.set(s.x, 1.45, s.z);
      tag(ringM, 'nft'); g.add(ringM);
      const pin = mesh(new THREE.ConeGeometry(0.09, 0.25, 12), new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0 }), false);
      pin.rotation.x = Math.PI; pin.position.set(s.x, 1.9, s.z); g.add(pin);
      parts.alerts.push({ ring: ringM, pin: pin, x: s.x });
    });

    // ventole di estrazione (testata ovest) e pannello evaporativo (testata est)
    const fans = new THREE.Group();
    for (let i = 0; i < 5; i++) {
      const f = mesh(new THREE.TorusGeometry(0.55, 0.07, 8, 24), M(0x4b5560, { metalness: 0.5 }));
      f.rotation.y = Math.PI / 2; f.position.set(-L / 2 - 0.05, 1.6, -10 + i * 5); fans.add(f);
      const hub = mesh(new THREE.CircleGeometry(0.5, 20), M(0x2b3238), false);
      hub.rotation.y = -Math.PI / 2; hub.position.set(-L / 2 - 0.06, 1.6, -10 + i * 5); fans.add(hub);
    }
    tag(fans, 'fans'); g.add(fans);
    const pad = box(0.12, 1.8, W - 2, M(0xc79a5b, { roughness: 1 }), L / 2 + 0.06, 1.2, 0);
    tag(pad, 'pad'); g.add(pad);

    // servizi esterni: serbatoio acqua piovana, locale tecnico con FV, campo FV
    const extra = opts.extras !== false;
    if (extra) {
      const tank = cyl(2.6, 2.6, 3.6, M(0xb7c4cc, { metalness: 0.4, roughness: 0.5 }), 40);
      tank.position.set(L / 2 + 6, 1.8, -6); tag(tank, 'mtank'); g.add(tank);
      const tankTop = cyl(2.7, 2.7, 0.2, M(0x2f8fd8), 40); tankTop.position.set(L / 2 + 6, 3.7, -6); tag(tankTop, 'mtank'); g.add(tankTop);
      g.add(bar(new THREE.Vector3(L / 2, 4.4, -6), new THREE.Vector3(L / 2 + 3.5, 3.6, -6), 0.12, M(0x7c8a94)));
      const hut = new THREE.Group();
      hut.add(box(8, 3.2, 5, M(0xe9e4da, { roughness: 0.9 }), 0, 1.6, 0));
      hut.add(box(8.4, 0.2, 5.4, M(0x6f7a83), 0, 3.3, 0));
      const pvMat = M(0xffffff, { map: pvTexture(), roughness: 0.25, metalness: 0.25 });
      for (let i = 0; i < 3; i++) {
        const p = box(7.4, 0.08, 1.4, [M(0x9aa6b2), M(0x9aa6b2), pvMat, M(0x2b333b), M(0x9aa6b2), M(0x9aa6b2)], 0, 3.75, -1.6 + i * 1.6);
        p.rotation.x = -18 * DEG; hut.add(p);
      }
      hut.add(box(1.2, 2.2, 0.08, M(0x3f6d8c), 2, 1.1, 2.54));
      hut.position.set(L / 2 + 7, 0, 7);
      tag(hut, 'hut'); g.add(hut);
      // campo fotovoltaico a sud
      const pvRows = opts.pvRows || 3;
      const panelGeo = new THREE.BoxGeometry(2.0, 0.06, 1.1);
      const pvField = new THREE.InstancedMesh(panelGeo, [M(0x9aa6b2), M(0x9aa6b2), pvMat, M(0x2b333b), M(0x9aa6b2), M(0x9aa6b2)], pvRows * 16);
      const d = new THREE.Object3D(); k = 0;
      for (let r = 0; r < pvRows; r++) for (let j = 0; j < 16; j++) {
        d.position.set(-17 + j * 2.25, 1.1, -W / 2 - 4.5 - r * 3.2);
        d.rotation.set(-30 * DEG, 0, 0); d.updateMatrix(); pvField.setMatrixAt(k++, d.matrix);
      }
      pvField.castShadow = true;
      tag(pvField, 'mpv'); g.add(pvField);
      parts.pvField = pvField;
    }

    function update(t, s) {
      s = s || {};
      const span = rowLen / 2 - 1;
      const gx = s.gantryX !== undefined ? s.gantryX : Math.sin(t * 0.22) * span;
      parts.gantry.position.x = gx;
      parts.curtain.material.opacity = 0.1 + 0.08 * (0.5 + 0.5 * Math.sin(t * 5));
      parts.alerts.forEach(function (al) {
        const found = s.revealAll || (s.found && s.found(al.x)) || (Math.abs(al.x - gx) < 1.2);
        if (found) al.seen = true;
        const vis = al.seen ? 1 : 0;
        const p = 0.6 + 0.4 * Math.sin(t * 6);
        al.ring.material.opacity = vis * p; al.pin.material.opacity = vis;
        al.ring.scale.setScalar(1 + 0.25 * (0.5 + 0.5 * Math.sin(t * 4)));
        al.pin.position.y = 1.9 + 0.08 * Math.sin(t * 4);
      });
    }

    return { group: g, parts: parts, update: update, center: new THREE.Vector3(0, 2, 0), L: L, W: W };
  }

  /* =======================================================================
     CAMPO DA ~1 ETTARO: 10 moduli + bacino d'acqua + fotovoltaico + alberi
     ======================================================================= */
  function buildFarm(opts) {
    opts = opts || {};
    const g = new THREE.Group();
    const modules = [];
    const DX = 46, DZ = 33;
    for (let r = 0; r < 2; r++) for (let c = 0; c < 5; c++) {
      const hero = (r === 1 && c === 2);
      const m = buildModule({ detail: hero, extras: false, lowPoly: !!opts.lowPoly });
      m.group.position.set((c - 2) * DX, 0, (r - 0.5) * DZ);
      g.add(m.group); modules.push(m);
    }
    // strade
    const road = M(0x9b978f, { roughness: 1 });
    const r1 = box(5 * DX + 20, 0.04, 6, road, 0, 0.02, 0); r1.castShadow = false; g.add(r1);
    const r2 = box(8, 0.04, 2 * DZ + 40, road, 3 * DX - 8, 0.02, 0); r2.castShadow = false; g.add(r2);
    // bacino di raccolta acqua piovana
    const pond = mesh(new THREE.CircleGeometry(24, 48), new THREE.MeshStandardMaterial({ color: 0x3b8fc6, roughness: 0.15, metalness: 0.2 }), false);
    pond.rotation.x = -Math.PI / 2; pond.position.set(3 * DX + 24, 0.06, 6); tag(pond, 'pond'); g.add(pond);
    const bank = mesh(new THREE.RingGeometry(24, 26.5, 48), M(0xb8a888), false);
    bank.rotation.x = -Math.PI / 2; bank.position.set(3 * DX + 24, 0.05, 6); g.add(bank);
    // edificio logistico + celle frigo
    const hub = new THREE.Group();
    hub.add(box(30, 7, 16, M(0xece7de), 0, 3.5, 0));
    hub.add(box(30.6, 0.4, 16.6, M(0x5f6b74), 0, 7.1, 0));
    const pvMat = M(0xffffff, { map: pvTexture(), roughness: 0.25, metalness: 0.25 });
    for (let i = 0; i < 5; i++) {
      const p = box(28, 0.1, 2.4, [M(0x9aa6b2), M(0x9aa6b2), pvMat, M(0x2b333b), M(0x9aa6b2), M(0x9aa6b2)], 0, 7.6, -6 + i * 3);
      p.rotation.x = -15 * DEG; hub.add(p);
    }
    for (let i = 0; i < 4; i++) hub.add(box(3.2, 3.6, 0.1, M(0x3d6f8f), -10 + i * 6, 1.8, 8.06));
    hub.position.set(3 * DX + 26, 0, -40); tag(hub, 'logistica'); g.add(hub);
    // campo fotovoltaico
    const rows = 7, per = 44;
    const pvField = new THREE.InstancedMesh(new THREE.BoxGeometry(2.0, 0.06, 1.1),
      [M(0x9aa6b2), M(0x9aa6b2), pvMat, M(0x2b333b), M(0x9aa6b2), M(0x9aa6b2)], rows * per);
    const d = new THREE.Object3D(); let k = 0;
    for (let r = 0; r < rows; r++) for (let j = 0; j < per; j++) {
      d.position.set(-2 * DX - 20 + j * 2.25, 1.1, -DZ - 18 - r * 3.4);
      d.rotation.set(-30 * DEG, 0, 0); d.updateMatrix(); pvField.setMatrixAt(k++, d.matrix);
    }
    pvField.castShadow = true; tag(pvField, 'fpv'); g.add(pvField);
    // alberi
    const rr = rand(5);
    const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.25, 0.35, 3, 6), M(0x6b4d32), 140);
    const crowns = new THREE.InstancedMesh(new THREE.SphereGeometry(2.4, 10, 8), M(0xffffff, { roughness: 0.9 }), 140);
    const col = new THREE.Color();
    for (let i = 0; i < 140; i++) {
      let x, z;
      const side = i % 4;
      if (side === 0) { x = -150 + rr() * 330; z = 64 + rr() * 34; if (x > -25 && x < 45 && z < 98) x -= 80; }
      else if (side === 1) { x = -150 + rr() * 330; z = -95 - rr() * 40; }
      else if (side === 2) { x = -150 - rr() * 30; z = -90 + rr() * 170; }
      else { x = 200 + rr() * 40; z = -90 + rr() * 170; }
      const s = 0.7 + rr() * 0.7;
      d.position.set(x, 1.5 * s, z); d.rotation.set(0, 0, 0); d.scale.set(s, s, s); d.updateMatrix(); trunks.setMatrixAt(i, d.matrix);
      d.position.set(x, 3.6 * s, z); d.scale.set(s, s * 1.15, s); d.updateMatrix(); crowns.setMatrixAt(i, d.matrix);
      col.setHSL(0.26 + rr() * 0.08, 0.42, 0.28 + rr() * 0.12); crowns.setColorAt(i, col);
    }
    crowns.instanceColor.needsUpdate = true;
    trunks.castShadow = crowns.castShadow = true;
    g.add(trunks); g.add(crowns);
    // colline lontane
    const hillMat = M(0x7f9c66, { roughness: 1 });
    [[-520, -820, 300, 60], [-80, -900, 360, 80], [420, -840, 300, 66], [820, -420, 320, 70], [-860, -300, 300, 60]].forEach(function (h) {
      const hill = mesh(new THREE.SphereGeometry(1, 24, 12), hillMat, false);
      hill.scale.set(h[2], h[3], h[2] * 0.6); hill.position.set(h[0], -h[3] * 0.25, h[1]); g.add(hill);
    });
    function update(t, s) { modules.forEach(function (m) { m.update(t, s); }); }
    return { group: g, modules: modules, hero: modules[7], update: update };
  }

  /* ---------- descrizioni dei componenti (schede dell'app) ---------- */
  const INFO = {
    cam1: { name: 'Camera AI 1', kind: 'Visione', text: 'ESP32-CAM sul colmo: fotografa i bancali A e B ogni 30 minuti e manda le foto al modello che riconosce le malattie.' },
    cam2: { name: 'Camera AI 2', kind: 'Visione', text: 'Seconda ESP32-CAM: controlla i bancali B e C. Insieme alla prima copre tutta la serra.' },
    valveA: { name: 'Irrigatore A', kind: 'Acqua', text: 'Valvola a goccia del bancale A (lattuga) con batteria tampone. Si apre solo quando il sensore dice che il terreno è secco.' },
    valveB: { name: 'Irrigatore B', kind: 'Acqua', text: 'Valvola a goccia del bancale B (basilico) con batteria tampone.' },
    valveC: { name: 'Irrigatore C', kind: 'Acqua', text: 'Valvola a goccia del bancale C (pomodorini) con batteria tampone.' },
    soilA: { name: 'Sensore terreno A', kind: 'Sensore', text: 'Misura l’umidità del terreno: serve a capire se una foglia gialla è sete o malattia.' },
    soilB: { name: 'Sensore terreno B', kind: 'Sensore', text: 'Misura l’umidità del terreno del bancale B.' },
    soilC: { name: 'Sensore terreno C', kind: 'Sensore', text: 'Misura l’umidità del terreno del bancale C.' },
    bedA: { name: 'Bancale A · Lattuga', kind: 'Coltura', text: '6 piante di lattuga.' },
    bedB: { name: 'Bancale B · Basilico', kind: 'Coltura', text: '6 piante di basilico.' },
    bedC: { name: 'Bancale C · Pomodorini', kind: 'Coltura', text: '4 piante di pomodorino.' },
    plantC3: { name: 'Pianta C3', kind: 'Attenzione', text: 'Foglie gialle rilevate dalla Camera AI 2. Il terreno è umido, quindi non è sete: possibile virus o carenza. Va isolata e controllata.' },
    controller: { name: 'Centralina', kind: 'Cervello', text: 'ESP32 con sensore di temperatura, umidità dell’aria e CO₂. Raccoglie i dati e li manda all’app.' },
    tank: { name: 'Serbatoio a ciclo chiuso', kind: 'Acqua', text: 'L’acqua che le piante non usano torna qui, viene filtrata e riutilizzata.' },
    pump: { name: 'Pompa 12 V', kind: 'Acqua', text: 'Spinge l’acqua del serbatoio verso gli irrigatori. Lavora pochi minuti al giorno.' },
    fan: { name: 'Ventola', kind: 'Clima', text: 'Si accende quando dentro fa troppo caldo o c’è troppa umidità.' },
    led: { name: 'Luci LED di crescita', kind: 'Luce', text: 'Si accendono nelle giornate corte d’inverno, usando l’energia in più dei pannelli.' },
    pv: { name: '2 pannelli solari da 100 W', kind: 'Energia', text: 'Inclinati a 35° verso sud, fuori dalla serra per non fare ombra alle piante.' },
    battery: { name: 'Batteria centrale LiFePO4', kind: 'Energia', text: '12,8 V · 100 Ah (1,28 kWh) con regolatore MPPT. Alimenta tutta la serra anche senza sole per circa due settimane.' },
    gantry: { name: 'Carrello AI su binario', kind: 'Visione', text: 'Una barra con 6 telecamere scorre sopra tutte le file e controlla 12.960 piante a ogni passaggio. Una telecamera per pianta costerebbe circa 130.000 €; il carrello circa 8.000 €.' },
    nft: { name: 'Canali idroponici NFT', kind: 'Coltura', text: '18 banconi da 36 m con 4 canaline ciascuno: un velo d’acqua con i nutrienti scorre sotto le radici e torna nel serbatoio. 12.960 piante alla volta.' },
    fans: { name: 'Ventilazione', kind: 'Clima', text: 'Ventole di estrazione sulla testata ovest.' },
    pad: { name: 'Raffrescamento evaporativo', kind: 'Clima', text: 'Pannello bagnato sulla testata est: d’estate l’aria entra e si raffresca evaporando.' },
    mtank: { name: 'Serbatoio acqua piovana', kind: 'Acqua', text: 'Raccoglie la pioggia dal tetto di vetro: circa 75 m³ di capienza.' },
    hut: { name: 'Locale tecnico', kind: 'Energia', text: 'Batterie, quadro elettrico, dosatori dei nutrienti. Sul tetto altro fotovoltaico.' },
    mpv: { name: 'Fotovoltaico del modulo', kind: 'Energia', text: '48 pannelli: alimentano pompe, ventole, sensori e il carrello AI.' },
    pond: { name: 'Bacino dell’acqua piovana', kind: 'Acqua', text: 'Raccoglie la pioggia dei tetti di vetro di tutti i 10 moduli e la rimanda ai serbatoi a ciclo chiuso.' },
    logistica: { name: 'Edificio logistico', kind: 'Logistica', text: 'Celle frigorifere, confezionamento e partenza dei camion. Sul tetto altro fotovoltaico.' },
    fpv: { name: 'Campo fotovoltaico', kind: 'Energia', text: 'Pannelli a terra che alimentano pompe, ventole, carrelli AI e celle frigorifere dell’ettaro.' }
  };

  root.Serra3D = {
    environment: environment,
    buildPrototype: buildPrototype,
    buildModule: buildModule,
    buildFarm: buildFarm,
    INFO: INFO
  };
})(typeof window !== 'undefined' ? window : this);
