import * as THREE from "three";
import { roomCenter } from "./units.js";

const SHIRT = [0xff9d88, 0x7ed0ff, 0xb8f0c8, 0xffe08a, 0xd4b8ff, 0xffc2e0];

function makePeople(count) {
  const skin = new THREE.MeshStandardMaterial({ color: 0xf0c2a0, roughness: 0.55 });
  const shirt = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });
  const shorts = new THREE.MeshStandardMaterial({ color: 0x4d6d80, roughness: 0.55 });
  const parts = {
    torso: new THREE.InstancedMesh(new THREE.BoxGeometry(0.46, 0.58, 0.28), shirt, count),
    head: new THREE.InstancedMesh(new THREE.SphereGeometry(0.18, 10, 8), skin, count),
    legL: new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.74, 0.16), shorts, count),
    legR: new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.74, 0.16), shorts, count),
    armL: new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.56, 0.12), skin, count),
    armR: new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.56, 0.12), skin, count),
  };
  Object.values(parts).forEach((m) => {
    m.castShadow = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  });
  const color = new THREE.Color();
  for (let i = 0; i < count; i += 1) {
    parts.torso.setColorAt(i, color.set(SHIRT[i % SHIRT.length]));
  }
  parts.torso.instanceColor.needsUpdate = true;
  return parts;
}

function makeCars(count) {
  const body = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1.85, 0.44, 4.15),
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.2, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.1 }),
    count,
  );
  const cabin = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1.62, 0.4, 1.85),
    new THREE.MeshPhysicalMaterial({ color: 0xd7f3ff, roughness: 0.08, transmission: 0.45, transparent: true, opacity: 0.75 }),
    count,
  );
  const wheelGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.18, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheels = new THREE.InstancedMesh(wheelGeo, new THREE.MeshStandardMaterial({ color: 0x2c3338, roughness: 0.5 }), count * 4);
  body.castShadow = false;
  body.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  cabin.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  wheels.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const color = new THREE.Color();
  const palette = [0xffb3a4, 0xb9e4ff, 0xfff4c8, 0xc8f3dc, 0xe4d4ff, 0x9ad7c8, 0xffcbb8];
  for (let i = 0; i < count; i += 1) body.setColorAt(i, color.set(palette[i % palette.length]));
  body.instanceColor.needsUpdate = true;
  return { body, cabin, wheels };
}

const dummy = new THREE.Object3D();

function writePerson(parts, i, p, t) {
  const swing = Math.sin(t * 6 + p.phase);
  const sit = p.kind === "sit" ? -0.32 : 0;
  dummy.position.set(p.x, 1.12 + sit, p.z);
  dummy.rotation.set(0, p.yaw, 0);
  dummy.updateMatrix();
  parts.torso.setMatrixAt(i, dummy.matrix);
  dummy.position.set(p.x, 1.5 + sit, p.z);
  dummy.updateMatrix();
  parts.head.setMatrixAt(i, dummy.matrix);
  dummy.position.set(p.x - 0.09, 0.4 + sit, p.z);
  dummy.rotation.set(p.kind === "sit" ? -1.1 : swing * 0.55, p.yaw, 0);
  dummy.updateMatrix();
  parts.legL.setMatrixAt(i, dummy.matrix);
  dummy.position.set(p.x + 0.09, 0.4 + sit, p.z);
  dummy.rotation.set(p.kind === "sit" ? -1.1 : -swing * 0.55, p.yaw, 0);
  dummy.updateMatrix();
  parts.legR.setMatrixAt(i, dummy.matrix);
  dummy.position.set(p.x - 0.24, 1.12 + sit, p.z);
  dummy.rotation.set(-swing * 0.7, p.yaw, 0);
  dummy.updateMatrix();
  parts.armL.setMatrixAt(i, dummy.matrix);
  dummy.position.set(p.x + 0.24, 1.12 + sit, p.z);
  dummy.rotation.set(swing * 0.7, p.yaw, 0);
  dummy.updateMatrix();
  parts.armR.setMatrixAt(i, dummy.matrix);
}

function writeCar(cars, i, c) {
  dummy.position.set(c.x, 0.42, c.z);
  dummy.rotation.set(0, c.yaw, 0);
  dummy.updateMatrix();
  cars.body.setMatrixAt(i, dummy.matrix);
  dummy.position.set(c.x, 0.82, c.z - 0.12);
  dummy.updateMatrix();
  cars.cabin.setMatrixAt(i, dummy.matrix);
  const offsets = [[-0.85, 1.25], [0.85, 1.25], [-0.85, -1.25], [0.85, -1.25]];
  offsets.forEach(([ox, oz], w) => {
    const x = c.x + Math.cos(c.yaw) * ox + Math.sin(c.yaw) * oz;
    const z = c.z - Math.sin(c.yaw) * ox + Math.cos(c.yaw) * oz;
    dummy.position.set(x, 0.28, z);
    dummy.rotation.set(c.spin || 0, c.yaw, Math.PI / 2);
    dummy.updateMatrix();
    cars.wheels.setMatrixAt(i * 4 + w, dummy.matrix);
  });
}

export function buildLife(program, scene) {
  const people = [];
  const cars = [];
  const shuttles = [];
  const balls = [];
  const ripples = [];

  const hall = roomCenter(program.rooms.find((r) => r.room_id === "badminton-hall"));
  for (let i = 0; i < 6; i += 1) {
    people.push({ kind: "badminton", phase: i * 0.7, x: hall.x - 6 + (i % 3) * 4.2, z: hall.z - 4 + Math.floor(i / 3) * 7, yaw: 0 });
    const shuttle = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.12, 6), new THREE.MeshStandardMaterial({ color: 0xfff6e0 }));
    shuttle.userData.curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(people[i].x, 1.3, people[i].z),
      new THREE.Vector3(people[i].x + 0.4, 2.6, people[i].z + 2.4),
      new THREE.Vector3(people[i].x + 0.2, 1.2, people[i].z + 4.6),
    );
    scene.add(shuttle);
    shuttles.push(shuttle);
  }

  const vb = roomCenter(program.rooms.find((r) => r.room_id === "volleyball-pads"));
  for (let i = 0; i < 4; i += 1) {
    people.push({ kind: "volley", phase: i, x: vb.x - 4 + i * 2.4, z: vb.z + (i % 2 ? 2.2 : -2.2), yaw: 0 });
  }
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), new THREE.MeshStandardMaterial({ color: 0xfff4c8 }));
  ball.userData.curve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(vb.x - 3, 1.4, vb.z - 2),
    new THREE.Vector3(vb.x, 3.4, vb.z),
    new THREE.Vector3(vb.x + 3, 1.4, vb.z + 2),
  );
  scene.add(ball);
  balls.push(ball);

  const cc = roomCenter(program.rooms.find((r) => r.room_id === "brahmasthan-courtyard"));
  for (let i = 0; i < 5; i += 1) people.push({ kind: "walk", phase: i * 0.8, origin: cc, x: cc.x, z: cc.z, yaw: 0 });

  const cafe = roomCenter(program.rooms.find((r) => r.room_id === "cafe-dining"));
  for (let i = 0; i < 3; i += 1) people.push({ kind: "sit", phase: 0, x: cafe.x - 2 + i * 2, z: cafe.z + 0.4, yaw: 0 });
  const gym = roomCenter(program.rooms.find((r) => r.room_id === "gym-zone"));
  for (let i = 0; i < 2; i += 1) people.push({ kind: "gym", phase: i, x: gym.x - 2 + i * 2.2, z: gym.z - 2, yaw: 0 });
  const pool = roomCenter(program.rooms.find((r) => r.room_id === "pool-terrace"));
  for (let i = 0; i < 3; i += 1) {
    people.push({ kind: "swim", phase: i, x: pool.x - 3 + i * 3, z: pool.z, yaw: 0 });
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.2, 0.28, 20),
      new THREE.MeshBasicMaterial({ color: 0xd8f6ff, transparent: true, opacity: 0.7, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pool.x - 3 + i * 3, 0.14, pool.z);
    scene.add(ring);
    ripples.push(ring);
  }

  const park = roomCenter(program.rooms.find((r) => r.room_id === "parking-plaza"));
  for (let i = 0; i < 5; i += 1) cars.push({ x: park.x - 10 + i * 5.1, z: park.z - 6, yaw: Math.PI / 2, spin: 0, drive: false });
  cars.push({ x: -40, z: -62, yaw: Math.PI / 2, spin: 0, drive: true, t: 0 });
  cars.push({ x: 10, z: -62, yaw: Math.PI / 2, spin: 0, drive: true, t: 0.5 });

  const parts = makePeople(people.length);
  const carMeshes = makeCars(cars.length);
  scene.add(parts.torso, parts.head, parts.legL, parts.legR, parts.armL, parts.armR);
  scene.add(carMeshes.body, carMeshes.cabin, carMeshes.wheels);

  return { people, cars, shuttles, balls, ripples, parts, carMeshes };
}

export function updateLife(life, t, dt) {
  life.people.forEach((p, i) => {
    if (p.kind === "walk") {
      p.x = p.origin.x + Math.sin(t * 0.25 + p.phase) * 8;
      p.z = p.origin.z + Math.cos(t * 0.22 + p.phase) * 6;
      p.yaw = t * 0.25 + p.phase;
    } else if (p.kind === "swim") {
      p.x += Math.sin(t + p.phase) * 0.01;
    } else if (p.kind !== "sit") {
      p.x += Math.sin(t * 2 + p.phase) * 0.008;
    }
    writePerson(life.parts, i, p, t);
  });
  Object.values(life.parts).forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
  });

  life.cars.forEach((c, i) => {
    if (c.drive) {
      c.t = (c.t + dt * 0.04) % 1;
      c.x = -62 + c.t * 120;
      c.z = -62;
      c.spin += dt * 8;
    }
    writeCar(life.carMeshes, i, c);
  });
  life.carMeshes.body.instanceMatrix.needsUpdate = true;
  life.carMeshes.cabin.instanceMatrix.needsUpdate = true;
  life.carMeshes.wheels.instanceMatrix.needsUpdate = true;

  for (const s of life.shuttles) s.position.copy(s.userData.curve.getPoint((Math.sin(t * 1.6) + 1) / 2));
  for (const b of life.balls) b.position.copy(b.userData.curve.getPoint((Math.sin(t * 1.3) + 1) / 2));
  life.ripples.forEach((r, i) => {
    const s = 0.6 + ((t * 0.6 + i) % 1.8);
    r.scale.setScalar(s);
    r.material.opacity = Math.max(0, 0.7 - s * 0.3);
  });
}
