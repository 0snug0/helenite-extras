// Reads the packs of files that build.config.mjs puts into the plugin: base64, gzip, then a list and the files.
export type Pack = Map<string, Uint8Array<ArrayBuffer>>;

export async function unpack(base64: string): Promise<Pack> {
  const packed = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const plain = new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'));
  const data = new Uint8Array(await new Response(plain).arrayBuffer());
  const size = new DataView(data.buffer).getUint32(0, true);
  const list = JSON.parse(new TextDecoder().decode(data.subarray(4, 4 + size))) as [string, number][];
  const files: Pack = new Map();
  let at = 4 + size;
  for (const [name, length] of list) {
    files.set(name, data.slice(at, at + length));
    at += length;
  }
  return files;
}

/** Unpacks at the first use, and keeps the result until `forget`. */
export function lazyPack(base64: string): { get(): Promise<Pack>; forget(): void } {
  let pack: Promise<Pack> | null = null;
  return {
    get: () => (pack ??= unpack(base64)),
    forget: () => {
      pack = null;
    },
  };
}
