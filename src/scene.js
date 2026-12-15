import { createExhibits } from './exhibits.js'; 
import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { createAudioSystem } from './audio.js';

export function createScene(container) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#171713');
  scene.fog = new THREE.Fog('#171713', 45, 100);

  const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 200);
  camera.position.set(0, 1.65, 7.8);
  const audioSystem = createAudioSystem(camera);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  container.appendChild(renderer.domElement);

  const controls = new PointerLockControls(camera, renderer.domElement);
  controls.pointerSpeed = 0.7;

    // 真正的"进入展馆"动作（必须由用户点击直接触发，否则浏览器拒绝锁定/播放声音）
  function enterMuseum() {
    audioSystem.unlock();
    controls.lock();
  }
  controls.addEventListener('unlock', () => {
    document.body.classList.remove('in-museum');
    const intro = document.getElementById('intro');
    const flowWrap = document.getElementById('flow-wrap');
    const scrim = document.getElementById('scrim');
    if (intro) intro.classList.remove('hidden');
    if (flowWrap) flowWrap.classList.remove('hidden');
    if (scrim) scrim.classList.remove('hidden');
    window.scrollTo(0, 0);
  });

  // =========================
  // 建筑参数
  // =========================
  const WALL_HEIGHT = 6.0; // 保持 6.0 不要动
  const WALL_THICKNESS = 0.25;

  const HALL_W = 14;
  const HALL_D = 10.5;
  const SIDE_ROOM_W = 7;
  const SIDE_ROOM_D = 10;
  const NORTH_ROOM_W = 10;
  const NORTH_ROOM_D = 7;
  const CORRIDOR_W = 3.5;
  const CORRIDOR_L = 3;
  const DOOR_W = 3.5;

  const hx = HALL_W / 2;
  const hz = HALL_D / 2;
  const sideRoomHalfD = SIDE_ROOM_D / 2;
  const northRoomHalfW = NORTH_ROOM_W / 2;
  const hallNorth = -hz;
  const hallSouth = hz;

  // =========================
  // 材质
  // =========================
 

  const floorMaterial = new THREE.MeshStandardMaterial({ color: '#292925', roughness: 0.95 });
// 💡 微水泥纹理生成器（墙面专用）
  function createConcreteTexture(baseColor) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 50000; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const brightness = Math.random() > 0.5 ? 255 : 0;
      ctx.fillStyle = `rgba(${brightness}, ${brightness}, ${brightness}, ${Math.random() * 0.04})`;
      ctx.fillRect(x, y, 1, 1);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(2, 2); 
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  const wallTexture = createConcreteTexture('#393934');

  // 💡 更新后的墙面材质（替换了原来的那行）
  const wallMaterial = new THREE.MeshStandardMaterial({
    map: wallTexture,         // 贴上噪点图
    color: '#ffffff',         // 颜色设为白，完全由贴图决定
    bumpMap: wallTexture,     // 增加凹凸感
    bumpScale: 0.03,          // 凹凸起伏强度
    roughness: 0.95,          
    metalness: 0.0
  });

  const platformMaterial = new THREE.MeshStandardMaterial({ color: '#35332e', roughness: 0.75 });
  
  const ceilingMaterial = new THREE.MeshStandardMaterial({
    color: '#dce5ed', roughness: 1, metalness: 0, transparent: true, opacity: 0.55,
    emissive: '#b9cde0', emissiveIntensity: 0.42, side: THREE.DoubleSide, depthWrite: false
  });
  const guideMaterial = new THREE.MeshStandardMaterial({ color: '#b7a17b', emissive: '#b7a17b', emissiveIntensity: 1.2, roughness: 0.5 });
  
  // 山墙材质 (填补缝隙用，深色、双面)
  const gableMaterial = new THREE.MeshStandardMaterial({ color: '#393934', roughness: 0.92, side: THREE.DoubleSide });

  // =========================
  // 基础几何工具
  // =========================
  function addBox(w, h, d, x, y, z, material) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  }

  function addFloor(w, d, x, z) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), floorMaterial);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0, z);
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  }

  function horizontalWall(x1, x2, z) {
    if (x2 <= x1) return;
    addBox(x2 - x1, WALL_HEIGHT, WALL_THICKNESS, (x1 + x2) / 2, WALL_HEIGHT / 2, z, wallMaterial);
  }

  function verticalWall(x, z1, z2) {
    if (z2 <= z1) return;
    addBox(WALL_THICKNESS, WALL_HEIGHT, z2 - z1, x, WALL_HEIGHT / 2, (z1 + z2) / 2, wallMaterial);
  }

  // =========================
  // 拱顶生成（纯净版，去掉了裙边）
  // =========================
  function buildArchSurface(width, depth, edgeHeight, archHeight) {
    const widthSegments = 40, depthSegments = 20;
    const vertices = [], indices = [];
    for (let iz = 0; iz <= depthSegments; iz++) {
      const z = -depth / 2 + (iz / depthSegments) * depth;
      for (let ix = 0; ix <= widthSegments; ix++) {
        const u = ix / widthSegments;
        const x = -width / 2 + u * width;
        const y = edgeHeight + archHeight * Math.sin(Math.PI * u);
        vertices.push(x, y, z);
      }
    }
    for (let iz = 0; iz < depthSegments; iz++) {
      for (let ix = 0; ix < widthSegments; ix++) {
        const a = iz * (widthSegments + 1) + ix, b = a + 1;
        const c = a + widthSegments + 1, d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  }

  function addVaultCeiling(width, depth, centerX, centerZ) {
    const ceiling = new THREE.Mesh(buildArchSurface(width, depth, 6.0, 1.0), ceilingMaterial);
    ceiling.position.set(centerX, 0, centerZ);
    ceiling.receiveShadow = true;
    ceiling.renderOrder = 10; // 半透明渲染顺序，防遮挡错误
    scene.add(ceiling);
    return ceiling;
  }

  function addCorridorRoof(width, depth, centerX, centerZ) {
    const roof = new THREE.Mesh(buildArchSurface(width, depth, 6.0, 0.85), wallMaterial);
    roof.position.set(centerX, 0, centerZ);
    roof.receiveShadow = true;
    scene.add(roof);
    return roof;
  }

  // =========================
  // 终极核心：山墙封顶工具 (填补缝隙)
  // =========================
  function archY(worldX, archCenterX, width, edgeH, archH) {
    const u = THREE.MathUtils.clamp((worldX - (archCenterX - width / 2)) / width, 0, 1);
    return edgeH + archH * Math.sin(Math.PI * u);
  }

  function gableX(x1, x2, z, archCenterX, width, edgeH, archH, segs = 40) {
    const v = [], idx = [];
    const lo = Math.min(x1, x2), hi = Math.max(x1, x2);
    for (let i = 0; i <= segs; i++) {
      const x = lo + (hi - lo) * (i / segs);
      const yTop = archY(x, archCenterX, width, edgeH, archH);
      v.push(x, WALL_HEIGHT - 0.05, z, x, yTop + 0.03, z); // 微重叠防漏
    }
    for (let i = 0; i < segs; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    scene.add(new THREE.Mesh(g, gableMaterial));
  }

  function gableZ(wallX, z1, z2, archCenterX, width, edgeH, archH) {
    const yTop = archY(wallX, archCenterX, width, edgeH, archH) + 0.03;
    const yBot = WALL_HEIGHT - 0.05;
    const lo = Math.min(z1, z2), hi = Math.max(z1, z2);
    const v = [wallX, yBot, lo, wallX, yTop, lo, wallX, yBot, hi, wallX, yTop, hi];
    const idx = [0, 1, 2, 1, 3, 2];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    scene.add(new THREE.Mesh(g, gableMaterial));
  }

  // =========================
  // 1. 中央大厅
  // =========================
  addFloor(HALL_W, HALL_D, 0, 0);
  horizontalWall(-hx, -DOOR_W / 2, hallNorth);
  horizontalWall(DOOR_W / 2, hx, hallNorth);
  horizontalWall(-hx, -DOOR_W / 2, hallSouth);
  horizontalWall(DOOR_W / 2, hx, hallSouth);
  verticalWall(-hx, -hz, -CORRIDOR_W / 2);
  verticalWall(-hx, CORRIDOR_W / 2, hz);
  verticalWall(hx, -hz, -CORRIDOR_W / 2);
  verticalWall(hx, CORRIDOR_W / 2, hz);

  // =========================
  // 2. A 展厅：西侧
  // =========================
  const aInner = -hx - CORRIDOR_L;
  const aOuter = aInner - SIDE_ROOM_W;
  addFloor(SIDE_ROOM_W, SIDE_ROOM_D, (aInner + aOuter) / 2, 0);
  verticalWall(aOuter, -sideRoomHalfD, sideRoomHalfD);
  horizontalWall(aOuter, aInner, -sideRoomHalfD);
  horizontalWall(aOuter, aInner, sideRoomHalfD);
  verticalWall(aInner, -sideRoomHalfD, -CORRIDOR_W / 2);
  verticalWall(aInner, CORRIDOR_W / 2, sideRoomHalfD);
  addFloor(CORRIDOR_L, CORRIDOR_W, -hx - CORRIDOR_L / 2, 0);
  horizontalWall(aInner, -hx, -CORRIDOR_W / 2);
  horizontalWall(aInner, -hx, CORRIDOR_W / 2);

  // =========================
  // 3. B 展厅：东侧
  // =========================
  const bInner = hx + CORRIDOR_L;
  const bOuter = bInner + SIDE_ROOM_W;
  addFloor(SIDE_ROOM_W, SIDE_ROOM_D, (bInner + bOuter) / 2, 0);
  verticalWall(bOuter, -sideRoomHalfD, sideRoomHalfD);
  horizontalWall(bInner, bOuter, -sideRoomHalfD);
  horizontalWall(bInner, bOuter, sideRoomHalfD);
  verticalWall(bInner, -sideRoomHalfD, -CORRIDOR_W / 2);
  verticalWall(bInner, CORRIDOR_W / 2, sideRoomHalfD);
  addFloor(CORRIDOR_L, CORRIDOR_W, hx + CORRIDOR_L / 2, 0);
  horizontalWall(hx, bInner, -CORRIDOR_W / 2);
  horizontalWall(hx, bInner, CORRIDOR_W / 2);

  // =========================
  // 4. C 展厅：北侧
  // =========================
  const cInner = hallNorth - CORRIDOR_L;
  const cOuter = cInner - NORTH_ROOM_D;
  addFloor(NORTH_ROOM_W, NORTH_ROOM_D, 0, (cInner + cOuter) / 2);
  horizontalWall(-northRoomHalfW, northRoomHalfW, cOuter);
  verticalWall(-northRoomHalfW, cOuter, cInner);
  verticalWall(northRoomHalfW, cOuter, cInner);
  horizontalWall(-northRoomHalfW, -CORRIDOR_W / 2, cInner);
  horizontalWall(CORRIDOR_W / 2, northRoomHalfW, cInner);
  addFloor(CORRIDOR_W, CORRIDOR_L, 0, hallNorth - CORRIDOR_L / 2);
  verticalWall(-CORRIDOR_W / 2, cInner, hallNorth);
  verticalWall(CORRIDOR_W / 2, cInner, hallNorth);

  // =========================
  // 5. 南侧主入口走廊
  // =========================
  addFloor(CORRIDOR_W, CORRIDOR_L, 0, hallSouth + CORRIDOR_L / 2);
  verticalWall(-CORRIDOR_W / 2, hallSouth, hallSouth + CORRIDOR_L);
  verticalWall(CORRIDOR_W / 2, hallSouth, hallSouth + CORRIDOR_L);

  // =========================
  // 5.5 所有空间的天花板
  // =========================
  addVaultCeiling(14, 10.5, 0, 0);
  addVaultCeiling(SIDE_ROOM_W, SIDE_ROOM_D, (aInner + aOuter) / 2, 0);
  addVaultCeiling(SIDE_ROOM_W, SIDE_ROOM_D, (bInner + bOuter) / 2, 0);
  addVaultCeiling(NORTH_ROOM_W, NORTH_ROOM_D, 0, (cInner + cOuter) / 2);
  addCorridorRoof(3, 3.5, -hx - 1.5, 0);
  addCorridorRoof(3, 3.5, hx + 1.5, 0);
  addCorridorRoof(3.5, 3, 0, hallNorth - 1.5);
  addVaultCeiling(3.5, 3, 0, hallSouth + 1.5);

  // =========================
  // 5.6 终极防漏：所有山墙封顶
  // =========================
  // 大厅
  gableX(-hx, -DOOR_W/2, hallNorth, 0, 14, 6.0, 1.0); gableX(DOOR_W/2, hx, hallNorth, 0, 14, 6.0, 1.0);
  gableX(-hx, -DOOR_W/2, hallSouth, 0, 14, 6.0, 1.0); gableX(DOOR_W/2, hx, hallSouth, 0, 14, 6.0, 1.0);
  gableZ(-hx, -hz, -CORRIDOR_W/2, 0, 14, 6.0, 1.0); gableZ(-hx, CORRIDOR_W/2, hz, 0, 14, 6.0, 1.0);
  gableZ(hx, -hz, -CORRIDOR_W/2, 0, 14, 6.0, 1.0); gableZ(hx, CORRIDOR_W/2, hz, 0, 14, 6.0, 1.0);

  // A 展厅
  const aCx = (aInner + aOuter) / 2;
  gableX(aOuter, aInner, -sideRoomHalfD, aCx, SIDE_ROOM_W, 6.0, 1.0); gableX(aOuter, aInner, sideRoomHalfD, aCx, SIDE_ROOM_W, 6.0, 1.0);
  gableZ(aOuter, -sideRoomHalfD, sideRoomHalfD, aCx, SIDE_ROOM_W, 6.0, 1.0);
  gableZ(aInner, -sideRoomHalfD, -CORRIDOR_W/2, aCx, SIDE_ROOM_W, 6.0, 1.0); gableZ(aInner, CORRIDOR_W/2, sideRoomHalfD, aCx, SIDE_ROOM_W, 6.0, 1.0);

  // B 展厅
  const bCx = (bInner + bOuter) / 2;
  gableX(bInner, bOuter, -sideRoomHalfD, bCx, SIDE_ROOM_W, 6.0, 1.0); gableX(bInner, bOuter, sideRoomHalfD, bCx, SIDE_ROOM_W, 6.0, 1.0);
  gableZ(bOuter, -sideRoomHalfD, sideRoomHalfD, bCx, SIDE_ROOM_W, 6.0, 1.0);
  gableZ(bInner, -sideRoomHalfD, -CORRIDOR_W/2, bCx, SIDE_ROOM_W, 6.0, 1.0); gableZ(bInner, CORRIDOR_W/2, sideRoomHalfD, bCx, SIDE_ROOM_W, 6.0, 1.0);

  // C 展厅
  gableX(-northRoomHalfW, northRoomHalfW, cOuter, 0, NORTH_ROOM_W, 6.0, 1.0);
  gableX(-northRoomHalfW, -CORRIDOR_W/2, cInner, 0, NORTH_ROOM_W, 6.0, 1.0); gableX(CORRIDOR_W/2, northRoomHalfW, cInner, 0, NORTH_ROOM_W, 6.0, 1.0);
  gableZ(-northRoomHalfW, cOuter, cInner, 0, NORTH_ROOM_W, 6.0, 1.0); gableZ(northRoomHalfW, cOuter, cInner, 0, NORTH_ROOM_W, 6.0, 1.0);

  // 走廊
  gableX(aInner, -hx, -CORRIDOR_W/2, -hx-1.5, 3, 6.0, 0.85); gableX(aInner, -hx, CORRIDOR_W/2, -hx-1.5, 3, 6.0, 0.85);
  gableX(hx, bInner, -CORRIDOR_W/2, hx+1.5, 3, 6.0, 0.85); gableX(hx, bInner, CORRIDOR_W/2, hx+1.5, 3, 6.0, 0.85);
  gableZ(-CORRIDOR_W/2, cInner, hallNorth, 0, 3.5, 6.0, 0.85); gableZ(CORRIDOR_W/2, cInner, hallNorth, 0, 3.5, 6.0, 0.85);
  gableZ(-CORRIDOR_W/2, hallSouth, hallSouth+CORRIDOR_L, 0, 3.5, 6.0, 1.0); gableZ(CORRIDOR_W/2, hallSouth, hallSouth+CORRIDOR_L, 0, 3.5, 6.0, 1.0);
  // =========================
  // 5.9 引入展品
  // =========================
  
  const cCz = (cInner + cOuter) / 2;
  
  // 调用外部文件生成展品，并拿到动画更新函数
  const exhibitsSystem = createExhibits(scene, { 
    aCenterX: aCx, 
    bCenterX: bCx, 
    cCenterZ: cCz 
  });

  // =========================
  // 6. 中央听觉平台
  // =========================
  const platform = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.1, 64), platformMaterial);
  platform.position.set(0, 0.05, 0);
  scene.add(platform);

  const ringColors = ['#9caa9a', '#b7a17b', '#a58caa'];
  [0.85, 1.02, 1.19].forEach((radius, i) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.015, 8, 96), new THREE.MeshBasicMaterial({ color: ringColors[i] }));
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 0.12 + i * 0.003, 0);
    scene.add(ring);
  });

  // =========================
  // 7. 地面引导灯
  // =========================
  function addGuide(x, z, w, d) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.025, d), guideMaterial);
    mesh.position.set(x, 0.025, z);
    scene.add(mesh);
  }
  addGuide(-6.65, 0, 0.035, 3); addGuide(6.65, 0, 0.035, 3); addGuide(0, -4.9, 3, 0.035);

  // =========================
  // 8. 灯光系统
  // =========================
  scene.add(new THREE.AmbientLight('#ffffff', 0.22));
  const daylight = new THREE.HemisphereLight('#cbd9eb', '#9b9282', 0.9);
  scene.add(daylight);
  const sunlight = new THREE.DirectionalLight('#fff0d9', 0.65);
  sunlight.position.set(-5, 16, 9); sunlight.target.position.set(0, 0, -3);
  scene.add(sunlight); scene.add(sunlight.target);
  const mainLight = new THREE.DirectionalLight('#e9e1d3', 0.2);
  mainLight.position.set(5, 12, 8); scene.add(mainLight);

  const hallLight = new THREE.PointLight('#e8ddc8', 25, 24, 2);
  hallLight.position.set(0, 5, 0); scene.add(hallLight);

  const roomLights = { A: new THREE.PointLight('#d9e0df', 0, 18, 1.5), B: new THREE.PointLight('#e8d9bd', 0, 18, 1.5), C: new THREE.PointLight('#e6d5bd', 0, 18, 1.5) };
  roomLights.A.position.set((aInner + aOuter) / 2, 5, 0); roomLights.B.position.set((bInner + bOuter) / 2, 5, 0); roomLights.C.position.set(0, 5, (cInner + cOuter) / 2);
  Object.values(roomLights).forEach(light => scene.add(light));

  const corridorLights = { A: new THREE.PointLight('#d8d0bd', 0, 12, 1.5), B: new THREE.PointLight('#d8d0bd', 0, 12, 1.5), C: new THREE.PointLight('#d8d0bd', 0, 12, 1.5) };
  corridorLights.A.position.set(-8.5, 5, 0); corridorLights.B.position.set(8.5, 5, 0); corridorLights.C.position.set(0, 5, -6.75);
  Object.values(corridorLights).forEach(light => scene.add(light));
    // =========================
  // 8.2 墙角上射暖光（洗墙射灯）—— 沾地版
  // =========================
  function addCornerUplight(x, z, towardX, towardZ) {
    // towardX/towardZ：光稍微朝哪面墙偏，让光柱贴墙而不是悬空
    const spot = new THREE.SpotLight('#ffd9a8', 70, 10, Math.PI / 9, 0.85, 1.4);
    spot.position.set(x, 0.12, z);                 // 💡 更贴地
    spot.castShadow = false;
    // 目标点：正上方 + 朝墙面偏一点，让光柱"贴着墙"往上爬
    spot.target.position.set(x + towardX * 0.4, WALL_HEIGHT, z + towardZ * 0.4);
    scene.add(spot);
    scene.add(spot.target);
    return spot;
  }

  // 大厅四角：贴墙放（inset 调小到 0.25），并指定光朝哪两面墙偏
  const cornerInset = 0.25;
  const cornerUplights = [
    addCornerUplight(-hx + cornerInset, hallNorth + cornerInset,  1,  1), // 西北角：朝东/南偏
    addCornerUplight( hx - cornerInset, hallNorth + cornerInset, -1,  1), // 东北角：朝西/南偏
    addCornerUplight(-hx + cornerInset, hallSouth - cornerInset,  1, -1), // 西南角：朝东/北偏
    addCornerUplight( hx - cornerInset, hallSouth - cornerInset, -1, -1), // 东南角：朝西/北偏
  ];

  // =========================
  // 嵌入式磨砂玻璃灯槽
  // =========================
  function createCorridorStrip(x, z) {
    const frameMaterial = new THREE.MeshStandardMaterial({ color: '#343632', roughness: 0.65, metalness: 0.25 });
    const diffuserMaterial = new THREE.MeshStandardMaterial({ color: '#e5e9e8', emissive: '#dce8ed', emissiveIntensity: 0.08, roughness: 0.9 });
    const roofCenterY = 6.0 + 0.85;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.055, 2.7), frameMaterial);
    frame.position.set(x, roofCenterY - 0.05, z); scene.add(frame);
    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.018, 2.55), diffuserMaterial);
    diffuser.position.set(x, roofCenterY - 0.01, z); scene.add(diffuser);
    return diffuserMaterial;
  }
  const corridorStrips = { A: createCorridorStrip(-8.5, 0), B: createCorridorStrip(8.5, 0), C: createCorridorStrip(0, -6.75) };

  // =========================
  // 8.5 漫游者驱动的灯光渐变
  // =========================
  function smoothRange(value, min, max) { return THREE.MathUtils.smoothstep(value, min, max); }

  function updateDynamicLighting(delta) {
    const x = camera.position.x, z = camera.position.z;
    const progress = { A: -x - 7, B: x - 7, C: -z - 5.25 };
    const corridorFactors = {};
    for (const room of ['A', 'B', 'C']) {
      const p = progress[room];
      corridorFactors[room] = smoothRange(p, -0.4, 0.8) * (1 - smoothRange(p, 2.2, 3.5));
    }
    const roomFactors = { A: smoothRange(progress.A, 1.2, 4.5), B: smoothRange(progress.B, 1.2, 4.5), C: smoothRange(progress.C, 1.2, 4.5) };
    const corridorAxis = { A: 1 - smoothRange(Math.abs(z), 1.7, 2.5), B: 1 - smoothRange(Math.abs(z), 1.7, 2.5), C: 1 - smoothRange(Math.abs(x), 1.7, 2.5) };

    for (const room of ['A', 'B', 'C']) {
      const corridorFactor = corridorFactors[room] * corridorAxis[room];
      const roomFactor = roomFactors[room] * (progress[room] < 3 ? corridorAxis[room] : 1);
      corridorLights[room].intensity = THREE.MathUtils.damp(corridorLights[room].intensity, corridorFactor * 100, 3.0, delta);
      roomLights[room].intensity = THREE.MathUtils.damp(roomLights[room].intensity, roomFactor * 160, 2.0, delta);
      corridorStrips[room].emissiveIntensity = THREE.MathUtils.damp(corridorStrips[room].emissiveIntensity, corridorFactor * 3.5, 3.0, delta);
    }
  }

  // =========================
  // 9. 人物移动与碰撞检测
  // =========================
  const clock = new THREE.Clock();
  const PLAYER_HEIGHT = 1.65, PLAYER_RADIUS = 0.32, MOVE_SPEED = 4;
  const keys = {};

  window.addEventListener('keydown', (event) => { keys[event.code] = true; });
  window.addEventListener('keyup', (event) => { keys[event.code] = false; });
  window.addEventListener('blur', () => { Object.keys(keys).forEach(key => { keys[key] = false; }); });

  const walkableAreas = [
    { minX: -7, maxX: 7, minZ: -5.25, maxZ: 5.25 },
    { minX: aInner, maxX: -7, minZ: -1.75, maxZ: 1.75 }, { minX: aOuter, maxX: aInner, minZ: -5, maxZ: 5 },
    { minX: 7, maxX: bInner, minZ: -1.75, maxZ: 1.75 }, { minX: bInner, maxX: bOuter, minZ: -5, maxZ: 5 },
    { minX: -1.75, maxX: 1.75, minZ: cInner, maxZ: hallNorth }, { minX: -5, maxX: 5, minZ: cOuter, maxZ: cInner },
    { minX: -1.75, maxX: 1.75, minZ: hallSouth, maxZ: hallSouth + CORRIDOR_L }
  ];

  function isInsideWalkableArea(x, z) {
    return walkableAreas.some(area => x >= area.minX && x <= area.maxX && z >= area.minZ && z <= area.maxZ);
  }

  function canMoveTo(x, z) {
    const r = PLAYER_RADIUS;
    return [[x, z], [x - r, z], [x + r, z], [x, z - r], [x, z + r]].every(([sx, sz]) => isInsideWalkableArea(sx, sz));
  }

  function updateMovement(delta) {
    if (!controls.isLocked) return;
    let forward = 0, sideways = 0;
    if (keys['KeyW'] || keys['ArrowUp']) forward += 1;
    if (keys['KeyS'] || keys['ArrowDown']) forward -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) sideways += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) sideways -= 1;
    if (forward === 0 && sideways === 0) return;

    const length = Math.hypot(forward, sideways);
    forward /= length; sideways /= length;

    const direction = new THREE.Vector3();
    camera.getWorldDirection(direction); direction.y = 0; direction.normalize();
    const right = new THREE.Vector3().crossVectors(direction, camera.up).normalize();
    const movement = new THREE.Vector3().addScaledVector(direction, forward).addScaledVector(right, sideways).multiplyScalar(MOVE_SPEED * delta);

    const current = camera.position;
    if (canMoveTo(current.x + movement.x, current.z)) current.x += movement.x;
    if (canMoveTo(current.x, current.z + movement.z)) current.z += movement.z;
    current.y = PLAYER_HEIGHT;
  }

  // =========================
  // 10. 动画与窗口适配
  // =========================
    function animate() {
    requestAnimationFrame(animate);
    const delta = Math.min(clock.getDelta(), 0.05);
    const time = clock.getElapsedTime();
    
    updateMovement(delta); 
    updateDynamicLighting(delta);
    audioSystem.update(camera.position, delta);

    // 💡 修复动画：调用对象里的 update 方法，并传入相机位置
    if (exhibitsSystem && typeof exhibitsSystem.update === 'function') {
      const isInteracted = exhibitsSystem.update(time, camera.position);
      
      // 💡 这里先留空！等你放好音频了，再把这行放开：
      // if (isInteracted) { console.log("碰触发出了！"); chimeSound.play(); }
    }

    renderer.render(scene, camera);
  }
  animate();
  function resize() {
    camera.aspect = window.innerWidth / window.innerHeight; 
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight); 
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  }
  window.addEventListener('resize', resize);

  return { scene, camera, renderer, controls, enterMuseum };
}