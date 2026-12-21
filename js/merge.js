import * as THREE from "three";

function transformedGeometry(mesh) {
  const geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
  mesh.updateWorldMatrix(true, false);
  geo.applyMatrix4(mesh.matrixWorld);
  return geo;
}

function concatGeometries(geometries) {
  const positions = [];
  const normals = [];
  const uvs = [];
  for (const geo of geometries) {
    const pos = geo.attributes.position;
    const nor = geo.attributes.normal;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i += 1) {
      positions.push(pos.getX(i), pos.getY(i), pos.getZ(i));
      if (nor) normals.push(nor.getX(i), nor.getY(i), nor.getZ(i));
      else normals.push(0, 1, 0);
      if (uv) uvs.push(uv.getX(i), uv.getY(i));
      else uvs.push(0, 0);
    }
    geo.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  out.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  out.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  out.computeVertexNormals();
  return out;
}

export function mergeByMaterial(root, skip = () => false) {
  const buckets = new Map();
  const remove = [];
  root.updateWorldMatrix(true, true);
  root.traverse((obj) => {
    if (!obj.isMesh || obj.isInstancedMesh || skip(obj)) return;
    if (obj.material?.visible === false) return;
    const mat = obj.material;
    const key = [
      mat.type,
      mat.color?.getHex?.() ?? 0,
      mat.map?.uuid ?? "",
      mat.roughness ?? "",
      mat.metalness ?? "",
      mat.transparent ? 1 : 0,
      mat.opacity ?? 1,
    ].join("|");
    if (!buckets.has(key)) buckets.set(key, { material: obj.material, geos: [], cast: false, receive: false });
    const bucket = buckets.get(key);
    bucket.geos.push(transformedGeometry(obj));
    bucket.cast = bucket.cast || obj.castShadow;
    bucket.receive = bucket.receive || obj.receiveShadow;
    remove.push(obj);
  });
  for (const obj of remove) obj.parent?.remove(obj);
  const merged = new THREE.Group();
  merged.name = "merged-static";
  for (const bucket of buckets.values()) {
    if (!bucket.geos.length) continue;
    const mesh = new THREE.Mesh(concatGeometries(bucket.geos), bucket.material);
    mesh.castShadow = bucket.cast;
    mesh.receiveShadow = bucket.receive;
    merged.add(mesh);
  }
  root.add(merged);
  return merged;
}
