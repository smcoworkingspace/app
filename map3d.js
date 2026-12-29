/**
 * S&M Coworking Space — Interactive 3D Floorplan (Three.js)
 * Ground Floor Layout:
 * Classroom (top) -> Reception (entrance right) -> Hallway/Kitchen/Bathroom -> Common Area (24 seats) -> Meeting Room (bottom)
 */
window.SMMap3D = {
  scene: null,
  camera: null,
  renderer: null,
  raycaster: null,
  mouse: null,
  clickables: [],
  seatMeshes: [],
  roomMeshes: {},
  auditoriumOverlay: null,
  initialized: false,
  isDragging: false,
  dragMoved: false,
  prevPointer: { x: 0, y: 0 },
  spherical: { theta: 0.55, phi: 0.85, radius: 34 },
  target: { x: 0, y: 0, z: 1 },
  onFreeClick: null,
  onOccupiedClick: null,

  init(containerId, callbacks) {
    const container = document.getElementById(containerId);
    if (!container || typeof THREE === "undefined") return;

    this.onFreeClick = callbacks.onFreeClick;
    this.onOccupiedClick = callbacks.onOccupiedClick;

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 500;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xFAF5F0);

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 200);
    this.updateCameraPosition();

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    container.innerHTML = "";
    container.appendChild(this.renderer.domElement);

    this.raycaster = new THREE.Raycaster();
    this.mouse = new THREE.Vector2();

    // Soft Warm Lighting
    const ambient = new THREE.AmbientLight(0xffffff, 0.72);
    this.scene.add(ambient);
    const dirLight = new THREE.DirectionalLight(0xfff6ed, 0.75);
    dirLight.position.set(16, 28, 18);
    dirLight.castShadow = true;
    this.scene.add(dirLight);

    this.buildArchitecture();
    this.bindControls(container);
    this.initialized = true;
    this.animate();
  },

  makeLabelSprite(text, bgColor = "#292825", textColor = "#FAF5F0") {
    const canvas = document.createElement("canvas");
    canvas.width = 360;
    canvas.height = 84;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = bgColor;
    ctx.beginPath();
    ctx.roundRect(8, 8, 344, 68, 14);
    ctx.fill();
    ctx.fillStyle = textColor;
    ctx.font = "bold 28px Archivo, Cairo, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 180, 44);

    const tex = new THREE.CanvasTexture(canvas);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(4.8, 1.12, 1);
    return sprite;
  },

  addBox(w, h, d, x, y, z, color, clickableMeta = null) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.05 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (clickableMeta) {
      mesh.userData = { ...clickableMeta, baseColor: color };
      this.clickables.push(mesh);
    }
    this.scene.add(mesh);
    return mesh;
  },

  buildArchitecture() {
    this.clickables = [];
    this.seatMeshes = [];
    this.roomMeshes = {};

    const wallColor = 0x656B80;
    const floorLight = 0xF2E9E3;
    const floorTaupe = 0xD8C6BA;
    const floorSand = 0xE3D9D1;

    // Ground Base Slab
    this.addBox(24, 0.3, 30, 2, -0.15, 0, 0xC4B8AF);

    // 1. CLASSROOM (Top Left Wing: x:-5..2, z:-14..-9)
    const classroomFloor = this.addBox(7, 0.16, 5, -1.5, 0.08, -11.5, floorTaupe, {
      type: "ROOM", space: "CLASSROOM", label: "Classroom"
    });
    this.roomMeshes.CLASSROOM = classroomFloor;
    const clsLbl = this.makeLabelSprite("Classroom");
    clsLbl.position.set(-1.5, 1.8, -11.5);
    this.scene.add(clsLbl);
    // TV prop inside Classroom
    this.addBox(2.2, 1.1, 0.15, -1.5, 1.0, -13.6, 0x0E0E0A);

    // 2. RECEPTION (Below Classroom: x:-5..2, z:-9..-4.5)
    this.addBox(7, 0.14, 4.5, -1.5, 0.07, -6.75, floorLight);
    this.addBox(2.6, 0.9, 0.9, -0.2, 0.45, -6.7, 0x757B93); // Reception Desk
    const recLbl = this.makeLabelSprite("Reception / Entrance", "#757B93");
    recLbl.position.set(-1.5, 1.6, -6.75);
    this.scene.add(recLbl);
    // Entrance Doorway marker on right wall
    this.addBox(0.25, 1.6, 1.5, 2.05, 0.8, -7.8, 0x1F7A4C);

    // 3. HALLWAY + KITCHEN + BATHROOM (z:-4.5..1.5)
    // Hallway (left)
    this.addBox(2.2, 0.12, 6, -3.9, 0.06, -1.5, floorSand);
    // Kitchen (top right of wing)
    this.addBox(4.8, 0.14, 3, -0.4, 0.07, -3.0, floorTaupe);
    const kitLbl = this.makeLabelSprite("Kitchen", "#B2A79F", "#0E0E0A");
    kitLbl.scale.set(3.2, 0.78, 1);
    kitLbl.position.set(-0.4, 1.2, -3.0);
    this.scene.add(kitLbl);
    // Bathroom (below kitchen)
    this.addBox(4.8, 0.14, 3, -0.4, 0.07, 0.0, floorSand);
    const bathLbl = this.makeLabelSprite("WC", "#B2A79F", "#0E0E0A");
    bathLbl.scale.set(2.2, 0.65, 1);
    bathLbl.position.set(-0.4, 1.2, 0.0);
    this.scene.add(bathLbl);

    // 4. COMMON AREA (24 Seats: x:-5..11, z:1.5..10.5)
    this.addBox(16, 0.15, 9, 3.0, 0.075, 6.0, floorLight);
    const comLbl = this.makeLabelSprite("Common Area (24 Seats)", "#0E0E0A", "#F2E9E3");
    comLbl.position.set(3.0, 2.2, 2.2);
    this.scene.add(comLbl);

    // 24 Interactive 3D Seats (4 rows x 6 columns)
    let seatNum = 1;
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 6; col++) {
        const sx = -3.0 + col * 2.4;
        const sz = 3.2 + row * 1.95;
        const seat = this.addBox(1.25, 0.55, 1.0, sx, 0.36, sz, 0xD8C6BA, {
          type: "SEAT",
          space: "COMMON",
          seatNumber: seatNum
        });
        this.seatMeshes.push(seat);
        seatNum++;
      }
    }

    // Auditorium Full-Area Overlay (hidden unless Auditorium is active)
    const audGeo = new THREE.BoxGeometry(15.6, 0.28, 8.6);
    const audMat = new THREE.MeshStandardMaterial({
      color: 0x757B93,
      transparent: true,
      opacity: 0.72
    });
    this.auditoriumOverlay = new THREE.Mesh(audGeo, audMat);
    this.auditoriumOverlay.position.set(3.0, 0.78, 6.0);
    this.auditoriumOverlay.visible = false;
    this.auditoriumOverlay.userData = { type: "ROOM", space: "AUDITORIUM", baseColor: 0x757B93 };
    this.clickables.push(this.auditoriumOverlay);
    this.scene.add(this.auditoriumOverlay);

    // 5. MEETING ROOM (Bottom: x:-5..11, z:10.5..14.5)
    const meetingFloor = this.addBox(16, 0.16, 4, 3.0, 0.08, 12.5, floorTaupe, {
      type: "ROOM", space: "MEETING_ROOM", label: "Meeting Room"
    });
    this.roomMeshes.MEETING_ROOM = meetingFloor;
    // Conference Table
    this.addBox(6.5, 0.6, 1.6, 3.0, 0.45, 12.5, 0x757B93, {
      type: "ROOM", space: "MEETING_ROOM", label: "Meeting Room"
    });
    const meetLbl = this.makeLabelSprite("Meeting Room");
    meetLbl.position.set(3.0, 1.8, 12.5);
    this.scene.add(meetLbl);

    // Low Architectural Walls (clean editorial cutout height)
    const wh = 1.3;
    const wy = wh / 2;
    this.addBox(0.22, wh, 28.5, -5.0, wy, 0.25, wallColor); // Left outer wall
    this.addBox(7.2, wh, 0.22, -1.5, wy, -14.0, wallColor); // Classroom top
    this.addBox(7.2, wh, 0.22, -1.5, wy, -9.0, wallColor);  // Classroom/Reception divider
    this.addBox(7.2, wh, 0.22, -1.5, wy, -4.5, wallColor);  // Reception/Hall divider
    this.addBox(0.22, wh, 15.5, 2.0, wy, -6.25, wallColor); // Wing right wall
    this.addBox(9.2, wh, 0.22, 6.5, wy, 1.5, wallColor);    // Common Area top wall
    this.addBox(0.22, wh, 13.0, 11.0, wy, 8.0, wallColor);  // Common/Meeting right wall
    this.addBox(16.2, wh, 0.22, 3.0, wy, 10.5, wallColor);  // Common/Meeting divider
    this.addBox(16.2, wh, 0.22, 3.0, wy, 14.5, wallColor);  // Bottom outer wall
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

    // Auditorium overlay
    if (this.auditoriumOverlay) {
      this.auditoriumOverlay.visible = Boolean(auditoriumSession);
      this.auditoriumOverlay.userData.activeSession = auditoriumSession || null;
    }

    // 24 Seats
    this.seatMeshes.forEach((mesh) => {
      const sn = mesh.userData.seatNumber;
      if (auditoriumSession) {
        mesh.material.color.setHex(0x757B93);
        mesh.userData.activeSession = auditoriumSession;
      } else if (occupiedSeats[sn]) {
        mesh.material.color.setHex(0x1F7A4C);
        mesh.userData.activeSession = occupiedSeats[sn];
      } else {
        mesh.material.color.setHex(0xD8C6BA);
        mesh.userData.activeSession = null;
      }
    });

    // Meeting Room & Classroom
    if (this.roomMeshes.MEETING_ROOM) {
      this.roomMeshes.MEETING_ROOM.material.color.setHex(meetingSession ? 0x1F7A4C : 0xD8C6BA);
      this.roomMeshes.MEETING_ROOM.userData.activeSession = meetingSession || null;
    }
    if (this.roomMeshes.CLASSROOM) {
      this.roomMeshes.CLASSROOM.material.color.setHex(classroomSession ? 0x1F7A4C : 0xD8C6BA);
      this.roomMeshes.CLASSROOM.userData.activeSession = classroomSession || null;
    }
  },

  bindControls(container) {
    const dom = this.renderer.domElement;

    dom.addEventListener("pointerdown", (e) => {
      this.isDragging = true;
      this.dragMoved = false;
      this.prevPointer = { x: e.clientX, y: e.clientY };
    });

    window.addEventListener("pointermove", (e) => {
      if (!this.isDragging) return;
      const dx = e.clientX - this.prevPointer.x;
      const dy = e.clientY - this.prevPointer.y;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) this.dragMoved = true;

      this.spherical.theta -= dx * 0.006;
      this.spherical.phi = Math.max(0.35, Math.min(1.38, this.spherical.phi - dy * 0.006));
      this.prevPointer = { x: e.clientX, y: e.clientY };
      this.updateCameraPosition();
    });

    window.addEventListener("pointerup", () => {
      this.isDragging = false;
    });

    dom.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.spherical.radius = Math.max(16, Math.min(54, this.spherical.radius + e.deltaY * 0.02));
      this.updateCameraPosition();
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

  updateCameraPosition() {
    if (!this.camera) return;
    const { theta, phi, radius } = this.spherical;
    this.camera.position.x = this.target.x + radius * Math.sin(phi) * Math.sin(theta);
    this.camera.position.y = this.target.y + radius * Math.cos(phi);
    this.camera.position.z = this.target.z + radius * Math.sin(phi) * Math.cos(theta);
    this.camera.lookAt(this.target.x, this.target.y, this.target.z);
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
    this.renderer.render(this.scene, this.camera);
  }
};
