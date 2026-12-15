import * as THREE from 'three';

export function createExhibits(scene, positions) {
  const { aCenterX, bCenterX, cCenterZ } = positions;

      // ==========================================
  // Room A：数字刺绣（绣绷 + 游走的针线）
  // ==========================================
  const roomA_Group = new THREE.Group();

  function createEmbroideryTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 512;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#2a0d0d'; // 稍微亮一点的深红底色
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(200, 180, 150, 0.8)'; // 金色线稿
    ctx.lineWidth = 4;
    ctx.setLineDash([10, 10]);

    const drawLeaf = (startX, startY, cpX, cpY, endX, endY) => {
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.quadraticCurveTo(cpX, cpY, endX, endY);
      ctx.stroke();
    };
    drawLeaf(150, 350, 250, 150, 380, 250);
    drawLeaf(150, 250, 250, 350, 380, 150);
    drawLeaf(100, 300, 200, 200, 300, 300);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  const hoopMat = new THREE.MeshStandardMaterial({ color: '#4a3b2c', roughness: 0.9 });
  const hoopGeo = new THREE.TorusGeometry(0.8, 0.04, 16, 64);
  const hoop = new THREE.Mesh(hoopGeo, hoopMat);
  roomA_Group.add(hoop);

  // 💡 修复1：给绣面增加自发光，避免死黑
  const clothMat = new THREE.MeshStandardMaterial({
    map: createEmbroideryTexture(), 
    roughness: 0.9, 
    metalness: 0.1, 
    side: THREE.DoubleSide,
    emissive: '#3a0d0d', // 暗红色的自发光
    emissiveIntensity: 0.3 // 强度
  });
  const clothGeo = new THREE.CircleGeometry(0.78, 32);
  const cloth = new THREE.Mesh(clothGeo, clothMat);
  roomA_Group.add(cloth);

  // 💡 修复3：修正针的姿态
  const needleGroup = new THREE.Group();
  const needleMat = new THREE.MeshStandardMaterial({ color: '#d4af37', metalness: 0.9, roughness: 0.2 });
  const needleGeo = new THREE.CylinderGeometry(0.001, 0.004, 0.2, 8); // 变细
  const needle = new THREE.Mesh(needleGeo, needleMat);
  
  // 💡 让针尖明显朝下（针的几何体中心在原点上，往下平移一半，让针眼在原点）
  needle.position.y = -0.1; 
  
  // 💡 给针一个固定的倾斜角度，看起来像绣娘拿针的姿势
  needleGroup.rotation.x = Math.PI / 6; 
  needleGroup.rotation.z = Math.PI / 8;
  needleGroup.add(needle);

  // 💡 修复2：改用管状几何体，且准备两段
  const threadMat = new THREE.MeshStandardMaterial({ color: '#c8b496', roughness: 0.5 });
  const thread = new THREE.Mesh(new THREE.BufferGeometry(), threadMat);
  roomA_Group.add(thread);
  roomA_Group.add(needleGroup);

  roomA_Group.position.set(aCenterX, 1.8, 0);
  roomA_Group.rotation.y = Math.PI / 4;
  scene.add(roomA_Group);
  
  // ==========================================
  // Room B：天降水线 + 悬浮交织涟漪 + 接水底座（模型生成）
  // ==========================================
  const roomB_Group = new THREE.Group();

  function createFadeTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 16; canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createLinearGradient(0, 0, 0, 256);
    gradient.addColorStop(0, 'rgba(0,0,0,0)');       
    gradient.addColorStop(0.15, 'rgba(255,255,255,1)'); 
    gradient.addColorStop(0.85, 'rgba(255,255,255,1)'); 
    gradient.addColorStop(1, 'rgba(0,0,0,0)');       
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 16, 256);
    return new THREE.CanvasTexture(canvas);
  }

  const waterLineHeight = 5.8;
  const points = [
    new THREE.Vector2(0, 0), new THREE.Vector2(0.008, 0.2),
    new THREE.Vector2(0.02, waterLineHeight / 2),
    new THREE.Vector2(0.005, waterLineHeight - 0.5),
    new THREE.Vector2(0, waterLineHeight)
  ]; 
  const waterLineGeo = new THREE.LatheGeometry(points, 16); 
  const fadeTex = createFadeTexture();
  const waterLineMat = new THREE.MeshBasicMaterial({
    color: '#dceef7', transparent: true, opacity: 0.8, alphaMap: fadeTex, depthWrite: false  
  });

  const waterLine = new THREE.Mesh(waterLineGeo, waterLineMat);
  waterLine.position.y = 0.05; 
  roomB_Group.add(waterLine);

  const ripples = [];
  const rippleMat = new THREE.MeshPhysicalMaterial({
    color: '#6a9ab0', metalness: 0.2, roughness: 0.1,           
    transparent: true, opacity: 0.3, side: THREE.DoubleSide,
    emissive: '#1a3b4c', emissiveIntensity: 0.2
  });

  const ringConfigs = [
    { radius: 1.1, tube: 0.012, y: 1.6, rotX: Math.PI / 2, rotZ: 0.1 },
    { radius: 0.8, tube: 0.01,  y: 2.0, rotX: Math.PI / 3, rotZ: 0.3 },
    { radius: 0.5, tube: 0.008, y: 2.4, rotX: Math.PI / 1.5, rotZ: -0.2 }
  ];

  ringConfigs.forEach((cfg, index) => {
    const geo = new THREE.TorusGeometry(cfg.radius, cfg.tube, 16, 100);
    const mesh = new THREE.Mesh(geo, rippleMat.clone());
    mesh.position.y = cfg.y;
    mesh.rotation.x = cfg.rotX;
    mesh.rotation.z = cfg.rotZ;
    mesh.userData = { baseY: cfg.y, speed: 0.5 + index * 0.3, phase: index };
    ripples.push(mesh);
    roomB_Group.add(mesh);
  });

  const baseMat = new THREE.MeshStandardMaterial({ color: '#111111', roughness: 0.9 });
  const baseGeo = new THREE.CylinderGeometry(1.2, 1.2, 0.05, 32);
  const base = new THREE.Mesh(baseGeo, baseMat);
  base.position.y = 0.025;
  roomB_Group.add(base);
  
  roomB_Group.position.set(bCenterX, 0, 0);
  scene.add(roomB_Group);

  // ==========================================
  // Room C：风之钢管（模型生成）
  // ==========================================
  const roomC_Group = new THREE.Group();
  const pipes = [];
  const pipeCount = 9; 

  const pipeMat = new THREE.MeshStandardMaterial({ color: '#9c9c96', metalness: 0.7, roughness: 0.35 });
  const stringMat = new THREE.MeshBasicMaterial({ color: '#555555', transparent: true, opacity: 0.5 });
  const pivotY = 5.8;

  for (let i = 0; i < pipeCount; i++) {
    const pipeLength = 1.2 + Math.random() * 1.3;
    const stringLength = 1 + Math.random() * 1;
    
    const pivot = new THREE.Group();
    const stringGeo = new THREE.CylinderGeometry(0.002, 0.002, stringLength, 4);
    const string = new THREE.Mesh(stringGeo, stringMat);
    string.position.y = -stringLength / 2;
    pivot.add(string);

    const pipeGeo = new THREE.CylinderGeometry(0.02, 0.02, pipeLength, 12);
    const pipe = new THREE.Mesh(pipeGeo, pipeMat);
    pipe.position.y = -stringLength - pipeLength / 2; 
    pivot.add(pipe);

    const angle = (i / pipeCount) * Math.PI * 2;
    const radius = 1.2 + Math.random() * 0.8;
    const worldX = Math.cos(angle) * radius;
    const worldZ = cCenterZ + Math.sin(angle) * radius;
    
    pivot.position.set(worldX, pivotY, worldZ);
    pivot.userData = { 
      phase: Math.random() * Math.PI * 2,
      speed: 0.4 + Math.random() * 0.5,
      amplitude: 0.03 + Math.random() * 0.04,
      currentRotX: 0, currentRotZ: 0,
      basePos: { x: worldX, z: worldZ },
      hasTriggered: false 
    };
    pipes.push(pivot);
    roomC_Group.add(pivot);
  }
  scene.add(roomC_Group);

  // ==========================================
  // 动画与交互更新
  // ==========================================
  let interactSignal = false; 

  function update(time, playerPos) {
    interactSignal = false; 

      // --- Room A 动态：针线穿刺 ---
    roomA_Group.rotation.y = Math.PI / 4 + Math.sin(time * 0.2) * 0.2;
    
    // 1. 针在布面上的 XY 轨迹（画8字）
    const needleX = Math.sin(time * 1.2) * 0.4; 
    const needleY = Math.cos(time * 0.8) * 0.4; 
    
    // 2. Z轴穿刺速度 (慢速)
    const PIERCE_SPEED = 1.5; 
    const needleZ = Math.sin(time * PIERCE_SPEED) * 0.15; 
    
    // 3. 更新针的位置（针眼位置在原点）
    needleGroup.position.set(needleX, needleY, needleZ);

    // 4. 计算针眼和洞的位置（洞强制在Z=0）
    const eyeX = needleX;
    const eyeY = needleY;
    const eyeZ = needleZ;
    
    // 因为针是倾斜的，针尖扎入布面的位置会有一点点偏移
    const holeX = needleX + 0.1; // 稍微偏移一点，模拟倾斜角度带来的刺入点
    const holeY = needleY - 0.2;
    const holeZ = 0;

    // 5. 💡 重构线段逻辑，让它受重力自然下垂
    const curvePoints = [new THREE.Vector3(eyeX, eyeY, eyeZ)];
    
    if (needleZ > 0) {
      // 针在布面上方：线从针眼 -> 穿过布面 -> 垂在背面
      curvePoints.push(new THREE.Vector3(holeX, holeY, holeZ)); 
      curvePoints.push(new THREE.Vector3(holeX - 0.05, holeY - 0.2, -0.1)); 
      curvePoints.push(new THREE.Vector3(holeX - 0.15, holeY - 0.4, -0.2)); 
    } else {
      // 针在布面下方：线从针眼 -> 穿过布面 -> 飘在正面
      curvePoints.push(new THREE.Vector3(holeX, holeY, holeZ)); 
      curvePoints.push(new THREE.Vector3(holeX + 0.1, holeY + 0.2, 0.1)); 
      curvePoints.push(new THREE.Vector3(holeX + 0.2, holeY + 0.4, 0.3)); 
    }

    const curve = new THREE.CatmullRomCurve3(curvePoints);
    
    // 重建管状几何体
    thread.geometry.dispose(); 
    // 线宽变细，更真实
    thread.geometry = new THREE.TubeGeometry(curve, 20, 0.002, 8, false);

    // --- Room B 动态：水幕涟漪 ---
    waterLine.material.opacity = 0.6 + Math.sin(time * 3) * 0.2;
    ripples.forEach((ring, index) => {
      ring.position.y = ring.userData.baseY + Math.sin(time * ring.userData.speed) * 0.15;
      ring.rotation.z += 0.002 * (index % 2 === 0 ? 1 : -1);
      ring.material.opacity = 0.2 + Math.sin(time * 1.5 + ring.userData.phase) * 0.15;
    });

    // --- Room C 动态：风铃交互 ---
    pipes.forEach(pivot => {
      let targetRotX = Math.sin(time * pivot.userData.speed + pivot.userData.phase) * pivot.userData.amplitude;
      let targetRotZ = Math.cos(time * pivot.userData.speed * 0.8 + pivot.userData.phase) * pivot.userData.amplitude;

      const dx = playerPos.x - pivot.userData.basePos.x;
      const dz = playerPos.z - pivot.userData.basePos.z;
      const distance = Math.sqrt(dx * dx + dz * dz);
      const TRIGGER_RADIUS = 0.8; 
      
      if (distance < TRIGGER_RADIUS) {
        if (!pivot.userData.hasTriggered) {
          interactSignal = true;
          pivot.userData.hasTriggered = true;
        }
        const force = (1 - distance / TRIGGER_RADIUS) * 0.6; 
        const pushX = (dz / (distance || 1)) * force; 
        const pushZ = -(dx / (distance || 1)) * force;

        targetRotX += pushX;
        targetRotZ += pushZ;
      } else {
        pivot.userData.hasTriggered = false;
      }

      const delta = 0.016; 
      pivot.userData.currentRotX = THREE.MathUtils.damp(pivot.userData.currentRotX, targetRotX, 8, delta);
      pivot.userData.currentRotZ = THREE.MathUtils.damp(pivot.userData.currentRotZ, targetRotZ, 8, delta);

      pivot.rotation.x = pivot.userData.currentRotX;
      pivot.rotation.z = pivot.userData.currentRotZ;
    });

    return interactSignal; 
  }

  return { update }; 
}