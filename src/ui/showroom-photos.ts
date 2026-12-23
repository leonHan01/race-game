import photos from '../content/showroom-photos.json';
import type { VehicleDefinition } from '../content/vehicles';

const angles = { front: '正面', side: '侧面', rear: '后面', top: '俯视' } as const;
type Angle = keyof typeof angles;
interface PhotoSet {
  subject: string;
  kind: string;
  views: Partial<Record<Angle, { file: string; label?: string }>>;
  // A supplementary photo can be opened separately when there is no overhead shot.
  supplement?: { file: string; label: string };
}

const galleries: Record<string, PhotoSet> = photos;

// A Velocity edition identifies its donor chassis, not the displayed body.
export function showroomPhotos(vehicle: VehicleDefinition): PhotoSet | undefined {
  const key = vehicle.velocity ? vehicle.id : vehicle.edition ?? vehicle.id;
  return galleries[key === 'amggtcc' ? 'amggt' : key];
}

export function photoPanel(set: PhotoSet | undefined) {
  if (!set || !Object.keys(set.views).length) {
    return `<div class="photo-empty">${set?.kind ?? '实车参考'}<span>暂无实拍</span></div>`;
  }
  const cards = (Object.keys(angles) as Angle[]).map(angle => {
    const supplement = angle === 'top' && !set.views.top ? set.supplement : undefined;
    const photo = supplement ?? set.views[angle];
    if (!photo) return `<div class="photo-missing">${angles[angle]} · 暂缺</div>`;
    const label = photo.label ?? angles[angle];
    const title = `${set.subject} · ${label}`;
    const src = `/showroom/${photo.file}.webp`;
    const id = supplement ? 'photo-supplement' : 'photo-' + angle;
    const preview = supplement
      ? `<button class="photo-missing photo-supplement" popovertarget="${id}">正俯视 · 暂缺<span>查看${label}</span></button>`
      : `<button class="photo-preview" popovertarget="${id}" aria-label="放大查看 ${title}" title="${title}">
          <img src="${src}" decoding="async" alt=""><span>${label}</span>
        </button>`;
    return `${preview}
    <div class="photo-zoom" id="${id}" popover>
      <button popovertarget="${id}" popovertargetaction="hide" aria-label="关闭大图">
        <img src="${src}"${supplement ? ' loading="lazy"' : ''} decoding="async" alt="${title}"><span>${title}</span><b aria-hidden="true">×</b>
      </button>
    </div>`;
  }).join('');
  return `<div class="photo-heading">${set.kind}<strong title="${set.subject}">${set.subject}</strong></div>${cards}`;
}
