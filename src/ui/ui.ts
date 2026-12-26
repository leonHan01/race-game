import { bindShell, localizePanel, t } from '../i18n';
import { bindRimPicker, rimPicker } from './rim-picker';
import { CRUISE_KMH, lightLabels } from '../simulation/driving-feedback';
import { bindSprayPicker, sprayPicker } from './spray-picker';
import { CITIES, HIKARI_PASS } from '../content/city-maps';
import { motorAcceleration } from '../simulation/powertrain';
import { motorSpecs } from './motor-specs';
import { fittedTeamWrap } from '../content/team-wraps';
import { climbGates, climbTrails } from '../simulation/climb-trails';
import { steeringNames } from '../simulation/crawling';
import { landscapeFor, landscapeNames, parseLandscape, supportsLandscape } from '../content/landscapes';
import { showroomEntry, showroomPage } from './showroom-ui';
import { getAirframe } from '../content/airframes';
import { bindFreeMaps, bindFreeGarage, freeDistance, freeHeading } from './free-ui';
import type { FlightCue } from '../render/flight-view';
import { isPantsColor, pantsColors } from '../content/rider-kits';
import { outfitPicker } from './longboard-catalog';
import { isHelmet } from '../content/helmets';
import { changeDriverHelmet, driverHelmetPicker } from './driver-helmet-picker';
import { helmetPicker, refreshHelmetPaint } from './helmet-picker';
import { mountainBikeDialog } from './mountain-bike-ui';
import type { BikeTrick } from '../simulation/mountain-bike';
import { comicAction, comicLettering, configureLongboardUI, downhillStylePicker, updateLongboardHUD, longboardDialog, longboardDriveState } from './longboard-ui';
import { configureFlightUI, updateFlightHUD, flightDialog } from './flight-ui';
import { configureCompetitionUI, updateCompetitionHUD, competitionDialog, competitionCourses } from './competition-ui';
import { spectatorFocus, spectatorStandings } from '../simulation/spectator';
import type { RecordingState } from '../recording';
import type { Race } from '../simulation/race';
import { NITRO_SPEED_BONUS_KMH } from '../simulation/nitro';
import { clamp, Track, type TrackPoint } from '../simulation/track';
import { bestEventRecord } from '../event-records';
import { bestTime, isDownhillStyle, isFollowCamera, isMiniCamera, miniCameras, isRiderOutfit, LIVERIES, followCameras, riderMode, saveSettings, settings, supportsDownhillStyle, weatherLabel, type ToggleSetting } from '../settings';
import { DIFFICULTIES, difficultyProfile, parseDifficulty, ROAD_AI, parseAIDifficulty, type AIDifficulty, type Difficulty } from '../content/difficulties';
import { STAGES, stageDrop } from '../content/stages';
import { ENDURANCE_STAGES } from '../content/endurance-stages';
import { ADVENTURE_STAGES } from '../content/adventure-stages';
import { FESTIVAL_STAGES } from '../content/festival-stages';
import { DEFAULT_CAR, VEHICLES, getVehicle, roadMargin, roadSpec, type VehicleMode } from '../content/vehicles';
import { aircraftThumbnail } from './aircraft-thumbnail';
import { vehicleThumbnail } from './vehicle-thumbnail';
import { stagePreview } from './stage-preview';
import { RACE_MODES, type RaceMode } from '../content/modes';
import { GHOST_COLORS, MAX_GHOSTS } from '../content/ghosts';
import type { GhostRun } from '../simulation/ghost';

const icons = {
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  sound: '<path d="m11 5-6 4H2v6h3l6 4V5Zm4 3a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  mute: '<path d="m11 5-6 4H2v6h3l6 4V5Zm5 4 6 6m0-6-6 6"/>',
  settings: '<path d="M4 7h16M4 17h16M8 4v6m8 4v6"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  camera: '<path d="M3 7h4l2-3h6l2 3h4v13H3Z"/><circle cx="12" cy="13" r="4"/>',
  flag: '<path d="M5 21V3m0 1c5-4 9 4 14 0v10c-5 4-9-4-14 0"/>',
  mountain: '<path d="m2 19 7-13 4 7 3-5 6 11H2Zm5-9 2 2 2-2"/>',
  reset: '<path d="M4 5v6h6m-6-1a8 8 0 1 1 1 8"/>',
};
export const icon = (name: keyof typeof icons) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
export const formatTime = (seconds: number | null) => {
  if (seconds === null || !Number.isFinite(seconds)) return '—:——.——';
  const centiseconds = Math.floor(Math.max(0, seconds) * 100);
  return `${Math.floor(centiseconds / 6000).toString().padStart(2, '0')}:${Math.floor(centiseconds / 100) % 60 < 10 ? '0' : ''}${Math.floor(centiseconds / 100) % 60}.${(centiseconds % 100).toString().padStart(2, '0')}`;
};

export const ghostLegend = (runs: readonly GhostRun[], elapsed: number) => runs.map((run, i) => {
  const rank = settings.language === 'en' ? `Ghost #${i + 1}` : `历史第 ${i + 1} 名`;
  const label = `${rank} · ${formatTime(run.totalTime)}${elapsed > run.duration ? ' · ' + t('已完赛') : ''}`;
  return `<span style="color:${GHOST_COLORS[i]}" class="${elapsed > run.duration ? 'is-finished' : ''}" title="${label}" aria-label="${label}"><i aria-hidden="true"></i>${i + 1}</span>`;
}).join('');


export function vehicleModePicker(mode: VehicleMode, disabled = false) {
  return `<div class="vehicle-mode-picker" role="group" aria-label="驾驶模式">${([
    ['car', DEFAULT_CAR, '汽车模式'], ['motorcycle', 'apex', '摩托车模式'],
  ] as const).map(([value, id, label]) => `<button data-vehicle-mode="${value}" data-vehicle="${id}" aria-pressed="${mode === value}" ${disabled ? 'disabled' : ''}>${vehicleThumbnail(getVehicle(id))}${label}</button>`).join('')}</div>`;
}

export function liveryPicker(race: Race) {
  const wrap = !race.isAircraft && fittedTeamWrap(race.vehicle.id);
  const stock = race.vehicle.suspension ?? roadSpec(race.vehicle);
  const original = race.isAircraft ? getAirframe(race.vehicleId).finish || LIVERIES[0]
    : stock ? { name: '原厂涂装', color: '#' + stock.color } : LIVERIES[0];
  const paints = [original, ...LIVERIES.slice(1)];
  const selected = wrap && settings.teamWrap && settings.livery === 0 ? 'team' : String(settings.livery);
  const swatch = (id: string, paint: { name: string; color: string }) =>
    `<button data-livery="${id}" style="--swatch:${paint.color}" aria-label="${paint.name}" title="${paint.name}" aria-pressed="${id === selected}"></button>`;
  return `<div class="livery-picker" role="group" aria-label="选择涂装">涂装
    ${wrap ? swatch('team', wrap) : ''}${paints.map((paint, i) => swatch(String(i), paint)).join('')}
    <span id="livery-name">${wrap && selected === 'team' ? wrap.name : paints[settings.livery].name}</span></div>`;
}

function difficultyDescription(difficulty: Difficulty, mtb: boolean, roadAI: boolean) {
  if (roadAI) return { easy: '抓地更稳，操控更轻松', medium: '均衡抓地，适合日常竞速', hard: '抓地减弱，入弯需要更精准' }[difficulty];
  if (mtb) return { easy: '抓地更稳，对手入弯更慢', medium: '均衡抓地，对手会借道超车', hard: '抓地减弱，对手跟车更紧、过弯更快' }[difficulty];
  return difficultyProfile(difficulty).description;
}
export function difficultySetting(difficulty: Difficulty, mtb = false, roadAI = false) {
  return `<div class="setting-row"><div><strong>游戏难度</strong><small id="difficulty-description">${difficultyDescription(difficulty, mtb, roadAI)} · 下次发车生效</small></div><select id="difficulty-setting" aria-label="游戏难度" aria-describedby="difficulty-description">${DIFFICULTIES.map(profile => `<option value="${profile.id}" ${difficulty === profile.id ? 'selected' : ''}>${profile.name}</option>`).join('')}</select></div>`;
}

function aiDescription(ai: AIDifficulty, game: Difficulty) {
  const profile = ROAD_AI[ai === 'auto' ? game : ai];
  return `${ai === 'auto' ? profile.name + ' · ' : ''}${profile.description} · 下次发车生效`;
}

export function aiDifficultySetting(ai: AIDifficulty, game: Difficulty) {
  return `<div class="setting-row"><div><strong>AI 难度</strong><small id="ai-description">${aiDescription(ai, game)}</small></div>
    <select id="ai-setting" aria-label="AI 难度" aria-describedby="ai-description">
      <option value="auto" ${ai === 'auto' ? 'selected' : ''}>跟随游戏</option>
      ${Object.values(ROAD_AI).map(({ id, name }) => `<option value="${id}" ${ai === id ? 'selected' : ''}>${name}</option>`).join('')}
    </select></div>`;
}

const bikeTrickNames: Record<BikeTrick, string> = {
  frontFlip: '前空翻', backFlip: '后空翻', whip: '空中甩尾', tabletop: '侧压车身', noFooter: '双脚离踏',
  spinLeft: '左旋 360°', spinRight: '右旋 360°',
};

function setAttributeIfChanged(element: Element, name: string, value: string) {
  if (element.getAttribute(name) !== value) element.setAttribute(name, value);
}

export class UI {
  readonly canvas: HTMLCanvasElement;
  readonly dialog: HTMLDialogElement;
  onAction: (action: string, mode?: RaceMode) => void = () => {};
  onSetting: (key: ToggleSetting | 'language' | 'miniCamera' | 'vehicleCamera' | 'longboardCamera' | 'landscape' | 'downhillStyle' | 'riderOutfit' | 'riderPantsLength' | 'riderPantsColor' | 'helmet' | 'quality' | 'difficulty' | 'livery') => void = () => {};
  onSelect: (kind: 'stage' | 'vehicle', id: string, mode?: RaceMode, cityStart?: number) => void = () => {};
  private routePath = '';
  private mapBounds = { minX: 0, maxZ: 0, width: 1, depth: 1 };
  private mapMarkers = new Map<string, { dot: SVGCircleElement; line: SVGLineElement; x: number; y: number; placedY: number }>();
  private readonly markerPositions: number[] = [];
  private readonly markerPoint = { x: 0, y: 0 };
  private readonly refreshShell: () => void;
  private recording: [RecordingState, number, string?] = ['idle', 0];
  private phase = '';
  private stageFilter: 'all' | 'grandstands' | 'velocity' | 'outdoor' | 'indoor' | 'jumps' | 'endurance' | 'circuit' | 'adventure' = 'all';
  private lastSplit = 0;
  private lastPenalty = 0;
  private lastMissedFlightGates = 0;
  private nextLeaderboardUpdate = 0;
  private leaderboardHTML = '';
  private spectatorHTML = '';
  private spectatorReplayCount = 0;
  private readonly rpmBars: NodeListOf<HTMLElement>;
  private litBars = 0;
  private ghostHTML = '';
  private readonly ghostTimes: number[] = [];
  private finishedGhosts = 0;
  private toastTimer?: ReturnType<typeof setTimeout>;
  private cache = new Map<string, HTMLElement>();

  constructor(public track: Track) {
    this.buildMap();
    document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
      <canvas id="world" aria-label="松岭山道 3D 拉力赛场景"></canvas>
      <div id="sprint-overlay" class="sprint-overlay" aria-hidden="true" data-active="false">${Array.from({ length: 20 }, (_, i) => `<i style="--angle:${i * 18 + 5}deg;--delay:${-i * 0.071}s;--duration:${0.42 + i % 4 * 0.06}s"></i>`).join('')}</div>
      <div class="scene-vignette" aria-hidden="true"></div>
      <div id="menu-shade" class="menu-shade" aria-hidden="true"></div>
      <header class="topbar">
        <button id="home-button" class="brand" data-action="home" aria-label="尘途拉力，返回主菜单" disabled><span class="brand-mark"><i></i><i></i></span><span>DUSTLINE<small>尘途 · 拉力竞速</small></span></button>
        <div class="top-actions">${showroomEntry}<button class="icon-button" id="menu-guide" data-action="controls" aria-label="操作指南" title="操作指南">?</button>
          <button class="icon-button free-switch" id="free-garage" data-action="garage" aria-label="切换载具" aria-keyshortcuts="B" aria-haspopup="dialog" title="切换载具 (B)">换车<kbd>B</kbd></button>
          <button class="icon-button free-switch" id="free-map" data-action="stage" aria-label="切换地图" aria-keyshortcuts="M" aria-haspopup="dialog" title="切换地图 (M)">换图<kbd>M</kbd></button>
          <button class="icon-button" id="record-toggle" data-action="record" aria-label="开始录屏" aria-keyshortcuts="V" aria-pressed="false" title="开始录屏 (V)"><i aria-hidden="true"></i><span id="record-label">录屏</span></button>
          <button class="icon-button" id="sound-toggle" data-action="sound" aria-label="关闭声音">${icon('sound')}</button><button class="icon-button" data-action="settings" aria-label="游戏设置" title="游戏设置">${icon('settings')}</button><button class="icon-button hidden" id="pause-button" data-action="pause" aria-label="暂停比赛">${icon('pause')}</button></div>
      </header>
      <main id="menu" class="menu">
        <div class="hero">
          <h1>DUST &amp; <span>GLORY.</span></h1>
          <button id="start-button" class="primary-button" data-action="start" aria-keyshortcuts="Enter">
            <span id="start-label">开始赛段</span><kbd aria-hidden="true">Enter</kbd>${icon('arrow')}
          </button>
        </div>
        <div class="menu-choices">
          <button data-action="events" aria-haspopup="dialog" aria-keyshortcuts="E" aria-labelledby="event-action-label selected-event" aria-describedby="mode-description">
            <kbd aria-hidden="true">E</kbd>
            <span class="choice-text"><span class="choice-label" id="event-action-label">选择玩法</span><strong id="selected-event"></strong></span>
            <span id="mode-description" hidden></span>
          </button>
          <button data-action="stage" aria-haspopup="dialog" aria-keyshortcuts="M" aria-labelledby="stage-action-label stage-name" aria-describedby="stage-length stage-summary">
            <kbd aria-hidden="true">M</kbd>
            <span class="choice-text">
              <span class="choice-label"><span id="stage-action-label"></span><span id="stage-length"></span></span>
              <strong id="stage-name"></strong>
            </span>
            <span class="stage-map" aria-hidden="true">${this.mapSVG('preview-map')}</span>
            <span id="stage-summary" hidden></span>
          </button>
          <button data-action="garage" aria-haspopup="dialog" aria-keyshortcuts="B" aria-labelledby="vehicle-selection-label car-name" aria-describedby="car-spec">
            <kbd aria-hidden="true">B</kbd>
            <span class="choice-text"><span class="choice-label" id="vehicle-selection-label"></span><strong id="car-name"></strong></span>
            <span id="selected-vehicle-image"></span>
            <span id="car-spec" hidden></span>
          </button>
        </div>
        ${downhillStylePicker()}
        <button class="menu-watch" data-action="spectate-ai"><span aria-hidden="true">▶</span>观看 AI 比赛</button>
      </main>
      <details id="spectator-panel" class="spectator-panel hidden" open>
        <summary><span class="eyebrow" id="spectator-title"></span><strong id="spectator-focus"></strong></summary>
        <p id="spectator-status"></p><ol id="spectator-order"></ol>
        <div><button id="free-camera-toggle" class="secondary-button" data-action="free-camera" aria-pressed="false">自由镜头 · F</button><button id="spectator-camera" class="secondary-button" data-action="camera">切换跟拍 · C</button><button class="secondary-button" data-action="restart">重新观赛</button><button class="text-button" data-action="home">退出观赛</button></div>
        <div id="free-camera-controls" class="free-camera-controls hidden" aria-label="自由镜头控制">
          <p>W / S 前进后退 · A / D 左右平移<br>E 升高 / Q 降低 · Shift 加速<br>左键或中键拖动、方向键转向 · 滚轮缩放<br>回车恢复朝向和距离</p>
          <output id="free-camera-height" aria-label="镜头离地高度"></output>
          <div class="camera-move-buttons">
            <button data-camera-key="KeyW" aria-label="镜头前进">前进 W</button><button data-camera-key="KeyS" aria-label="镜头后退">后退 S</button>
            <button data-camera-key="KeyA" aria-label="镜头左移">左移 A</button><button data-camera-key="KeyD" aria-label="镜头右移">右移 D</button>
            <button data-camera-key="KeyE" aria-label="升高镜头">升高 E</button><button data-camera-key="KeyQ" aria-label="降低镜头">降低 Q</button>
          </div>
        </div>
      </details>
      <section id="hud" class="hud hidden" aria-label="比赛仪表">
        <div id="comic-impact" aria-hidden="true">
          ${comicLettering()}
        </div>
        <div class="stage-clock"><span id="hud-stage" class="eyebrow"></span><div id="race-time">00:00.00</div><p>个人最佳 <strong id="best-time">—:——.——</strong></p><div class="ghost-info"><span id="ghost-status">本场轨迹记录中</span><span id="ghost-legend" class="ghost-legend" aria-label="历史前五名影子颜色"></span></div></div>
        <aside class="crawl-panel" aria-label="攀爬控制">
          <button data-action="climb-trail"><span id="climb-label">攀爬场地</span><kbd>G</kbd></button>
          <div class="crawl-gates">${climbGates.map((_,i) => `<i id="climb-gate-${i}"></i>`).join('')}</div>
          <div class="crawl-actions">
            <button id="front-lock" data-action="front-lock">前锁 <kbd>Z</kbd></button>
            <button id="rear-lock" data-action="rear-lock">后锁 <kbd>X</kbd></button>
            <button id="steer-mode" data-action="steer-mode"><span id="rack-label"></span> <kbd>T</kbd></button>
            <button id="winch" data-action="winch"><span id="hook-label">绞盘</span> <kbd>H</kbd></button>
          </div>
          <span class="travel-title">悬挂行程 · mm</span>
          <div class="travel-gauges" aria-label="各轮悬挂行程，毫米">
            ${[0,1,4,5,2,3].map(i => `<div id="wheel-${i}"><i><b id="stroke-${i}"></b></i><span id="travel-${i}"></span></div>`).join('')}
          </div>
        </aside>
        <div id="event-hud" class="event-hud hidden" aria-label="混合竞速进度"><strong id="event-title"></strong><p id="event-detail"></p></div>
        <aside class="race-order" aria-label="实时竞速名次"><span class="eyebrow">当前名次</span><div><strong id="race-rank">6</strong><span> / 6</span></div><ol id="race-leaderboard"></ol></aside>
        <div class="stage-progress"><div><span>赛段进度</span><strong id="progress-label">0%</strong></div><div class="progress-track"><i id="progress-fill"></i>${[1,2,3,4].map(i => `<span style="left:${i * 20}%"></span>`).join('')}</div></div>
        <svg id="flight-cue" aria-hidden="true" class="hidden" viewBox="0 0 44 26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
          <circle cx="22" cy="14" r="5"/><path d="M4 14h13m10 0h13M22 3v6"/><path class="cue-lock" d="M15 21l-3-3m17 3 3-3"/>
        </svg>
        <div id="pace-note" class="pace-note hidden"><div class="pace-symbol" id="pace-arrow">↱</div><div><strong id="pace-grade">4</strong><span id="pace-direction">右弯</span></div><span class="pace-distance" id="pace-distance">100 M</span><small id="flight-result" role="status"></small></div>
        <div class="race-map"><span class="eyebrow"><span id="map-stage-name">PINE RIDGE</span><span id="sector-label">01 / 05</span></span>${this.mapSVG('race-map')}<div class="condition"><span>车辆状态</span><div><i id="condition-fill"></i></div><strong id="condition-label">100%</strong></div></div>
        <div class="speedometer">
          <div id="motor-feedback" class="motor-feedback hidden">
            <div class="axle-use" title="前后轮抓地力使用率，红色表示接近极限">
              <span>前<i><b id="front-use"></b></i><output id="front-pct"></output></span>
              <span>后<i><b id="rear-use"></b></i><output id="rear-pct"></output></span>
            </div>
            <button id="lamp-mode" data-action="lights" title="N 切换近光灯">近光 · 自动</button>
            <button id="city-cruise" class="hidden" data-control="Digit1" title="按住 1 巡航，手动转向">巡航 1</button>
          </div>
          <div class="rpm-bars">${Array.from({length: 18}, (_, i) => `<i data-rpm="${i}"></i>`).join('')}</div><div class="speed-row"><div class="gear"><small>挡位</small><strong id="gear">N</strong></div><strong id="speed">000</strong><span>KM/H</span></div><div class="speed-footer"><span id="drive-state">AWD · GRAVEL</span><button data-action="camera" aria-label="切换视角">${icon('camera')}<span id="camera-label">跟随视角</span><kbd id="camera-key">C</kbd></button></div>
          <button id="low-range" data-action="low-range" aria-pressed="false">低速挡 · 9 km/h <kbd>L</kbd></button>
          <div class="speed-actions">
            <button id="nitro-button" class="nitro-button" data-control="Nitro" data-state="empty" aria-label="氮气加速，按住按钮或 Shift" aria-describedby="nitro-status nitro-amount" aria-pressed="false" disabled>
              <span class="nitro-heading"><strong>氮气加速 <kbd>SHIFT</kbd></strong><span id="nitro-amount">0%</span></span>
              <span class="nitro-track" aria-hidden="true"><i id="nitro-fill"></i></span>
              <span id="nitro-status" class="nitro-status">转向漂移积攒氮气</span>
            </button>
            <button id="bike-jump" data-control="BikeJump" aria-keyshortcuts="J" aria-label="跳跃，快捷键 J" disabled><kbd>J</kbd>跳跃</button>
          </div>
          <div id="bike-tricks" role="group" aria-label="空中特技">
            <fieldset id="bike-rotations" aria-label="一键空翻和转体" disabled>
              <button data-control="BikeFrontFlip" aria-keyshortcuts="K"><kbd>K</kbd>前空翻</button>
              <button data-control="BikeBackFlip" aria-keyshortcuts="L"><kbd>L</kbd>后空翻</button>
              <button data-control="BikeSpinLeft" aria-keyshortcuts="G" aria-label="向左旋转 360 度"><kbd>G</kbd>左旋</button>
              <button data-control="BikeSpinRight" aria-keyshortcuts="H" aria-label="向右旋转 360 度"><kbd>H</kbd>右旋</button>
            </fieldset>
            <fieldset id="bike-poses" aria-label="腾空动作" disabled>
              <button data-control="BikeWhip" aria-keyshortcuts="U"><kbd>U</kbd>甩尾</button>
              <button data-control="BikeTabletop" aria-keyshortcuts="I"><kbd>I</kbd>侧压</button>
              <button data-control="BikeNoFooter" aria-keyshortcuts="O"><kbd>O</kbd>离踏</button>
            </fieldset>
          </div>
          <div class="flight-actions" aria-label="飞行高度控制"><button data-control="Ascend" aria-label="按住上升，快捷键空格">↑ 上升 · SPACE</button><button data-control="Descend" aria-label="按住下降，快捷键 Q">↓ 下降 · Q</button><button data-action="skyboard-roll" aria-label="翻滚一周，快捷键 F">翻滚 · F</button></div>
          <div class="longboard-actions" aria-label="长板技巧">
            <div class="longboard-action-row">
              <button id="tuck-button" data-control="Tuck" aria-label="按住收身降低风阻，使用 Shift 时同时喷射氮气" aria-pressed="false"><kbd>Shift</kbd> 收身</button>
              <button id="standup-button" data-control="Standup" aria-label="按住站立式刹滑，快捷键 X" aria-pressed="false"><kbd>X</kbd> 站立刹滑</button>
              <button id="switch-button" data-action="switch-stance" aria-label="180 度滑转切换站姿，快捷键 Q" title="按 Q 切换站姿，11 km/h 以上可用"><kbd>Q</kbd> 180°<span> Switch</span></button>
            </div>
            <div class="longboard-stance-row"><strong id="longboard-stance">REGULAR</strong><span id="longboard-action">左脚在前</span></div>
          </div>
        </div>
        <div class="driving-hint" id="driving-hint"><kbd>W</kbd> 油门 <kbd>S</kbd> 刹车 / 倒车 <kbd>A</kbd><kbd>D</kbd> 转向 <kbd>SPACE</kbd> <span data-brake-hint>漂移蓄能</span> <kbd>SHIFT</kbd> 氮气</div>
        <div class="touch-controls"><div><button data-control="ArrowLeft" aria-label="左转">←</button><button data-control="ArrowRight" aria-label="右转">→</button></div><div><button data-control="Space" class="touch-handbrake" aria-label="手刹">手刹</button><button data-control="ArrowDown" aria-label="刹车或倒车">刹车 / 倒车</button><button data-control="ArrowUp" class="touch-throttle" aria-label="油门">油门</button></div></div>
      </section>
      <div id="countdown" class="countdown hidden" role="status"><span>READY TO GET DIRTY?</span><strong id="countdown-number">3</strong><p>六车同场 · 倒计时结束一起发车。</p></div>
      <div id="toast" class="toast hidden" role="status"></div>
      <dialog id="dialog"><button class="dialog-close icon-button" data-action="close" aria-label="关闭弹窗">${icon('close')}</button><div id="dialog-content"></div>
        <div class="record-tools">
          <span id="record-status" role="status"></span>
          <button id="record-stop" class="secondary-button hidden" data-action="record">停止并保存</button>
          <a id="record-download" class="hidden" download>下载最近录屏</a>
        </div>
      </dialog>
      <div id="loading" class="loading"><span class="brand-mark"><i></i><i></i></span><strong>准备进入山野</strong><span>正在铺设砂石赛道…</span><div class="loading-bar"></div></div>
      <div id="error" class="error-screen hidden" role="alert"><span class="eyebrow">ENGINE INTERRUPTED</span><h2 id="error-title">图形引擎暂不可用</h2><p id="error-message"></p><button class="primary-button" data-action="reload">重新加载 ${icon('reset')}</button></div>
    `;
    this.refreshShell = bindShell(document.getElementById('app')!);
    this.refreshShell();
    this.canvas = document.querySelector('#world')!; this.dialog = document.querySelector('#dialog')!;
    this.rpmBars = document.querySelectorAll<HTMLElement>('[data-rpm]');
    document.querySelectorAll<HTMLElement>('[id]').forEach(element => this.cache.set(element.id, element));
    document.addEventListener('click', event => {
      const target = event.target instanceof Element ? event.target : null;
      const button = target?.closest<HTMLElement>('[data-action]');
      if (button?.closest('[data-page="events"]') && button.getAttribute('aria-pressed') === 'true') {
        this.closeDialog('start');
        return;
      }
      if (button) this.onAction(button.dataset.action!, button.dataset.mode as RaceMode | undefined);
      const stage = target?.closest<HTMLButtonElement>('[data-stage]');
      const vehicle = target?.closest<HTMLButtonElement>('[data-vehicle]');
      if (stage && !stage.disabled) this.onSelect('stage', stage.dataset.stage!);
      if (vehicle && !vehicle.disabled && !(vehicle.dataset.vehicleMode && vehicle.getAttribute('aria-pressed') === 'true')) {
        this.onSelect('vehicle', vehicle.dataset.vehicle!, vehicle.dataset.mode as RaceMode | undefined);
      }
      const style = target?.closest<HTMLButtonElement>('[data-style-choice]')?.dataset.styleChoice;
      if (isDownhillStyle(style) && style !== settings.downhillStyle) {
        settings.downhillStyle = style;
        document.body.dataset.downhillStyle = style;
        document.querySelectorAll<HTMLButtonElement>('[data-style-choice]').forEach(item =>
          item.setAttribute('aria-pressed', String(item.dataset.styleChoice === style)));
        saveSettings();
        this.onSetting('downhillStyle');
      }
      const outfit = target?.closest<HTMLElement>('[data-outfit]')?.dataset.outfit;
      if (isRiderOutfit(outfit) && outfit !== settings.riderOutfit) {
        settings.riderOutfit = outfit;
        refreshHelmetPaint(this.dialog);
        saveSettings();
        this.dialog.querySelectorAll<HTMLElement>('[data-outfit]').forEach(item =>
          item.setAttribute('aria-pressed', String(item.dataset.outfit === outfit)));
        this.onSetting('riderOutfit');
      }
      const swatch = target?.closest<HTMLElement>('[data-livery]');
      if (swatch) {
        const choice = swatch.dataset.livery;
        if (this.dialog.querySelector('[data-livery="team"]')) settings.teamWrap = choice === 'team';
        settings.livery = choice === 'team' ? 0 : Number(choice);
        saveSettings();
        refreshHelmetPaint(this.dialog);
        this.dialog.querySelectorAll<HTMLElement>('[data-livery]').forEach(item => item.setAttribute('aria-pressed', String(item === swatch)));
        this.set('livery-name', swatch.getAttribute('aria-label') ?? LIVERIES[settings.livery].name); this.onSetting('livery');
      }
    });
    this.dialog.addEventListener('cancel', event => { event.preventDefault(); this.onAction('close'); });
    this.dialog.addEventListener('click', event => { if (event.target === this.dialog) { const r = this.dialog.getBoundingClientRect(); if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) this.onAction('close'); } });
    this.updateSound();
  }

  private buildMap() {
    const p = this.track.points;
    let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
    for (const point of p) {
      minX = Math.min(minX, point.x); maxX = Math.max(maxX, point.x);
      minZ = Math.min(minZ, point.z); maxZ = Math.max(maxZ, point.z);
    }
    this.mapBounds = { minX, maxZ, width: Math.max(1, maxX - minX), depth: Math.max(1, maxZ - minZ) };
    const path: string[] = [];
    for (let i = 0; i < p.length; i++) {
      if (i % 6 && i !== p.length - 1) continue;
      const { x, y } = this.mapPosition(p[i], this.markerPoint);
      path.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
    }
    this.routePath = path.join(' ') + (this.track.closed ? ' Z' : '');
  }
  private mapPosition(point: Pick<TrackPoint, 'x' | 'z'>, out = { x: 0, y: 0 }) {
    const { minX, maxZ, width, depth } = this.mapBounds;
    out.x = 16 + (maxZ - point.z) / depth * 288;
    out.y = 17 + (point.x - minX) / width * 70;
    return out;
  }

  private updateMap(race: Race) {
    const cars = race.opponents.cars, placed = this.markerPositions;
    let count = 1, used = 0;
    for (const car of cars) if (car.active) count++;
    for (let index = -1; index < cars.length; index++) {
      const car = index < 0 ? null : cars[index];
      if (car && !car.active) continue;
      const id = car?.id ?? 'player';
      let marker = this.mapMarkers.get(id);
      if (!marker) {
        const layer = this.get('race-map').querySelector('[data-map-markers]')!;
        const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        const title = document.createElementNS('http://www.w3.org/2000/svg', 'title');
        const player = !car, color = car?.color ?? '#f1d175', name = t(car?.name ?? '你');
        dot.id = player ? 'map-dot' : `map-${id}`;
        dot.setAttribute('r', player ? '5' : '4');
        dot.setAttribute('fill', color);
        dot.setAttribute('stroke', player ? '#faf6df' : '#262b24');
        dot.setAttribute('stroke-width', '1.5');
        dot.setAttribute('aria-label', name);
        title.textContent = name; dot.append(title);
        line.setAttribute('stroke', color); line.setAttribute('stroke-width', '1');
        line.setAttribute('opacity', '0.7');
        layer.prepend(line); layer.append(dot);
        marker = { dot, line, x: NaN, y: NaN, placedY: NaN }; this.mapMarkers.set(id, marker);
      }
      const point = this.mapPosition(car?.position ?? race.position, this.markerPoint);
      const x = clamp(point.x, 8, 312), y = clamp(point.y, 8, 100);
      let markerY = y;
      // Keep a packed starting grid or finish group readable, with lines to the real positions.
      for (let attempt = 0; attempt <= count * 2; attempt++) {
        const candidate = y + Math.ceil(attempt / 2) * 10 * (attempt % 2 ? -1 : 1);
        if (candidate < 8 || candidate > 100) continue;
        let clear = true;
        for (let i = 0; i < used; i += 2) {
          const dx = x - placed[i];
          if (Math.abs(dx) < 10 && Math.hypot(dx, candidate - placed[i + 1]) < 10) { clear = false; break; }
        }
        if (clear) { markerY = candidate; break; }
      }
      placed[used++] = x; placed[used++] = markerY;
      if (marker.x === x && marker.y === y && marker.placedY === markerY) continue;
      marker.x = x; marker.y = y; marker.placedY = markerY;
      const cx = x.toFixed(2), cy = markerY.toFixed(2);
      setAttributeIfChanged(marker.dot, 'cx', cx);
      setAttributeIfChanged(marker.dot, 'cy', cy);
      const display = markerY === y ? 'none' : '';
      if (marker.line.style.display !== display) marker.line.style.display = display;
      if (markerY !== y) {
        setAttributeIfChanged(marker.line, 'x1', cx);
        setAttributeIfChanged(marker.line, 'y1', y.toFixed(2));
        setAttributeIfChanged(marker.line, 'x2', cx);
        setAttributeIfChanged(marker.line, 'y2', cy);
      }
    }
    if (this.mapMarkers.size > count) {
      for (const [id, marker] of this.mapMarkers) if (id !== 'player' && !cars.some(car => car.active && car.id === id)) {
        marker.dot.remove(); marker.line.remove(); this.mapMarkers.delete(id);
      }
    }
  }

  private updateGhostLegend(runs: readonly GhostRun[], elapsed: number) {
    // Retain just the displayed times, never the replay frame arrays.
    let changed = runs.length !== this.ghostTimes.length, finished = 0;
    for (let i = 0; i < runs.length; i++) {
      if (runs[i].duration < elapsed) finished |= 1 << i;
      if (runs[i].totalTime !== this.ghostTimes[i]) changed = true;
      this.ghostTimes[i] = runs[i].totalTime;
    }
    if (!changed && finished === this.finishedGhosts) return;
    this.ghostTimes.length = runs.length;
    this.finishedGhosts = finished;
    const legend = ghostLegend(runs, elapsed);
    if (legend !== this.ghostHTML) { this.get('ghost-legend').innerHTML = legend; this.ghostHTML = legend; }
  }

  private updateChoiceTitle(id: string) {
    const detail = this.get(id);
    detail.parentElement!.title = detail.textContent!;
  }

  updateStageSummary() {
    const stage = this.track.definition;
    const drop = this.track.mountainPass || stage.bikeTrail ? `落差 ${stageDrop(stage)} M` : '';
    const landscape = landscapeFor(stage, settings.landscape);
    const details = [stage.surface, stage.level, drop, landscape && landscapeNames[landscape], weatherLabel(stage)];
    this.set('stage-summary', details.filter(Boolean).join(' · '));
    this.updateChoiceTitle('stage-summary');
  }

  setSelection(race: Race) {
    if (this.track !== race.track) {
      this.track = race.track; this.buildMap();
      for (const id of ['preview-map', 'race-map']) {
        this.get(id).outerHTML = this.mapSVG(id); this.cache.delete(id);
      }
      this.mapMarkers.clear();
      this.cache.delete('map-dot');
    }
    for (const id of ['race-map', 'preview-map']) {
      this.get(id).setAttribute('aria-label', t(this.track.definition.city ? '城市路网，北向上' : this.track.definition.name + '赛段路线'));
    }
    if (!race.track.definition.freeRoam) this.updateMap(race);
    const stage = this.track.definition; const vehicle = race.vehicle;
    document.body.dataset.city = stage.city ?? '';
    this.get('motor-feedback').classList.toggle('hidden', !race.motorized);
    this.get('city-cruise').classList.toggle('hidden', !race.motorized || !stage.city);
    document.body.dataset.vehicleMode = vehicle.mode;
    const rearBrake = vehicle.mode === 'motorcycle' ? '后刹' : '手刹';
    const brakeButton = document.querySelector<HTMLButtonElement>('.touch-handbrake')!;
    brakeButton.textContent = t(rearBrake); brakeButton.setAttribute('aria-label', t(rearBrake));
    const brakeHint = this.get('driving-hint').querySelector('[data-brake-hint]');
    if (brakeHint) brakeHint.textContent = t(vehicle.mode === 'motorcycle' ? '后刹蓄能' : '漂移蓄能');
    document.body.dataset.raceMode = race.isMixedJet ? 'flight' : race.isLongboard ? 'downhill' : race.isMTB ? 'mtb' : race.mode;
    if (supportsDownhillStyle(race.mode)) document.body.dataset.downhillStyle = settings.downhillStyle;
    else delete document.body.dataset.downhillStyle;
    document.body.dataset.skyboard = String(race.isFlyingRider);
    this.set('start-label', '开始赛段');
    this.set('mode-description', race.hasRoadAI
      ? `与 5 位${ROAD_AI[race.roadAILevel].name}难度的 AI 车手同场竞速。可在设置中调整对手难度。`
      : '与 5 位车手同场出发，争夺领先。');
    this.set('car-name', vehicle.name);
    this.get('selected-vehicle-image').innerHTML = race.isAircraft ? aircraftThumbnail(vehicle) : vehicleThumbnail(vehicle);
    const mapAction = race.isFlying && !race.isFree ? '选择航线' : '选择地图';
    document.body.dataset.offroad = stage.offroad ?? '';
    this.set('stage-action-label', mapAction);
    this.set('car-spec', race.isMini ? `玩具车 · 极速 ${race.topSpeedKmh} KM/H · 氮气 +${NITRO_SPEED_BONUS_KMH} KM/H`
      : vehicle.engineSound ? motorSpecs(vehicle) : vehicle.type);
    this.set('stage-name', stage.name);
    this.updateStageSummary();
    this.set('stage-length', `${(this.track.length / 1000).toFixed(2)} KM`);
    this.set('hud-stage', `${RACE_MODES[race.mode]} / ${stage.name} · ${vehicle.name}`);
    this.set('map-stage-name', stage.english);
    if (!race.isFree) this.set('best-time', formatTime(race.isMixed ? bestEventRecord(race)?.time ?? null : bestTime(race)));
    this.canvas.setAttribute('aria-label', t(`${stage.name} 3D ${vehicle.mode === 'motorcycle' ? '摩托车竞速' : '拉力赛'}场景`));
    this.get('hud').setAttribute('aria-label', t(race.isFree ? '探索仪表' : '比赛仪表'));
    this.get('pause-button').setAttribute('aria-label', t(race.isFree ? '暂停探索' : '暂停比赛'));
    configureLongboardUI(race);
    configureFlightUI(race);
    configureCompetitionUI(race);
    this.updateChoiceTitle('mode-description');
    this.updateChoiceTitle('car-spec');
    const circuit = !!stage.grandstands && !race.isFree;
    document.body.dataset.circuit = String(circuit);
    if (circuit) {
      const title = this.get('countdown').querySelector('span');
      if (title) title.textContent = stage.english;
      if (race.eventId === 'race') {
        const hint = this.get('countdown').querySelector('p');
        if (hint) hint.textContent = t('红灯熄灭，起步');
      }
    }
  }

  private offroadStatus(race: Race) {
    const chassis = race.suspension!;
    let terrain = race.reachedPass ? '已登顶' : race.track.definition.name;
    if (race.isMarsh) {
      const deepest = Math.round(Math.max(...chassis.sink) * 100);
      if (deepest) {
        const depth = `下陷 ${deepest} cm`;
        if (race.crawl.anchor) return `${depth} · 绞盘牵引中`;
        if (Math.abs(race.speed) < .25 && chassis.burial > .45) {
          const help = !race.lowRange ? 'L 低速挡' : !race.crawl.frontLock ? 'Z 前锁'
            : !race.crawl.rearLock ? 'X 后锁' : 'H 绞盘';
          return `陷车 ${deepest} cm · ${help}`;
        }
        return `${race.mudLevel > .7 ? '深泥' : '浅泥'} · 最深${depth}`;
      }
      terrain = '硬地';
    } else if (race.waterDepth > .01) terrain = '涉水 ' + Math.round(race.waterDepth * 100) + ' cm';
    return `${terrain} · 坡角 ${Math.round(chassis.slope() * 180 / Math.PI)}° · ${chassis.contacts} 轮着地`;
  }

  private updateCrawl(race: Race) {
    const { spec, travel } = race.suspension!;
    const drive = race.crawl;
    const lane = climbTrails[drive.lane];
    const done = climbTrails.filter((_,i) => drive.completed & (1 << i)).length;
    this.set('climb-label', lane ? race.trialName(drive.lane) + (drive.gates === climbGates.length ? ' · 通过' : ' · ' + drive.gates + '/' + climbGates.length) : (race.isMarsh ? '泥地试车道 · ' : '攀爬场地 · ') + done + '/' + climbTrails.length);
    for (let i=0; i<climbGates.length; i++) {
      const flag = this.get('climb-gate-' + i);
      flag.classList.toggle('passed', i < drive.gates);
    }
    for (const [id,active] of [['front-lock',drive.frontLock],['rear-lock',drive.rearLock],['winch',!!drive.anchor]] as const) {
      const button = this.get(id);
      if (button.getAttribute('aria-pressed') !== String(active)) button.setAttribute('aria-pressed',String(active));
    }
    this.get('steer-mode').classList.toggle('hidden', !spec.crawler);
    this.set('rack-label', Math.abs(race.speed) >= 16 ? '高速前轮' : steeringNames[drive.steering]);
    this.set('hook-label', drive.anchor ? Math.ceil(drive.ropeLength(race.position)) + ' m' : '绞盘');
    for (let i=0; i<6; i++) {
      if (i>=4) this.get('wheel-'+i).classList.toggle('hidden', travel.length<=i);
      if (i>=travel.length) continue;
      const mm = Math.round(travel[i]*1000);
      this.set('travel-'+i, (mm>0 ? '+' : '') + mm);
      const bar = this.get('stroke-'+i);
      bar.style.transform = 'scaleX(' + ((travel[i]+spec.droop)/(spec.bump+spec.droop)).toFixed(2) + ')';
    }
  }

  private get(id: string) { return this.cache.get(id) ?? document.getElementById(id)!; }
  private set(id: string, source: string) {
    const element = this.get(id), value = t(source);
    if (element.textContent !== value) element.textContent = value;
  }
  private showGrip(axle: 'front' | 'rear', fraction: number) {
    const bar = this.get(axle + '-use'), value = Math.round(fraction * 100);
    if (bar.dataset.value === String(value)) return;
    bar.dataset.value = String(value);
    bar.style.transform = `scaleX(${value / 100})`;
    bar.style.backgroundColor = value >= 95 ? '#ff7658' : value >= 75 ? '#ffca61' : '#75e3bf';
    this.set(axle + '-pct', value + '%');
  }

  private mapSVG(id: string) {
    const city = this.track.definition.city;
    if (city) {
      const { west, east, north, south, streets } = CITIES[city];
      const pass = city === 'hikari' ? `<polyline points="${HIKARI_PASS.map(p => Math.round(p.x) + ',' + Math.round(p.z)).join(' ')}" fill="none" stroke="#ffc45c" stroke-width="21"/>` : '';
      const left = city === 'hikari' ? Math.min(...HIKARI_PASS.map(p => p.x)) : west;
      const roads = streets.map(({ x, z, length, eastWest, bridge }) => {
        const line = eastWest ? `M${x - length / 2},${z}h${length}` : `M${x},${z - length / 2}v${length}`;
        return `<path d="${line}" stroke="${bridge ? '#ffc45c' : '#c6d7da'}" stroke-width="21"/>`;
      }).join('');
      return `<svg id="${id}" viewBox="${left - 85} ${north - 85} ${east - left + 170} ${south - north + 170}" aria-label="城市路网，北向上">
        ${pass}${roads}${id === 'race-map' ? '<path id="map-dot" d="M0 -92L60 60L0 34L-60 60Z" fill="#ffb640" stroke="#1e2639" stroke-width="16"/>' : ''}</svg>`;
    }
    const first = this.mapPosition(this.track.points[0]), last = this.mapPosition(this.track.points.at(-1)!);
    return `<svg id="${id}" viewBox="0 0 320 108" fill="none" aria-label="${this.track.definition.name}赛段路线"><path d="${this.routePath}" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${first.x}" cy="${first.y}" r="4" fill="currentColor"/><rect x="${last.x - 4}" y="${last.y - 4}" width="8" height="8" fill="currentColor"/><text x="${first.x}" y="${first.y - 10}" fill="currentColor">S</text><text x="${last.x}" y="${last.y - 10}" fill="currentColor">F</text>${id === 'race-map' ? '<g data-map-markers></g>' : ''}</svg>`;
  }

  ready() { this.get('loading').classList.add('hidden'); }
  error(message: string, title = '图形引擎暂不可用') { this.ready(); this.set('error-title', title); this.set('error-message', message); this.get('error').classList.remove('hidden'); }
  clearError() { this.get('error').classList.add('hidden'); }
  updateSound() {
    this.get('sound-toggle').innerHTML = icon(settings.sound ? 'sound' : 'mute');
    this.get('sound-toggle').setAttribute('aria-label', t(settings.sound ? '关闭声音' : '开启声音'));
    this.get('sound-toggle').setAttribute('aria-pressed', String(settings.sound));
  }
  updateRecording(state: RecordingState, seconds: number, message?: string) {
    this.recording = [state, seconds, message];
    const button = this.get('record-toggle') as HTMLButtonElement;
    const active = state !== 'idle';
    const time = [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, '0')).join(':');
    const label = state === 'saving' ? '保存中' : state === 'requesting' ? '等待授权' : active ? time : '录屏';
    const action = state === 'requesting' ? '取消录屏' : active ? '停止并保存录屏' : '开始录屏';
    button.disabled = state === 'saving';
    button.dataset.state = state;
    button.setAttribute('aria-pressed', String(active));
    button.setAttribute('aria-label', t(action));
    button.title = t(action + ' (V)');
    this.set('record-label', label);
    this.get('record-stop').classList.toggle('hidden', !active || button.disabled);
    this.set('record-stop', action);
    this.set('record-status', message ?? (state === 'paused' ? `录屏已暂停 · ${time}` : active ? label : ''));
    if (message && !this.dialog.open) this.toast(message);
  }
  downloadRecording(blob: Blob, filename: string) {
    const link = this.get('record-download') as HTMLAnchorElement;
    const url = URL.createObjectURL(blob);
    this.clearRecording();
    link.href = url;
    link.download = filename;
    link.classList.remove('hidden');
    link.click();
  }
  clearRecording() {
    const link = this.get('record-download') as HTMLAnchorElement;
    if (link.href) URL.revokeObjectURL(link.href);
    link.removeAttribute('href');
    link.classList.add('hidden');
    this.recording = ['idle', 0];
    this.set('record-status', '');
  }
  toast(message: string) {
    clearTimeout(this.toastTimer); this.set('toast', message); this.get('toast').classList.remove('hidden');
    this.toastTimer = setTimeout(() => this.get('toast').classList.add('hidden'), 3000);
  }
  update(race: Race, freeCameraHeight: number | null = null, flightCue?: FlightCue, sideView: -1 | 0 | 1 = 0) {
    setAttributeIfChanged(document.body, 'data-spectating', String(race.spectating));
    this.get('spectator-panel').classList.toggle('hidden', !race.spectating);
    const freeCamera = race.spectating && freeCameraHeight !== null;
    this.get('free-camera-controls').classList.toggle('hidden', !freeCamera);
    setAttributeIfChanged(this.get('free-camera-toggle'), 'aria-pressed', String(freeCamera));
    this.set('free-camera-toggle', freeCamera ? '返回跟拍 · F' : '自由镜头 · F');
    if (freeCamera) this.set('free-camera-height', `离地高度 ${Math.round(freeCameraHeight!)} m`);
    if (race.spectating) {
      const aiOnly = race.spectatorMode === 'ai';
      this.set('spectator-title', aiOnly ? `AI 比赛 · ${race.track.definition.name}` : '空中观赛 · AI × 历史前 5');
      this.set('spectator-camera', race.cameraOrbit && !freeCamera ? '复原视角 · 回车' : '切换跟拍 · C');
      const focusLabel = race.spectatorTarget >= 0 ? '正在跟拍' : aiOnly && race.phase === 'finished' ? '冠军' : '自动跟随';
      this.set('spectator-focus', freeCamera ? '自由镜头 · 自主移动' : `${focusLabel} · ${spectatorFocus(race).name}`);
      const status = race.phase === 'finished' ? '全部完赛' : race.phase === 'paused' ? '已暂停'
        : race.phase === 'countdown' ? `发车倒计时 ${Math.ceil(race.countdown)}`
        : aiOnly ? `${race.opponents.cars.length} 位 AI 竞速中`
        : race.ghost.loading ? '正在载入历史轨迹' : race.ghost.loadError ? '历史存档读取失败，请重新观赛重试'
        : race.ghost.replays.length ? `${race.ghost.replays.length} 辆历史赛车同场回放` : '暂无完整回放，完成比赛后可记录';
      const detail = aiOnly ? `${race.hasRoadAI ? ROAD_AI[race.roadAILevel].name : difficultyProfile(race.difficulty).name}难度` : '当前地图最快 5 次完整回放 · 不限车辆、难度和油门设置';
      this.set('spectator-status', `${formatTime(race.elapsed)} · ${status} · ${detail}`);
      if (race.elapsed >= this.nextLeaderboardUpdate || race.phase !== this.phase || this.spectatorReplayCount !== race.ghost.replays.length) {
        this.spectatorReplayCount = race.ghost.replays.length;
        const board = spectatorStandings(race).map((entry, i) => `<li><b>${i + 1}</b><i style="background:${entry.color}"></i><span>${t(entry.name)}</span><strong>${entry.finishTime === null ? `${Math.floor(entry.distance / race.track.length * 100)}%` : formatTime(entry.finishTime)}</strong></li>`).join('');
        if (this.spectatorHTML !== board) { this.get('spectator-order').innerHTML = board; this.spectatorHTML = board; }
        this.nextLeaderboardUpdate = race.elapsed + 0.15;
      }
    }
    setAttributeIfChanged(this.get('sprint-overlay'), 'data-active', String(race.phase === 'racing' && race.boosting && !race.isLongboard && !race.isMTB && (!race.airborne || race.isFlying)));
    if (supportsDownhillStyle(race.mode) && settings.downhillStyle !== 'original') {
      setAttributeIfChanged(this.get('comic-impact'), 'data-action-cue', comicAction(race));
    }
    if (this.phase !== race.phase) {
      this.phase = race.phase;
      if (!race.spectating) this.nextLeaderboardUpdate = 0;
      const menu = race.phase === 'menu';
      this.get('home-button').toggleAttribute('disabled', menu);
      this.get('menu').classList.toggle('hidden', !menu); this.get('menu-shade').classList.toggle('hidden', !menu);
      this.get('menu-guide').classList.toggle('hidden', !menu);
      this.get('hud').classList.toggle('hidden', menu || race.phase === 'finished');
      this.get('pause-button').classList.toggle('hidden', menu || race.phase === 'finished');
      document.body.dataset.phase = race.phase;
      if (!race.isFree) this.set('best-time', formatTime(race.isMixed ? bestEventRecord(race)?.time ?? null : bestTime(race)));
      if (race.phase === 'countdown') { this.lastSplit = 0; this.lastPenalty = 0; this.lastMissedFlightGates = 0; }
    }
    this.get('countdown').classList.toggle('hidden', race.phase !== 'countdown');
    if (race.phase === 'countdown') this.set('countdown-number', race.countdown > 3 ? '•' : String(Math.ceil(Math.max(0, race.countdown))));
    if (race.phase === 'menu' || race.spectating) return;
    if (race.isFree) {
      this.set('race-time', freeDistance(race.distance));
      if (race.track.definition.city) {
        this.get('map-dot').setAttribute('transform', `translate(${Math.round(race.position.x)} ${Math.round(race.position.z)}) rotate(${Math.round(-race.heading * 180 / Math.PI)})`);
      }
      if (race.isMountain) {
        this.updateCrawl(race);
        const button = this.get('low-range');
        if (button.getAttribute('aria-pressed') !== String(race.lowRange)) button.setAttribute('aria-pressed', String(race.lowRange));
      }
      this.set('hud-stage', race.isMountain ? `${freeHeading(race.heading)} · ${Math.round(race.position.y)} M` : freeHeading(race.heading));
    } else {
      this.set('race-time', formatTime(race.totalTime));
      this.set('ghost-status', settings.showGhosts && race.ghost.loading ? '正在载入历史影子' : race.ghost.replays.length
        ? `本地图历史影子 ${race.ghost.replays.length}/${MAX_GHOSTS} · 不限车型` : '本场轨迹记录中');
      this.updateGhostLegend(race.ghost.replays, race.elapsed);
      if (race.isMTB) {
        this.set('hud-stage', `${this.track.definition.name} · 距谷底 ${Math.max(0, Math.ceil(this.track.length - race.distance))} M · 已下降 ${Math.round(race.descent)} M`);
      }
      if (race.elapsed >= this.nextLeaderboardUpdate) {
        const standings = race.standings;
        this.set('race-rank', String(standings.findIndex(row => row.player) + 1));
        const board = standings.map((row, i) => `<li class="${row.player ? 'is-player' : ''}"><span>${i + 1}</span><i style="background:${row.color}"></i><strong>${t(row.name)}</strong><small>${row.finishTime !== null ? t('完赛') : row.player ? t('你') : `${Math.round(Math.abs(row.distance - race.distance))} m`}</small></li>`).join('');
        if (this.leaderboardHTML !== board) { this.get('race-leaderboard').innerHTML = board; this.leaderboardHTML = board; }
        this.nextLeaderboardUpdate = race.elapsed + 0.15;
      } else this.set('race-rank', String(race.rank));
      this.set('progress-label', `${Math.floor(race.progress * 100)}%`);
      this.get('progress-fill').style.width = `${race.progress * 100}%`;
      this.set('sector-label', `${String(race.sector).padStart(2, '0')} / ${String(race.checkpointCount).padStart(2, '0')}`);
      this.get('condition-fill').style.width = `${race.integrity}%`; this.set('condition-label', `${Math.round(race.integrity)}%`);
      this.get('condition-fill').style.background = race.integrity < 35 ? '#d98365' : '';
      this.updateMap(race);
    }
    this.set('speed', Math.round(Math.abs(race.speed) * 3.6).toString().padStart(3, '0'));
    const gear = race.gear;
    if (race.motorized) {
      this.showGrip('front', race.feedback.front);
      this.showGrip('rear', race.feedback.rear);
      this.set('lamp-mode', '近光 · ' + lightLabels[race.lights]);
      if (race.track.definition.city) {
        this.set('city-cruise', race.feedback.cruiseBlocked ? '松开重按' : race.feedback.cruising ? '巡航中' : '巡航 1');
        setAttributeIfChanged(this.get('city-cruise'), 'aria-pressed', String(race.feedback.cruising));
      }
    }
    if (race.isMTB) this.set('gear', race.vehicle.bike?.category ?? 'DH');
    else if (!race.isAircraft && !race.isLongboard) this.set('gear', gear === -1 ? 'R' : race.lowRange ? 'L' : gear === 0 ? 'N' : race.vehicle.electric ? 'D' : String(gear));
    const nitroButton = this.get('nitro-button') as HTMLButtonElement;
    if (race.isMTB) {
      this.get('bike-jump').toggleAttribute('disabled', !race.canJumpBike);
      this.get('bike-rotations').toggleAttribute('disabled', !race.canRotateBike);
      this.get('bike-poses').toggleAttribute('disabled', !race.canTrickBike);
      setAttributeIfChanged(this.get('bike-tricks'), 'data-trick', race.bikeTrick ?? '');
    }
    const engine = race.damage.engine('player');
    const nitroLocked = !!(engine?.burning || engine?.blast);
    nitroButton.toggleAttribute('disabled', race.phase !== 'racing' || race.lowRange || nitroLocked);
    setAttributeIfChanged(nitroButton, 'data-state', race.boosting ? 'boosting' : race.nitroCharging ? 'charging' : race.nitro >= 100 ? 'full' : race.nitro > 0 ? 'ready' : 'empty');
    setAttributeIfChanged(nitroButton, 'aria-pressed', String(race.boosting || ((race.isFlyingRider || race.isMTB) && race.tucking)));
    this.set('nitro-amount', race.unlimitedNitro ? '∞' : `${Math.ceil(race.nitro)}%`);
    this.get('nitro-fill').style.transform = `scaleX(${race.nitro / 100})`;
    if (race.isMTB) this.set('nitro-status', race.airborne
      ? race.bikeTrick ? bikeTrickNames[race.bikeTrick] : '可做空中特技'
      : race.footbraking || race.handbrake ? '松开刹车后可加速'
      : race.boosting ? '氮气冲刺中'
      : race.tucking ? '收身滑行' : '按住收身并加速');
    else if (!race.isAircraft && !race.isLongboard) this.set('nitro-status', race.phase !== 'racing' ? '开始后可用'
      : nitroLocked ? '动力系统受损 · 氮气停用'
      : race.lowRange ? '退出低速挡后可加速'
      : race.airborne ? '腾空中 · 落地后加速'
      : race.speed < 0 ? '倒车中 · 前进后可加速'
      : race.boosting ? '加速中 · 松开停止'
      : race.nitroCharging ? '漂移蓄能中 +'
      : race.nitro <= 0 ? '转向漂移积攒氮气'
      : race.handbrake ? (race.vehicleMode === 'motorcycle' ? '松开后刹后加速' : '松开手刹后加速')
      : race.nitro >= 100 ? '氮气已满 · 按住释放' : '按住加速 · 漂移补充');
    const sliding = race.driftIntensity > 0.2;
    const boardState = !race.feedback.overturned && longboardDriveState(race);
    if (engine?.blast) this.set('drive-state', '车辆已烧毁 · 请重新发车');
    else if (engine?.critical) this.set('drive-state', '火势蔓延 · 即将爆炸');
    else if (engine?.burning) this.set('drive-state', '发动机舱起火 · 动力受限');
    else if (boardState) this.set('drive-state', boardState);
    else if (!race.isAircraft) this.set('drive-state', race.feedback.overturned ? '侧翻 · 即将自动复位 / R 救援'
      : race.feedback.cruising ? `巡航 ${CRUISE_KMH} KM/H · 手动转向`
      : race.missedCheckpoint ? '漏过计时点 · R 救援'
      : race.airborne ? `腾空 ${race.vertical.airTime.toFixed(1)}s · 离地 ${race.airHeight.toFixed(1)}m`
      : race.speed < -0.5 ? '倒车中 · W / ↑ 切回前进'
      : race.wrongWay ? '逆向行驶 · 调头或 R 救援'
      : Math.abs(race.lane) > this.track.roadWidth / 2 - roadMargin(race.vehicle) ? '驶离赛道 · R 救援'
      : race.isMTB ? race.boosting ? '收身喷氮' : race.footbraking ? '双轮制动' : race.handbrake ? '后轮制动' : race.standingPedal ? '站姿蹬车' : race.pushing ? '坐姿踩踏' : race.tucking ? '收身速降' : '重力滑行'
      : race.isMarsh && race.suspension && race.suspension.burial > .45 ? this.offroadStatus(race)
      : race.boosting ? '氮气加速中'
      : race.handbrake ? `${race.vehicleMode === 'motorcycle' ? '后刹' : '手刹'} ${race.handbrakeHeldTime.toFixed(1)}s${sliding ? ` · ${Math.round(Math.abs(race.driftAngle) * 180 / Math.PI)}°` : ' · 制动'}`
      : race.suspension ? this.offroadStatus(race)
      : sliding ? `漂移 ${Math.round(Math.abs(race.driftAngle) * 180 / Math.PI)}° · 回正` : `${race.vehicleMode === 'motorcycle' ? '摩托' : race.vehicle.drive} · ${this.track.definition.surfaceCode}`);
    this.get('drive-state').classList.toggle('is-drifting', sliding || race.handbrake);
    this.get('drive-state').classList.toggle('is-boosting', race.boosting);
    this.get('drive-state').classList.toggle('is-airborne', race.airborne);
    this.set('camera-key', race.cameraOrbit ? '回车' : 'C');
    this.set('camera-label', sideView ? (sideView < 0 ? '左侧视角' : '右侧视角')
      : race.cameraOrbit ? '自由环视' : race.isMountain ? race.mountainCameraLabel
      : race.isAircraft ? (settings.camera === 1 ? '低位飞行' : '低空跟随')
      : race.followCameraKey ? miniCameras[settings[race.followCameraKey]] : '观赛跟拍');
    this.get('driving-hint').classList.toggle('hidden', race.elapsed > 12 || race.phase === 'paused');
    const rpm = race.isLongboard || race.isMTB ? race.speed * 3.6 / race.vehicle.topSpeed * this.rpmBars.length : gear === 0 || engine?.blast ? 0 : 4 + race.engineRevs * 14;
    const lit = clamp(Math.ceil(rpm), 0, this.rpmBars.length);
    for (let i = Math.min(this.litBars, lit); i < Math.max(this.litBars, lit); i++) {
      this.rpmBars[i].classList.toggle('lit', i < lit);
    }
    this.litBars = lit;
    if (race.mode === 'downhill' && !settings.downhillPaceNotes) {
      this.get('pace-note').classList.add('hidden');
    } else if (!race.isFlying && !race.isFree) {
      const note = race.nextNote; const remaining = note ? note.distance - race.distance : Infinity;
      const jump = race.nextJump; const jumpRemaining = jump ? jump.distance - race.distance : Infinity;
      const showJump = Boolean(jump && jumpRemaining < 155 && jumpRemaining < remaining);
      this.get('pace-note').classList.toggle('hidden', (!showJump && (!note || remaining > 155)) || race.phase !== 'racing');
      if (showJump) {
        this.set('pace-arrow', '↗'); this.set('pace-grade', '跃');
        this.set('pace-direction', '坡顶 · 稳住方向'); this.set('pace-distance', `${Math.max(0, Math.round(jumpRemaining / 10) * 10)} M`);
        this.get('pace-note').classList.add('tight-turn');
      } else if (note) {
        this.set('pace-arrow', note.direction === 'left' ? '↰' : '↱'); this.set('pace-grade', String(note.severity));
        this.set('pace-direction', note.direction === 'left' ? '左弯' : '右弯'); this.set('pace-distance', `${Math.max(0, Math.round(remaining / 10) * 10)} M`);
        this.get('pace-note').classList.toggle('tight-turn', note.severity <= 3);
      }
    }
    if (race.splits.length > this.lastSplit) {
      this.lastSplit = race.splits.length; const split = race.splits[this.lastSplit - 1];
      if (!race.isFlying && race.eventId === 'race' && this.lastSplit < race.checkpointCount) this.toast(`分段 ${String(this.lastSplit).padStart(2, '0')}  ·  ${formatTime(split.time)}  ·  ${split.delta > 0 ? '+' : '−'}${Math.abs(split.delta).toFixed(2)}s 对比金牌目标`);
    }
    updateLongboardHUD(race);
    updateFlightHUD(race, flightCue);
    updateCompetitionHUD(race);
    if (race.penalty > this.lastPenalty) {
      const added = race.penalty - this.lastPenalty; const missed = race.missedFlightGates - this.lastMissedFlightGates;
      this.lastPenalty = race.penalty; this.lastMissedFlightGates = race.missedFlightGates;
      if (!missed) this.toast(race.isAircraft ? `飞行罚时 +${added} 秒` : `${race.isLongboard ? '滑手' : '车辆'}已救援回赛道 · 罚时 +${added} 秒`);
    }
  }

  openShowroom() {
    this.get('dialog-content').innerHTML = showroomPage(settings.spray, settings.sprayPhoto);
    localizePanel(this.get('dialog-content'));
    this.dialog.dataset.page = 'showroom';
    this.dialog.setAttribute('aria-label', t('车辆欣赏'));
    if (!this.dialog.open) this.dialog.showModal();
    this.dialog.querySelector<HTMLElement>('.showroom-stage')!.focus();
  }

  openDialog(type: 'settings' | 'stage' | 'garage' | 'controls' | 'pause' | 'results' | 'events', race: Race, newRecord = false) {
    let content = '';
    const cameraKey = race.followCameraKey;
    const cameraSettingId = cameraKey === 'longboardCamera' ? 'longboard-camera-setting' : 'vehicle-camera-setting';
    const modeContent = mountainBikeDialog(type, race, formatTime) ?? competitionDialog(type, race, formatTime, newRecord) ?? flightDialog(type, race, formatTime) ?? longboardDialog(type, race, formatTime);
    if (modeContent) content = modeContent;
    else if (type === 'settings') {
      const cameraLabel = race.isMTB ? '山地车视角' : race.isLongboard ? '长板视角' : '车辆视角';
      content = `<span class="eyebrow">MAKE IT YOURS</span><h2>驾驶偏好</h2><p class="dialog-intro">找到属于你的驾驶节奏。</p>
        <label class="setting-row" for="language-setting"><strong><span lang="zh-CN">语言</span> / <span lang="en">Language</span></strong>
          <select id="language-setting">
            <option value="zh-CN" lang="zh-CN" ${settings.language === 'zh-CN' ? 'selected' : ''}>简体中文</option>
            <option value="en" lang="en" ${settings.language === 'en' ? 'selected' : ''}>English</option>
          </select>
        </label>
        ${difficultySetting(settings.difficulty, race.isMTB, race.hasRoadAI)}
        ${race.hasRoadAI ? aiDifficultySetting(settings.aiDifficulty, settings.difficulty) : ''}
        ${supportsDownhillStyle(race.mode) ? downhillStylePicker() : ''}
        ${cameraKey ? `<div class="setting-row"><div><strong>${cameraLabel}</strong><small>按 C 切换，滚轮向上拉近，回车复原</small></div>
          <select id="${cameraSettingId}" aria-label="${cameraLabel}">${Object.entries(race.isMini ? miniCameras : followCameras).map(([id, name]) =>
            `<option value="${id}" ${id === settings[cameraKey] ? 'selected' : ''}>${name}</option>`).join('')}</select></div>` : ''}
        <div class="setting-row"><div><strong>画面质量</strong><small>高画质增强清晰度，地面赛道开启实时阴影</small></div>
          <select id="quality-setting" aria-label="画面质量"><option value="standard" ${settings.quality === 'standard' ? 'selected' : ''}>高画质</option><option value="low" ${settings.quality === 'low' ? 'selected' : ''}>轻量</option></select></div>
        ${race.eventId === 'race' && !race.spectating ? this.toggle('showGhosts', '显示历史最佳影子', `同路线最快的 ${MAX_GHOSTS} 条轨迹，关闭后仍会记录本场成绩和轨迹`) : ''}
        ${this.toggle('recordHUD', '录制仪表界面', '按 V 录屏时选择游戏标签页，包含地图和速度表。关闭时只录 3D 场景。')}
        ${race.isLongboard ? this.toggle('speedFire', '高速火焰', '达到 120 km/h 时，整块长板冒出小火苗') : ''}
        ${this.toggle('night', '夜晚模式', '超跑看台赛道开启泛光灯，其他户外赛道切换为月光照明')}
        ${this.toggle('rain', '下雨模式', '户外汽车和摩托车制动距离变长，弯中抓地力降低')}
        ${race.motorized || race.isMixed ? this.toggle('vehicleDamage', '车辆破损', '关闭后立即修复所有车辆，碰撞仍会减速') : ''}
        ${this.toggle('autoThrottle', race.isMTB ? '自动踩踏' : race.isLongboard ? '自动蹬地' : '自动油门', race.isLongboard ? '低速自动蹬地 · 脚刹和横板优先 · 下次发车生效' : '只需专注转向和刹车 · 下次发车生效')}
        ${this.toggle('sound', race.isMTB ? '山风与轮胎音效' : race.isLongboard ? '风声与滑行音效' : race.isAircraft ? '风噪与飞行音效' : '风噪与驾驶音效',
          race.isLongboard || race.isMTB ? '感受山风与轮面摩擦' : race.isAircraft ? '空速越高，风噪越明显' : '车速越快，风噪越明显')}
        ${race.mode === 'downhill' ? this.toggle('downhillPaceNotes', '路书提示', '显示弯道方向、难度和坡顶距离') : ''}
        ${this.toggle(race.mode === 'downhill' ? 'downhillVoice' : 'voice', '领航员语音', '中文路书播报，语音可用性取决于浏览器')}
        <button class="primary-button dialog-primary" data-action="close">保存并返回 ${icon('arrow')}</button>`;
    } else if (type === 'controls') {
      content = `<span class="eyebrow">DRIVER BRIEFING</span><h2>每一道弯，都有章法。</h2><p class="dialog-intro">松开油门入弯，找准路线，再全力出弯。</p><div class="controls-list"><div><span><kbd>W</kbd> / <kbd>↑</kbd></span><strong>踩下油门</strong></div><div><span><kbd>S</kbd> / <kbd>↓</kbd></span><strong>刹车减速 · 停稳后继续按住倒车</strong></div><div><span><kbd>A</kbd><kbd>D</kbd> / <kbd>←</kbd><kbd>→</kbd></span><strong>控制车头方向 · 无自动转弯</strong></div><div><kbd>SPACE</kbd><strong>${race.vehicleMode === 'motorcycle' ? '按住后轮制动 · 转向滑胎蓄能' : '按住持续手刹 · 松开释放'}</strong></div><div><kbd>SHIFT</kbd><strong>按住氮气加速 · 漂移积攒氮气</strong></div><div><kbd>C</kbd><strong>跟随${race.isMini ? ' / 俯视 / 斜上方' : ''} / 近距 / 贴身 / 低位</strong></div>${race.vehicleMode === 'car' ? '<div><span><kbd>Q</kbd> / <kbd>E</kbd></span><strong>按住从左侧 / 右侧看车，松开恢复</strong></div>' : ''}<div><kbd>R</kbd><strong>救援回赛道 · 罚时 5 秒</strong></div><div><kbd>ESC</kbd><strong>暂停 / 继续</strong></div></div><p class="driver-tip">按住 S / ↓ 先刹车，停稳后继续按住即可倒车，倒车最高 30 km/h；按 W / ↑ 先停稳再前进。空格可在两个方向上制动至停车，自动油门也支持按住 S / ↓ 倒车。<br>摩托车模式使用 A / D 转向压弯，空格控制后轮制动；滑胎角度小于汽车，松开后刹恢复抓地。骑手随车身倾斜，镜头保持平稳。两种车辆模式都支持全部赛道及经典竞速，切换在主菜单进行。<br>与 5 辆 AI 对手同场竞速，名次按冲线顺序确定。AI 会提前减速入弯、平顺加减速并渐进换道；在「驾驶偏好」中可单独选择简单、中等、困难或大师 AI，不影响你的抓地力。各档对手都会漂移蓄氮，在直道和出弯回正后喷氮。困难和大师还会走外线切弯心，利用短直道超车。<br>你的车辆不会自动跟随赛道转弯。按 A / D 渐进转向，松开后转向力度平滑归零。镜头沿前方道路取景，车头可以独立偏转。<br>空格按住越久，甩尾幅度越大；入漂后松开方向仍会侧滑，松开空格才回正。一直拉手刹会减速直至停车。<br>转向漂移会积攒氮气，侧滑越明显蓄能越快；停车或直线拉手刹不会蓄能。松开手刹后，按住 Shift 或右下角氮气按钮加速，松开停止消耗；满槽可持续约 4 秒。刹车和手刹优先。车辆完好时，氮气可将本车的极速从 ${race.topSpeedKmh} km/h 提高到 ${race.topSpeedKmh + NITRO_SPEED_BONUS_KMH} km/h，松开后平滑回落；排气口会喷焰，视野拉宽并出现边缘速度线。<br>新增起伏飞跃赛道：低速贴地过坡，加速迎坡自然腾空，无需跳跃键。起跳前摆正车头，腾空时保留惯性，落地后恢复转向和制动。黄色 JUMP 路牌与坡顶路书提前提示，仪表显示腾空时间和离地高度。<br>路书中的数字表示弯道速度等级：<b>2–3 为急弯，4–5 为快弯</b>。驶上路肩会减速，开启车辆破损时还会降低车况。入弯前提前刹车。触屏设备使用屏幕底部按钮。</p><button class="primary-button dialog-primary" data-action="close">准备好了 ${icon('arrow')}</button>`;
    } else if (type === 'stage') {
      const filters = [['all', '全部赛道'], ['grandstands', '超跑看台'], ['velocity', 'Velocity'], ['adventure', '技术挑战'], ['endurance', '长途多弯'], ['circuit', '闭环赛道'], ['outdoor', '室外山野'], ['indoor', '室内场馆'], ['jumps', '起伏飞跃']] as const;
      const matches = (stage: typeof STAGES[number], filter = this.stageFilter) => {
        if (filter === 'all') return true;
        if (filter === 'grandstands') return Boolean(stage.grandstands);
        if (filter === 'velocity') return Boolean(stage.velocity);
        if (filter === 'adventure') return !!stage.mountainPass || ADVENTURE_STAGES.includes(stage) || FESTIVAL_STAGES.includes(stage);
        if (filter === 'endurance') return ENDURANCE_STAGES.includes(stage) || ADVENTURE_STAGES.includes(stage);
        if (filter === 'circuit') return Boolean(stage.closed);
        if (filter === 'jumps') return Boolean(stage.jumps?.length);
        return Boolean(stage.venue) === (filter === 'indoor');
      };
      content = `<span class="eyebrow">CHOOSE YOUR STAGE / ${String(STAGES.length).padStart(2, '0')} ROUTES</span><h2>下一站，驶向哪里。</h2><p class="dialog-intro">${race.phase === 'menu' ? '从室外山野到封闭场馆。选择赛段后返回发车区，准备六车同场竞速。' : '当前比赛已暂停；返回主菜单后可切换地图。'}</p><div class="stage-filters" role="group" aria-label="赛道类型">${filters.map(([id, label]) => `<button data-stage-filter="${id}" aria-pressed="${this.stageFilter === id}">${label}<span>${STAGES.filter(stage => matches(stage, id)).length}</span></button>`).join('')}</div><div class="catalog-grid">${STAGES.filter(stage => matches(stage)).map(stage => {
        const track = stagePreview(stage);
        const route = track.html;
        const selected = stage.id === race.stageId;
        const best = bestTime({ difficulty: race.difficulty, aiDifficulty: race.aiDifficulty, autoThrottle: race.autoThrottle, stageId: stage.id, vehicleId: race.vehicleId, mode: race.mode });
        return `<button class="catalog-card ${selected ? 'selected' : ''}" data-stage="${stage.id}" ${race.phase !== 'menu' ? 'disabled' : ''} aria-pressed="${selected}" style="--terrain:${stage.theme.ground};--route:${stage.theme.road}"><span class="catalog-top"><span>SS ${stage.number} / ${stage.english}</span><b>${stage.level}</b></span>${route}<strong>${stage.name}</strong><span class="catalog-description">${stage.description}</span><span class="catalog-specs">${(track.length / 1000).toFixed(2)} KM · ${stage.roadWidth} 米路宽 · ${stage.surface}</span><span class="catalog-record">${weatherLabel(stage)} · 金牌 ${formatTime(track.length / stage.goldSpeed)}</span><span class="catalog-record">当前车型最佳 ${formatTime(best)}</span><span class="catalog-choice">${selected ? '已选择 ✓' : '选择此赛段 →'}</span></button>`;
      }).join('')}</div><p class="driver-tip">成绩按比赛模式、地图、车型、驾驶难度和油门模式分别保存。</p><button class="secondary-button dialog-primary" data-action="close">返回发车区</button>`;
    } else if (type === 'garage') {
      content = `<span class="eyebrow">SERVICE PARK / ${String(VEHICLES.length).padStart(2, '0')} MACHINES</span><h2>选一台，合拍的车。</h2><p class="dialog-intro">${race.phase === 'menu' ? `${VEHICLES.filter(vehicle => vehicle.mode === 'car').length} 款汽车、${VEHICLES.filter(vehicle => vehicle.mode === 'motorcycle').length} 款摩托。选择车辆即切换驾驶模式。` : '当前比赛已暂停；返回主菜单后可更换车辆。'}</p>${vehicleModePicker(race.vehicleMode, race.phase !== 'menu')}<div class="catalog-grid">${VEHICLES.filter(vehicle => vehicle.mode === race.vehicleMode).sort((a,b) => Number(!!b.velocity) - Number(!!a.velocity) || Number(!!roadSpec(b)) - Number(!!roadSpec(a))).map(vehicle => {
        const selected = vehicle.id === race.vehicleId;
        return `<button class="catalog-card vehicle-card ${selected ? 'selected' : ''}" data-vehicle="${vehicle.id}" ${race.phase !== 'menu' ? 'disabled' : ''} aria-pressed="${selected}"><span class="catalog-top"><span>${vehicle.type}</span><b>${vehicle.drive}</b></span>${vehicleThumbnail(vehicle)}<strong>${vehicle.name}</strong><span class="catalog-description">${vehicle.description}</span><span class="catalog-specs">${motorSpecs(vehicle)}<br>${vehicle.engineSound.name} · ${vehicle.weight} KG</span><span class="vehicle-ratings">${[['起步', motorAcceleration(vehicle, 0) / 32], ['抓地', vehicle.grip / 1.3], ['耐损', vehicle.durability / 1.8]].map(([name, value]) => `<span>${name}<i><em style="width:${Math.min(1, Number(value)) * 100}%"></em></i></span>`).join('')}</span><span class="catalog-choice">${selected ? '已选择 ✓' : '驾驶这台车 →'}</span></button>`;
      }).join('')}</div><p class="driver-tip">同等车重下，扭矩（N·m）越大，起步越快，马力（HP）越大，高速提速越有力。按住空格并转向滑胎可积攒氮气。${race.isFree ? '' : '成绩按车型独立保存。'}</p><button class="secondary-button dialog-primary" data-action="close">返回发车区</button>`;
    } else if (type === 'pause') {
      content = `<span class="eyebrow">TAKE A BREATHER</span><h2>${race.isMini ? race.track.definition.name + '已暂停' : '山野，等你回来。'}</h2><p class="dialog-intro">比赛已暂停。${Math.floor(race.progress * 100)}% 赛段完成 · ${formatTime(race.totalTime)}</p><div class="pause-actions"><button class="primary-button" data-action="resume">${race.spectating ? '继续观赛' : '继续驾驶'} ${icon('arrow')}</button><button class="secondary-button" data-action="restart">重新发车 ${icon('reset')}</button><button class="secondary-button" data-action="controls">驾驶指南</button><button class="text-button" data-action="home">返回主菜单</button></div>`;
    } else {
      const medal = { gold: '金牌', silver: '银牌', bronze: '铜牌' }[race.medal];
      content = `<span class="eyebrow">STAGE COMPLETE / ${newRecord ? 'NEW PERSONAL BEST' : race.track.definition.english}</span><div class="result-medal">${icon('flag')}<span>${medal}完赛</span></div><h2>${race.isMTB ? `第 ${race.rank} 名抵达谷底` : race.rank === 1 ? '拿下这一站！' : `第 ${race.rank} 名冲线。`}</h2><p class="dialog-intro">${RACE_MODES[race.mode]} · ${race.track.definition.name} · ${race.vehicle.name}</p><div class="finish-rank">P${race.rank}<small> / 6 · 冲线名次</small></div><div class="result-time">${formatTime(race.totalTime)}</div><p class="result-note">${newRecord ? '新的个人最佳。下一次，再快一点。' : `个人最佳 ${formatTime(bestTime(race))} · 下一个弯，继续突破。`}</p><div class="result-stats"><div><span>最高时速</span><strong>${Math.round(race.peakSpeed)} <small>KM/H</small></strong></div><div><span>${race.isFlying ? '机体状态' : race.isLongboard ? '滑手状态' : race.isMTB ? '山地车状态' : '车辆状态'}</span><strong>${Math.round(race.integrity)}<small>%</small></strong></div><div><span>${race.isFlying ? '累计罚时' : '救援罚时'}</span><strong>+${race.penalty}<small>S</small></strong></div></div><div class="finish-order">${race.standings.map((row, i) => `<div class="${row.player ? 'is-player' : ''}"><b>${i + 1}</b><i style="background:${row.color}"></i><span>${row.name}<small>${row.vehicle}</small></span><strong>${row.finishTime !== null ? formatTime(row.finishTime) : `${Math.floor(row.distance / race.track.length * 100)}% · 未完赛`}</strong></div>`).join('')}</div><p class="driver-tip">名次按冲线顺序确定；未完赛选手显示你冲线时的进度。${race.isFlying ? `漏门 ${race.missedFlightGates} 次，漏门与救援罚时均计入总用时和个人成绩。` : '救援罚时计入个人计时成绩。'}</p><div class="split-list">${race.splits.map((split, i) => `<div><span>${race.isFlying ? `空门 ${i + 1}${split.missed ? ' · 漏门' : ' · 通过'}` : `SECTOR 0${i + 1}`}</span><strong>${formatTime(split.time)}</strong><span class="${split.delta <= 0 ? 'ahead' : 'behind'}">${split.delta > 0 ? '+' : '−'}${Math.abs(split.delta).toFixed(2)}s</span></div>`).join('')}</div><div class="result-actions"><button class="primary-button" data-action="restart">再次挑战 ${icon('arrow')}</button><button class="secondary-button" data-action="home">返回主菜单</button></div>`;
    }
    this.get('dialog-content').innerHTML = content;
    if (type === 'controls') {
      this.dialog.querySelector('.controls-list')?.insertAdjacentHTML('beforeend',
        (race.motorized ? '<div><kbd>N</kbd><strong>近光灯 自动 / 开启 / 关闭，刹车灯和倒车灯独立联动</strong></div>' +
          '<div><kbd>前 / 后</kbd><strong>抓地力使用率估计，黄色接近极限，红色提示打滑风险</strong></div>' : '') +
        (race.motorized && race.track.definition.city ? '<div><kbd>1</kbd><strong>按住柔和巡航，自己控制方向。刹车、手刹或碰撞后松开重按</strong></div>' : '') +
        '<div><kbd>V</kbd><strong>开始录屏 / 停止并下载 · 设置中可开启仪表录制</strong></div>' +
        '<div><kbd>中键拖动</kbd><strong>左右环视、上下调整俯仰，松开保留角度</strong></div>' +
        '<div><kbd>滚轮</kbd><strong>向上拉近、向下拉远，按回车恢复原来的角度和距离</strong></div>');
    }
    if (type === 'stage' && race.isFree) bindFreeMaps(this.dialog);
    if (type === 'stage' && (race.isFree ? supportsLandscape(race.track.definition) : competitionCourses(race).some(supportsLandscape))) {
      const hint = race.track.definition.velocity ? 'Velocity 地图保留专属风景'
        : race.track.definition.venue ? '选择户外赛道后生效' : 'Velocity 地图除外，切换后自动保存';
      this.dialog.querySelector('.dialog-intro')?.insertAdjacentHTML('afterend', `
        <div class="stage-landscape">
          <label for="landscape-setting">${icon('mountain')}赛道背景</label>
          <small id="landscape-hint">${hint}</small>
          <select id="landscape-setting" aria-describedby="landscape-hint">${Object.entries(landscapeNames).map(([value, name]) =>
            `<option value="${value}" ${settings.landscape === value ? 'selected' : ''}>${name}</option>`).join('')}</select>
        </div>`);
    }
    if (type === 'garage' && (race.isFree || race.isMixed || race.isMini)) bindFreeGarage(this.dialog, race);
    if (type === 'garage' && race.phase === 'menu') {
      const mode = riderMode(race.vehicleMode);
      const entry = race.isAircraft || race.isMixed || race.isLongboard ? '' : showroomEntry;
      const rims = race.isAircraft || race.isLongboard ? '' : rimPicker();
      const spray = race.isAircraft || race.isLongboard ? '' : sprayPicker(settings.spray, settings.sprayPhoto);
      const wardrobe = race.isLongboard || race.isMTB ? outfitPicker(race.isMTB ? '骑手服装' : '滑手服装') : '';
      const heading = this.dialog.querySelector('.garage-heading');
      const grid = this.dialog.querySelector('.catalog-grid');
      const helmet = mode === 'car' && !race.isAircraft ? driverHelmetPicker() : helmetPicker(mode);
      const extras = rims + spray + wardrobe + helmet;
      if (heading && grid) {
        const expanded = !!extras && window.matchMedia('(min-width: 1024px)').matches;
        heading.insertAdjacentHTML('beforeend', `<div class="garage-actions">
          <button type="button" class="garage-toggle" aria-controls="garage-appearance" aria-expanded="${expanded}">${icon('settings')}外观设置</button>
          ${entry}</div>`);
        grid.insertAdjacentHTML('beforebegin', `<aside class="garage-tools" id="garage-appearance" aria-label="外观设置"${expanded ? '' : ' hidden'}>
          <div class="garage-current">当前载具<strong>${race.vehicle.name}</strong></div>
          ${liveryPicker(race)}${extras}</aside>`);
        const toggle = heading.querySelector('.garage-toggle')!;
        const panel = this.dialog.querySelector<HTMLElement>('#garage-appearance')!;
        toggle.addEventListener('click', () => {
          panel.hidden = !panel.hidden;
          toggle.setAttribute('aria-expanded', String(!panel.hidden));
        });
      } else {
        grid?.insertAdjacentHTML('beforebegin', `<div class="garage-tools">${liveryPicker(race)}${entry}${extras}</div>`);
      }
      if (rims) bindRimPicker(this.dialog, () => this.onSetting('livery'))(race.vehicleId);
      if (spray) bindSprayPicker(this.dialog, (id, photo) => {
        settings.sprayPhoto = photo;
        settings.spray = id;
        saveSettings();
        this.onSetting('livery');
      });
      if (mode !== 'car') {
        refreshHelmetPaint(this.dialog);
        this.dialog.querySelector('.helmet-picker')?.addEventListener('change', event => {
          const input = event.target;
          if (!(input instanceof HTMLInputElement)) return;
          if (input.name === 'helmet-smoke' || input.name === 'helmet-smoke-color') {
            const side = input.dataset.side;
            if (side !== 'left' && side !== 'right') return;
            const smoke = settings.helmetSmoke[mode][side];
            if (input.name === 'helmet-smoke') smoke.enabled = input.checked;
            else smoke.color = input.value;
            saveSettings();
            return;
          }
          const current = settings.helmets[mode];
          if (input.name === 'helmet-ribbons') settings.helmets[mode] = { ...current, ribbons: input.checked };
          else if (input.checked && isHelmet(input.value)) settings.helmets[mode] = { ...current, style: input.value };
          else return;
          refreshHelmetPaint(this.dialog);
          saveSettings();
          this.onSetting('helmet');
        });
      }
    }
    localizePanel(this.get('dialog-content'));
    this.dialog.dataset.page = type;
    this.dialog.scrollTop = 0;
    if (!this.dialog.open) this.dialog.showModal();
    if (type === 'events') this.dialog.querySelector<HTMLButtonElement>('.event-card[aria-pressed="true"]')?.focus();
    this.dialog.querySelectorAll<HTMLButtonElement>('[data-stage-filter]').forEach(button => button.addEventListener('click', () => {
      this.stageFilter = button.dataset.stageFilter as typeof this.stageFilter;
      this.openDialog('stage', race);
      this.dialog.querySelector<HTMLButtonElement>(`[data-stage-filter="${this.stageFilter}"]`)?.focus();
    }));
    this.dialog.querySelectorAll('select').forEach(select => select.addEventListener('change', () => {
      if (select.id === 'language-setting') {
        if (select.value !== 'en' && select.value !== 'zh-CN') return;
        this.changeLanguage(select.value, race);
        return;
      }
      if (select.name === 'driver-helmet') {
        changeDriverHelmet(select.value);
        this.onSetting('helmet');
        return;
      }
      if (select.hasAttribute('data-city-start')) {
        if (select.value) {
          const [id, index] = select.value.split('/');
          this.onSelect('stage', id, undefined, Number(index));
        }
        return;
      }
      if (select.id === '' && select.hasAttribute('data-map-group')) return;
      if (cameraKey && select.id === cameraSettingId) {
        if (cameraKey === 'miniCamera' && isMiniCamera(select.value)) settings.miniCamera = select.value;
        else if (isFollowCamera(select.value)) settings[cameraKey] = select.value;
        else return;
        saveSettings(); this.onSetting(cameraKey); return;
      }
      if (select.id === 'landscape-setting') {
        settings.landscape = parseLandscape(select.value);
        saveSettings(); this.onSetting('landscape'); return;
      }
      if (select.id === 'quality-setting') settings.quality = select.value === 'low' ? 'low' : 'standard';
      if (select.id === 'difficulty-setting') {
        settings.difficulty = parseDifficulty(select.value);
        this.dialog.querySelector('#difficulty-description')!.textContent = t(`${difficultyDescription(settings.difficulty, race.isMTB, race.hasRoadAI)} · 下次发车生效`);
      }
      if (select.id === 'ai-setting') settings.aiDifficulty = parseAIDifficulty(select.value);
      if (race.hasRoadAI && (select.id === 'difficulty-setting' || select.id === 'ai-setting')) {
        this.dialog.querySelector('#ai-description')!.textContent = t(aiDescription(settings.aiDifficulty, settings.difficulty));
      }
      saveSettings(); this.onSetting(select.id === 'quality-setting' ? 'quality' : 'difficulty');
    }));
    this.dialog.querySelectorAll<HTMLInputElement>('input[name="rider-pants-length"]').forEach(input => input.addEventListener('change', () => {
      if (!input.checked) return;
      settings.riderPantsLength = input.value === 'long' ? 'long' : 'short';
      saveSettings();
      this.onSetting('riderPantsLength');
    }));
    this.dialog.querySelectorAll<HTMLInputElement>('input[name="rider-pants-color"]').forEach(input => input.addEventListener('change', () => {
      if (!input.checked || !isPantsColor(input.value)) return;
      settings.riderPantsColor = input.value;
      this.dialog.querySelector<HTMLElement>('.outfit-picker')?.style.setProperty('--pants', pantsColors[input.value].color);
      saveSettings();
      this.onSetting('riderPantsColor');
    }));
    this.dialog.querySelectorAll<HTMLInputElement>('[data-toggle]').forEach(input => input.addEventListener('change', () => {
      const key = input.dataset.toggle as ToggleSetting;
      settings[key] = input.checked; saveSettings(); this.updateSound(); this.onSetting(key);
    }));
  }
  private changeLanguage(language: typeof settings.language, race: Race) {
    settings.language = language;
    saveSettings();
    this.onSetting('language');
    this.refreshShell();
    this.updateSound();
    this.updateRecording(...this.recording);
    this.get('toast').classList.add('hidden');
    // Redraw cached labels even while the settings dialog has paused the race.
    this.ghostTimes.length = 0;
    this.nextLeaderboardUpdate = 0;
    for (const { dot, line } of this.mapMarkers.values()) { dot.remove(); line.remove(); }
    this.mapMarkers.clear();
    this.setSelection(race);
    this.openDialog('settings', race);
    this.dialog.querySelector<HTMLSelectElement>('#language-setting')?.focus();
  }

  private toggle(key: ToggleSetting, label: string, detail: string) {
    return `<label class="setting-row"><span><strong>${label}</strong><small>${detail}</small></span><span class="toggle"><input type="checkbox" data-toggle="${key}" ${settings[key] ? 'checked' : ''}><i></i></span></label>`;
  }
  closeDialog(focus?: 'start') {
    this.dialog.close();
    if (focus === 'start') this.get('start-button').focus();
  }
}
