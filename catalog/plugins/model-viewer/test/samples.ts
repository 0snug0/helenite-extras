// Small model files made in code: a cube as text and binary STL, and as 3MF.
import { strToU8, zipSync } from 'three/examples/jsm/libs/fflate.module.js';

const CORNERS = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]];
const FACES = [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]];

export const buffer = (bytes: Uint8Array): ArrayBuffer => bytes.slice().buffer as ArrayBuffer;

export function textStl([w, d, h]: number[] = [10, 20, 30]): string {
  const facets = FACES.map((f) => {
    const at = f.map((i) => CORNERS[i]!).map(([x, y, z]) => `      vertex ${x! * w!} ${y! * d!} ${z! * h!}`);
    return `  facet normal 0 0 0\n    outer loop\n${at.join('\n')}\n    endloop\n  endfacet`;
  });
  return `solid cube\n${facets.join('\n')}\nendsolid cube\n`;
}

export function binaryStl([w, d, h]: number[] = [10, 20, 30]): ArrayBuffer {
  const data = new ArrayBuffer(84 + FACES.length * 50);
  const view = new DataView(data);
  view.setUint32(80, FACES.length, true);
  FACES.forEach((face, n) => face.forEach((corner, v) => CORNERS[corner]!.forEach((c, axis) => {
    view.setFloat32(84 + n * 50 + 12 + v * 12 + axis * 4, c * [w!, d!, h!][axis]!, true);
  })));
  return data;
}

export function threeMf(unit: string, [w, d, h]: number[] = [2, 3, 4]): ArrayBuffer {
  const vertices = CORNERS.map(([x, y, z]) => `<vertex x="${x! * w!}" y="${y! * d!}" z="${z! * h!}"/>`).join('');
  const triangles = FACES.map(([a, b, c]) => `<triangle v1="${a}" v2="${b}" v3="${c}"/>`).join('');
  const model = `<?xml version="1.0" encoding="UTF-8"?><model unit="${unit}" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources><object id="1" type="model"><mesh><vertices>${vertices}</vertices><triangles>${triangles}</triangles></mesh></object></resources><build><item objectid="1"/></build></model>`;
  const rels = '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>';
  const types = '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>';
  return buffer(zipSync({ '[Content_Types].xml': strToU8(types), '_rels/.rels': strToU8(rels), '3D/3dmodel.model': strToU8(model) }));
}
