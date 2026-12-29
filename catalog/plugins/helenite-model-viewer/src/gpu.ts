// The one WebGL context every model tab draws with. Each tab copies its picture to a canvas of its own, so tabs never add
// contexts: a terminal, which draws with WebGL too, cannot lose its own to them. The context is kept until the plugin is
// turned off; a tab that closes frees its model's memory, and the last one the picture's.
import { WebGLRenderer, type Camera, type Scene } from 'three';

export interface User {
  /** The graphics card gave up while drawing: the model is too much for it. */
  lost(): void;
}

let renderer: WebGLRenderer | null = null;
const users = new Set<User>();

function make(): WebGLRenderer {
  const made = new WebGLRenderer({ antialias: true, alpha: true });
  made.setClearColor(0, 0);
  made.domElement.addEventListener('webglcontextlost', () => {
    if (renderer !== made) return;
    renderer = null;
    made.dispose();
    for (const user of [...users]) user.lost();
  });
  return made;
}

export function draw(user: User, scene: Scene, camera: Camera, into: HTMLCanvasElement, width: number, height: number, ratio: number): void {
  renderer ??= make();
  users.add(user);
  renderer.setPixelRatio(ratio);
  renderer.setSize(width, height, false);
  renderer.render(scene, camera);
  const source = renderer.domElement;
  if (into.width !== source.width || into.height !== source.height) {
    into.width = source.width;
    into.height = source.height;
  }
  const target = into.getContext('2d');
  target?.clearRect(0, 0, into.width, into.height);
  target?.drawImage(source, 0, 0);
}

export function release(user: User): void {
  users.delete(user);
  if (!users.size) renderer?.setSize(1, 1, false);
}

/** The plugin is turned off: the context goes too. */
export function shutDown(): void {
  const last = renderer;
  renderer = null;
  users.clear();
  last?.dispose();
  last?.forceContextLoss();
}
