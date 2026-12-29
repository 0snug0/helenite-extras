// What fills the tab: the model over a grid, turned by dragging and zoomed by scrolling.
import {
  AmbientLight, Color, DirectionalLight, EdgesGeometry, GridHelper, LineBasicMaterial, LineSegments, Mesh,
  MeshPhongMaterial, PerspectiveCamera, Scene, Sphere, Texture, Vector3, type Material,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { draw, release } from './gpu';
import type { Model } from './load';

const FOV = 35;
/** Where the camera starts, from the model: in front, a little to the left and above. Z is up, as in printing. */
const FROM = new Vector3(-0.55, -1, 0.65).normalize();

export class Stage {
  private readonly canvas: HTMLCanvasElement;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(FOV, 1, 0.1, 1000);
  private readonly controls: OrbitControls;
  private readonly resize: ResizeObserver;
  private grid: GridHelper | null = null;
  private model: Model | null = null;
  private radius = 1;
  private edges = false;
  private fitted = false;
  /** Set once the user turns or zooms: from then on a new pane size leaves the camera alone. */
  private touched = false;
  private frame = 0;

  constructor(private readonly el: HTMLElement, label: string, private readonly onError: () => void) {
    this.canvas = el.createEl('canvas', { cls: 'model-viewer-canvas', attr: { role: 'img', 'aria-label': label } });
    this.camera.up.set(0, 0, 1);
    const sun = new DirectionalLight(0xffffff, 1.7);
    sun.position.set(-0.5, 0.8, 1);
    // The light goes with the camera, so no side of the model stays dark.
    this.camera.add(sun);
    this.scene.add(this.camera, new AmbientLight(0xffffff, 1.3));
    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.addEventListener('start', () => (this.touched = true));
    this.controls.addEventListener('change', () => this.render());
    this.resize = new ResizeObserver(() => this.render());
    this.resize.observe(el);
  }

  /** Shows a model. One that takes another's place keeps the angle and the zoom. */
  show(model: Model): void {
    const before = this.model;
    this.drop();
    this.model = model;
    this.scene.add(model.object);
    const sphere = model.box.getBoundingSphere(new Sphere());
    const offset = this.camera.position.clone().sub(this.controls.target);
    // A model many times larger or smaller than the last would be out of sight at the same distance.
    const change = sphere.radius / this.radius;
    if (change > 3 || change < 1 / 3) offset.multiplyScalar(change);
    this.radius = sphere.radius;
    this.controls.target.copy(sphere.center);
    if (before && this.fitted) this.camera.position.copy(sphere.center).add(offset);
    else this.fitted = false;
    this.drawGrid();
    this.paint();
    this.drawEdges();
    this.render();
  }

  reset(): void {
    this.touched = false;
    this.fitted = false;
    this.render();
  }

  showEdges(on: boolean): void {
    this.edges = on;
    this.drawEdges();
    this.render();
  }

  /** The theme's colours, read again when it changes. */
  paint(): void {
    if (!this.model) return;
    const blue = this.themeColor('--color-blue');
    for (const mesh of this.model.plain) (mesh.material as MeshPhongMaterial).color.copy(blue.color);
    for (const line of this.lines()) this.tint(line.material as LineBasicMaterial, '--text-normal', 0.45);
    if (this.grid) this.tint(this.grid.material as LineBasicMaterial, '--background-modifier-border', 1);
    this.render();
  }

  render(): void {
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.drawNow();
    });
  }

  lost(): void {
    this.drop();
    this.onError();
  }

  destroy(): void {
    cancelAnimationFrame(this.frame);
    this.resize.disconnect();
    this.controls.dispose();
    this.drop();
    this.dropGrid();
    release(this);
    this.canvas.remove();
  }

  private drawNow(): void {
    const width = this.el.clientWidth;
    const height = this.el.clientHeight;
    if (!this.model || !width || !height) return;
    const reshaped = Math.abs(this.camera.aspect - width / height) > 0.01;
    this.camera.aspect = width / height;
    if (!this.fitted || (reshaped && !this.touched)) this.fit();
    const distance = this.camera.position.distanceTo(this.controls.target);
    this.camera.near = Math.max(distance - this.radius * 6, this.radius / 1000);
    this.camera.far = distance + this.radius * 12;
    this.camera.updateProjectionMatrix();
    try {
      draw(this, this.scene, this.camera, this.canvas, width, height, this.el.ownerDocument.defaultView?.devicePixelRatio ?? 1);
    } catch (e) {
      console.error('3D model viewer: could not draw', e);
      this.drop();
      this.onError();
    }
  }

  private fit(): void {
    const half = (FOV / 2) * (Math.PI / 180);
    const narrow = Math.atan(Math.tan(half) * Math.min(1, this.camera.aspect));
    this.camera.position.copy(FROM).multiplyScalar((this.radius / Math.sin(narrow)) * 1.05).add(this.controls.target);
    this.controls.minDistance = this.radius * 0.2;
    this.controls.maxDistance = this.radius * 20;
    this.fitted = true;
    this.controls.update();
  }

  private drawGrid(): void {
    this.dropGrid();
    if (!this.model) return;
    const { min, max } = this.model.box;
    const span = Math.max(max.x - min.x, max.y - min.y, this.radius);
    const cell = 10 ** Math.floor(Math.log10(span));
    const size = Math.ceil((span * 1.5) / cell) * cell;
    // Lines every tenth of the step below the model's width, or every fifth of it for a small one.
    const every = size / cell < 4 ? cell / 5 : cell / 2;
    this.grid = new GridHelper(size, Math.round(size / every));
    (this.grid.material as LineBasicMaterial).vertexColors = false;
    this.grid.rotation.x = Math.PI / 2;
    this.grid.position.set((min.x + max.x) / 2, (min.y + max.y) / 2, min.z);
    this.scene.add(this.grid);
  }

  private lines(): LineSegments[] {
    const out: LineSegments[] = [];
    this.model?.object.traverse((o) => o instanceof LineSegments && out.push(o));
    return out;
  }

  /** Edges are worked out the first time they are asked for: a large model takes a moment. */
  private drawEdges(): void {
    if (!this.model) return;
    if (this.edges && !this.lines().length) {
      const meshes: Mesh[] = [];
      this.model.object.traverse((o) => o instanceof Mesh && meshes.push(o));
      for (const mesh of meshes) {
        const material = mesh.material as Material;
        material.polygonOffset = true;
        material.polygonOffsetFactor = 1;
        material.polygonOffsetUnits = 1;
        const line = new LineSegments(new EdgesGeometry(mesh.geometry, 15), new LineBasicMaterial());
        this.tint(line.material, '--text-normal', 0.45);
        mesh.add(line);
      }
    }
    for (const line of this.lines()) line.visible = this.edges;
  }

  private themeColor(name: string): { color: Color; alpha: number } {
    const probe = this.el.createSpan();
    probe.style.color = `var(${name})`;
    const [r = 128, g = 128, b = 128, a = 1] = (getComputedStyle(probe).color.match(/[\d.]+/g) ?? []).map(Number);
    probe.remove();
    return { color: new Color().setStyle(`rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`), alpha: a };
  }

  private tint(material: LineBasicMaterial, name: string, opacity: number): void {
    const theme = this.themeColor(name);
    material.color.copy(theme.color);
    material.transparent = theme.alpha * opacity < 1;
    material.opacity = theme.alpha * opacity;
  }

  private dropGrid(): void {
    if (!this.grid) return;
    this.scene.remove(this.grid);
    this.grid.dispose();
    this.grid = null;
  }

  private drop(): void {
    const model = this.model;
    if (!model) return;
    this.model = null;
    this.scene.remove(model.object);
    dispose(model);
  }
}

/** Frees a model's graphics memory: its shapes, materials and textures. */
export function dispose(model: Model): void {
  model.object.traverse((o) => {
    if (!(o instanceof Mesh) && !(o instanceof LineSegments)) return;
    o.geometry.dispose();
    for (const material of [o.material].flat() as Material[]) {
      for (const value of Object.values(material)) if (value instanceof Texture) value.dispose();
      material.dispose();
    }
  });
}
