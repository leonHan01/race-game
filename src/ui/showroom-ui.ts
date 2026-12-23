import { driverHelmetPicker } from './driver-helmet-picker';
import { rimPicker } from './rim-picker';
import type { PaintChoice } from '../content/shared-wraps';
import { sprayPicker } from './spray-picker';
import { featuredBrandCount, showroomBrands, showroomModels } from './showroom-catalog';
import { showroomSourceLight } from './showroom-source';
import { vehicleThumbnail } from './vehicle-thumbnail';

export { showroomModels } from './showroom-catalog';

const levels = ['品牌', '车型', '涂装'];

export const showroomEntry = `<button class="showroom-entry" data-action="showroom" aria-label="360 度车辆欣赏" aria-haspopup="dialog"><b>360°</b><span>车辆欣赏</span></button>`;

export function showroomPage(spray: PaintChoice = 'none', photo = true) {
  const brands = showroomBrands.map(brand =>
    `<button aria-pressed="false"><span>${brand.name}</span><b>${brand.models.length}</b></button>`);
  const more = brands.slice(featuredBrandCount);
  return `<section class="showroom" aria-label="车辆欣赏">
    <div>
      <header>
        <div class="eyebrow"><span class="tiny-line"></span>车辆欣赏 · 360° <span data-index></span></div>
        <div class="showroom-picker">
          <button data-view="previous" aria-label="上一辆" aria-keyshortcuts="[" title="上一辆 [">‹</button>
          <button class="showroom-current" aria-controls="showroom-list" aria-expanded="true" title="按品牌、车型、涂装选择" aria-label="选择欣赏车辆"></button>
          <button data-view="next" aria-label="下一辆" aria-keyshortcuts="]" title="下一辆 ]">›</button>
        </div>
        <div class="showroom-demo">
          <button type="button" class="showroom-use" data-action="showroom-use" title="将当前车辆和涂装设为比赛用车，返回首页">选用并返回首页</button>
          <button type="button" class="showroom-satisfied" aria-pressed="false" title="标记当前车型满意，后续跳过优化。再次点击取消" disabled>满意</button>
          <button type="button" class="showroom-flag" aria-pressed="false" title="标记当前车型不够逼真，再次点击取消">不够逼真</button>
          <button data-view="driver" aria-pressed="false">驾驶员特写</button>
          <button data-view="demo" aria-pressed="false">动作演示</button>
        </div>
        <div class="showroom-save-status" role="status" hidden></div>
        <div class="showroom-specs" aria-live="polite"></div>
      </header>
      <div id="showroom-list" aria-label="选择欣赏车辆" role="group">
        <div class="showroom-browser">
          <div class="showroom-tabs" role="tablist" aria-label="选择车辆">
            ${levels.map((label, i) => `<button role="tab" id="showroom-tab-${i}" aria-controls="showroom-panel-${i}" aria-selected="${!i}" tabindex="${i ? -1 : 0}">${label}<strong></strong></button>`).join('')}
          </div>
          <input type="search" placeholder="搜索车名、拼音或首字母" aria-label="搜索车名、拼音或首字母" autocomplete="off" spellcheck="false">
          <button type="button" class="showroom-flag-filter" aria-pressed="false" title="只看标记为不够逼真的车型">红灯 0</button>
          <button type="button" class="showroom-satisfied-filter" aria-pressed="false" title="只看已标记满意的车型">满意 0</button>
          <button class="showroom-collapse" aria-label="收起选车面板">收起 ⌃</button>
        </div>
        <div role="tabpanel" id="showroom-panel-0" aria-labelledby="showroom-tab-0">
          ${brands.slice(0, featuredBrandCount).join('')}
          <button class="showroom-more" aria-expanded="false" aria-controls="showroom-more-brands"${more.length ? '' : ' hidden'}>更多品牌 · ${more.length}</button>
          <div id="showroom-more-brands" hidden>${more.join('')}</div>
        </div>
        <div role="tabpanel" id="showroom-panel-1" aria-labelledby="showroom-tab-1" hidden></div>
        ${sprayPicker(spray, photo)}
        <div role="tabpanel" id="showroom-panel-2" aria-labelledby="showroom-tab-2" hidden></div>
        <div class="showroom-results" role="group" aria-label="搜索结果" hidden>
          ${showroomModels.map(v => `<button data-model="${v.id}" aria-pressed="false">${vehicleThumbnail(v)}${showroomSourceLight(v)}<span>${v.name}</span></button>`).join('')}
          <p role="status" hidden>没有匹配的车辆</p>
        </div>
      </div>
    </div>
    <div class="showroom-stage" tabindex="0" aria-label="拖动或按方向键旋转，滚轮、双指或加减键缩放">
      <span role="status"></span>
    </div>
    <aside class="showroom-photos" aria-label="车辆参考图片"></aside>
    <footer>
      <div class="showroom-tools" role="group" aria-label="车辆与视角">
        <div class="showroom-switches" role="group" aria-label="车辆控制">
          <button data-view="lights" aria-pressed="true">车灯</button>
          <button data-view="hazards" aria-pressed="false">双闪</button>
          <button data-view="doors" aria-pressed="false">车门</button>
          <button data-view="hood" aria-pressed="false">引擎盖</button>
          <button data-view="trunk" aria-pressed="false">后备箱</button>
        </div>
        ${driverHelmetPicker()}
        ${rimPicker()}
        <button data-view="front">车头</button><button data-view="side">侧面</button><button data-view="rear">车尾</button>
        <button data-view="auto" aria-pressed="false">自动旋转</button>
        <button data-view="out" aria-label="缩小">−</button><button data-view="in" aria-label="放大">+</button>
        <button data-view="reset">复位</button>
      </div>
      <small>[ 上一辆 · ] 下一辆 · 拖动旋转 · 滚轮或双指缩放 · 回车恢复距离 · 双击复位</small>
    </footer>
  </section>`;
}
