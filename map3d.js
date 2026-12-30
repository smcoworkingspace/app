/**
 * S&M Coworking Space — Architectural 3D Interactive Floorplan (Three.js)
 * Blueprint:
 *   Top: Classroom (TV, whiteboard, desks)
 *   Middle-Top: Reception (entrance door on right, curved desk, plant)
 *   Corridor Wing: Hallway (left) | Kitchen (espresso bar) & Bathroom (right)
 *   Center-Bottom: Common Area (4 islands x 6 seats = 24 interactive desks + Auditorium Canopy)
 *   Bottom: Meeting Room (glass partition, conference table, linear pendant light)
 *   Side Loft: Elevated Upstairs Study Mezzanine (2 empty study offices)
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
  auditoriumGroup: null,
  auditoriumCanopy: null,
  initialized: false,
  isDragging: false,
  dragMoved: false,
  prevPointer: { x: 0, y: 0 },

  // Smooth damped spherical camera + fly-to target
  spherical: { theta: 0.56, phi: 0.86, radius: 34 },
  targetSpherical: { theta: 0.56, phi: 0.86, radius: 34 },
  lookTarget: { x: 1.5, y: 0.3, z: 0.5 },
  targetLook: { x: 1.5, y: 0.3, z: 0.5 },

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

    const width = container.clientWidth || 660;
    const height = container.clientHeight || 520;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xFAF5F0);
    this.scene.fog = new THREE.Fog(0xFAF5F0, 52, 96);

    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 200);
    this.applyCameraImmediate();

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = "";
    container.appendChild(this.renderer.domElement);

    this.raycaster = new THREE.Raycaster();
    this.mouse = new THREE.Vector2(-99, -99);

    // Three-point warm architectural studio lighting
    const hemi = new THREE.HemisphereLight(0xfffaf4, 0xd8c6ba, 0.85);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff3e6, 0.78);
    keyLight.position.set(18, 32, 16);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 5;
    keyLight.shadow.camera.far = 75;
    const d = 22;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x757b93, 0.25);
    rimLight.position.set(-18, 12, -16);
    this.scene.add(rimLight);

    this.buildArchitecture();
    this.bindControls(container);
    this.initialized = true;
    this.animate();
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
    canvas.width = 420;
    canvas.height = 92;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(10, 10, 400, 72, [18, 0, 18, 0]);
    ctx.fill();

    ctx.fillStyle = fg;
    ctx.font = "700 28px Archivo, Cairo, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 210, 47);

    const tex = new THREE.CanvasTexture(canvas);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    sprite.position.set(x, y, z);
    sprite.scale.set(scale, scale * (92 / 420), 1);
    sprite.renderOrder = 10;
    this.scene.add(sprite);
    return sprite;
  },

  addPlant(x, y, z) {
    this.addMesh(new THREE.CylinderGeometry(0.32, 0.24, 0.45, 14), this.mat(0xC4B8AF, 0.8), x, y + 0.22, z);
    this.addMesh(new THREE.DodecahedronGeometry(0.38, 0), this.mat(0x3D6B4F, 0.85), x, y + 0.7, z);
    this.addMesh(new THREE.DodecahedronGeometry(0.26, 0), this.mat(0x4F8363, 0.85), x + 0.16, y + 0.88, z - 0.1);
  },

  buildArchitecture() {
    this.clickables = [];
    this.seatNodes = [];
    this.roomMeshes = {};

    const wallMat = this.mat(0x757B93, 0.7, 0.05);
    const trimMat = this.mat(0x656B80, 0.5, 0.15);
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xD8E2EB,
      transparent: true,
      opacity: 0.34,
      roughness: 0.15,
      metalness: 0.15
    });
    const oakMat = this.mat(0xC9A98D, 0.62, 0.04);
    const darkWoodMat = this.mat(0x3E3731, 0.6, 0.08);
    const ivoryFloorMat = this.mat(0xF2E9E3, 0.85);
    const sandFloorMat = this.mat(0xE8DDD4, 0.88);
    const tileFloorMat = this.mat(0xDDD4CC, 0.65);

    // Architectural Base Plinth
    this.addMesh(new THREE.BoxGeometry(26, 0.45, 31.5), this.mat(0xC4B8AF, 0.9), 2.5, -0.225, 0.25, false);

    // ==================== 1. CLASSROOM (x:-5..2, z:-14..-9) ====================
    const clsFloor = this.addMesh(new THREE.BoxGeometry(7, 0.14, 5), sandFloorMat, -1.5, 0.07, -11.5, false, {
      type: "ROOM", space: "CLASSROOM", label: "Classroom"
    });
    this.roomMeshes.CLASSROOM = clsFloor;

    // 4 Classroom training desks + chairs + TV + Whiteboard
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 2; c++) {
        const dx = -2.9 + c * 2.6;
        const dz = -11.8 + r * 1.5;
        this.addMesh(new THREE.BoxGeometry(1.7, 0.08, 0.72), oakMat, dx, 0.65, dz);
        this.addMesh(new THREE.BoxGeometry(0.6, 0.45, 0.5), darkWoodMat, dx, 0.32, dz + 0.52);
      }
    }
    // Flat-screen TV on top wall + Whiteboard
    this.addMesh(new THREE.BoxGeometry(2.6, 1.15, 0.1), this.mat(0x0E0E0A, 0.25, 0.4), -1.5, 1.18, -13.78);
    this.addMesh(new THREE.BoxGeometry(1.8, 0.85, 0.06), this.mat(0xFFFFFF, 0.3), -4.82, 1.15, -11.5);
    this.addLabel("Classroom", -1.5, 2.35, -11.5);

    // ==================== 2. RECEPTION (x:-5..2, z:-9..-4.5) ====================
    this.addMesh(new THREE.BoxGeometry(7, 0.14, 4.5), ivoryFloorMat, -1.5, 0.07, -6.75, false);
    // L-Shaped Reception Desk + Laptop + Plant
    this.addMesh(new THREE.BoxGeometry(2.8, 0.88, 0.78), this.mat(0x656B80, 0.5, 0.1), -0.8, 0.52, -6.8);
    this.addMesh(new THREE.BoxGeometry(2.9, 0.08, 0.86), oakMat, -0.8, 0.98, -6.8);
    this.addMesh(new THREE.BoxGeometry(0.5, 0.32, 0.04), this.mat(0x0E0E0A, 0.2), -0.8, 1.18, -6.75);
    this.addPlant(-4.3, 0.14, -8.3);
    // Entrance Doorway (right wall) + Green Mat
    this.addMesh(new THREE.BoxGeometry(0.24, 1.65, 1.5), glassMat, 2.0, 0.9, -7.2);
    this.addMesh(new THREE.BoxGeometry(0.7, 0.04, 1.4), this.mat(0x1F7A4C, 0.9), 1.45, 0.16, -7.2, false);
    this.addLabel("Reception", -1.2, 2.15, -6.75, "#757B93");

    // ==================== 3. HALLWAY + KITCHEN + BATHROOM (z:-4.5..1.5) ====================
    this.addMesh(new THREE.BoxGeometry(2.2, 0.14, 6), ivoryFloorMat, -3.9, 0.07, -1.5, false);
    // Kitchen
    this.addMesh(new THREE.BoxGeometry(4.8, 0.14, 3), tileFloorMat, -0.4, 0.07, -3.0, false);
    this.addMesh(new THREE.BoxGeometry(3.4, 0.75, 0.75), oakMat, -0.4, 0.48, -4.05);
    this.addMesh(new THREE.BoxGeometry(0.55, 0.45, 0.45), this.mat(0x292825, 0.3, 0.5), 0.4, 1.08, -4.05); // Espresso machine
    this.addLabel("Kitchen", -0.4, 1.75, -3.0, "#B2A79F", "#0E0E0A", 3.1);

    // Bathroom
    this.addMesh(new THREE.BoxGeometry(4.8, 0.14, 3), tileFloorMat, -0.4, 0.07, 0.0, false);
    this.addMesh(new THREE.BoxGeometry(1.4, 0.65, 0.6), this.mat(0xFAF5F0, 0.3), 1.1, 0.42, 0.0);
    this.addLabel("WC", -0.4, 1.6, 0.0, "#B2A79F", "#0E0E0A", 2.2);

    // ==================== 4. COMMON AREA — 4 ISLANDS x 6 SEATS = 24 SEATS ====================
    this.addMesh(new THREE.BoxGeometry(16, 0.15, 9), ivoryFloorMat, 3.0, 0.075, 6.0, false);
    this.addPlant(10.3, 0.15, 2.2);
    this.addPlant(-4.3, 0.15, 9.8);
    this.addLabel("Common Area (24 Seats)", 3.0, 2.65, 2.1, "#0E0E0A", "#F2E9E3", 5.0);

    // 4 Shared Work Islands (2x2 grid of 6-person tables)
    let seatCounter = 1;
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 2; col++) {
        const ix = -0.5 + col * 7.2;
        const iz = 4.0 + row * 4.2;

        // Long Oak Island Table
        this.addMesh(new THREE.BoxGeometry(5.6, 0.09, 1.45), oakMat, ix, 0.72, iz);
        this.addMesh(new THREE.BoxGeometry(0.12, 0.58, 1.2), darkWoodMat, ix - 2.3, 0.4, iz);
        this.addMesh(new THREE.BoxGeometry(0.12, 0.58, 1.2), darkWoodMat, ix + 2.3, 0.4, iz);

        // 3 seats on north side + 3 seats on south side = 6 per island
        for (let s = 0; s < 3; s++) {
          const sx = ix - 1.75 + s * 1.75;
          this.createSeatUnit(sx, iz - 0.58, iz - 1.05, seatCounter++);
          this.createSeatUnit(sx, iz + 0.58, iz + 1.05, seatCounter++);
        }
      }
    }

    // Auditorium Glass Canopy + Speaker Podium (Shown when Auditorium is active)
    this.auditoriumGroup = new THREE.Group();
    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0x757B93,
      transparent: true,
      opacity: 0.42,
      roughness: 0.25
    });
    this.auditoriumCanopy = new THREE.Mesh(new THREE.BoxGeometry(15.4, 0.25, 8.4), canopyMat);
    this.auditoriumCanopy.position.set(3.0, 1.4, 6.0);
    this.auditoriumCanopy.userData = { type: "ROOM", space: "AUDITORIUM", baseY: 1.4 };
    this.clickables.push(this.auditoriumCanopy);
    this.auditoriumGroup.add(this.auditoriumCanopy);

    const podium = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 0.8), this.mat(0x0E0E0A, 0.4));
    podium.position.set(3.0, 0.7, 2.5);
    this.auditoriumGroup.add(podium);
    this.auditoriumGroup.visible = false;
    this.scene.add(this.auditoriumGroup);

    // ==================== 5. MEETING ROOM (x:-5..11, z:10.5..14.5) ====================
    const meetFloor = this.addMesh(new THREE.BoxGeometry(16, 0.16, 4), sandFloorMat, 3.0, 0.08, 12.5, false, {
      type: "ROOM", space: "MEETING_ROOM", label: "Meeting Room"
    });
    this.roomMeshes.MEETING_ROOM = meetFloor;

    // Conference Table + 6 Chairs + Suspended Linear Light
    this.addMesh(new THREE.BoxGeometry(7.2, 0.09, 1.65), oakMat, 3.0, 0.74, 12.5, true, {
      type: "ROOM", space: "MEETING_ROOM", label: "Meeting Room"
    });
    this.addMesh(new THREE.BoxGeometry(4.8, 0.56, 0.9), trimMat, 3.0, 0.42, 12.5);
    for (let i = -2; i <= 2; i++) {
      this.addMesh(new THREE.BoxGeometry(0.5, 0.46, 0.45), darkWoodMat, 3.0 + i * 1.3, 0.35, 11.45);
      this.addMesh(new THREE.BoxGeometry(0.5, 0.46, 0.45), darkWoodMat, 3.0 + i * 1.3, 0.35, 13.55);
    }
    this.addMesh(new THREE.BoxGeometry(5.5, 0.07, 0.16), this.mat(0x0E0E0A, 0.3, 0.5), 3.0, 2.05, 12.5, false);
    this.addLabel("Meeting Room", 3.0, 2.55, 12.5);

    // Glass partition separating Common Area & Meeting Room (with open doorway gap in middle)
    this.addMesh(new THREE.BoxGeometry(6.6, 1.5, 0.1), glassMat, -1.7, 0.9, 10.5, false);
    this.addMesh(new THREE.BoxGeometry(6.6, 1.5, 0.1), glassMat, 7.7, 0.9, 10.5, false);

    // ==================== 6. UPSTAIRS MEZZANINE POD (Empty Offices Study) ====================
    const upFloor = this.addMesh(new THREE.BoxGeometry(6.8, 0.22, 6.2), sandFloorMat, 7.2, 2.6, -5.2, true, {
      type: "ROOM", space: "UPSTAIRS_STUDY", label: "Upstairs Study"
    });
    this.roomMeshes.UPSTAIRS_STUDY = upFloor;
    // Glass balustrade & minimal study tables on upstairs pod
    this.addMesh(new THREE.BoxGeometry(6.8, 0.65, 0.08), glassMat, 7.2, 3.04, -2.12, false);
    this.addMesh(new THREE.BoxGeometry(0.08, 0.65, 6.2), glassMat, 3.82, 3.04, -5.2, false);
    this.addMesh(new THREE.BoxGeometry(2.2, 0.08, 1.0), oakMat, 6.2, 3.32, -6.2);
    this.addMesh(new THREE.BoxGeometry(2.2, 0.08, 1.0), oakMat, 8.6, 3.32, -4.2);
    // Floating support pillars
    this.addMesh(new THREE.CylinderGeometry(0.12, 0.12, 2.5, 12), trimMat, 4.1, 1.35, -2.4);
    this.addMesh(new THREE.CylinderGeometry(0.12, 0.12, 2.5, 12), trimMat, 10.3, 1.35, -2.4);
    this.addLabel("Upstairs Offices (Study)", 7.2, 4.25, -5.2, "#656B80", "#FAF5F0", 4.6);

    // ==================== ARCHITECTURAL CUTAWAY WALLS ====================
    const wh = 1.45;
    const wy = wh / 2 + 0.1;
    this.addMesh(new THREE.BoxGeometry(0.22, wh, 28.6), wallMat, -5.0, wy, 0.25);     // West outer wall
    this.addMesh(new THREE.BoxGeometry(7.2, wh, 0.22), wallMat, -1.5, wy, -14.0);     // Classroom north
    this.addMesh(new THREE.BoxGeometry(7.2, wh, 0.22), wallMat, -1.5, wy, -9.0);      // Classroom / Reception
    this.addMesh(new THREE.BoxGeometry(7.2, wh, 0.22), wallMat, -1.5, wy, -4.5);      // Reception / Hall
    this.addMesh(new THREE.BoxGeometry(0.22, wh, 15.5), wallMat, 2.0, wy, -6.25);     // Wing east wall
    this.addMesh(new THREE.BoxGeometry(9.2, wh, 0.22), wallMat, 6.5, wy, 1.5);        // Common north wall
    this.addMesh(new THREE.BoxGeometry(0.22, wh, 13.0), wallMat, 11.0, wy, 8.0);      // East outer wall
    this.addMesh(new THREE.BoxGeometry(16.2, wh, 0.22), wallMat, 3.0, wy, 14.5);      // South outer wall
  },

  createSeatUnit(x, padZ, chairZ, seatNumber) {
    // Desk mat + glowing indicator puck + modern chair
    const pad = this.addMesh(new THREE.BoxGeometry(1.1, 0.04, 0.56), this.mat(0xD8C6BA, 0.6), x, 0.785, padZ, false, {
      type: "SEAT", space: "COMMON", seatNumber
    });
    const puck = this.addMesh(new THREE.CylinderGeometry(0.18, 0.18, 0.08, 20), this.mat(0xB2A79F, 0.4), x, 0.83, padZ, false, {
      type: "SEAT", space: "COMMON", seatNumber
    });
    const chairSeat = this.addMesh(new THREE.BoxGeometry(0.48, 0.08, 0.45), this.mat(0x292825, 0.7), x, 0.46, chairZ, true, {
      type: "SEAT", space: "COMMON", seatNumber
    });
    const chairBack = this.addMesh(new THREE.BoxGeometry(0.46, 0.42, 0.07), this.mat(0x292825, 0.7), x, 0.7, chairZ + (chairZ > padZ ? 0.2 : -0.2), true, {
      type: "SEAT", space: "COMMON", seatNumber
    });

    this.seatNodes.push({
      seatNumber,
      pad,
      puck,
      chairSeat,
      chairBack,
      occupied: false,
      activeSession: null,
      basePadY: 0.785,
      basePuckY: 0.83
    });
  },

  updateStates(activeSessions) {
    if (!this.initialized) return;

    const auditoriumSession = activeSessions.find((s) => s.space === "AUDITORIUM");
    const meetingSession = activeSessions.find((s) => s.space === "MEETING_ROOM");
    const classroomSession = activeSessions.find((s) => s.space === "CLASSROOM");
    const upstairsSession = activeSessions.find((s) => s.space === "UPSTAIRS_STUDY");

    const occupiedSeats = {};
    activeSessions
      .filter((s) => s.space === "COMMON" && s.seatNumber)
      .forEach((s) => { occupiedSeats[Number(s.seatNumber)] = s; });

    if (this.auditoriumGroup) {
      this.auditoriumGroup.visible = Boolean(auditoriumSession);
      this.auditoriumCanopy.userData.activeSession = auditoriumSession || null;
    }

    this.seatNodes.forEach((node) => {
      const sess = occupiedSeats[node.seatNumber] || null;
      node.occupied = Boolean(sess);
      node.activeSession = auditoriumSession || sess;

      if (auditoriumSession) {
        node.pad.material.color.setHex(0x757B93);
        node.puck.material.color.setHex(0x757B93);
      } else if (sess) {
        node.pad.material.color.setHex(0x1F7A4C);
        node.puck.material.color.setHex(0x28A766);
      } else {
        node.pad.material.color.setHex(0xD8C6BA);
        node.puck.material.color.setHex(0xB2A79F);
      }

      [node.pad, node.puck, node.chairSeat, node.chairBack].forEach((m) => {
        m.userData.activeSession = node.activeSession;
      });
    });

    const setRoomState = (mesh, sess, defaultHex) => {
      if (!mesh) return;
      mesh.material.color.setHex(sess ? 0x1F7A4C : defaultHex);
      mesh.userData.activeSession = sess || null;
    };

    setRoomState(this.roomMeshes.MEETING_ROOM, meetingSession, 0xE8DDD4);
    setRoomState(this.roomMeshes.CLASSROOM, classroomSession, 0xE8DDD4);
    setRoomState(this.roomMeshes.UPSTAIRS_STUDY, upstairsSession, 0xE8DDD4);
  },

  flyToSpace(spaceKey) {
    const presets = {
      OVERVIEW: { theta: 0.56, phi: 0.86, radius: 34, look: { x: 1.5, y: 0.3, z: 0.5 } },
      COMMON: { theta: 0.15, phi: 0.72, radius: 19, look: { x: 3.0, y: 0.5, z: 6.0 } },
      AUDITORIUM: { theta: 0.15, phi: 0.72, radius: 19, look: { x: 3.0, y: 0.8, z: 6.0 } },
      MEETING_ROOM: { theta: 0.08, phi: 0.78, radius: 15, look: { x: 3.0, y: 0.6, z: 12.5 } },
      CLASSROOM: { theta: 0.65, phi: 0.82, radius: 14, look: { x: -1.5, y: 0.7, z: -11.5 } },
      UPSTAIRS_STUDY: { theta: 0.7, phi: 0.8, radius: 16, look: { x: 7.2, y: 2.9, z: -5.2 } }
    };
    const p = presets[spaceKey] || presets.OVERVIEW;
    this.targetSpherical = { theta: p.theta, phi: p.phi, radius: p.radius };
    this.targetLook = { ...p.look };
  },

  bindControls(container) {
    const dom = this.renderer.domElement;
    const tooltip = document.getElementById("map3dTooltip");

    dom.addEventListener("pointerdown", (e) => {
      this.isDragging = true;
      this.dragMoved = false;
      this.prevPointer = { x: e.clientX, y: e.clientY };
    });

    window.addEventListener("pointermove", (e) => {
      if (this.isDragging) {
        const dx = e.clientX - this.prevPointer.x;
        const dy = e.clientY - this.prevPointer.y;
        if (Math.abs(dx) > 3 || Math.abs(dy) > 3) this.dragMoved = true;

        this.targetSpherical.theta -= dx * 0.006;
        this.targetSpherical.phi = Math.max(0.32, Math.min(1.38, this.targetSpherical.phi - dy * 0.006));
        this.prevPointer = { x: e.clientX, y: e.clientY };
      }

      // Raycast hover tooltip
      const rect = dom.getBoundingClientRect();
      if (e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom) {
        this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

        this.raycaster.setFromCamera(this.mouse, this.camera);
        const hits = this.raycaster.intersectObjects(this.clickables.filter((c) => c.visible !== false));
        if (hits.length > 0 && !this.isDragging) {
          const ud = hits[0].object.userData;
          this.hoveredNode = ud;
          dom.style.cursor = "pointer";
          if (tooltip) {
            const name = ud.activeSession
              ? `${ud.activeSession.clientName} (${ud.space}${ud.seatNumber ? " #" + ud.seatNumber : ""}) — Click to Close`
              : `${ud.label || ud.space}${ud.seatNumber ? " #" + ud.seatNumber : ""} — Click to Check In`;
            tooltip.textContent = name;
            tooltip.style.left = `${e.clientX - rect.left + 14}px`;
            tooltip.style.top = `${e.clientY - rect.top - 14}px`;
            tooltip.classList.remove("hidden");
          }
        } else {
          this.hoveredNode = null;
          dom.style.cursor = this.isDragging ? "grabbing" : "grab";
          if (tooltip) tooltip.classList.add("hidden");
        }
      }
    });

    window.addEventListener("pointerup", () => {
      this.isDragging = false;
    });

    dom.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.targetSpherical.radius = Math.max(12, Math.min(52, this.targetSpherical.radius + e.deltaY * 0.02));
    }, { passive: false });

    dom.addEventListener("click", (e) => {
      if (this.dragMoved) return;
      const rect = dom.getBoundingClientRect();
      this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(this.mouse, this.camera);
      const hits = this.raycaster.intersectObjects(this.clickables.filter((c) => c.visible !== false));
      if (hits.length > 0) {
        const hitData = hits[0].object.userData;
        if (hitData.activeSession && this.onOccupiedClick) {
          this.onOccupiedClick(hitData.activeSession);
        } else if (this.onFreeClick) {
          this.onFreeClick(hitData.space, hitData.seatNumber || null);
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

    // Smooth camera damping
    const damp = 0.1;
    this.spherical.theta += (this.targetSpherical.theta - this.spherical.theta) * damp;
    this.spherical.phi += (this.targetSpherical.phi - this.spherical.phi) * damp;
    this.spherical.radius += (this.targetSpherical.radius - this.spherical.radius) * damp;
    this.lookTarget.x += (this.targetLook.x - this.lookTarget.x) * damp;
    this.lookTarget.y += (this.targetLook.y - this.lookTarget.y) * damp;
    this.lookTarget.z += (this.targetLook.z - this.lookTarget.z) * damp;
    this.applyCameraImmediate();

    // Subtle alive motion on occupied seats & hovered seats
    this.seatNodes.forEach((node) => {
      const isHover = this.hoveredNode && this.hoveredNode.seatNumber === node.seatNumber;
      const pulse = node.occupied ? Math.sin(t * 3.0 + node.seatNumber) * 0.025 : 0;
      const lift = isHover ? 0.08 : 0;
      node.puck.position.y = node.basePuckY + pulse + lift;
      node.pad.position.y = node.basePadY + lift * 0.5;
    });

    this.renderer.render(this.scene, this.camera);
  }
};
