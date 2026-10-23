import type { StageDefinition } from './stages';

export type EventId = 'race' | 'elimination' | 'survival' | 'drift' | 'stunt' | 'air-obstacles' | 'pursuit';
export type PursuitRole = 'escape' | 'chase';
export const EVENTS: Record<EventId, { name: string; brief: string }> = {
  race: { name: '标准竞速', brief: '按顺序通过检查点，与五位车手争夺冲线名次。' },
  elimination: { name: '末位淘汰赛', brief: '每 30 秒淘汰最后一名，闭环连续绕圈，坚持到只剩你。' },
  survival: { name: '极限续时赛', brief: '通过检查点获得续时，奖励逐段减少；在时间耗尽前冲线。' },
  drift: { name: '漂移积分赛', brief: '90 秒内向前漂移连击，收回漂移保存分数；碰撞会丢失本次连击。' },
  stunt: { name: '特技闯关', brief: '依次完成远跳、滞空、精准落地三关；每关需要不同的跳台。' },
  'air-obstacles': { name: '空中障碍赛', brief: '穿过移动空门、避开红色障碍；从门环中心通过可获得额外分数。' },
  pursuit: { name: '追逐逃脱', brief: '逃脱者冲向终点，追击者贴近目标持续锁定；可选择两种角色。' },
};
export const EVENT_IDS = Object.keys(EVENTS) as EventId[];
export const parseEvent = (value: unknown): EventId => typeof value === 'string' && Object.hasOwn(EVENTS, value) ? value as EventId : 'race';
export function eventStageAllowed(id: EventId, stage: StageDefinition) {
  if (id === 'elimination') return Boolean(stage.closed) && !stage.downhill;
  if (id === 'drift') return Boolean(stage.closed) && !stage.flight && !stage.downhill;
  if (id === 'stunt') return !stage.flight && !stage.downhill && (stage.jumps?.length ?? 0) >= 3;
  if (id === 'air-obstacles') return Boolean(stage.flight);
  if (id === 'pursuit') return !stage.flight && !stage.downhill && !stage.closed;
  return true;
}
