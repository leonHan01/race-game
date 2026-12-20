import { MTB, OFFROAD_VEHICLES, VEHICLES } from '../content/vehicles';
import { vehicleThumbnail } from './vehicle-thumbnail';

const groups = [
  { label: '公路与拉力', models: VEHICLES.filter(v => v.mode === 'car') },
  { label: '山地越野', models: OFFROAD_VEHICLES },
  { label: '山地自行车', models: [MTB] },
  { label: '摩托车', models: VEHICLES.filter(v => v.mode === 'motorcycle') },
];

export const showroomModels = groups.flatMap(group => group.models);

export const showroomEntry = `<button class="showroom-entry" data-action="showroom" aria-label="360 度车辆欣赏" aria-haspopup="dialog"><b>360°</b><span>车辆欣赏</span></button>`;

export function showroomPage() {
  return `<section class="showroom" aria-label="车辆欣赏">
    <header>
      <div class="eyebrow"><span class="tiny-line"></span>车辆欣赏 · 360° <span data-index></span></div>
      <div class="showroom-picker">
        <button data-view="previous" aria-label="上一辆">‹</button>
        <button class="showroom-current" popovertarget="showroom-list" aria-label="选择欣赏车辆"></button>
        <div id="showroom-list" popover aria-label="选择欣赏车辆" role="group">
          ${groups.map(group => `<h3>${group.label}</h3>${group.models.map(v =>
            `<button data-model="${v.id}" aria-pressed="false">${vehicleThumbnail(v)}<span>${v.name}</span></button>`).join('')}`).join('')}
        </div>
        <button data-view="next" aria-label="下一辆">›</button>
      </div>
      <div class="showroom-demo">
        <button data-view="driver" aria-pressed="false">驾驶员特写</button>
        <button data-view="demo" aria-pressed="false">动作演示</button>
      </div>
      <div class="showroom-specs" aria-live="polite"></div>
    </header>
    <div class="showroom-stage" tabindex="0" aria-label="拖动或按方向键旋转，滚轮、双指或加减键缩放">
      <span role="status"></span>
    </div>
    <footer>
      <div class="showroom-tools" role="group" aria-label="欣赏视角">
        <button data-view="front">车头</button><button data-view="side">侧面</button><button data-view="rear">车尾</button>
        <button data-view="auto" aria-pressed="false">自动旋转</button>
        <button data-view="out" aria-label="缩小">−</button><button data-view="in" aria-label="放大">+</button>
        <button data-view="reset">复位</button>
      </div>
      <small>拖动旋转 · 滚轮或双指缩放 · 回车恢复距离 · 双击复位</small>
    </footer>
  </section>`;
}
