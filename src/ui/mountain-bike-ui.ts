import { MTB_STAGES, stageDrop } from '../content/stages';
import { MOUNTAIN_BIKES } from '../content/vehicles';
import { bestTime, weatherLabel } from '../settings';
import type { Race } from '../simulation/race';
import { stagePreview } from './stage-preview';
import { vehicleThumbnail } from './vehicle-thumbnail';

export function mountainBikeDialog(type: string, race: Race, time: (n: number | null) => string) {
  if (!race.isMTB || race.isFree || race.isMixed) return null;
  const selecting = race.phase === 'menu';
  const back = '<button class="secondary-button dialog-primary" data-action="close">返回</button>';
  if (type === 'stage') return `<span class="eyebrow">MTB / ${MTB_STAGES.length} TRAILS</span><h2>选择山地赛道</h2>
    <p class="dialog-intro">${selecting ? '初次骑行推荐风车草坡。海拔图中的圆点标记跳台，成绩按赛道和车型分别保存。' : '比赛已暂停，返回主菜单后可更换赛道。'}</p>
    <div class="catalog-grid">${MTB_STAGES.map(stage => {
      const selected = race.stageId === stage.id;
      const preview = stagePreview(stage);
      const roughness = stage.trailRoughness ?? 0;
      const bumps = roughness >= 1.1 ? '强烈颠簸' : roughness >= .85 ? '明显颠簸' : roughness >= .6 ? '中等颠簸' : '轻微颠簸';
      const best = bestTime({ stageId: stage.id, vehicleId: race.vehicleId, mode: 'mtb',
        difficulty: race.difficulty, autoThrottle: race.autoThrottle });
      return `<button class="catalog-card ${selected ? 'selected' : ''}" data-stage="${stage.id}" aria-pressed="${selected}" ${selecting ? '' : 'disabled'}
          style="--terrain:${stage.theme.ground}55;--route:var(--gold)">
        <span class="catalog-top"><span>${stage.number} / ${stage.english}</span><b>${stage.level}</b></span>
        ${preview.html}<strong>${stage.name}</strong>
        <span class="catalog-specs">${(preview.length / 1000).toFixed(2)} KM · 落差 ${stageDrop(stage)} M · 路宽 ${stage.roadWidth} M</span>
        <span class="catalog-description">${stage.description}</span>
        <span class="catalog-record">${stage.surface} · ${bumps} · ${weatherLabel(stage)}</span>
        <span class="catalog-record">金牌 ${time(preview.length / stage.goldSpeed)} · 当前车型最佳 ${time(best)}</span>
        <span class="catalog-choice">${selected ? '当前赛道 ✓' : selecting ? '选择此赛道 →' : '未选用'}</span>
      </button>`;
    }).join('')}</div>${back}`;
  if (type === 'garage') return `<span class="eyebrow">DOWNHILL MTB / ${race.vehicle.name}</span><h2>山地车与装备</h2>
    <p class="dialog-intro">${race.phase === 'menu' ? '选择车型后自动保存。服装和头盔与长板速降共用。' : '返回主菜单后可更换车型。'}</p>
    <div class="catalog-grid mtb-garage">
      ${MOUNTAIN_BIKES.map(vehicle => {
        const selected = vehicle.id === race.vehicleId;
        const suspension = vehicle.bike?.rigidFork ? '刚性前叉' : vehicle.bike?.hardtail ? '前叉避震' : '前后避震';
        const specs = [vehicle.weight + ' KG', suspension, vehicle.bike?.wheelLabel].filter(Boolean).join(' · ');
        return `<button class="catalog-card vehicle-card ${selected ? 'selected' : ''}" data-vehicle="${vehicle.id}" aria-pressed="${selected}" ${race.phase === 'menu' ? '' : 'disabled'}>
          <span class="catalog-top">${vehicle.type}<b>${vehicle.topSpeed} KM/H</b></span>
          ${vehicleThumbnail(vehicle)}<strong>${vehicle.name}</strong>
          <span class="catalog-specs">${specs}</span>
          <span class="catalog-description">${vehicle.description}</span>
          <span class="catalog-choice">${selected ? '当前用车' : race.phase === 'menu' ? '选择这辆车 →' : '未选用'}</span>
        </button>`;
      }).join('')}
    </div>${back}`;
  if (type === 'controls') return `<span class="eyebrow">DOWNHILL MTB</span><h2>沿着橙色赛道带下山</h2>
    <p class="dialog-intro">倒计时结束后，与 5 名 AI 骑手同时出发。依次通过 ${race.checkpointCount} 个计时点，按谷底冲线顺序排名。</p>
    <div class="controls-list">
      <div><span><kbd>W</kbd> / <kbd>↑</kbd></span><strong>坐姿踩踏</strong></div>
      <div><kbd>F</kbd><strong>按住站起来蹬车，松开坐回车座</strong></div>
      <div><kbd>J</kbd><strong>跳过石头、树根和坑洼，落地后可再跳</strong></div>
      <div><span><kbd>K</kbd> / <kbd>L</kbd></span><strong>前空翻 / 后空翻，按一次自动起跳并翻一圈</strong></div>
      <div><span><kbd>G</kbd> / <kbd>H</kbd></span><strong>左旋 / 右旋 360°，按一次自动起跳转体</strong></div>
      <div><span><kbd>U</kbd> <kbd>I</kbd> <kbd>O</kbd></span><strong>空中甩尾 / 侧压车身 / 双脚离踏</strong></div>
      <div><span><kbd>A</kbd> <kbd>D</kbd> / <kbd>←</kbd> <kbd>→</kbd></span><strong>转向压弯</strong></div>
      <div><span><kbd>S</kbd> / <kbd>↓</kbd></span><strong>双轮制动，可刹停</strong></div>
      <div><kbd>SPACE</kbd><strong>后刹，转向时可甩尾</strong></div>
      <div><kbd>SHIFT</kbd><strong>按住收身加速，氮气无限</strong></div>
      <div><kbd>C</kbd><strong>跟随 / 近距 / 贴身 / 低位</strong></div>
      <div><kbd>R</kbd><strong>回到林道中央，罚时 5 秒</strong></div>
      <div><kbd>ESC</kbd><strong>暂停或继续</strong></div>
    </div><p class="driver-tip">摆正前轮，在障碍前按 J 或点「跳跃」。车速越快，起跳要越早。跳起或飞坡后，按键或点亮起的按钮选一个特技。落地前自动收回，着地后再转向或刹车。</p>${back}`;
  return null;
}
