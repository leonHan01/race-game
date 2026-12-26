import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-500.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow/latin-700.css';
import '@fontsource/barlow-condensed/latin-400.css';
import '@fontsource/barlow-condensed/latin-500.css';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700-italic.css';
import '@fontsource/barlow-condensed/latin-800-italic.css';
import '@fontsource/barlow-condensed/latin-900-italic.css';
import './style.css';
import { Track } from './simulation/track';
import { FINISH_COAST_SECONDS, Race } from './simulation/race';
import { RaceTimeline, PaintClock } from './presentation';
import type { RallyRenderer } from './render/renderer';
import { RallyAudio } from './audio';
import { nightFinishTime } from './circuit-finish';
import { GameRecorder } from './recording';
import { Input, climbKeys } from './input';
import { FreeCameraInput } from './free-camera-input';
import { miniCameras, nextMiniCamera, followCameras, nextFollowCamera, saveSettings, settings } from './settings';
import { ghostRecords } from './ghost-records';
import { UI } from './ui/ui';
import { selectShowroomVehicle } from './ui/showroom-catalog';
import { getVehicle } from './content/vehicles';
import { AIRCRAFT } from './content/aircraft';
import { eventSelection } from './content/modes';
import type { RaceMode } from './content/modes';
import { parseEvent } from './content/events';
import { saveEventRecord } from './event-records';

const initialSelection = savedSelection(settings.mode);
let track = new Track(initialSelection.stage);
settings.mode = initialSelection.mode;
let race = new Race(track, initialSelection.vehicle, settings.eventId);
race.mode = settings.mode; race.applyDrivingSettings(settings);
race.reset();
let timeline = new RaceTimeline(race);
const paintClock = new PaintClock();
const ui = new UI(track);
ui.setSelection(race);
const input = new Input();
const cameraInput = new FreeCameraInput(ui.canvas);
const audio = new RallyAudio();
const recording = new GameRecorder(
  (state, seconds, message) => ui.updateRecording(state, seconds, message),
  (blob, filename) => ui.downloadRecording(blob, filename),
);
let view: RallyRenderer | undefined;
const disposeOrbit = input.bindOrbit(ui.canvas,
  () => !!view?.contextAvailable && !view.freeCamera.active && !ui.dialog.open
    && (race.phase === 'racing' || race.phase === 'countdown' || (race.spectating && race.phase === 'finished')),
  (dx, dy) => {
    race.orbitCamera(dx, dy);
    if (race.phase === 'finished') dirty = true;
  },
  pixels => {
    race.zoomCamera(pixels);
    if (race.phase === 'finished') dirty = true;
  });
let dirty = true;
let lastFrame = 0;
let lastPaint = 0;
let animationFrame = 0;
let generation = 0;
let wasPausedForDialog = false;
let returnToGarage = false;

function closeDialog(focus?: 'start') {
  const page = ui.dialog.dataset.page;
  if (page === 'showroom') {
    view?.closeShowroom();
    ui.dialog.removeAttribute('aria-label');
    input.clear(); dirty = true;
    if (returnToGarage) {
      ui.openDialog('garage', race);
      ui.dialog.querySelector<HTMLButtonElement>('.showroom-entry')?.focus();
    } else ui.closeDialog(focus);
    return;
  }
  if (page === 'results') { home(); return; }
  ui.closeDialog();
  if (race.phase === 'paused') {
    if (page === 'pause' || wasPausedForDialog) {
      race.resume(); recording.setPaused(false); input.clear(); wasPausedForDialog = false;
    } else ui.openDialog('pause', race);
  }
  dirty = true;
}
function openDialog(type: 'settings' | 'controls' | 'stage' | 'garage' | 'events') {
  if (race.phase === 'racing' || race.phase === 'countdown') {
    wasPausedForDialog = true; race.pause(); recording.setPaused(true); input.clear(); audio.silence();
  }
  ui.openDialog(type, race); dirty = true;
}
function pause() {
  if (race.phase === 'paused') { closeDialog(); return; }
  if (race.phase !== 'racing' && race.phase !== 'countdown') return;
  race.pause(); recording.setPaused(true); input.clear(); audio.silence(); wasPausedForDialog = false;
  ui.openDialog('pause', race); dirty = true;
}
function start(spectatorMode: Race['spectatorMode'] = null) {
  if (!view?.contextAvailable) return;
  if (view.homeStatus?.loading) { ui.toast('正在载入房间，请稍后发车'); return; }
  if (view.homeStatus?.failed) { ui.toast('房屋加载失败，请切回书桌地图后重试'); return; }
  if (spectatorMode && race.eventId !== 'race') return;
  if (race.phase !== 'menu') recording.stop();
  generation++;
  ui.closeDialog(); input.clear(); audio.reset(); void audio.unlock();
  race.mode = settings.mode; race.applyDrivingSettings(settings);
  race.spectatorMode = spectatorMode;
  race.start(); timeline.reset(); view.reset(); lastFrame = performance.now();
  wasPausedForDialog = false; dirty = true;
  syncGhostReplays();
}
function wantsGhostReplays() {
  return race.spectating ? race.spectatorMode === 'history' : settings.showGhosts;
}
function syncGhostReplays() {
  if (race.eventId !== 'race' || race.phase === 'menu' || race.ghost.loading) return;
  if (!wantsGhostReplays()) {
    if (race.ghost.replays.length) race.ghost.setReplays([]);
    return;
  }
  const startingRace = race; const startingGeneration = generation;
  race.ghost.loading = true;
  race.ghost.loadError = false;
  void ghostRecords.load(startingRace).then(runs => {
    if (generation !== startingGeneration || race !== startingRace) return;
    // The player can hide ghosts while the storage read is in flight.
    startingRace.ghost.setReplays(wantsGhostReplays() ? runs : []); dirty = true;
  }).catch(() => {
    if (generation !== startingGeneration || race !== startingRace) return;
    startingRace.ghost.setReplays([]); startingRace.ghost.loadError = true; dirty = true;
  });
}
function home() {
  recording.stop();
  generation++; ui.closeDialog(); audio.reset(); input.clear();
  race.mode = settings.mode; race.applyDrivingSettings(settings);
  race.spectating = false; race.reset(); race.phase = 'menu'; timeline.reset(); view?.reset(); ui.setSelection(race);
  wasPausedForDialog = false; dirty = true;
}

function setRaceMode(mode: RaceMode) {
  if (race.phase !== 'menu' || !view?.contextAvailable) return;
  if (mode === 'mountain') settings.eventId = 'free';
  let selection = savedSelection(mode);
  if (selection.mode !== mode && mode !== settings.mode) {
    settings.eventId = 'race';
    selection = savedSelection(mode);
  }
  input.clear(); audio.reset();
  if (selection.stage !== track.definition) { track = new Track(selection.stage); view.setStage(track); }
  race = new Race(track, selection.vehicle, settings.eventId); race.mode = selection.mode;
  race.applyDrivingSettings(settings);
  race.reset();
  timeline = new RaceTimeline(race);
  view.setVehicle(selection.vehicle); view.reset();
  if (selection.mode === 'mini') settings.miniVehicleId = selection.vehicle.id;
  settings.mode = selection.mode; saveSettings(); ui.setSelection(race);
  lastFrame = performance.now(); dirty = true;
}

function savedSelection(mode: RaceMode) {
  const event = settings.eventId;
  if (event === 'mixed') return eventSelection(event, 'classic', settings.mixedStageId, settings.mixedVehicleId);
  const map = event === 'free' ? settings.freeStageId : undefined;
  switch (mode) {
    case 'mini': return eventSelection(event, mode, settings.miniStageId ?? 'desktop', settings.miniVehicleId ?? settings.vehicleId);
    case 'mtb': return eventSelection(event, mode, map ?? settings.mtbStageId, settings.mtbVehicleId);
    case 'mountain': return eventSelection(event, mode, map ?? settings.mountainStageId, settings.mountainVehicleId);
    case 'flight': return eventSelection(event, mode, map ?? settings.flightStageId, settings.flightVehicleId);
    case 'downhill': return eventSelection(event, mode, map ?? settings.downhillStageId, settings.downhillVehicleId);
    default: return eventSelection(event, mode, map ?? settings.stageId, settings.vehicleId);
  }
}

ui.onAction = (action, mode) => {
  if (action === 'lights') {
    if (!race.motorized || race.spectating || race.phase !== 'racing' || ui.dialog.open) return;
    race.lights = race.lights === 'auto' ? 'on' : race.lights === 'on' ? 'off' : 'auto';
    dirty = true;
    return;
  }
  if (action === 'start') start();
  else if (action === 'record') {
    if (recording.active) recording.stop();
    else if (view?.contextAvailable && !ui.dialog.open) {
      void recording.start(ui.canvas, settings.recordHUD, stream => audio.connectRecording(stream));
      dirty = true; // Give an on-demand menu canvas a fresh frame.
    }
  }
  else if (action === 'restart') start(race.spectatorMode);
  else if (action === 'spectate-ai') start('ai');
  else if (action === 'spectate') start('history');
  else if (action === 'free-camera') {
    if (!race.spectating || !view?.contextAvailable || ui.dialog.open) return;
    view.cancelCameraReturn();
    if (view.freeCamera.active) view.freeCamera.reset(); else view.freeCamera.enter(view.camera);
    cameraInput.setEnabled(view.freeCamera.active); input.clear(); dirty = true;
  }
  else if (action === 'skyboard-roll' && race.isFlyingRider) race.rollFlight(input.read().steering);
  else if (action === 'switch-stance') {
    if (race.spectating) return;
    if (race.isBoard && race.phase === 'racing' && !race.switchLongboardStance() && !race.longboard.switching) ui.toast('达到 11 km/h 后可做 180° switch');
    dirty = true;
  }
  else if (action === 'mode-mountain') {
    setRaceMode('mountain'); ui.closeDialog('start');
  }
  else if (action === 'mode-classic' || action === 'mode-downhill' || action === 'mode-mtb' || action === 'mode-flight') {
    setRaceMode(action.slice(5) as RaceMode);
  }
  else if (action.startsWith('event-')) {
    if (race.phase !== 'menu' || !view?.contextAvailable) return;
    settings.eventId = parseEvent(action.slice(6));
    const target = mode ?? (settings.eventId === 'mixed' || race.isMountain ? 'classic' : settings.mode);
    setRaceMode(target); ui.closeDialog('start');
  }
  else if (action === 'showroom') {
    if (race.phase !== 'menu' || !view?.contextAvailable || view.showroom) return;
    returnToGarage = ui.dialog.open && ui.dialog.dataset.page === 'garage';
    input.clear(); ui.openShowroom();
    view.openShowroom(ui.dialog, race.isAircraft || race.isLongboard ? settings.vehicleId : race.vehicleId);
    dirty = true;
  }
  else if (action === 'showroom-use') {
    if (race.phase !== 'menu' || !view?.contextAvailable || !view.showroom) return;
    const target = selectShowroomVehicle(settings, view.showroom.selection);
    returnToGarage = false;
    closeDialog('start');
    setRaceMode(target);
    ui.toast(`已选用 ${race.vehicle.name} · ${race.isMini ? 'Mini 模式' : race.isMixed ? '混合竞速' : '标准竞速'}`);
  }
  else if (action === 'home') home();
  else if (action === 'settings' || action === 'stage' || action === 'garage' || action === 'controls' || action === 'events') openDialog(action);
  else if (action === 'pause') pause();
  else if (action === 'resume' || action === 'close') closeDialog();
  else if (action === 'sound') {
    settings.sound = !settings.sound; saveSettings(); ui.updateSound();
    if (settings.sound) void audio.unlock(); else audio.silence();
  } else if (race.isMountain && race.phase === 'racing' && Object.values(climbKeys).includes(action)) {
    const status = race.mountainAction(action);
    if (action === 'climb-trail' && status) {
      input.clear(); timeline.reset(); view?.reset(true);
    }
    if (status) ui.toast(status);
    dirty = true;
  } else if (action === 'low-range' && race.isMountain && race.phase === 'racing') {
    race.lowRange = !race.lowRange;
    if (!race.lowRange) race.crawl.anchor = undefined;
    ui.toast(race.lowRange ? '低速挡 · 约 9 km/h' : '恢复正常挡位');
    dirty = true;
  } else if (action === 'camera') {
    view?.cancelCameraReturn();
    input.endOrbitDrag();
    dirty = true;
    race.cameraDistanceScale = 1;
    if (race.isMountain) {
      race.cycleMountainCamera(); ui.toast(race.mountainCameraLabel);
      return;
    }
    if (race.resetCameraOrbit() && !view?.freeCamera.active) return;
    if (race.spectating) {
      view?.freeCamera.reset(); cameraInput.setEnabled(false);
      race.spectatorTarget++;
      if (race.spectatorTarget >= 5 + race.ghost.replays.length) race.spectatorTarget = -1;
      return;
    }
    const key = race.followCameraKey;
    if (key === 'miniCamera') {
      const next = nextMiniCamera(settings.miniCamera);
      settings.miniCamera = next;
      ui.toast(miniCameras[next]);
    } else if (key) {
      const next = nextFollowCamera(settings[key]);
      if (next === 'near' || next === 'close') view?.beginCameraReturn();
      settings[key] = next;
      if (key === 'vehicleCamera') ui.toast(followCameras[next]);
    } else {
      settings.camera = settings.camera === 0 ? 1 : 0;
      ui.toast(settings.camera === 0 ? '跟随视角' : '低位视角');
    }
    saveSettings();
  } else if (action === 'reload') window.location.reload();
};
ui.onSetting = key => {
  dirty = true;
  if (key === 'vehicleDamage') {
    race.setVehicleDamage(settings.vehicleDamage);
    return;
  }
  if (key === 'miniCamera' || key === 'longboardCamera' || key === 'vehicleCamera') {
    view?.cancelCameraReturn();
    input.endOrbitDrag();
    race.resetCameraView();
    return;
  }
  if (key === 'showGhosts') {
    if (!race.spectating) syncGhostReplays();
    return;
  }
  if (key === 'riderOutfit' || key === 'riderPantsLength' || key === 'riderPantsColor' || key === 'riderTattoos' || key === 'helmet') {
    if (race.phase === 'menu' && (race.isLongboard || race.isMTB || race.vehicleMode === 'motorcycle')) view?.setVehicle(race.vehicle);
    return;
  }
  if (key === 'landscape') {
    view?.setLandscape();
    ui.updateStageSummary();
    return;
  }
  if (key === 'night' || key === 'rain') {
    race.rain = settings.rain;
    if (!race.track.definition.venue) view?.setWeather();
    ui.updateStageSummary();
    return;
  }
  if (key === 'quality') view?.setQuality();
  if (race.phase === 'menu' && (key === 'difficulty' || key === 'autoThrottle')) {
    race.applyDrivingSettings(settings); race.reset(); timeline.reset(); ui.setSelection(race);
  }
  if (!settings.sound || ((key === 'voice' || key === 'downhillVoice') && !settings[key])) audio.silence();
};
ui.onSelect = (kind, id, categoryMode, cityStart) => {
  const previous = race.isFree && !race.spectating
    && (race.phase === 'paused' || race.phase === 'racing') ? race : undefined;
  if ((race.phase !== 'menu' && !previous) || !view?.contextAvailable) return;
  if (previous && ui.dialog.open && ui.dialog.dataset.page !== (kind === 'stage' ? 'stage' : 'garage')) return;
  let targetMode = previous?.mode ?? settings.mode;
  let targetStage = kind === 'stage' ? id : race.stageId;
  let garageModeSwitch = false;
  if (kind === 'vehicle' && (race.isFree || race.isMixed)) {
    // The category distinguishes aircraft from road cars sharing an ID.
    targetMode = categoryMode ?? settings.mode;
  } else if (kind === 'vehicle') {
    const selected = (race.isFlying ? AIRCRAFT.find(aircraft => aircraft.id === id) : undefined) ?? getVehicle(id);
    if (race.isMTB && selected.mode !== 'bicycle') return;
    garageModeSwitch = !race.isMini && selected.mode !== race.vehicleMode
      && ui.dialog?.open && ui.dialog.dataset.page === 'garage';
    const leavingFlight = race.isFlying && selected.mode !== 'car';
    if ((race.isLongboard && selected.mode !== 'longboard') || leavingFlight) {
      targetMode = 'classic';
      targetStage = settings.stageId;
    }
  }
  const { stage, vehicle, mode } = eventSelection(settings.eventId, targetMode, targetStage, kind === 'vehicle' ? id : race.mixedVehicleId ?? race.vehicleId);
  input.clear();
  const stageChanged = stage !== track.definition;
  const relocate = stage.city && cityStart !== undefined;
  if (relocate && !stageChanged) track.cityStart = cityStart;
  if (previous && !stageChanged && previous.vehicle === vehicle) {
    previous.resume();
    if (relocate) { previous.recover(); timeline.reset(); view.reset(true); }
  } else {
    audio.reset();
    if (stageChanged) track = new Track(stage);
    if (relocate) track.cityStart = cityStart;
    settings.mode = mode;
    race = new Race(track, vehicle, settings.eventId);
    race.mode = mode;
    if (previous) race.continueFreeRoam(previous);
    else {
      race.applyDrivingSettings(settings);
      race.reset();
    }
    timeline = new RaceTimeline(race);
    if (stageChanged) view.setStage(track);
    if (!previous || previous.vehicle !== vehicle) view.setVehicle(vehicle, !!previous);
    if (!previous) view.reset();
  }
  if (previous) {
    wasPausedForDialog = false;
    recording.setPaused(false);
  }
  // A single free map is shared by all garages and independent of race routes.
  if (race.isFree) settings.freeStageId = stage.id;
  if (race.isMini) {
    settings.miniStageId = stage.id === 'mini-home' ? 'mini-home' : 'desktop';
    settings.miniVehicleId = vehicle.id;
  } else if (race.mixedVehicleId) {
    settings.mixedStageId = stage.id; settings.mixedVehicleId = race.mixedVehicleId;
  } else if (race.isMTB) {
    if (!race.isFree) settings.mtbStageId = stage.id;
    settings.mtbVehicleId = vehicle.id;
  } else if (race.isMountain) {
    if (stage.offroad) settings.mountainStageId = stage.id;
    settings.mountainVehicleId = vehicle.id;
  } else if (race.isFlying) {
    if (!stage.freeRoam) settings.flightStageId = stage.id;
    settings.flightVehicleId = vehicle.id;
  } else if (race.isLongboard) {
    if (!race.isFree) settings.downhillStageId = stage.id;
    settings.downhillVehicleId = vehicle.id;
  } else {
    if (!race.isFree) settings.stageId = stage.id;
    settings.vehicleId = vehicle.id;
  }
  saveSettings();
  ui.setSelection(race);
  ui.closeDialog(!previous && !garageModeSwitch ? 'start' : undefined);
  if (garageModeSwitch) ui.openDialog('garage', race);
  lastFrame = performance.now(); dirty = true;
  if (previous) ui.toast(`${stage.name} · ${vehicle.name}`);
};
input.onDoubleSpace = () => {
  if (ui.dialog.open || race.phase !== 'racing' || race.spectating) return false;
  return (race.isFlying || race.isMixedJet) && race.rollFlight(input.read().steering);
};
input.onCommand = command => {
  if (command === 'KeyN') { ui.onAction('lights'); return; }
  if (command === 'KeyV') { ui.onAction('record'); return; }
  if (command === 'Escape' || command === 'KeyP') {
    if (ui.dialog.open) closeDialog(); else pause();
    return;
  }
  if (ui.dialog.open) return;
  if (command === 'KeyE' && race.phase === 'menu') {
    openDialog('events');
    return;
  }
  const canSelect = race.phase === 'menu' || (race.isFree && race.phase === 'racing' && !race.spectating);
  if (canSelect && (command === 'KeyB' || command === 'KeyM')) {
    openDialog(command === 'KeyM' ? 'stage' : 'garage');
    return;
  }
  if (command === 'Enter' && race.phase === 'menu') {
    // Native buttons already emit a click on Enter.
    if (!(document.activeElement instanceof HTMLButtonElement)) start();
  }
  if (command === 'KeyJ') race.jumpBike();
  if (command === 'KeyK' && race.isMTB) race.rotateBike('frontFlip');
  if (command === 'KeyL' && race.isMTB) race.rotateBike('backFlip');
  if (command === 'KeyG' && race.isMTB) race.rotateBike('spinLeft');
  if (command === 'KeyH' && race.isMTB) race.rotateBike('spinRight');
  if (command === 'KeyU') race.startBikeTrick('whip');
  if (command === 'KeyI') race.startBikeTrick('tabletop');
  if (command === 'KeyO') race.startBikeTrick('noFooter');
  if (command === 'KeyF' && race.isFlyingRider && !race.spectating) ui.onAction('skyboard-roll');
  if (command === 'KeyF' && race.spectating) ui.onAction('free-camera');
  if (race.isMountain && climbKeys[command]) ui.onAction(climbKeys[command]);
  if (command === 'KeyL' && race.isMountain) ui.onAction('low-range');
  if (command === 'KeyC' && (race.phase === 'racing' || race.phase === 'countdown' || race.spectating)) ui.onAction('camera');
  if (command === 'KeyQ' && race.isBoard && race.phase === 'racing') ui.onAction('switch-stance');
  if (command === 'KeyR' && race.phase === 'racing' && !race.spectating) { race.recover(); timeline.reset(); view?.reset(true); dirty = true; }
};

input.onResetView = () => {
  if (ui.dialog.open || !view?.contextAvailable) return false;
  if (race.spectating && view.freeCamera.active) {
    const pending = cameraInput.cancelLook();
    if (!view.freeCamera.restoreView(track) && !pending) return false;
  } else {
    if (!race.resetCameraView()) return false;
    input.endOrbitDrag();
  }
  view.beginCameraReturn();
  dirty = true;
  return true;
};

function onHidden() {
  input.clear(); cameraInput.setEnabled(false);
  if (race.phase === 'racing' || race.phase === 'countdown') pause();
  audio.silence();
}
function stopFrames() {
  cancelAnimationFrame(animationFrame);
  animationFrame = 0;
}
function resumeFrames() {
  lastFrame = performance.now();
  dirty = true;
  if (view && !document.hidden && !animationFrame) animationFrame = requestAnimationFrame(frame);
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { onHidden(); recording.setPaused(true); stopFrames(); }
  else { recording.setPaused(race.phase === 'paused'); resumeFrames(); }
});
window.addEventListener('blur', onHidden);
window.addEventListener('resize', () => { view?.resize(); dirty = true; });
window.addEventListener('pagehide', () => { recording.dispose(); ui.clearRecording(); audio.silence(); stopFrames(); });
window.addEventListener('pageshow', event => {
  if (event.persisted) resumeFrames();
});

function recordResult(newRecord: boolean) {
  recording.stop();
  if (race.spectating) { ui.toast('观赛结束，所有选手已完赛'); return; }
  ui.openDialog('results', race, newRecord);
}

function frame(now: number) {
  animationFrame = 0;
  if (document.hidden) return;
  animationFrame = requestAnimationFrame(frame);
  const dt = Math.min(0.1, Math.max(0, (now - (lastFrame || now)) / 1000));
  lastFrame = now;
  if (view?.showroom) {
    if (view.contextAvailable) view.showroom.paint(view.renderer, now, dirty);
    dirty = false;
    return;
  }
  const freeCamera = Boolean(race.spectating && view?.freeCamera.active && view.contextAvailable && !ui.dialog.open);
  cameraInput.setEnabled(freeCamera);
  if (freeCamera && view?.freeCamera.update(dt, cameraInput.read(), track)) dirty = true;
  input.enabled = !race.spectating && (race.phase === 'racing' || race.phase === 'countdown');
  input.flightMode = race.isFlying || race.isMixedJet;
  input.longboardMode = race.isBoard;
  input.mtbMode = race.isMTB;
  const active = race.phase === 'racing' || race.phase === 'countdown'
    || (race.phase === 'finished' && race.finishCoastRemaining > 0) || Boolean(view?.animating);
  if (!active && !dirty) return;
  const controls = input.read();
  if (active) {
    const previous = race.phase;
    timeline.advance(dt, controls);
    if (previous !== 'finished' && (race.phase as string) === 'finished') {
      input.clear(); audio.silence();
      // Save immediately, even if the player restarts before the result dialog opens.
      const newRecord = race.crashed || race.spectating ? false : race.eventId === 'race' ? ghostRecords.save(race) : saveEventRecord(race);
      const finishGeneration = generation;
      // Mixed aircraft normally skip the runout, except during the stadium finale.
      if (race.isMixedJet && nightFinishTime(race, settings.night) !== undefined) race.finishCoastRemaining = FINISH_COAST_SECONDS;
      const showFinish = race.eventId === 'race' || race.finishCoastRemaining > 0;
      window.setTimeout(() => {
        if (generation === finishGeneration && race.phase === 'finished') recordResult(newRecord);
      }, race.crashed ? 1200 : showFinish ? 3000 : 700);
      dirty = true;
    }
    // Downhill already shows its keys in the footer. Leave the first turn note unobstructed.
    if (!race.spectating && !race.isAircraft && !race.isLongboard && !race.isMTB && previous === 'countdown' && (race.phase as string) === 'racing') ui.toast(race.autoThrottle ? '出发！自动油门已开启，专注转向与刹车。' : '出发！按 W / ↑ 踩下油门。');
  }
  const interval = settings.quality === 'low' ? 1000 / 30 : 1000 / 60;
  if (paintClock.ready(now, interval, dirty)) {
    const sideView = race.vehicleMode === 'car' && !race.isMixedJet && race.phase === 'racing' && !race.spectating ? input.sideView : 0;
    view?.render(race, controls, Math.min(0.1, (now - (lastPaint || now)) / 1000), timeline.pose, sideView);
    if (view?.modelLoadFailed) {
      recording.stop();
      race.pause(); audio.silence();
      ui.error('请重新加载页面，或检查车辆模型文件是否完整。', '车辆模型加载失败');
    }
    ui.update(race, view?.freeCamera.active ? view.freeCamera.height(track, view.camera.position) : null, view?.flightCue, sideView);
    if (!race.spectating || !race.isFlying) audio.update(race, timeline.pose.elapsed, view?.camera, view?.reducedMotion, view?.gloveScrape, view?.ambience);
    lastPaint = now; dirty = false;
  }
}

// Let the lightweight loading UI paint before preparing the geometry.
requestAnimationFrame(() => {
  window.setTimeout(async () => {
    const currentGeneration = generation;
    try {
      const { RallyRenderer } = await import('./render/renderer');
      view = new RallyRenderer(ui.canvas, track, available => {
        if (!available) {
          recording.stop();
          if (view?.showroom) { returnToGarage = false; closeDialog(); }
          onHidden(); ui.error('图形上下文已中断，比赛已暂停。恢复后可继续，也可以重新加载。', '图形引擎正在恢复');
        } else { ui.clearError(); dirty = true; }
      }, race.vehicle);
      if (generation === currentGeneration) ui.ready();
      resumeFrames();
    } catch (error) {
      console.error('Rally renderer could not initialize:', error);
      ui.error('当前浏览器无法初始化 WebGL 2。请开启浏览器硬件加速，或换用支持 WebGL 2 的浏览器后重试。');
    }
  }, 30);
});

if (import.meta.hot) import.meta.hot.dispose(() => { cancelAnimationFrame(animationFrame); recording.dispose(); ui.clearRecording(); audio.silence(); cameraInput.dispose(); disposeOrbit(); view?.dispose(); });
