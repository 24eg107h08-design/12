import * as THREE from 'three';

function addQuad(parent, points, material) {
  const geometry = new THREE.BufferGeometry();
  geometry.setFromPoints(points.map((point) => new THREE.Vector3(...point)));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.computeVertexNormals();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function createBodyShell(width, length, height) {
  const sections = [
    [0.5, 0.3, 0.45, 0.36],
    [0.43, 0.44, 0.7, 0.58],
    [0.29, 0.5, 0.92, 0.72],
    [0.1, 0.49, 1, 0.72],
    [-0.24, 0.48, 1, 0.72],
    [-0.38, 0.45, 0.82, 0.63],
    [-0.5, 0.3, 0.54, 0.4]
  ];
  const ringSize = 8;
  const positions = [];
  const indices = [];

  sections.forEach(([zFactor, widthFactor, topFactor, shoulderFactor]) => {
    const halfWidth = width * widthFactor;
    const bottomY = 0;
    const shoulderY = height * shoulderFactor;
    const topY = height * topFactor;
    const points = [
      [-halfWidth * 0.82, bottomY],
      [-halfWidth, height * 0.14],
      [-halfWidth, shoulderY],
      [-halfWidth * 0.84, topY],
      [halfWidth * 0.84, topY],
      [halfWidth, shoulderY],
      [halfWidth, height * 0.14],
      [halfWidth * 0.82, bottomY]
    ];

    points.forEach(([x, y]) => positions.push(x, y, length * zFactor));
  });

  for (let section = 0; section < sections.length - 1; section++) {
    for (let point = 0; point < ringSize; point++) {
      const current = section * ringSize + point;
      const next = section * ringSize + (point + 1) % ringSize;
      const followingSection = current + ringSize;
      const followingNext = next + ringSize;
      indices.push(current, next, followingNext, current, followingNext, followingSection);
    }
  }

  const frontCenter = positions.length / 3;
  positions.push(0, height * 0.45, length * sections[0][0]);
  const rearCenter = positions.length / 3;
  positions.push(0, height * 0.45, length * sections[sections.length - 1][0]);

  for (let point = 0; point < ringSize; point++) {
    const next = (point + 1) % ringSize;
    const rear = (sections.length - 1) * ringSize;
    indices.push(frontCenter, next, point);
    indices.push(rearCenter, rear + point, rear + next);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Builds detailed procedural 3D vehicles in Three.js for all 7 categories:
 * SPORTS, SUPER, SUV, TRUCK, ELECTRIC, MUSCLE, FORMULA
 * with full visual customization (paint, finish, vinyl wrap, wheels, rims, spoilers,
 * body kits, neon underglow, window tint, license plate, headlights, brake lights, nitro flame).
 */
export function buildVehicleMesh(vehicleDef, customization = {}) {
  const root = new THREE.Group();
  const chassis = new THREE.Group();
  root.add(chassis);

  const paintColor = customization.paintColor || vehicleDef.primaryColor || '#ef4444';
  const finish = customization.paintFinish || 'metallic';
  const metalness = finish === 'chrome' ? 0.95 : finish === 'matte' ? 0.15 : 0.65;
  const roughness = finish === 'chrome' ? 0.08 : finish === 'matte' ? 0.8 : finish === 'gloss' ? 0.15 : 0.32;

  const bodyMat = new THREE.MeshStandardMaterial({
    color: paintColor,
    metalness,
    roughness
  });

  const cat = vehicleDef.category || 'SPORTS';
  const kit = customization.bodyKit || 'stock';
  const kitWidth = kit === 'widebody' || kit === 'gt3-track' ? 0.14 : 0;

  let length = 4.3;
  let width = 1.9 + kitWidth;
  let height = 0.62;
  let clearance = 0.36;
  let cabinOffset = -0.15;

  if (cat === 'SUPER') { length = 4.45; width = 2.02 + kitWidth; height = 0.52; clearance = 0.28; }
  else if (cat === 'SUV') { length = 4.6; width = 2.05 + kitWidth; height = 0.88; clearance = 0.52; cabinOffset = -0.25; }
  else if (cat === 'TRUCK') { length = 5.0; width = 2.18 + kitWidth; height = 0.96; clearance = 0.62; cabinOffset = 0.45; }
  else if (cat === 'ELECTRIC') { length = 4.35; width = 1.95 + kitWidth; height = 0.58; clearance = 0.32; }
  else if (cat === 'MUSCLE') { length = 4.55; width = 1.98 + kitWidth; height = 0.64; clearance = 0.35; cabinOffset = -0.3; }
  else if (cat === 'FORMULA') { length = 4.7; width = 1.95 + kitWidth; height = 0.38; clearance = 0.2; }

  const bodyGeo = createBodyShell(width, length, height);
  bodyMat.side = THREE.DoubleSide;
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyMesh.position.y = clearance + 0.04;
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  chassis.add(bodyMesh);

  const tint = Math.max(0.15, Math.min(0.95, customization.windowTint ?? 0.35));
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#203b48',
    metalness: 0.72,
    roughness: 0.16,
    transparent: true,
    opacity: 0.45 + tint * 0.45,
    side: THREE.DoubleSide,
    depthWrite: false
  });

  if (cat === 'FORMULA') {
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.25, 1.5), bodyMat);
    nose.position.set(0, clearance + 0.25, length * 0.48);
    chassis.add(nose);

    const frontWing = new THREE.Mesh(new THREE.BoxGeometry(width * 1.05, 0.08, 0.5), bodyMat);
    frontWing.position.set(0, clearance + 0.12, length * 0.62);
    chassis.add(frontWing);

    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 8, 16, Math.PI), new THREE.MeshStandardMaterial({ color: '#111827' }));
    halo.rotation.x = Math.PI / 2;
    halo.position.set(0, clearance + height + 0.15, 0.1);
    chassis.add(halo);
  } else {
    const cabinW = width * 0.78;
    const cabinH = cat === 'SUV' || cat === 'TRUCK' ? 0.62 : 0.48;
    const cabinL = cat === 'TRUCK' ? length * 0.38 : length * 0.52;
    const cabinBaseY = clearance + height - 0.04;
    const roofY = cabinBaseY + cabinH;
    const frontBaseZ = cabinOffset + cabinL * 0.5;
    const rearBaseZ = cabinOffset - cabinL * 0.5;
    const frontRoofZ = cabinOffset + cabinL * 0.19;
    const rearRoofZ = cabinOffset - cabinL * 0.19;

    const cabinShape = new THREE.Shape();
    cabinShape.moveTo(-frontBaseZ, cabinBaseY);
    cabinShape.lineTo(-frontRoofZ, roofY);
    cabinShape.quadraticCurveTo(-cabinOffset, roofY + cabinH * 0.08, -rearRoofZ, roofY);
    cabinShape.lineTo(-rearBaseZ, cabinBaseY);
    cabinShape.closePath();

    const cabinGeometry = new THREE.ExtrudeGeometry(cabinShape, {
      depth: cabinW,
      bevelEnabled: true,
      bevelSegments: 3,
      bevelSize: 0.035,
      bevelThickness: 0.035,
      curveSegments: 8,
      steps: 1
    });
    cabinGeometry.rotateY(Math.PI / 2);
    const cabinMesh = new THREE.Mesh(cabinGeometry, bodyMat);
    cabinMesh.position.x = -cabinW / 2;
    cabinMesh.castShadow = true;
    chassis.add(cabinMesh);

    addQuad(chassis, [
      [-cabinW * 0.34, cabinBaseY + 0.1, frontBaseZ + 0.04],
      [cabinW * 0.34, cabinBaseY + 0.1, frontBaseZ + 0.04],
      [cabinW * 0.3, roofY - 0.05, frontRoofZ + 0.04],
      [-cabinW * 0.3, roofY - 0.05, frontRoofZ + 0.04]
    ], glassMat);

    addQuad(chassis, [
      [cabinW * 0.3, roofY - 0.05, rearRoofZ - 0.04],
      [-cabinW * 0.3, roofY - 0.05, rearRoofZ - 0.04],
      [-cabinW * 0.34, cabinBaseY + 0.1, rearBaseZ - 0.04],
      [cabinW * 0.34, cabinBaseY + 0.1, rearBaseZ - 0.04]
    ], glassMat);

    [-1, 1].forEach((side) => {
      const glassX = side * (cabinW / 2 + 0.012);
      addQuad(chassis, [
        [glassX, cabinBaseY + 0.11, frontBaseZ - 0.08],
        [glassX, roofY - 0.06, frontRoofZ + 0.06],
        [glassX, roofY - 0.06, rearRoofZ - 0.06],
        [glassX, cabinBaseY + 0.11, rearBaseZ + 0.08]
      ], glassMat);

      const mirror = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.1, 0.18),
        new THREE.MeshStandardMaterial({ color: '#18232a', metalness: 0.55, roughness: 0.28 })
      );
      mirror.position.set(side * (cabinW / 2 + 0.07), cabinBaseY + cabinH * 0.53, frontRoofZ + 0.12);
      mirror.castShadow = true;
      chassis.add(mirror);
    });

    const pillarMat = new THREE.MeshStandardMaterial({ color: paintColor, metalness, roughness });
    [-1, 1].forEach((side) => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.07, cabinH * 0.78, 0.08), pillarMat);
      pillar.position.set(side * (cabinW / 2 + 0.02), cabinBaseY + cabinH * 0.52, cabinOffset);
      chassis.add(pillar);
    });
  }

  const trimMat = new THREE.MeshStandardMaterial({ color: '#111820', metalness: 0.35, roughness: 0.55 });
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(width * 0.86, 0.16, 0.14), trimMat);
  frontBumper.position.set(0, clearance + 0.1, length * 0.48);
  chassis.add(frontBumper);

  const grille = new THREE.Mesh(new THREE.BoxGeometry(width * 0.34, 0.11, 0.025), trimMat);
  grille.position.set(0, clearance + height * 0.43, length * 0.5 + 0.015);
  chassis.add(grille);

  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(width * 0.82, 0.13, 0.12), trimMat);
  rearBumper.position.set(0, clearance + 0.1, -length * 0.48);
  chassis.add(rearBumper);

  // Vinyl Wraps
  const wrap = customization.vinylWrap || 'none';
  if (wrap !== 'none') {
    const stripeColor = wrap === 'carbon-weave' ? '#1e293b' : wrap === 'flames' ? '#f97316' : wrap === 'cyber-grid' ? '#06b6d4' : '#ffffff';
    const stripeMat = new THREE.MeshStandardMaterial({ color: stripeColor, metalness: 0.4, roughness: 0.3 });
    if (wrap === 'racing-stripes' || wrap === 'rally-number') {
      [-0.22, 0.22].forEach((xOff) => {
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, length * 0.96), stripeMat);
        stripe.position.set(xOff, clearance + height + 0.01, 0);
        chassis.add(stripe);
      });
    } else {
      const hoodWrap = new THREE.Mesh(new THREE.BoxGeometry(width * 0.72, 0.02, length * 0.36), stripeMat);
      hoodWrap.position.set(0, clearance + height + 0.015, length * 0.28);
      chassis.add(hoodWrap);
    }
  }

  // Body Kit Front Splitter & Side Skirts
  if (kit !== 'stock') {
    const aeroMat = new THREE.MeshStandardMaterial({ color: '#111827', metalness: 0.5, roughness: 0.4 });
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(width * 1.04, 0.07, 0.32), aeroMat);
    splitter.position.set(0, clearance + 0.04, length / 2 + 0.06);
    chassis.add(splitter);
  }

  // Spoilers
  const spoilerStyle = customization.spoilerStyle || (cat === 'FORMULA' || cat === 'SUPER' ? 'gt-wing' : 'none');
  if (spoilerStyle !== 'none') {
    const wingMat = new THREE.MeshStandardMaterial({ color: '#111827', metalness: 0.6, roughness: 0.3 });
    const wingH = spoilerStyle === 'gt-wing' || spoilerStyle === 'swan-neck' ? 0.38 : 0.14;
    const wingW = width * (spoilerStyle === 'gt-wing' ? 1.02 : 0.88);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(wingW, 0.06, 0.32), wingMat);
    wing.position.set(0, clearance + height + wingH, -length / 2 + 0.18);
    wing.castShadow = true;
    chassis.add(wing);

    if (wingH > 0.2) {
      [-0.45, 0.45].forEach((sx) => {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, wingH, 0.12), wingMat);
        strut.position.set(sx, clearance + height + wingH / 2, -length / 2 + 0.18);
        chassis.add(strut);
      });
    }
  }

  // Headlights & Brake Lights
  const headMat = new THREE.MeshStandardMaterial({
    color: '#fef9c3',
    emissive: '#fff2b0',
    emissiveIntensity: 1.2,
    metalness: 0.15,
    roughness: 0.2
  });
  const tailMat = new THREE.MeshBasicMaterial({ color: '#ef4444' });
  [-width * 0.34, width * 0.34].forEach((lx) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.07), headMat);
    hl.position.set(lx, clearance + height * 0.58, length * 0.47);
    chassis.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.13, 0.07), tailMat);
    tl.position.set(lx, clearance + height * 0.62, -length * 0.47);
    chassis.add(tl);
  });

  // License Plate
  const plateMat = new THREE.MeshBasicMaterial({ color: '#f8fafc' });
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.14, 0.04), plateMat);
  plate.position.set(0, clearance + 0.22, -length / 2 - 0.02);
  chassis.add(plate);

  // Nitro Exhaust Flame
  const flameMat = new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.9 });
  const nitroFlame = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.95, 10), flameMat);
  nitroFlame.rotation.x = -Math.PI / 2;
  nitroFlame.position.set(0, clearance + 0.2, -length / 2 - 0.5);
  nitroFlame.visible = false;
  chassis.add(nitroFlame);

  // Neon Underglow
  let neonMesh = null;
  if (customization.neonEnabled) {
    const neonMat = new THREE.MeshBasicMaterial({
      color: customization.neonColor || '#06b6d4',
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide
    });
    neonMesh = new THREE.Mesh(new THREE.PlaneGeometry(width * 1.18, length * 1.05), neonMat);
    neonMesh.rotation.x = -Math.PI / 2;
    neonMesh.position.y = 0.06;
    root.add(neonMesh);
  }

  // Wheels + Rims
  const wheelRadius = cat === 'TRUCK' || cat === 'SUV' ? 0.46 : 0.36;
  const wheelWidth = cat === 'FORMULA' ? 0.34 : 0.28;
  const tireMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.85, metalness: 0.1 });
  const rimMat = new THREE.MeshStandardMaterial({
    color: customization.rimColor || '#e2e8f0',
    metalness: 0.85,
    roughness: 0.2,
    side: THREE.DoubleSide
  });
  const spokeMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.82, roughness: 0.22 });
  const rotorMat = new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.72, roughness: 0.38 });
  const fenderMat = new THREE.MeshStandardMaterial({ color: paintColor, metalness, roughness });

  const wheels = [];
  const wheelZ = length * 0.33;
  const wheelX = width / 2 + 0.05;
  const positions = [
    [-wheelX, wheelRadius, wheelZ, true],
    [wheelX, wheelRadius, wheelZ, true],
    [-wheelX, wheelRadius, -wheelZ, false],
    [wheelX, wheelRadius, -wheelZ, false]
  ];

  positions.forEach(([wx, wy, wz, isFront]) => {
    const steerGroup = new THREE.Group();
    steerGroup.position.set(wx, wy, wz);

    const tire = new THREE.Mesh(new THREE.CylinderGeometry(wheelRadius, wheelRadius, wheelWidth, 18), tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    steerGroup.add(tire);

    const rim = new THREE.Mesh(new THREE.CylinderGeometry(wheelRadius * 0.62, wheelRadius * 0.62, wheelWidth + 0.02, 10), rimMat);
    rim.rotation.z = Math.PI / 2;
    steerGroup.add(rim);

    const outerFaceX = Math.sign(wx) * (wheelWidth / 2 + 0.035);
    const rotor = new THREE.Mesh(new THREE.CylinderGeometry(wheelRadius * 0.49, wheelRadius * 0.49, 0.035, 16), rotorMat);
    rotor.rotation.z = Math.PI / 2;
    rotor.position.x = Math.sign(wx) * (wheelWidth * 0.24);
    steerGroup.add(rotor);

    const rimRing = new THREE.Mesh(new THREE.TorusGeometry(wheelRadius * 0.56, 0.025, 8, 20), rimMat);
    rimRing.rotation.y = Math.PI / 2;
    rimRing.position.x = outerFaceX;
    steerGroup.add(rimRing);

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(wheelRadius * 0.14, wheelRadius * 0.14, 0.05, 12), rimMat);
    hub.rotation.z = Math.PI / 2;
    hub.position.x = outerFaceX;
    steerGroup.add(hub);

    for (let spokeIndex = 0; spokeIndex < 5; spokeIndex++) {
      const angle = (spokeIndex / 5) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.045, wheelRadius * 0.62, 0.065), spokeMat);
      spoke.position.set(
        outerFaceX,
        Math.cos(angle) * wheelRadius * 0.29,
        Math.sin(angle) * wheelRadius * 0.29
      );
      spoke.rotation.x = angle;
      steerGroup.add(spoke);
    }

    root.add(steerGroup);
    wheels.push({ group: steerGroup, tire, rim, isFront });

    if (cat !== 'FORMULA') {
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(wheelRadius * 1.02, 0.065, 8, 24, Math.PI),
        fenderMat
      );
      arch.rotation.y = Math.PI / 2;
      arch.position.set(Math.sign(wx) * (wheelX - 0.03), wheelRadius, wz);
      chassis.add(arch);
    }
  });

  return {
    root,
    chassis,
    wheels,
    nitroFlame,
    tailMat,
    neonMesh,
    updateVisuals({ speedKmh = 0, steerAngle = 0, braking = false, nitro = false, pitch = 0, roll = 0 }, dt = 0.016) {
      chassis.rotation.x = pitch;
      chassis.rotation.z = roll;
      nitroFlame.visible = nitro;
      if (nitro) {
        nitroFlame.scale.set(1, 0.8 + Math.random() * 0.5, 1);
      }
      tailMat.color.set(braking ? '#ff2222' : '#991b1b');

      const spinDelta = (speedKmh / 3.6) * dt / wheelRadius;
      wheels.forEach((w) => {
        if (w.isFront) w.group.rotation.y = -steerAngle * 0.45;
        w.tire.rotation.x += spinDelta;
        w.rim.rotation.x += spinDelta;
      });
    }
  };
}
