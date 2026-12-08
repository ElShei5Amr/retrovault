import * as THREE from 'three';

export type ReefBiomeId = 'bio-lagoon' | 'bio-wreck' | 'bio-abyss';

export interface ReefWorldHandle {
  group: THREE.Group;
  applyBiome: (biome: ReefBiomeId) => void;
  update: (dt: number, elapsed: number) => void;
}

/**
 * Lush Pixar-style 3D Underwater Coral Reef environment:
 *  - Volumetric diagonal sunbeam cones
 *  - Caustic-shimmering sandy seabed & layered 3D coral formations
 *  - Swaying kelp forests
 *  - Rising bubble columns (InstancedMesh)
 *  - Giant dark silhouetted background sharks prowling the deep!
 *  - Supports 3 unlockable Reef Biomes (Coral Lagoon, Sunken Shipwreck, Deep Abyss)
 */
export function buildReefWorld(scene: THREE.Scene): ReefWorldHandle {
  const group = new THREE.Group();
  scene.add(group);

  // Caustic-lit seabed canvas texture (sRGB)
  const sandC = document.createElement('canvas');
  sandC.width = 256;
  sandC.height = 256;
  const sg = sandC.getContext('2d')!;
  sg.fillStyle = '#d9be8b';
  sg.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 650; i++) {
    sg.fillStyle = Math.random() < 0.5 ? 'rgba(255,244,210,0.22)' : 'rgba(148,116,70,0.18)';
    sg.fillRect(Math.random() * 256, Math.random() * 256, 4 + Math.random() * 10, 2);
  }
  const sandTex = new THREE.CanvasTexture(sandC);
  sandTex.colorSpace = THREE.SRGBColorSpace;
  sandTex.wrapS = sandTex.wrapT = THREE.RepeatWrapping;
  sandTex.repeat.set(5, 3);

  const seabedMat = new THREE.MeshStandardMaterial({ map: sandTex, roughness: 0.88 });
  const seabed = new THREE.Mesh(new THREE.BoxGeometry(34, 2.2, 16), seabedMat);
  seabed.position.set(0, -6.9, -2.5);
  seabed.receiveShadow = true;
  group.add(seabed);

  // Back coral reef ridge silhouettes
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x165c78, roughness: 0.9 });
  for (let i = -3; i <= 3; i++) {
    const mound = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6 + (Math.abs(i) % 2) * 1.1, 1), rockMat);
    mound.position.set(i * 4.4, -5.6, -5.8 - (Math.abs(i) % 2) * 1.6);
    mound.scale.set(1.5, 1.1, 0.7);
    group.add(mound);
  }

  // Vibrant 3D Coral Clusters on the reef floor
  const coralColors = [0xff6b8a, 0xff9a3c, 0x38d9c8, 0xb86bff, 0xff5a5a];
  const coralMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < 14; i++) {
    const cx = -11.5 + (i / 13) * 23;
    const cz = -2.2 - (i % 3) * 1.1;
    const col = coralColors[i % coralColors.length];
    const mat = new THREE.MeshStandardMaterial({
      color: col,
      roughness: 0.55,
      emissive: col,
      emissiveIntensity: 0.08,
    });
    const branch = new THREE.Mesh(new THREE.ConeGeometry(0.45 + (i % 3) * 0.18, 1.6 + (i % 4) * 0.45, 7), mat);
    branch.position.set(cx, -5.2, cz);
    branch.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.18;
    branch.castShadow = true;
    branch.receiveShadow = true;
    coralMeshes.push(branch);
    group.add(branch);
  }

  // Sunken Shipwreck props (visible when Shipwreck biome equipped)
  const wreckGroup = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x5c3e26, roughness: 0.85 });
  const hull = new THREE.Mesh(new THREE.BoxGeometry(8.5, 2.8, 3.0), hullMat);
  hull.position.set(5.5, -4.6, -4.4);
  hull.rotation.z = 0.24;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 8.5, 8), hullMat);
  mast.position.set(4.5, -1.2, -4.5);
  mast.rotation.z = 0.3;
  wreckGroup.add(hull, mast);
  wreckGroup.visible = false;
  group.add(wreckGroup);

  // Swaying 3D Kelp Fronds
  const kelpMat = new THREE.MeshStandardMaterial({ color: 0x229954, roughness: 0.65, side: THREE.DoubleSide });
  const kelps: THREE.Group[] = [];
  for (let i = 0; i < 16; i++) {
    const kg = new THREE.Group();
    const x = -11.8 + (i / 15) * 23.6;
    const z = -1.8 - (i % 4) * 0.9;
    kg.position.set(x, -5.9, z);
    const blade = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 3.6 + (i % 3) * 1.1, 1, 5), kelpMat);
    blade.position.y = 1.8;
    kg.add(blade);
    kelps.push(kg);
    group.add(kg);
  }

  // Volumetric Diagonal Sunbeam Shafts
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0x9ef4ff,
    transparent: true,
    opacity: 0.085,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beams: THREE.Mesh[] = [];
  for (let i = 0; i < 5; i++) {
    const beam = new THREE.Mesh(new THREE.ConeGeometry(2.6, 17, 12, 1, true), beamMat);
    beam.position.set(-7 + i * 3.8, 1.5, -3.5);
    beam.rotation.z = -0.22;
    beams.push(beam);
    group.add(beam);
  }

  // Rising Underwater Bubble Columns (InstancedMesh)
  const bubbleCount = 70;
  const bubbleMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.11, 10, 8),
    new THREE.MeshPhysicalMaterial({
      color: 0xd8fbff,
      roughness: 0.05,
      transparent: true,
      opacity: 0.45,
      clearcoat: 1.0,
    }),
    bubbleCount,
  );
  const bData = Array.from({ length: bubbleCount }, () => ({
    x: (Math.random() - 0.5) * 22,
    y: -6 + Math.random() * 13,
    z: -3.5 + Math.random() * 4.5,
    spd: 0.9 + Math.random() * 1.5,
    sz: 0.45 + Math.random() * 1.1,
    ph: Math.random() * Math.PI * 2,
  }));
  group.add(bubbleMesh);
  const dummy = new THREE.Object3D();

  // Giant Silhouetted Background Sharks prowling the misty deep!
  const bgSharkMat = new THREE.MeshBasicMaterial({
    color: 0x031826,
    transparent: true,
    opacity: 0.42,
  });
  const bgSharks: Array<{ mesh: THREE.Group; speed: number; y: number }> = [];
  for (let i = 0; i < 2; i++) {
    const sg3 = new THREE.Group();
    const sBody = new THREE.Mesh(new THREE.ConeGeometry(0.75, 5.4, 8), bgSharkMat);
    sBody.rotation.z = -Math.PI / 2;
    sBody.scale.set(1, 1, 0.3);
    const sFin = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.4, 4), bgSharkMat);
    sFin.position.set(0.2, 0.9, 0);
    const sTail = new THREE.Mesh(new THREE.ConeGeometry(0.8, 1.6, 4), bgSharkMat);
    sTail.position.set(-2.9, 0, 0);
    sTail.rotation.z = Math.PI / 2;
    sg3.add(sBody, sFin, sTail);
    const y = i === 0 ? 2.4 : -0.6;
    sg3.position.set(i === 0 ? -15 : 14, y, -8.5 - i * 2);
    const dir = i === 0 ? 1 : -1;
    if (dir < 0) sg3.rotation.y = Math.PI;
    group.add(sg3);
    bgSharks.push({ mesh: sg3, speed: dir * (1.2 + i * 0.45), y });
  }

  const applyBiome = (biome: ReefBiomeId): void => {
    wreckGroup.visible = biome === 'bio-wreck';
    if (biome === 'bio-abyss') {
      scene.background = new THREE.Color(0x051129);
      scene.fog = new THREE.FogExp2(0x051129, 0.048);
      beamMat.color.setHex(0x4b74ff);
      beamMat.opacity = 0.055;
      seabedMat.color.setHex(0x4a5f82);
      kelpMat.color.setHex(0x1f6e8c);
      coralMeshes.forEach((m) => {
        (m.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.65;
      });
    } else if (biome === 'bio-wreck') {
      scene.background = new THREE.Color(0x0a4954);
      scene.fog = new THREE.FogExp2(0x0a4954, 0.042);
      beamMat.color.setHex(0xffe7a0);
      beamMat.opacity = 0.09;
      seabedMat.color.setHex(0xc2aa7a);
      kelpMat.color.setHex(0x2d7a4f);
      coralMeshes.forEach((m) => {
        (m.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.1;
      });
    } else {
      scene.background = new THREE.Color(0x0b6588);
      scene.fog = new THREE.FogExp2(0x0b6588, 0.036);
      beamMat.color.setHex(0x9ef4ff);
      beamMat.opacity = 0.095;
      seabedMat.color.setHex(0xe5d0a1);
      kelpMat.color.setHex(0x26a65b);
      coralMeshes.forEach((m) => {
        (m.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.12;
      });
    }
  };

  applyBiome('bio-lagoon');

  const update = (dt: number, elapsed: number): void => {
    if (dt <= 0) return;

    // Gentle kelp sway
    for (let i = 0; i < kelps.length; i++) {
      kelps[i].rotation.z = Math.sin(elapsed * 1.9 + i * 0.7) * 0.16;
    }

    // Subtle sunbeam shimmer
    for (let i = 0; i < beams.length; i++) {
      beams[i].position.x = -7 + i * 3.8 + Math.sin(elapsed * 0.6 + i) * 0.55;
    }

    // Rising bubbles
    for (let i = 0; i < bubbleCount; i++) {
      const b = bData[i];
      b.y += b.spd * dt;
      if (b.y > 7.2) {
        b.y = -6.2;
        b.x = (Math.random() - 0.5) * 22;
      }
      dummy.position.set(b.x + Math.sin(elapsed * 2.4 + b.ph) * 0.18, b.y, b.z);
      dummy.scale.setScalar(b.sz);
      dummy.updateMatrix();
      bubbleMesh.setMatrixAt(i, dummy.matrix);
    }
    bubbleMesh.instanceMatrix.needsUpdate = true;

    // Deep background prowling sharks
    for (const bs of bgSharks) {
      bs.mesh.position.x += bs.speed * dt;
      bs.mesh.position.y = bs.y + Math.sin(elapsed * 1.1 + bs.y) * 0.4;
      if (bs.speed > 0 && bs.mesh.position.x > 19) bs.mesh.position.x = -19;
      if (bs.speed < 0 && bs.mesh.position.x < -19) bs.mesh.position.x = 19;
    }
  };

  return { group, applyBiome, update };
}
