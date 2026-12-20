import { stageDrop } from '../content/stages';
import type { Race } from '../simulation/race';
import { stagePreview } from './stage-preview';
import { vehicleThumbnail } from './vehicle-thumbnail';

export function mountainBikeDialog(type: string, race: Race, time: (n: number | null) => string) {
  if (!race.isMTB) return null;
  const stage = race.track.definition;
  const back = '<button class="secondary-button dialog-primary" data-action="close">返回</button>';
  if (type === 'stage') return `<span class="eyebrow">MTB / ${stage.english}</span><h2>${stage.name}</h2>
    <p class="dialog-intro">${stage.description}</p>
    <div class="catalog-card" style="--terrain:#213427;--route:var(--gold)">
      <div class="catalog-top"><b>${(race.track.length / 1000).toFixed(2)} KM · 落差 ${stageDrop(stage)} M</b>金牌目标 ${time(race.targetTime)}</div>
      ${stagePreview(stage).html}
    </div>${back}`;
  if (type === 'garage') return `<span class="eyebrow">DOWNHILL / ${race.vehicle.type}</span><h2>${race.vehicle.name}</h2>
    <p class="dialog-intro">${race.vehicle.description}${race.phase === 'menu' ? ' 服装和头盔与长板速降共用，在这里换装会同步到两种玩法。' : ''}</p>
    <div class="catalog-grid mtb-garage">
      ${vehicleThumbnail(race.vehicle)}
      <div class="catalog-card"><strong>${race.vehicle.weight} KG</strong>
        <span>29 英寸车轮 · 前后碟刹</span><span>前后避震 · 1.24 米轴距</span>
        <span>极速 ${race.vehicle.topSpeed} KM/H</span></div>
    </div>${back}`;
  if (type === 'controls') return `<span class="eyebrow">DOWNHILL MTB</span><h2>沿着橙色赛道带下山</h2>
    <p class="dialog-intro">倒计时结束后，与 5 名 AI 骑手同时出发。依次通过 ${race.checkpointCount} 个计时点，按谷底冲线顺序排名。</p>
    <div class="controls-list">
      <div><span><kbd>W</kbd> / <kbd>↑</kbd></span><strong>踩踏起步或出弯加速</strong></div>
      <div><span><kbd>A</kbd> <kbd>D</kbd> / <kbd>←</kbd> <kbd>→</kbd></span><strong>转向压弯</strong></div>
      <div><span><kbd>S</kbd> / <kbd>↓</kbd></span><strong>双轮制动，可刹停</strong></div>
      <div><kbd>SPACE</kbd><strong>后刹，转向时可甩尾</strong></div>
      <div><kbd>SHIFT</kbd><strong>停止踩踏，收身减小风阻</strong></div>
      <div><kbd>C</kbd><strong>切换跟随与低位视角</strong></div>
      <div><kbd>R</kbd><strong>回到林道中央，罚时 5 秒</strong></div>
      <div><kbd>ESC</kbd><strong>暂停或继续</strong></div>
    </div><p class="driver-tip">进弯前先减速。遇到土坡，提前摆正前轮，高速过坡会自然腾空。落地后再转向或刹车。</p>${back}`;
  return null;
}
