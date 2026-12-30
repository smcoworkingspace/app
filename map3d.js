/**
 * S&M Coworking Space — 1080p+ Architectural 3D Floorplan (Three.js r128)
 * Ground Floor Only:
 *   Classroom (top) -> Reception (entrance right) -> Hallway / Kitchen / Bathroom ->
 *   Common Area (4 islands x 6 seats = 24 desks + optional Auditorium mode) ->
 *   Meeting Room (bottom glass partition & 8-seat conference table)
 */
window.SMMap3D = {
  scene: null,
  camera: null,
  renderer: null,
  raycaster: null,
  mouse: null,
  clickables: [],
  seatNodes: [],
  roomMeshes: {},
  meetingHumans: [],
  classroomHumans: [],
  auditoriumGroup: null,
  auditoriumHumans: [],
  initialized: false,

  dragMode: null, // "ORBIT" | "PAN"
  dragMoved: false,
  prevPointer: { x: 0, y: 0 },

  spherical: { theta: 0.52, phi: 0.84, radius: 33 },
  targetSpherical: { theta: 0.52, phi: 0.84, radius: 33 },
  lookTarget: { x: 1.8, y: 0.4, z: 0.5 },
  targetLook: { x: 1.8, y: 0.4, z: 0.5 },

  hoveredNode: null,
  onFreeClick: null,
  onOccupiedClick: null,
  clock: null,

  init(containerId, callbacks) {
    const container = document.getElementById(containerId);
    if (!container || typeof THREE === "undefined") return;

    this.onFreeClick = callbacks.onFreeClick;
    this.onOccupiedClick = callbacks.onOccupiedClick;
    this.clock = new THREE.Clock();

    const width = container.clientWidth || 720;
    const height = container.clientHeight || 520;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xFAF5F0);
    this.scene.fog = new THREE.Fog(0xFAF5F0, 56, 108);

    this.camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 220);
    this.applyCameraImmediate();

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.max(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputEncoding = THREE.sRGBEncoding;

    container.innerHTML = "";
    container.appendChild(this.renderer.domElement);

    this.raycaster = new THREE.Raycaster();
    this.mouse = new THREE.Vector2(-99, -99);

    // Warm Architectural Lighting + 2048px Soft Shadows
    const hemi = new THREE.HemisphereLight(0xfffaf4, 0xd8c6ba, 0.86);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff3e4, 0.78);
    keyLight.position.set(18, 34, 16);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 4;
    keyLight.shadow.camera.far = 80;
    const d = 22;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0004;
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x757b93, 0.28);
    fillLight.position.set(-18, 14, -18);
    this.scene.add(fillLight);

    this.buildArchitecture();
    this.bindControls(container);
    this.bindHud();
    this.initialized = true;
    this.animate();
  },

  makePlankTexture(baseHex, lineHex) {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext("2d");
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = lineHex;
    ctx.lineWidth = 2;
    for (let y = 0; y < 512; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
      const offset = (y / 32) % 2 === 0 ? 0 : 128;
      for (let x = offset; x < 512; x += 256) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 32);
        ctx.stroke();
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  },

  makeTileTexture(baseHex, groutHex) {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext("2d");
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = groutHex;
    ctx.lineWidth = 2;
    for (let i = 0; i <= 512; i += 64) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 512); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(512, i); ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  },

  mat(color, roughness = 0.72, metalness = 0.06, extra = {}) {
    return new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  },

  addMesh(geo, material, x, y, z, shadow = true, meta = null) {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    m.castShadow = shadow;
    m.receiveShadow = true;
    if (meta) {
      m.userData = { ...meta, baseY: y };
      this.clickables.push(m);
    }
    this.scene.add(m);
    return m;
  },

  addLabel(text, x, y, z, bg = "#292825", fg = "#FAF5F0", scale = 4.2) {
    const canvas = document.createElement("canvas");
    canvas.width = 768;
    canvas.height = 152;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(14, 14, 740, 124, [28, 0, 28, 0]);
    ctx.fill();

    ctx.fillStyle = fg;
    ctx.font = "700 46px Archivo, Cairo, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 384, 77);

    const tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    sprite.position.set(x, y, z);
    sprite.scale.set(scale, scale * (152 / 768), 1);
    sprite.renderOrder = 10;
    this.scene.add(sprite);
    return sprite;
  },

  /**
   * Realistic Stylized Seated Human Silhouette (Three r128 compatible)
   */
  createHumanFigure(x, y, z, yawRad, shirtHex, standing = false) {
    const g = new THREE.Group();
    const skinMat = this.mat(0xD9A98B, 0.72);
    const shirtMat = this.mat(shirtHex, 0.75);
    const pantsMat = this.mat(0x292825, 0.8);
    const hairMat = this.mat(0x171412, 0.85);

    if (standing) {
      // Standing Presenter
      const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.065, 0.65, 12), pantsMat);
      legL.position.set(-0.09, 0.33, 0);
      const legR = legL.clone();
      legR.position.set(0.09, 0.33, 0);
      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.14, 0.56, 14), shirtMat);
      torso.position.set(0, 0.92, 0);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 16, 16), skinMat);
      head.position.set(0, 1.34, 0);
      const hair = new THREE.Mesh(new THREE.SphereGeometry(0.142, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
      hair.position.set(0, 1.36, -0.01);
      g.add(legL, legR, torso, head, hair);
    } else {
      // Seated Coworker
      const thighL = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.07, 0.36, 12), pantsMat);
      thighL.rotation.x = Math.PI / 2;
      thighL.position.set(-0.09, 0.54, 0.14);
      const thighR = thighL.clone();
      thighR.position.set(0.09, 0.54, 0.14);

      const shinL = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.44, 12), pantsMat);
      shinL.position.set(-0.09, 0.3, 0.29);
      const shinR = shinL.clone();
      shinR.position.set(0.09, 0.3, 0.29);

      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.14, 0.52, 14), shirtMat);
      torso.position.set(0, 0.82, -0.02);
      torso.rotation.x = 0.08;

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 16), skinMat);
      head.position.set(0, 1.22, 0.02);

      const hair = new THREE.Mesh(new THREE.SphereGeometry(0.136, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
      hair.position.set(0, 1.24, 0.0);

      // Arms reaching toward desk
      const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.36, 10), shirtMat);
      armL.rotation.x = -Math.PI / 2.8;
      armL.position.set(-0.19, 0.86, 0.14);
      const armR = armL.clone();
      armR.position.set(0.19, 0.86, 0.14);

      g.add(thighL, thighR, shinL, shinR, torso, head, hair, armL, armR);
    }

    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    g.position.set(x, y, z);
    g.rotation.y = yawRad;
    g.visible = false;
    this.scene.add(g);
    return g;
  },

  addPlant(x, y, z) {
    this.addMesh(new THREE.CylinderGeometry(0.32, 0.24, 0.48, 16), this.mat(0xC4B8AF, 0.8), x, y + 0.24, z);
    this.addMesh(new THREE.DodecahedronGeometry(0.38, 1), this.mat(0x3D6B4F, 0.85), x, y + 0.72, z);
    this.addMesh(new THREE.DodecahedronGeometry(0.26, 1), this.mat(0x4F8363, 0.85), x + 0.16, y + 0.9, z - 0.1);
  },

  buildArchitecture() {
    this.clickables = [];
    this.seatNodes = [];
    this.roomMeshes = {};
    this.meetingHumans = [];
    this.classroomHumans = [];
    this.auditoriumHumans = [];

    const wallMat = this.mat(0x757B93, 0.68, 0.05);
    const capMat = this.mat(0x656B80, 0.5, 0.12);
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xD8E2EB, transparent: true, opacity: 0.34, roughness: 0.12, metalness: 0.18
    });
    const oakMat = this.mat(0xC9A98D, 0.58, 0.04);
    const darkWoodMat = this.mat(0x3E3731, 0.6, 0.08);
    const woodFloorMat = new THREE.MeshStandardMaterial({ map: this.makePlankTexture("#F2E9E3", "#E2D6CC"), roughness: 0.82 });
    const sandFloorMat = new THREE.MeshStandardMaterial({ map: this.makePlankTexture("#E8DDD4", "#D8C9BD"), roughness: 0.85 });
    const tileFloorMat = new THREE.MeshStandardMaterial({ map: this.makeTileTexture("#E6DFD8", "#CEC4BA"), roughness: 0.58 });

    // Base Architectural Plinth
    this.addMesh(new THREE.BoxGeometry(19, 0.5, 30.8), this.mat(0xC4B8AF, 0.9), 2.8, -0.25, 0.25, false);

    // ==================== 1. CLASSROOM (x:-5..2, z:-14..-9) ====================
    const clsFloor = this.addMesh(new THREE.BoxGeometry(7, 0.14, 5), sandFloorMat, -1.5, 0.07, -11.5, false, {
      type: "ROOM", space: "CLASSROOM", label: "Classroom"
    });
    this.roomMeshes.CLASSROOM = clsFloor;

    const shirts = [0x757B93, 0x3D6B4F, 0x9E5A47, 0x292825, 0x656B80, 0x8F7256];
    let chIdx = 0;
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 2; c++) {
        const dx = -3.0 + c * 2.8;
        const dz = -11.8 + r * 1.55;
        this.addMesh(new THREE.BoxGeometry(1.75, 0.08, 0.72), oakMat, dx, 0.66, dz, true, { type: "ROOM", space: "CLASSROOM", label: "Classroom" });
        this.addMesh(new THREE.BoxGeometry(0.55, 0.45, 0.45), darkWoodMat, dx, 0.32, dz + 0.52);
        this.classroomHumans.push(this.createHumanFigure(dx, 0.08, dz + 0.52, Math.PI, shirts[chIdx++ % shirts.length]));
      }
    }
    this.classroomHumans.push(this.createHumanFigure(-1.5, 0.14, -13.1, 0, 0x0E0E0A, true)); // Instructor
    this.addMesh(new THREE.BoxGeometry(2.7, 1.2, 0.1), this.mat(0x0E0E0A, 0.2, 0.4), -1.5, 1.22, -13.78);
    this.addMesh(new THREE.BoxGeometry(1.9, 0.9, 0.06), this.mat(0xFFFFFF, 0.3), -4.82, 1.18, -11.5);
    this.addLabel("Classroom", -1.5, 2.45, -11.5);

    // ==================== 2. RECEPTION (x:-5..2, z:-9..-4.5) ====================
    this.addMesh(new THREE.BoxGeometry(7, 0.14, 4.5), woodFloorMat, -1.5, 0.07, -6.75, false);
    this.addMesh(new THREE.BoxGeometry(2.9, 0.92, 0.78), capMat, -0.9, 0.52, -6.8);
    this.addMesh(new THREE.BoxGeometry(3.0, 0.08, 0.88), oakMat, -0.9, 1.0, -6.8);
    this.addMesh(new THREE.BoxGeometry(0.52, 0.34, 0.04), this.mat(0x0E0E0A, 0.2), -0.9, 1.2, -6.75);
    this.addPlant(-4.3, 0.14, -8.3);
    // Entrance Doorway (right wall)
    this.addMesh(new THREE.BoxGeometry(0.24, 1.7, 1.5), glassMat, 2.0, 0.92, -7.2);
    this.addMesh(new THREE.BoxGeometry(0.75, 0.04, 1.4), this.mat(0x1F7A4C, 0.9), 1.42, 0.16, -7.2, false);
    this.addLabel("Reception", -1.2, 2.2, -6.75, "#757B93");

    // ==================== 3. HALLWAY + KITCHEN + BATHROOM (z:-4.5..1.5) ====================
    this.addMesh(new THREE.BoxGeometry(2.2, 0.14, 6), woodFloorMat, -3.9, 0.07, -1.5, false);
    // Kitchen
    this.addMesh(new THREE.BoxGeometry(4.8, 0.14, 3), tileFloorMat, -0.4, 0.07, -3.0, false);
    this.addMesh(new THREE.BoxGeometry(3.4, 0.78, 0.78), oakMat, -0.4, 0.48, -4.05);
    this.addMesh(new THREE.BoxGeometry(0.6, 0.48, 0.48), this.mat(0x292825, 0.3, 0.5), 0.4, 1.1, -4.05);
    this.addLabel("Kitchen", -0.4, 1.8, -3.0, "#B2A79F", "#0E0E0A", 3.1);
    // Bathroom
    this.addMesh(new THREE.BoxGeometry(4.8, 0.14, 3), tileFloorMat, -0.4, 0.07, 0.0, false);
    this.addMesh(new THREE.BoxGeometry(1.4, 0.65, 0.6), this.mat(0xFAF5F0, 0.3), 1.1, 0.42, 0.0);
    this.addLabel("WC", -0.4, 1.65, 0.0, "#B2A79F", "#0E0E0A", 2.2);

    // ==================== 4. COMMON AREA — 4 ISLANDS x 6 SEATS = 24 SEATS ====================
    this.addMesh(new THREE.BoxGeometry(16, 0.15, 9), woodFloorMat, 3.0, 0.075, 6.0, false);
    this.addPlant(10.3, 0.15, 2.2);
    this.addPlant(-4.3, 0.15, 9.8);
    this.addLabel("Common Area (24 Seats)", 3.0, 2.75, 2.0, "#0E0E0A", "#F2E9E3", 5.2);

    let seatCounter = 1;
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 2; col++) {
        const ix = -0.5 + col * 7.2;
        const iz = 4.0 + row * 4.2;

        this.addMesh(new THREE.BoxGeometry(5.6, 0.09, 1.48), oakMat, ix, 0.72, iz);
        this.addMesh(new THREE.BoxGeometry(0.14, 0.58, 1.2), darkWoodMat, ix - 2.3, 0.4, iz);
        this.addMesh(new THREE.BoxGeometry(0.14, 0.58, 1.2), darkWoodMat, ix + 2.3, 0.4, iz);

        for (let s = 0; s < 3; s++) {
          const sx = ix - 1.75 + s * 1.75;
          this.createSeatUnit(sx, iz - 0.56, iz - 1.08, 0, seatCounter, shirts[seatCounter % shirts.length]);
          seatCounter++;
          this.createSeatUnit(sx, iz + 0.56, iz + 1.08, Math.PI, seatCounter, shirts[seatCounter % shirts.length]);
          seatCounter++;
        }
      }
    }

    // Auditorium Overlay (Shown ONLY when active Auditorium session is running)
    this.auditoriumGroup = new THREE.Group();
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0x757B93, transparent: true, opacity: 0.35, roughness: 0.25 });
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(15.4, 0.2, 8.4), canopyMat);
    canopy.position.set(3.0, 1.5, 6.0);
    canopy.userData = { type: "ROOM", space: "AUDITORIUM", baseY: 1.5 };
    this.clickables.push(canopy);
    this.auditoriumGroup.add(canopy);
    const podium = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.15, 0.75), this.mat(0x0E0E0A, 0.4));
    podium.position.set(3.0, 0.72, 2.5);
    this.auditoriumGroup.add(podium);
    this.auditoriumGroup.visible = false;
    this.scene.add(this.auditoriumGroup);

    // Auditorium presenter human
    this.auditoriumHumans.push(this.createHumanFigure(3.0, 0.14, 2.1, 0, 0x0E0E0A, true));

    // ==================== 5. MEETING ROOM (x:-5..11, z:10.5..14.5) ====================
    const meetFloor = this.addMesh(new THREE.BoxGeometry(16, 0.16, 4), sandFloorMat, 3.0, 0.08, 12.5, false, {
      type: "ROOM", space: "MEETING_ROOM", label: "Meeting Room"
    });
    this.roomMeshes.MEETING_ROOM = meetFloor;

    this.addMesh(new THREE.BoxGeometry(7.2, 0.09, 1.65), oakMat, 3.0, 0.74, 12.5, true, {
      type: "ROOM", space: "MEETING_ROOM", label: "Meeting Room"
    });
    this.addMesh(new THREE.BoxGeometry(4.8, 0.56, 0.9), capMat, 3.0, 0.42, 12.5);

    let mh = 0;
    for (let i = -1; i <= 2; i++) {
      const cx = 2.3 + i * 1.4;
      this.addMesh(new THREE.BoxGeometry(0.48, 0.46, 0.44), darkWoodMat, cx, 0.35, 11.42, true, { type: "ROOM", space: "MEETING_ROOM", label: "Meeting Room" });
      this.meetingHumans.push(this.createHumanFigure(cx, 0.08, 11.42, 0, shirts[mh++ % shirts.length]));
      this.addMesh(new THREE.BoxGeometry(0.48, 0.46, 0.44), darkWoodMat, cx, 0.35, 13.58, true, { type: "ROOM", space: "MEETING_ROOM", label: "Meeting Room" });
      this.meetingHumans.push(this.createHumanFigure(cx, 0.08, 13.58, Math.PI, shirts[mh++ % shirts.length]));
    }
    this.addMesh(new THREE.BoxGeometry(5.5, 0.07, 0.16), this.mat(0x0E0E0A, 0.3, 0.5), 3.0, 2.1, 12.5, false);
    this.addLabel("Meeting Room", 3.0, 2.65, 12.5);

    // Glass partition separating Common & Meeting Room
    this.addMesh(new THREE.BoxGeometry(6.6, 1.5, 0.1), glassMat, -1.7, 0.9, 10.5, false);
    this.addMesh(new THREE.BoxGeometry(6.6, 1.5, 0.1), glassMat, 7.7, 0.9, 10.5, false);

    // ==================== ARCHITECTURAL WALLS + TOP CAPS ====================
    const wh = 1.5;
    const wy = wh / 2 + 0.12;
    const addWall = (w, d, x, z) => {
      this.addMesh(new THREE.BoxGeometry(w, wh, d), wallMat, x, wy, z);
      this.addMesh(new THREE.BoxGeometry(w + 0.04, 0.07, d + 0.04), capMat, x, wy + wh / 2 + 0.03, z, false);
    };
    addWall(0.24, 28.6, -5.0, 0.25);
    addWall(7.2, 0.24, -1.5, -14.0);
    addWall(7.2, 0.24, -1.5, -9.0);
    addWall(7.2, 0.24, -1.5, -4.5);
    addWall(0.24, 15.5, 2.0, -6.25);
    addWall(9.2, 0.24, 6.5, 1.5);
    addWall(0.24, 13.0, 11.0, 8.0);
    addWall(16.2, 0.24, 3.0, 14.5);
  },

  createSeatUnit(x, padZ, chairZ, yaw, seatNumber, shirtHex) {
    const pad = this.addMesh(new THREE.BoxGeometry(1.12, 0.04, 0.56), this.mat(0xD8C6BA, 0.6), x, 0.785, padZ, false, {
      type: "SEAT", space: "COMMON", seatNumber
    });
    const puck = this.addMesh(new THREE.CylinderGeometry(0.16, 0.16, 0.07, 22), this.mat(0xB2A79F, 0.4), x, 0.825, padZ, false, {
      type: "SEAT", space: "COMMON", seatNumber
    });
    const chairSeat = this.addMesh(new THREE.BoxGeometry(0.48, 0.08, 0.45), this.mat(0x292825, 0.7), x, 0.46, chairZ, true, {
      type: "SEAT", space: "COMMON", seatNumber
    });
    const chairBack = this.addMesh(new THREE.BoxGeometry(0.46, 0.42, 0.07), this.mat(0x292825, 0.7), x, 0.7, chairZ + (chairZ > padZ ? 0.2 : -0.2), true, {
      type: "SEAT", space: "COMMON", seatNumber
    });

    const human = this.createHumanFigure(x, 0.08, chairZ, yaw, shirtHex, false);

    this.seatNodes.push({
      seatNumber, pad, puck, chairSeat, chairBack, human,
      occupied: false, activeSession: null, basePadY: 0.785, basePuckY: 0.825
    });
  },

  updateStates(activeSessions) {
    if (!this.initialized) return;

    const auditoriumSession = activeSessions.find((s) => s.space === "AUDITORIUM");
    const meetingSession = activeSessions.find((s) => s.space === "MEETING_ROOM");
    const classroomSession = activeSessions.find((s) => s.space === "CLASSROOM");

    const occupiedSeats = {};
    activeSessions
      .filter((s) => s.space === "COMMON" && s.seatNumber)
      .forEach((s) => { occupiedSeats[Number(s.seatNumber)] = s; });

    // Auditorium
    if (this.auditoriumGroup) {
      this.auditoriumGroup.visible = Boolean(auditoriumSession);
      this.auditoriumGroup.children[0].userData.activeSession = auditoriumSession || null;
      this.auditoriumHumans.forEach((h) => { h.visible = Boolean(auditoriumSession); });
    }

    // Common Area 24 Seats + Human Figures
    this.seatNodes.forEach((node, idx) => {
      const sess = occupiedSeats[node.seatNumber] || null;
      node.occupied = Boolean(sess);
      node.activeSession = auditoriumSession || sess;

      if (auditoriumSession) {
        node.pad.material.color.setHex(0x757B93);
        node.puck.material.color.setHex(0x757B93);
        node.human.visible = idx < 12; // 12 seated audience figures in Auditorium mode
      } else if (sess) {
        node.pad.material.color.setHex(0x1F7A4C);
        node.puck.material.color.setHex(0x28A766);
        node.human.visible = true;
      } else {
        node.pad.material.color.setHex(0xD8C6BA);
        node.puck.material.color.setHex(0xB2A79F);
        node.human.visible = false;
      }

      [node.pad, node.puck, node.chairSeat, node.chairBack].forEach((m) => {
        m.userData.activeSession = node.activeSession;
      });
    });

    // Meeting Room Humans
    const meetCount = meetingSession ? Math.min(this.meetingHumans.length, Math.max(1, Number(meetingSession.groupSize || 2))) : 0;
    this.meetingHumans.forEach((h, i) => { h.visible = i < meetCount; });
    if (this.roomMeshes.MEETING_ROOM) {
      this.roomMeshes.MEETING_ROOM.userData.activeSession = meetingSession || null;
    }

    // Classroom Humans
    const clsCount = classroomSession ? Math.min(this.classroomHumans.length - 1, Math.max(1, Number(classroomSession.groupSize || 2))) : 0;
    this.classroomHumans.forEach((h, i) => {
      if (i === this.classroomHumans.length - 1) h.visible = Boolean(classroomSession); // Instructor
      else h.visible = i < clsCount;
    });
    if (this.roomMeshes.CLASSROOM) {
      this.roomMeshes.CLASSROOM.userData.activeSession = classroomSession || null;
    }
  },

  flyToSpace(spaceKey) {
    const presets = {
      OVERVIEW: { theta: 0.52, phi: 0.84, radius: 33, look: { x: 1.8, y: 0.4, z: 0.5 } },
      COMMON: { theta: 0.14, phi: 0.72, radius: 18, look: { x: 3.0, y: 0.5, z: 6.0 } },
      AUDITORIUM: { theta: 0.14, phi: 0.72, radius: 19, look: { x: 3.0, y: 0.8, z: 6.0 } },
      MEETING_ROOM: { theta: 0.08, phi: 0.76, radius: 15, look: { x: 3.0, y: 0.6, z: 12.5 } },
      CLASSROOM: { theta: 0.6, phi: 0.8, radius: 14, look: { x: -1.5, y: 0.7, z: -11.5 } }
    };
    const p = presets[spaceKey] || presets.OVERVIEW;
    this.targetSpherical = { theta: p.theta, phi: p.phi, radius: p.radius };
    this.targetLook = { ...p.look };
  },

  panBy(dx, dy, dz) {
    this.targetLook.x = Math.max(-12, Math.min(18, this.targetLook.x + dx));
    this.targetLook.y = Math.max(-1, Math.min(6, this.targetLook.y + dy));
    this.targetLook.z = Math.max(-18, Math.min(18, this.targetLook.z + dz));
  },

  bindHud() {
    const bind = (id, fn) => {
      const el = document.getElementById(id);
      if (el) el.onclick = fn;
    };
    bind("hudPanUp", () => this.panBy(0, 0, -2.5));
    bind("hudPanDown", () => this.panBy(0, 0, 2.5));
    bind("hudPanLeft", () => this.panBy(-2.5, 0, 0));
    bind("hudPanRight", () => this.panBy(2.5, 0, 0));
    bind("hudReset", () => this.flyToSpace("OVERVIEW"));
    bind("hudZoomIn", () => { this.targetSpherical.radius = Math.max(10, this.targetSpherical.radius - 3.5); });
    bind("hudZoomOut", () => { this.targetSpherical.radius = Math.min(54, this.targetSpherical.radius + 3.5); });
  },

  bindControls(container) {
    const dom = this.renderer.domElement;
    const tooltip = document.getElementById("map3dTooltip");

    dom.addEventListener("contextmenu", (e) => e.preventDefault());

    dom.addEventListener("pointerdown", (e) => {
      this.dragMode = (e.button === 2 || e.shiftKey) ? "PAN" : "ORBIT";
      this.dragMoved = false;
      this.prevPointer = { x: e.clientX, y: e.clientY };
    });

    window.addEventListener("pointermove", (e) => {
      if (this.dragMode) {
        const dx = e.clientX - this.prevPointer.x;
        const dy = e.clientY - this.prevPointer.y;
        if (Math.abs(dx) > 3 || Math.abs(dy) > 3) this.dragMoved = true;

        if (this.dragMode === "ORBIT") {
          this.targetSpherical.theta -= dx * 0.006;
          this.targetSpherical.phi = Math.max(0.26, Math.min(1.42, this.targetSpherical.phi - dy * 0.006));
        } else {
          // Camera-relative free Panning
          const panSpeed = this.targetSpherical.radius * 0.0018;
          const sinT = Math.sin(this.spherical.theta);
          const cosT = Math.cos(this.spherical.theta);
          this.panBy(
            (-dx * cosT - dy * sinT) * panSpeed,
            0,
            (dx * sinT - dy * cosT) * panSpeed
          );
        }
        this.prevPointer = { x: e.clientX, y: e.clientY };
      }

      const rect = dom.getBoundingClientRect();
      if (e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom) {
        this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

        this.raycaster.setFromCamera(this.mouse, this.camera);
        const hits = this.raycaster.intersectObjects(this.clickables.filter((c) => c.visible !== false));
        if (hits.length > 0 && !this.dragMode) {
          const ud = hits[0].object.userData;
          this.hoveredNode = ud;
          dom.style.cursor = "pointer";
          if (tooltip) {
            const txt = ud.activeSession
              ? `${ud.activeSession.clientName} (${ud.space}${ud.seatNumber ? " #" + ud.seatNumber : ""}) — Click to Update / Close`
              : `${ud.label || (ud.space === "COMMON" ? "Common Area Seat #" + ud.seatNumber : ud.space)} — Click to Check In`;
            tooltip.textContent = txt;
            tooltip.style.left = `${e.clientX - rect.left + 12}px`;
            tooltip.style.top = `${e.clientY - rect.top - 14}px`;
            tooltip.classList.remove("hidden");
          }
        } else {
          this.hoveredNode = null;
          dom.style.cursor = this.dragMode ? "grabbing" : "grab";
          if (tooltip) tooltip.classList.add("hidden");
        }
      }
    });

    window.addEventListener("pointerup", () => { this.dragMode = null; });

    dom.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.targetSpherical.radius = Math.max(10, Math.min(54, this.targetSpherical.radius + e.deltaY * 0.02));
    }, { passive: false });

    dom.addEventListener("click", (e) => {
      if (this.dragMoved) return;
      const rect = dom.getBoundingClientRect();
      this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(this.mouse, this.camera);
      const hits = this.raycaster.intersectObjects(this.clickables.filter((c) => c.visible !== false));
      if (hits.length > 0) {
        const hit = hits[0].object.userData;
        if (hit.activeSession && this.onOccupiedClick) {
          this.onOccupiedClick(hit.activeSession);
        } else if (this.onFreeClick) {
          // Selecting a seat in Common Area ALWAYS opens Common Area with that exact seat
          this.onFreeClick(hit.space, hit.seatNumber || null);
        }
      }
    });

    window.addEventListener("resize", () => this.resize());
  },

  applyCameraImmediate() {
    if (!this.camera) return;
    const { theta, phi, radius } = this.spherical;
    this.camera.position.set(
      this.lookTarget.x + radius * Math.sin(phi) * Math.sin(theta),
      this.lookTarget.y + radius * Math.cos(phi),
      this.lookTarget.z + radius * Math.sin(phi) * Math.cos(theta)
    );
    this.camera.lookAt(this.lookTarget.x, this.lookTarget.y, this.lookTarget.z);
  },

  resize() {
    const container = document.getElementById("map3dContainer");
    if (!container || !this.renderer || !this.camera) return;
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (w > 0 && h > 0) {
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    }
  },

  animate() {
    if (!this.initialized) return;
    requestAnimationFrame(() => this.animate());

    const t = this.clock ? this.clock.getElapsedTime() : 0;
    const damp = 0.12;
    this.spherical.theta += (this.targetSpherical.theta - this.spherical.theta) * damp;
    this.spherical.phi += (this.targetSpherical.phi - this.spherical.phi) * damp;
    this.spherical.radius += (this.targetSpherical.radius - this.spherical.radius) * damp;
    this.lookTarget.x += (this.targetLook.x - this.lookTarget.x) * damp;
    this.lookTarget.y += (this.targetLook.y - this.lookTarget.y) * damp;
    this.lookTarget.z += (this.targetLook.z - this.lookTarget.z) * damp;
    this.applyCameraImmediate();

    // Subtle human breathing + seat hover lift
    this.seatNodes.forEach((node) => {
      const isHover = this.hoveredNode && this.hoveredNode.seatNumber === node.seatNumber;
      const pulse = node.occupied ? Math.sin(t * 2.8 + node.seatNumber) * 0.02 : 0;
      const lift = isHover ? 0.07 : 0;
      node.puck.position.y = node.basePuckY + pulse + lift;
      node.pad.position.y = node.basePadY + lift * 0.5;
      if (node.human.visible) {
        node.human.position.y = 0.08 + Math.sin(t * 2.2 + node.seatNumber) * 0.012;
      }
    });

    this.renderer.render(this.scene, this.camera);
  }
};
