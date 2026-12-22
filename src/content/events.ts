import type { StageDefinition } from './stages';

export type EventId = 'race' | 'mixed' | 'free';
export const EVENTS: Record<EventId, { name: string; brief: string }> = {
  race: { name: '标准竞速', brief: '按顺序通过检查点，与五位车手争夺冲线名次。' },
  mixed: { name: '混合竞速', brief: '任选载具，和五名电脑对手争夺第一。对手的载具每场随机分配。' },
  free: { name: '自由探索', brief: '独自探索无限地图，没有计时、对手或终点。' },
};
export const EVENT_IDS = Object.keys(EVENTS) as EventId[];
export const parseEvent = (value: unknown): EventId => typeof value === 'string' && Object.hasOwn(EVENTS, value) ? value as EventId : 'race';
export function eventStageAllowed(id: EventId, stage: StageDefinition) {
  if (id === 'free' || stage.freeRoam) return id === 'free' && Boolean(stage.freeRoam);
  if (stage.bikeTrail) return id === 'race';
  if (id === 'mixed') return !stage.flight && !stage.downhill && !stage.venue && !stage.jumps?.length;
  return id === 'race';
}
