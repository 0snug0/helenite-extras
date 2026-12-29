// Reads an STL or 3MF file into three.js objects. Everything comes from the file's own bytes: nothing is fetched.
import { Box3, BufferGeometry, Group, LoadingManager, Loader, Mesh, MeshPhongMaterial, Vector3 } from 'three';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { ThreeMFLoader } from 'three/examples/jsm/loaders/3MFLoader.js';
import { unzipSync, strFromU8 } from 'three/examples/jsm/libs/fflate.module.js';
import { unitOf, wholeStl, type Shape } from './model';

export interface Model extends Shape {
  object: Group;
  box: Box3;
  /** The meshes whose colour is the theme's: the file gave them none. */
  plain: Mesh[];
}

/** Throws when the file is damaged, empty or not all written yet. `onPictures` runs when a 3MF's textures are in. */
export function readModel(data: ArrayBuffer, extension: string, onPictures?: () => void): Model {
  const stl = extension.toLowerCase() === 'stl';
  const object = stl ? readStl(data) : readThreeMf(data, onPictures);
  object.updateMatrixWorld(true);
  const plain: Mesh[] = [];
  let triangles = 0;
  object.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const geometry = o.geometry as BufferGeometry;
    triangles += Math.floor((geometry.index ?? geometry.getAttribute('position'))!.count / 3);
    if (stl || (o.material as MeshPhongMaterial).name === Loader.DEFAULT_MATERIAL_NAME) plain.push(o);
  });
  const box = new Box3().setFromObject(object, true);
  const size = box.getSize(new Vector3());
  if (!triangles || ![size.x, size.y, size.z].every(Number.isFinite) || size.lengthSq() === 0) throw new Error('The file holds no model.');
  return { object, box, plain, triangles, size: [size.x, size.y, size.z], unit: stl ? 'mm' : unitOf(rootModel(data)) };
}

function readStl(data: ArrayBuffer): Group {
  if (!wholeStl(data)) throw new Error('The STL file is not complete.');
  const geometry = new STLLoader().parse(data);
  return new Group().add(new Mesh(geometry, new MeshPhongMaterial({ flatShading: true })));
}

function readThreeMf(data: ArrayBuffer, onPictures?: () => void): Group {
  const manager = new LoadingManager(onPictures);
  const group = new ThreeMFLoader(manager).parse(data) as Group | null;
  if (!group) throw new Error('The 3MF file cannot be read.');
  return group;
}

/** The XML of the package's main model, where the unit is. */
function rootModel(data: ArrayBuffer): string {
  const parts = unzipSync(new Uint8Array(data), { filter: (f) => /^3D\/[^/]+\.model$/i.test(f.name) });
  const first = Object.values(parts)[0];
  return first ? strFromU8(first.subarray(0, 4096)) : '';
}
