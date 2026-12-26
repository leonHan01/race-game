import { localizePanel, t } from '../i18n';
import { DEFAULT_CAR } from '../content/vehicles';
import { changeDriverHelmet } from '../ui/driver-helmet-picker';
import { resolveDriverHelmet } from '../content/driver-helmet-choice';
import { bindRimPicker } from '../ui/rim-picker';
import { settings } from '../settings';
import { applyCaliperColor } from './caliper-color';
import { applyPlayerRims } from './player-rims';
import type { PaintChoice } from '../content/shared-wraps';
import { bindSprayPicker } from '../ui/spray-picker';
import { motorSpecs } from '../ui/motor-specs';
import { applyTeamWrap } from './team-wrap';
import * as THREE from 'three';
import { adjacentShowroomFinish, showroomFinish, showroomModelCount, showroomModels, showroomPaths, showroomSpray, type ShowroomFinish } from '../ui/showroom-catalog';
import { bindShowroomPicker } from '../ui/showroom-picker';
import { photoPanel, showroomPhotos } from '../ui/showroom-photos';
import { createPlayerVehicle } from './car';
import { disposeObject } from './dispose';
import { Offroader } from './offroader';
import { createShowroomEnvironment } from './vehicle-environment';
import { returnProgress } from './camera-return';
import { bayLayout, bayView, type BayKey } from './showroom-bays';
import { hasDoors, showroomDoors } from './showroom-doors';
import { showroomInstruments } from './showroom-interior';
import { showroomLights } from './showroom-lights';
import { prepareShowroomGlass, polishShowroomPaint } from './showroom-surfaces';

const clamp = THREE.MathUtils.clamp;
const initialAngle = -.76;
const initialPitch = .24;
function useLongLens(vehicle: typeof showroomModels[number]) {
  return vehicle.mode === 'car' && vehicle.body !== 'raid' && (vehicle.edition ?? vehicle.id) !== 'kite';
}

class Hinge {
  open = false;
  progress = 0;
  start?: number;

  get moving() { return this.progress !== Number(this.open); }
  toggle() {
    this.open = !this.open;
    this.start = undefined;
  }
  reset(keepOpen: boolean) {
    this.open &&= keepOpen;
    this.progress = 0;
    this.start = undefined;
  }
  advance(now: number, reduced: boolean) {
    if (this.moving) {
      const from = this.open ? this.progress : 1-this.progress;
      const start = this.start ??= now-from*580;
      const t = reduced ? 1 : clamp((now-start)/580,0,1);
      this.progress = this.open ? t : 1-t;
    }
    return THREE.MathUtils.smoothstep(this.progress,0,1);
  }
}

// Fit an upright cylinder around the body. Turning through a full revolution
// never pumps the focal length or includes the wide contact shadow in the fit.
export function frameShowroom(camera: THREE.PerspectiveCamera, bounds: THREE.Box3, angle: number,
  pitch: number, zoom: number, width: number, height: number, stage: Pick<DOMRect, 'top' | 'width' | 'height'>, longLens = false) {
  const center = bounds.getCenter(new THREE.Vector3());
  const size = bounds.getSize(new THREE.Vector3());
  const radius = Math.hypot(size.x, size.z) / 2, half = size.y / 2;
  // Ease into the long-lens side photo without a jump when orbiting.
  // Keep the near plane close to the car to preserve decal depth precision.
  const profile = longLens ? 1 - THREE.MathUtils.smoothstep(Math.hypot(Math.cos(angle), pitch), 0, .32) : 0;
  const distance = THREE.MathUtils.lerp(4 * Math.hypot(radius, half), 62, profile);
  camera.near = Math.max(.05, distance - 12);
  const c = Math.cos(pitch), s = Math.sin(pitch);
  camera.position.set(Math.sin(angle) * c, s, Math.cos(angle) * c).multiplyScalar(distance).add(center);
  camera.lookAt(center);
  const horizontal = radius / Math.sqrt((distance - half * s) ** 2 - (radius * c) ** 2);
  const vertical = Math.max(
    (half * c + radius * s) / (distance - Math.abs(radius * c - half * s)),
    Math.abs(half * c - radius * s) / (distance - radius * c - half * s),
  );
  const tangent = Math.max(horizontal * stage.height / stage.width, vertical) / (.87 * zoom);
  camera.fov = 2 * Math.atan(tangent) * 180 / Math.PI;
  camera.setViewOffset(stage.width, stage.height, 0, -stage.top, width, height);
}

// A soft backlight fixed to the viewport keeps dark paint legible even
// at wheel height. Bake it once when the showroom opens.
function studioBackdrop() {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  const light = ctx.createRadialGradient(184, 103, 2, 190, 106, 176);
  light.addColorStop(0, '#67696a');
  light.addColorStop(.32, '#393c3f');
  light.addColorStop(.7, '#1a1d20');
  light.addColorStop(1, '#101113');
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
  gradient.addColorStop(0, '#717375');
  gradient.addColorStop(.36, '#515457');
  gradient.addColorStop(.388, '#393c3f');
  gradient.addColorStop(.396, '#191b1d');
  gradient.addColorStop(.402, '#494b4d');
  gradient.addColorStop(.46, '#333639');
  gradient.addColorStop(.475, '#1d1f21');
  gradient.addColorStop(.53, '#252729');
  gradient.addColorStop(1, '#181a1c00');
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
  private readonly picker: ReturnType<typeof bindShowroomPicker>;
  private readonly updateRims: ReturnType<typeof bindRimPicker>;
  private readonly chooseSpray: ReturnType<typeof bindSprayPicker>;
  private readonly defaultPaint: ShowroomFinish['paint'];
  private finish!: ShowroomFinish;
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
  private lights?: ReturnType<typeof showroomLights>;
  private setGlassView?: (closeUp: boolean) => void;
  private lightsOn = true;
  private hazards = false;
  private flash = false;
  private nextFlash = 0;
  private doors?: ReturnType<typeof showroomDoors>;
  private readonly hinges = { doors: new Hinge(), hood: new Hinge(), trunk: new Hinge() };
  private inspecting?: BayKey;
  private readonly detail = new THREE.Box3();
  private closeUp = false;
  private readonly cockpit = new THREE.Box3();
  private dirty = true;
  private lastPaint = 0;
  private loading = false;

  constructor(private readonly root: HTMLDialogElement, id: string, livery: number, teamWrap = false,
    private spray: PaintChoice = 'none', private sprayPhoto = true) {
    this.stage = root.querySelector('.showroom-stage')!;
    this.status = this.stage.querySelector('[role=status]')!;
    this.defaultPaint = teamWrap && livery === 0 ? 'team' : livery;
    this.picker = bindShowroomPicker(root, this.abort.signal,
      finish => this.select(finish), () => { this.dirty = true; });
    this.scene.background = studioBackdrop();
    this.scene.environment = createShowroomEnvironment();
    const key = new THREE.DirectionalLight('#fff8ed', 1.62);
    const rim = new THREE.DirectionalLight('#e5efff', 1.42);
    key.position.set(-3, 6, -4); rim.position.set(4, 2, 6);
    this.scene.add(this.floor, new THREE.HemisphereLight('#fcfcff', '#b6b5b4', .63), key, rim);
    this.chooseSpray = bindSprayPicker(root, (id, photo) => {
      this.sprayPhoto = photo;
      this.spray = id;
      if (this.model?.group.visible) this.applyFinish();
      this.dirty = true;
    }, this.abort.signal);
    this.updateRims = bindRimPicker(root, part => {
      if (part === 'wheels' && this.model?.group.visible) this.applyWheels();
      this.dirty = true;
    }, this.abort.signal);
    this.bindControls();
    const index = showroomModels.findIndex(v => v.id === id);
    this.select(showroomFinish(index >= 0 ? index : showroomModels.findIndex(v => v.id === DEFAULT_CAR), this.defaultPaint));
  }

  get selection() {
    return { finish: this.finish, spray: this.spray, sprayPhoto: this.sprayPhoto };
  }

  private select(finish: ShowroomFinish) {
    const { index } = finish;
    const vehicle = showroomModels[index];
    const spray = showroomSpray(finish, this.spray);
    if (spray !== this.spray) {
      this.spray = spray;
      this.chooseSpray?.(spray);
    }
    const sameModel = this.finish && showroomPaths[this.finish.index].model === showroomPaths[index].model;
    this.finish = finish;
    this.picker.update(finish);
    this.updateRims(vehicle.id);
    this.root.querySelector<HTMLElement>('.driver-helmet-picker')!.hidden = vehicle.mode !== 'car';
    if (!sameModel) {
      const photos = this.root.querySelector('.showroom-photos')!;
      photos.innerHTML = photoPanel(showroomPhotos(vehicle));
      localizePanel(photos);
    }
    const number = showroomPaths[index].modelIndex + 1;
    this.root.querySelector('[data-index]')!.textContent = `${String(number).padStart(2, '0')} / ${showroomModelCount}`;
    this.root.querySelector('.showroom-specs')!.textContent = t(
      vehicle.mode === 'bicycle' ? `${vehicle.type} · ${vehicle.weight} KG · 重力驱动`
        : `${vehicle.type} · ${vehicle.drive} · ${vehicle.engineSound!.name} · ${motorSpecs(vehicle)}`);
    if (!vehicle.edition || vehicle.velocity || finish.paint !== 0) this.root.querySelector('.showroom-specs')!.textContent += t(' · ' + finish.name);
    this.dirty = true;
    if (this.model?.vehicle === vehicle) {
      if (this.model.group.visible) this.applyFinish();
      return;
    }
    if (!sameModel) {
      if (this.inspecting) {
        this.angle = initialAngle;
        this.pitch = initialPitch;
        this.zoom = 1;
        this.zoomReturn = undefined;
      }
      this.lightsOn = true;
      this.hazards = false;
      this.inspecting = undefined;
    }
    this.lights = undefined;
    this.setGlassView = undefined;
    this.doors = undefined;
    this.nextFlash = 0;
    for (const hinge of Object.values(this.hinges)) hinge.reset(sameModel);
    this.flash = false;
    if (this.model) {
      this.model.group.removeFromParent();
      disposeObject(this.model.group, this.scene.environment);
    }
    this.demoTime = 0;
    if (this.closeUp) this.pitch = vehicle.body === 'roadster' ? .5 : .15;
    const car = this.model = createPlayerVehicle(vehicle);
    this.scene.add(car.group);
    this.loading = 'loadError' in car;
    this.status.textContent = t(this.loading ? '正在载入车辆…' : '');
    car.group.visible = !this.loading;
    if (!this.loading) this.prepare();
    else this.updateSwitches();
  }

  private updateSwitches() {
    const car = this.model!;
    const layout = bayLayout(car.vehicle);
    const toggle = (key: string, pressed: boolean, visible: boolean, label?: string) => {
      const button = this.root.querySelector<HTMLButtonElement>('[data-view=' + key + ']')!;
      button.hidden = !visible;
      button.disabled = !car.group.visible || ((key === 'lights' || key === 'hazards') && !this.lights);
      button.setAttribute('aria-pressed', String(pressed));
      if (label) button.textContent = t(label);
    };
    toggle('lights',this.lightsOn,true);
    toggle('hazards',this.hazards,true);
    toggle('doors',this.hinges.doors.open,hasDoors(car.vehicle));
    toggle('hood',this.hinges.hood.open,layout.hood,layout.electric ? '电驱舱' : '引擎盖');
    toggle('trunk',this.hinges.trunk.open,layout.trunk,layout.rear ? '前备箱' : layout.gate && !layout.swing ? '货斗尾门' : '后备箱');
  }

  private applyHelmet() {
    const car = this.model;
    if (car && 'driver' in car) {
      car.driver?.setHelmet(resolveDriverHelmet(settings.driverHelmet, car.vehicle.id, this.finish.paint));
      this.dirty = true;
    }
  }

  private applyFinish() {
    const car = this.model!;
    const paint = this.finish.paint;
    car.setLivery(paint === 'team' ? 0 : paint);
    this.applyHelmet();
    this.status.textContent = '';
    applyTeamWrap(car.group, car.vehicle, paint === 'team' ? 'team' : 'stock', this.spray, this.sprayPhoto, failed => {
      if (car !== this.model) return;
      this.dirty = true;
      this.status.textContent = t(failed ? '涂装载入失败，请重试' : '');
    });
    polishShowroomPaint(car.group);
  }

  private applyWheels() {
    const car = this.model!;
    applyPlayerRims(car, settings.rims[car.vehicle.id], settings.rimColors[car.vehicle.id]);
    applyCaliperColor(car, settings.caliperColors[car.vehicle.id]);
  }

  private prepare() {
    const car = this.model!;
    car.group.visible = true;
    this.applyWheels();
    this.applyFinish();
    this.setGlassView = prepareShowroomGlass(car.group, car.vehicle, this.scene.environment);
    this.setGlassView(this.closeUp);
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
    if (driver && car.vehicle.mode === 'car') {
      const body = car.group.getObjectByName('vehicle-paint')?.parent
        ?? car.group.getObjectByName((car.vehicle.edition ?? car.vehicle.id)+'_body');
      if (body) showroomInstruments(driver,body,car.vehicle);
    }
    const focus = driver ? driver.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, -.12, -.14))
      : this.bounds.getCenter(new THREE.Vector3()).add(new THREE.Vector3(0, size.y * .24, -.25));
    this.cockpit.setFromCenterAndSize(focus, new THREE.Vector3(1, .88, 1.28));
    this.floor.scale.setScalar(3 * Math.hypot(size.x, size.z));
    this.lights = showroomLights(car.group,car.vehicle);
    this.updateSwitches();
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
    if (action === 'next' || action === 'previous') {
      this.select(adjacentShowroomFinish(this.finish.index, action === 'next' ? 1 : -1, this.defaultPaint));
    } else if (action === 'lights' || action === 'hazards' || action === 'doors' || action === 'hood' || action === 'trunk') {
      if (!this.model?.group.visible) return;
      if (action === 'lights') this.lightsOn = !this.lightsOn;
      if (action === 'hazards') {
        this.hazards = !this.hazards;
        this.flash = false;
        this.nextFlash = 0;
      }
      if (action === 'doors' && hasDoors(this.model.vehicle)) this.hinges.doors.toggle();
      if (action === 'hood' || action === 'trunk') {
        const layout = bayLayout(this.model.vehicle);
        if (!layout[action]) return;
        const hinge = this.hinges[action];
        hinge.toggle();
        if (hinge.open) {
          this.spin(false);
          this.closeUp = false;
          this.setGlassView?.(false);
          this.root.querySelector('[data-view=driver]')!.setAttribute('aria-pressed','false');
          this.inspecting = action;
          const view = bayView(layout,action);
          this.angle = view.angle;
          this.pitch = view.pitch;
          this.zoomReturn = undefined;
          this.zoom = 1;
        }
      }
      this.updateSwitches();
    } else if (action === 'auto') this.spin(!this.spinning);
    else if (action === 'demo') {
      this.demo = !this.demo;
      this.demoTime = 0;
      this.root.querySelector('[data-view=demo]')!.setAttribute('aria-pressed', String(this.demo));
      if (!this.demo && this.model?.group.visible) this.model.update(0, 0, 0, false, false, 0);
    } else if (action === 'in' || action === 'out') this.adjust(0, 0, action === 'in' ? 1.2 : 1 / 1.2);
    else {
      this.spin(false);
      this.inspecting = undefined;
      this.closeUp = action === 'driver' && !this.closeUp;
      this.setGlassView?.(this.closeUp);
      this.root.querySelector('[data-view=driver]')!.setAttribute('aria-pressed', String(this.closeUp));
      this.angle = this.closeUp ? -1.55 : action === 'rear' ? 0 : action === 'front' ? Math.PI : action === 'side' ? -Math.PI / 2 : initialAngle;
      this.pitch = action === 'reset' || (action === 'driver' && !this.closeUp) ? initialPitch : .07;
      if (action === 'side' && this.model && useLongLens(this.model.vehicle)) this.pitch = 0;
      if (this.closeUp) this.pitch = this.model?.vehicle.body === 'roadster' ? .5 : .15;
      this.zoomReturn = undefined; this.zoom = 1;
    }
    this.dirty = true;
  }

  private bindControls() {
    const options = { signal: this.abort.signal };
    const helmet = this.root.querySelector<HTMLSelectElement>('.driver-helmet-picker select')!;
    helmet.addEventListener('change', () => {
      changeDriverHelmet(helmet.value);
      this.applyHelmet();
    }, options);
    this.root.querySelectorAll<HTMLButtonElement>('[data-view]').forEach(button =>
      button.addEventListener('click', () => this.action(button.dataset.view!), options));
    this.root.addEventListener('keydown', e => {
      if (e.target === helmet) return;
      if ('showPopover' in this.root && this.root.querySelector('.photo-zoom:popover-open')) {
        e.stopPropagation();
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing || e.keyCode === 229) return;
      if (this.picker.handleKey(e)) return;
      const previous = e.key === '[' || e.code === 'BracketLeft';
      if (!e.shiftKey && (previous || e.key === ']' || e.code === 'BracketRight')) {
        e.preventDefault(); e.stopPropagation();
        if (!e.repeat) this.action(previous ? 'previous' : 'next');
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
    if (this.loading && ('loadError' in car) && car.needsPaint) {
      this.loading = false;
      if (car.loadError) this.status.textContent = t('模型载入失败，请切换车辆后重试');
      else this.prepare();
      this.dirty = true;
    }
    const elapsed = now - this.lastPaint;
    const {doors,hood,trunk} = this.hinges;
    const moving = doors.moving || hood.moving || trunk.moving;
    const animating = this.spinning || this.demo || this.zoomReturn || moving;
    const blink = this.hazards && now >= this.nextFlash;
    const due = car.group.visible && (blink || (animating && elapsed >= 1000 / 30 - .5));
    if (!resized && !this.dirty && !due) return;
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
      if (blink) {
        this.flash = !this.flash;
        this.nextFlash = now + 400;
      }
      this.lights?.(this.lightsOn, this.flash, this.demo && this.demoTime >= 5, settings.headlightColors[car.vehicle.id]);
      if (moving) {
        this.doors ??= showroomDoors(car.group,car.vehicle,this.bounds);
        const reduced = !!this.reduced?.matches;
        this.doors(doors.advance(now,reduced),hood.advance(now,reduced),trunk.advance(now,reduced));
      }
      let frame = this.closeUp ? this.cockpit : this.bounds;
      const bay = this.inspecting && this.doors?.bays.find(b => b.key === this.inspecting);
      if (bay) {
        const hinge = this.hinges[bay.key];
        const t = THREE.MathUtils.smoothstep(hinge.progress,0,1);
        frame = this.detail.copy(this.bounds);
        frame.min.lerp(bay.focus.min,t);
        frame.max.lerp(bay.focus.max,t);
        if (!hinge.open && !hinge.moving) this.inspecting = undefined;
      }
      const rect = this.stage.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      frameShowroom(this.camera, frame, this.angle, this.pitch, this.zoom, window.innerWidth, window.innerHeight, rect,
        frame === this.bounds && useLongLens(car.vehicle));
    }
    renderer.render(this.scene, this.camera);
    this.lastPaint = now;
    this.dirty = false;
  }

  dispose() {
    this.abort.abort();
    if (this.scene.background instanceof THREE.Texture) this.scene.background.dispose();
    this.scene.environment?.dispose();
    disposeObject(this.scene, this.scene.environment);
    this.scene.clear();
  }
}
