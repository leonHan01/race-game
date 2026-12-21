export const DIFFICULTIES = [
  { id: 'easy', name: '简单', description: '抓地更稳，对手更慢，跟车更宽松', grip: 8, pace: 0.74, cornerGrip: 1, driftSkill: 0, acceleration: 0.78, headway: 0.85, laneHold: 1.8 },
  { id: 'medium', name: '中等', description: '均衡抓地，对手会预判弯道并适度漂移', grip: 6.5, pace: 0.91, cornerGrip: 1.2, driftSkill: 0.6, acceleration: 1, headway: 0.65, laneHold: 1.4 },
  { id: 'hard', name: '困难', description: '高手 AI 预判起漂、连续换向、蓄氮出弯', grip: 4, pace: 1.12, cornerGrip: 1.8, driftSkill: 1, acceleration: 1.4, headway: 0.4, laneHold: 0.8 },
] as const;

export type Difficulty = typeof DIFFICULTIES[number]['id'];
export type DifficultyProfile = typeof DIFFICULTIES[number];
export const difficultyProfile = (difficulty: Difficulty): DifficultyProfile => DIFFICULTIES.find(profile => profile.id === difficulty) ?? DIFFICULTIES[1];

/** Keep existing browser preferences when upgrading from the two-level menu. */
export function parseDifficulty(value: unknown): Difficulty {
  if (value === 'easy') return 'easy';
  if (value === 'hard' || value === 'pro') return 'hard';
  return 'medium';
}

// Road rivals can be tuned independently of player grip and challenge timers.
// Launch speed and the clear speed margin are in m/s. Cooldown is in seconds.
export const ROAD_AI = {
  easy: {
    id: 'easy', name: '简单', description: '留足车距，在长直道短暂喷氮',
    pace: .81, cornerGrip: 1.15, driftSkill: .3, acceleration: .95, headway: .8, laneHold: 1.7,
    initialNitro: 30, launchSpeed: 24, margin: 10, cooldown: 2.4, braking: .42, anticipation: 1.65,
  },
  medium: {
    id: 'medium', name: '中等', description: '主动超车，漂移蓄氮后出弯加速',
    pace: .915, cornerGrip: 1.78, driftSkill: .65, acceleration: 1.25, headway: .57, laneHold: 1.2,
    initialNitro: 50, launchSpeed: 18, margin: 6, cooldown: 1.4, braking: .43, anticipation: 1.6,
  },
  hard: {
    id: 'hard', name: '困难', description: '切弯心，利用短直道喷氮抢位',
    pace: 1.16, cornerGrip: 1.95, driftSkill: 1, acceleration: 1.5, headway: .4, laneHold: .8,
    initialNitro: 60, launchSpeed: 15, margin: 5, cooldown: .8, braking: .6, anticipation: 1.2,
  },
  master: {
    id: 'master', name: '大师', description: '满氮发车，晚刹入弯，回正后迅速冲刺',
    pace: 1.26, cornerGrip: 2.2, driftSkill: 1, acceleration: 1.7, headway: .34, laneHold: .65,
    initialNitro: 100, launchSpeed: 12, margin: 3, cooldown: .55, braking: .68, anticipation: 1.2,
  },
} as const;

export type RoadAILevel = keyof typeof ROAD_AI;
export type AIDifficulty = 'auto' | RoadAILevel;
export type RoadAIProfile = typeof ROAD_AI[RoadAILevel];
export function parseAIDifficulty(value: unknown): AIDifficulty {
  return typeof value === 'string' && Object.hasOwn(ROAD_AI, value) ? value as RoadAILevel : 'auto';
}
