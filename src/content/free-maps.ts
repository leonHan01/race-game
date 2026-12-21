import { FREE_STAGES } from './free-roam';
import { FLIGHT_STAGES } from './flight-stages';
import { DOWNHILL_STAGES, MTB_STAGES, STAGES, type StageDefinition } from './stages';

// Share course geometry and scenery, but leave the original race rules untouched.
function exploreCourse(stage: StageDefinition): StageDefinition {
  const description = stage.velocity ? stage.description : stage.venue ? '场馆四面开放，可以穿过场地，继续向场外探索。'
    : stage.flight ? '沿水道探索岸边和山谷，也可以离开航线自由穿行。'
    : stage.bikeTrail ? '沿山地林道和土坡骑行，也可以离开小径，探索两侧的山野。'
    : stage.closed ? '沿环线绕行，或切入内场和周围的开阔地。'
    : stage.description;
  return { ...stage, description, freeRoam: true, freeCourse: true };
}

export const FREE_MAP_GROUPS = [
  { label: '开放世界', maps: FREE_STAGES },
  { label: '公路', maps: STAGES.filter(stage => !stage.venue).map(exploreCourse) },
  { label: '场馆', maps: STAGES.filter(stage => stage.venue).map(exploreCourse) },
  { label: '山地车', maps: MTB_STAGES.map(exploreCourse) },
  { label: '长板', maps: DOWNHILL_STAGES.map(exploreCourse) },
  { label: '飞行', maps: FLIGHT_STAGES.map(exploreCourse) },
];
export const FREE_MAPS = FREE_MAP_GROUPS.flatMap(group => group.maps);
export const getFreeMap = (id: unknown) => FREE_MAPS.find(map => map.id === id) ?? FREE_STAGES[0];
