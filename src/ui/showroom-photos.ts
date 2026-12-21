import photos from '../content/showroom-photos.json';
import type { VehicleDefinition } from '../content/vehicles';

const angles = { front: '正面', side: '侧面', rear: '后面', top: '俯视' } as const;
type Angle = keyof typeof angles;
interface PhotoSet {
  subject: string;
  kind: string;
  views: Partial<Record<Angle, { file: string; label?: string }>>;
}

const galleries: Record<string, PhotoSet> = photos;

// A Velocity edition identifies its donor chassis, not the displayed body.
export function showroomPhotos(vehicle: VehicleDefinition): PhotoSet | undefined {
  const key = vehicle.velocity ? vehicle.id : vehicle.edition ?? vehicle.id;
  return galleries[key];
}

export function photoPanel(set: PhotoSet | undefined) {
  if (!set || !Object.keys(set.views).length) {
    return `<div class="photo-empty">${set?.kind ?? '实车参考'}<span>暂无实拍</span></div>`;
  }
  const cards = (Object.keys(angles) as Angle[]).map(angle => {
    const photo = set.views[angle];
    if (!photo) return `<div class="photo-missing">${angles[angle]} · 暂缺</div>`;
    const label = photo.label ?? angles[angle];
    const title = `${set.subject} · ${label}`;
    const src = `/showroom/${photo.file}.webp`;
    return `<button class="photo-preview" popovertarget="photo-${angle}" aria-label="放大查看 ${title}" title="${title}">
      <img src="${src}" decoding="async" alt=""><span>${label}</span>
    </button>
    <div class="photo-zoom" id="photo-${angle}" popover>
      <button popovertarget="photo-${angle}" popovertargetaction="hide" aria-label="关闭大图">
        <img src="${src}" decoding="async" alt="${title}"><span>${title}</span><b aria-hidden="true">×</b>
      </button>
    </div>`;
  }).join('');
  return `<div class="photo-heading">${set.kind}<strong title="${set.subject}">${set.subject}</strong></div>${cards}`;
}
