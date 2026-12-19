import * as THREE from 'three';
import { showroomModels } from '../ui/showroom-ui';
import { createPlayerVehicle } from './car';
import { disposeObject } from './dispose';
import { Offroader } from './offroader';
import { RoadCar } from './road-car';
import { createVehicleEnvironment } from './vehicle-environment';
import { returnProgress } from './camera-return';

const clamp = THREE.MathUtils.clamp;
const initialAngle = -.76;
const initialPitch = .24;

// Fit an upright cylinder around the body. Turning through a full revolution
// never pumps the focal length or includes the wide contact shadow in the fit.
export function frameShowroom(camera: THREE.PerspectiveCamera, bounds: THREE.Box3, angle: number,
  pitch: number, zoom: number, width: number, height: number, stage: Pick<DOMRect, 'top' | 'height'>) {
  const center = bounds.getCenter(new THREE.Vector3());
  const size = bounds.getSize(new THREE.Vector3());
  const radius = Math.hypot(size.x, size.z) / 2, half = size.y / 2;
  const distance = 4 * Math.hypot(radius, half);
  const c = Math.cos(pitch), s = Math.sin(pitch);
  camera.position.set(Math.sin(angle) * c, s, Math.cos(angle) * c).multiplyScalar(distance).add(center);
  camera.lookAt(center);
  const horizontal = radius / Math.sqrt((distance - half * s) ** 2 - (radius * c) ** 2);
  const vertical = Math.max(
    (half * c + radius * s) / (distance - Math.abs(radius * c - half * s)),
    Math.abs(half * c - radius * s) / (distance - radius * c - half * s),
  );
  const tangent = Math.max(horizontal * stage.height / width, vertical) / (.87 * zoom);
  camera.fov = 2 * Math.atan(tangent) * 180 / Math.PI;
  camera.setViewOffset(width, stage.height, 0, -stage.top, width, height);
}

// A soft backlight fixed to the viewport keeps dark paint legible even
// at wheel height. Bake it once when the showroom opens.
function studioBackdrop() {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  const light = ctx.createRadialGradient(184, 103, 2, 190, 106, 176);
  light.addColorStop(0, '#71868d');
  light.addColorStop(.32, '#3a505a');
  light.addColorStop(.7, '#192831');
  light.addColorStop(1, '#0e171c');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function studioFloor() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createRadialGradient(512, 512, 0, 512, 512, 510);
  gradient.addColorStop(0, '#87989b');
  gradient.addColorStop(.36, '#52616a');
  gradient.addColorStop(.388, '#38464d');
  gradient.addColorStop(.396, '#172329');
  gradient.addColorStop(.402, '#48565c');
  gradient.addColorStop(.46, '#35434b');
  gradient.addColorStop(.475, '#1b272c');
  gradient.addColorStop(.53, '#243339');
  gradient.addColorStop(1, '#15242b00');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1024, 1024);
  ctx.translate(512, 512);
  ctx.strokeStyle = '#bbc7c585';
  ctx.beginPath(); ctx.arc(0, 0, 200, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 120; i++) {
    ctx.fillStyle = i % 10 ? '#ccd9da66' : '#ebbf62';
    ctx.fillRect(-1, 205, 2, i % 10 ? 4 : 12);
    ctx.rotate(Math.PI / 60);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map, toneMapped: false, transparent: true, depthWrite: false }));
  floor.renderOrder = -1; // Under the tyre contact shadows.
  floor.position.y = -.008;
  return floor;
}

export class VehicleShowroom {
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(32, 1, .05, 100);
  private readonly floor = studioFloor();
  private readonly bounds = new THREE.Box3();
  private readonly stage: HTMLElement;
  private readonly picker: HTMLElement;
  private readonly current: HTMLButtonElement;
  private readonly choices: HTMLButtonElement[];
  private index = -1;
  private readonly status: HTMLElement;
  private readonly abort = new AbortController();
  private model?: ReturnType<typeof createPlayerVehicle>;
  private angle = initialAngle;
  private pitch = initialPitch;
  private zoom = 1;
  private zoomReturn?: { from: number; start?: number };
  private readonly reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  private spinning = false;
  private demo = false;
  private demoTime = 0;
  private closeUp = false;
  private readonly cockpit = new THREE.Box3();
  private dirty = true;
  private lastPaint = 0;
  private loading = false;

  constructor(private readonly root: HTMLDialogElement, id: string, private readonly livery: number) {
    this.stage = root.querySelector('.showroom-stage')!;
    this.status = this.stage.querySelector('[role=status]')!;
    this.picker = root.querySelector('#showroom-list')!;
    this.current = root.querySelector('.showroom-current')!;
    this.choices = Array.from(this.picker.querySelectorAll<HTMLButtonElement>('[data-model]'));
    this.scene.background = studioBackdrop();
    this.scene.environment = createVehicleEnvironment('#b0c8dc', '#fff1dc', '#77878c', true);
    const key = new THREE.DirectionalLight('#fff4df', 2.6);
    const rim = new THREE.DirectionalLight('#d1eaff', 3.2);
    key.position.set(-4, 6, 3); rim.position.set(3, 3, -4);
    this.scene.add(this.floor, new THREE.HemisphereLight('#f1f8ff', '#a1a2a7', 1.65), key, rim);
    this.bindControls();
    const index = showroomModels.findIndex(v => v.id === id);
    this.select(index >= 0 ? index : showroomModels.findIndex(v => v.id === 'falcon'));
  }

  private select(index: number) {
    if (index < 0 || index >= showroomModels.length) return;
    if (this.model) {
      this.model.group.removeFromParent();
      disposeObject(this.model.group);
    }
    this.choices[this.index]?.setAttribute('aria-pressed', 'false');
    this.index = index;
    const vehicle = showroomModels[index];
    const choice = this.choices[index];
    choice.setAttribute('aria-pressed', 'true');
    this.current.innerHTML = choice.innerHTML;
    this.current.setAttribute('aria-label', '选择欣赏车辆，当前为 ' + vehicle.name);
    this.demoTime = 0;
    if (this.closeUp) this.pitch = vehicle.body === 'roadster' ? .5 : .15;
    this.root.querySelector('[data-index]')!.textContent = `${String(index + 1).padStart(2, '0')} / ${showroomModels.length}`;
    this.root.querySelector('.showroom-specs')!.textContent =
      `${vehicle.type} · ${vehicle.drive} · ${vehicle.power} HP · ${vehicle.topSpeed} KM/H`;
    const car = this.model = createPlayerVehicle(vehicle);
    this.scene.add(car.group);
    this.loading = car instanceof RoadCar || car instanceof Offroader;
    this.status.textContent = this.loading ? '正在载入车辆…' : '';
    car.group.visible = !this.loading;
    if (!this.loading) this.prepare();
    this.dirty = true;
  }

  private prepare() {
    const car = this.model!;
    car.group.visible = true;
    car.setLivery(this.livery);
    car.update(0, 0, 0, false, false, 0);
    if (car instanceof Offroader) {
      car.articulate({ position: { x: 0, y: 0, z: 0 }, suspension: { roll: 0, travel: car.hubs.map(() => 0) }, airHeight: 0 }, () => 0);
    }
    car.group.updateMatrixWorld(true);
    this.bounds.makeEmpty();
    car.group.traverseVisible(node => {
      if (!(node instanceof THREE.Mesh) || node instanceof THREE.SkinnedMesh || node.name.endsWith('shadow')) return;
      const geometry = node.geometry;
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      this.bounds.union(geometry.boundingBox!.clone().applyMatrix4(node.matrixWorld));
    });
    const size = this.bounds.getSize(new THREE.Vector3());
    const driver = car.group.getObjectByName('driver');
    const focus = driver ? driver.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, -.12, -.14))
      : this.bounds.getCenter(new THREE.Vector3()).add(new THREE.Vector3(0, size.y * .24, -.25));
    this.cockpit.setFromCenterAndSize(focus, new THREE.Vector3(1, .88, 1.28));
    this.floor.scale.setScalar(3 * Math.hypot(size.x, size.z));
    this.status.textContent = '';
  }

  private spin(enabled: boolean) {
    this.spinning = enabled;
    this.root.querySelector('[data-view=auto]')!.setAttribute('aria-pressed', String(enabled));
  }

  private adjust(dx: number, dy: number, factor = 1) {
    if (this.spinning) this.spin(false);
    if (factor !== 1) this.zoomReturn = undefined;
    this.angle -= dx;
    this.pitch = clamp(this.pitch + dy, 0, 1.52);
    this.zoom = clamp(this.zoom * factor, .65, 3.5);
    this.dirty = true;
  }

  private action(action: string) {
    const count = showroomModels.length;
    if (action === 'next' || action === 'previous') {
      this.select((this.index + (action === 'next' ? 1 : -1) + count) % count);
    } else if (action === 'auto') this.spin(!this.spinning);
    else if (action === 'demo') {
      this.demo = !this.demo;
      this.demoTime = 0;
      this.root.querySelector('[data-view=demo]')!.setAttribute('aria-pressed', String(this.demo));
      if (!this.demo && this.model?.group.visible) this.model.update(0, 0, 0, false, false, 0);
    } else if (action === 'in' || action === 'out') this.adjust(0, 0, action === 'in' ? 1.2 : 1 / 1.2);
    else {
      this.spin(false);
      this.closeUp = action === 'driver' && !this.closeUp;
      this.root.querySelector('[data-view=driver]')!.setAttribute('aria-pressed', String(this.closeUp));
      this.angle = this.closeUp ? -1.55 : action === 'rear' ? 0 : action === 'front' ? Math.PI : action === 'side' ? -Math.PI / 2 : initialAngle;
      this.pitch = action === 'reset' || (action === 'driver' && !this.closeUp) ? initialPitch : .07;
      if (this.closeUp) this.pitch = this.model?.vehicle.body === 'roadster' ? .5 : .15;
      this.zoomReturn = undefined; this.zoom = 1;
    }
    this.dirty = true;
  }

  private bindControls() {
    const options = { signal: this.abort.signal };
    this.picker.addEventListener('toggle', () => {
      if (this.picker.matches(':popover-open')) this.choices[this.index].focus();
    }, options);
    this.choices.forEach((button, index) => button.addEventListener('click', () => {
      if (index !== this.index) this.select(index);
      this.picker.hidePopover();
      this.current.focus();
    }, options));
    this.root.querySelectorAll<HTMLButtonElement>('[data-view]').forEach(button =>
      button.addEventListener('click', () => this.action(button.dataset.view!), options));
    this.root.addEventListener('keydown', e => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (this.picker.matches(':popover-open')) {
        // Let Escape dismiss only the picker, and keep arrows away from the orbit camera.
        e.stopPropagation();
        const i = this.choices.indexOf(e.target as HTMLButtonElement);
        const last = this.choices.length - 1;
        const next = e.key === 'Home' ? 0 : e.key === 'End' ? last :
          e.key === 'ArrowUp' ? Math.max(0, i - 1) : e.key === 'ArrowDown' ? Math.min(last, i + 1) : null;
        if (next !== null) { e.preventDefault(); this.choices[next].focus(); }
        return;
      }
      switch (e.key) {
        case 'ArrowLeft': this.adjust(.1, 0); break;
        case 'ArrowRight': this.adjust(-.1, 0); break;
        case 'ArrowUp': this.adjust(0, .06); break;
        case 'ArrowDown': this.adjust(0, -.06); break;
        case '+': case '=': this.action('in'); break;
        case '-': this.action('out'); break;
        case 'Home': this.action('reset'); break;
        default: return;
      }
      e.preventDefault(); e.stopPropagation();
    }, options);
    this.stage.addEventListener('dblclick', () => this.action('reset'), options);
    this.stage.addEventListener('keydown', e => {
      if (e.key !== 'Enter' || this.zoom === 1) return;
      e.preventDefault(); e.stopPropagation();
      this.zoomReturn ??= { from: this.zoom };
      this.dirty = true;
    }, options);
    this.stage.addEventListener('wheel', e => {
      if (!e.deltaY || e.ctrlKey) return;
      e.preventDefault();
      this.stage.focus({ preventScroll: true });
      this.adjust(0, 0, Math.exp(-clamp(e.deltaY * (e.deltaMode ? 16 : 1), -150, 150) * .002));
    }, { ...options, passive: false });
    const pointers = new Map<number, THREE.Vector2>();
    this.stage.addEventListener('pointerdown', e => {
      if ((e.button !== 0 && e.button !== 1) || pointers.size >= 2) return;
      if (e.button === 1) e.preventDefault();
      this.spin(false);
      this.stage.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, new THREE.Vector2(e.clientX, e.clientY));
    }, options);
    this.stage.addEventListener('auxclick', e => { if (e.button === 1) e.preventDefault(); }, options);
    this.stage.addEventListener('pointermove', e => {
      const p = pointers.get(e.pointerId);
      if (!p) return;
      const other = [...pointers.values()].find(point => point !== p);
      if (other) {
        const before = p.distanceTo(other);
        p.set(e.clientX, e.clientY);
        if (before > 4) this.adjust(0, 0, p.distanceTo(other) / before);
      } else {
        this.adjust((e.clientX - p.x) * .009, (e.clientY - p.y) * .006);
        p.set(e.clientX, e.clientY);
      }
    }, options);
    const release = (e: PointerEvent) => pointers.delete(e.pointerId);
    this.stage.addEventListener('pointerup', release, options);
    this.stage.addEventListener('pointercancel', release, options);
    this.stage.addEventListener('lostpointercapture', release, options);
  }

  paint(renderer: THREE.WebGLRenderer, now: number, resized: boolean) {
    const car = this.model!;
    if (this.loading && (car instanceof RoadCar || car instanceof Offroader) && car.needsPaint) {
      this.loading = false;
      if (car.loadError) this.status.textContent = '模型载入失败，请切换车辆后重试';
      else this.prepare();
      this.dirty = true;
    }
    const elapsed = now - this.lastPaint;
    if (!resized && !this.dirty && (!(this.spinning || this.demo || this.zoomReturn) || !car.group.visible || elapsed < 1000 / 30 - .5)) return;
    if (this.zoomReturn) {
      const start = this.zoomReturn.start ??= now;
      const t = returnProgress((now - start) / 1000, !!this.reduced?.matches);
      this.zoom = THREE.MathUtils.lerp(this.zoomReturn.from, 1, t);
      if (t === 1) this.zoomReturn = undefined;
    }
    if (this.spinning) this.angle += Math.min(100, elapsed) * .00031;
    this.floor.visible = car.group.visible;
    if (car.group.visible) {
      if (this.demo) {
        // Stationary steering and brake-light check. Keep tyre spin at zero.
        const dt = Math.min(100, elapsed) / 1000;
        this.demoTime = (this.demoTime + dt) % 6;
        const steering = this.demoTime < 5 ? Math.sin(this.demoTime * Math.PI * .4) : 0;
        car.update(0, steering, 0, this.demoTime >= 5, false, dt);
      }
      const rect = this.stage.getBoundingClientRect();
      if (!rect.height) return;
      frameShowroom(this.camera, this.closeUp ? this.cockpit : this.bounds, this.angle, this.pitch, this.zoom, window.innerWidth, window.innerHeight, rect);
    }
    renderer.render(this.scene, this.camera);
    this.lastPaint = now;
    this.dirty = false;
  }

  dispose() {
    this.abort.abort();
    if (this.scene.background instanceof THREE.Texture) this.scene.background.dispose();
    this.scene.environment?.dispose();
    disposeObject(this.scene);
    this.scene.clear();
  }
}
