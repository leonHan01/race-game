import { CARPET, CLOUD, SWORD, type MagicRide } from './magic-rides';
import type { LongboardMotion } from '../simulation/longboard-motion';
import { SKYBOARD, skyboardContactSource } from './skyboard';
import type { VehicleId } from './vehicles';

export type AirframePoint = readonly [number, number, number];
export type AirframeOutline = readonly (readonly [number, number])[];
/** Cross sections in model coordinates, from nose to tail. */
type BodySection = readonly [z: number, halfWidth: number, centerY: number, rise: number, drop: number];
export interface AirframeSurface {
  kind: 'wing' | 'tailplane' | 'canard' | 'strake';
  outline: AirframeOutline; height: number; thickness: number;
}
export interface AirframeDefinition {
  id: VehicleId; style: string;
  length: number; faceted: boolean;
  wing: AirframeOutline; tailplane?: AirframeOutline; tailHeight?: number; canard?: AirframeOutline; strake?: AirframeOutline;
  fin: AirframeOutline; finX: readonly number[]; cant: number;
  engineX: readonly number[]; engineScale: number; nozzle: 'round' | 'rectangular';
  inlet: readonly [x: number, y: number, z: number, scale: number];
  sections: readonly BodySection[];
  finish: { color: string; name: string; accent: string; glass: string; number: string };
  sweep?: { pivotX: number; pivotZ: number; min: number; max: number; startSpeed: number; endSpeed: number };
  canopy: { frameless?: boolean; width: number; height: number; length: number; z: number; seats?: 2 };
}

const falcon: AirframeDefinition = {
  id: 'falcon', style: '双发后掠翼', length: 1, faceted: false,
  wing: [[0.52, -1.7], [3.05, 1.1], [3.05, 1.65], [0.55, 1.15]],
  tailplane: [[0.42, 1.7], [1.85, 2.65], [1.7, 3.3], [0.42, 2.85]],
  strake: [[0.25, -3.05], [0.91, -0.95], [1.15, -0.3], [0.56, 0.32]],
  fin: [[1.2, 0], [2.2, 1.7], [2.8, 1.7], [3.1, 0]], finX: [-0.52, 0.52], cant: 0.19,
  engineX: [-0.46, 0.46], engineScale: 1, nozzle: 'round',
  inlet: [0.64, 0.23, -1.36, 1.19],
  sections: [[-4.6, 0, 0.41, 0, 0], [-3.96, 0.22, 0.46, 0.21, 0.21], [-3.43, 0.34, 0.485, 0.325, 0.325],
    [-2.82, 0.41, 0.49, 0.41, 0.38], [-2.16, 0.45, 0.49, 0.49, 0.43], [-1.54, 0.54, 0.49, 0.53, 0.45],
    [-0.85, 0.8, 0.49, 0.49, 0.46], [0.27, 0.91, 0.46, 0.43, 0.42], [1.33, 0.89, 0.46, 0.35, 0.37],
    [2.23, 0.78, 0.46, 0.29, 0.3], [2.58, 0.38, 0.46, 0.16, 0.21], [2.9, 0, 0.4, 0, 0]],
  finish: { color: '#92a6b6', name: '海雾蓝灰', accent: '#213956', glass: '#326586', number: '04' },
  canopy: { width: 0.33, height: 0.37, length: 0.98, z: -1.62 },
};

/** Authored planforms, shared by the model, hangar drawings, exhaust and contact hull. */
export const JET_AIRFRAMES: readonly AirframeDefinition[] = [
  { ...falcon, id: 'swift', style: '单发轻型', length: 0.92,
    wing: [[0.39, -1.25], [2.62, 0.39], [2.62, 0.91], [0.39, 1.17]],
    tailplane: [[0.35, 1.75], [1.42, 2.3], [1.32, 2.85], [0.3, 2.7]],
    strake: [[0.2, -2.5], [0.61, -0.9], [0.48, 0.25]],
    fin: [[1.15, 0], [2.04, 1.8], [2.55, 1.8], [2.95, 0]], finX: [0], cant: 0,
    engineX: [0], engineScale: 1.2,
    inlet: [0, 0.08, -1.56, 1.46],
    sections: [[-4.232, 0, 0.39, 0, 0], [-3.643, 0.18, 0.44, 0.19, 0.19], [-3.156, 0.31, 0.465, 0.295, 0.295],
      [-2.594, 0.37, 0.49, 0.4, 0.37], [-1.987, 0.41, 0.49, 0.46, 0.38], [-1.417, 0.44, 0.49, 0.52, 0.43],
      [-0.782, 0.56, 0.49, 0.48, 0.47], [0.248, 0.59, 0.46, 0.45, 0.49], [1.224, 0.52, 0.46, 0.4, 0.5],
      [2.052, 0.45, 0.46, 0.35, 0.52], [2.374, 0.36, 0.46, 0.25, 0.43], [2.668, 0, 0.36, 0, 0]],
    finish: { color: '#a8b3ba', name: '云灰红尾', accent: '#b8312b', glass: '#997844', number: '02' },
    canopy: { width: 0.29, height: 0.36, length: 0.89, z: -1.5 } },
  falcon,
  { ...falcon, id: 'comet', style: '鸭翼三角翼', length: 1.08,
    wing: [[0.35, -1.85], [3.05, 1.75], [3.05, 2.02], [0.35, 2.28]], tailplane: undefined, strake: undefined,
    canard: [[0.32, -2.55], [1.4, -1.98], [1.28, -1.55], [0.35, -1.75]],
    fin: [[1.25, 0], [2.22, 1.7], [2.72, 1.7], [3.25, 0]], finX: [0], cant: 0,
    engineX: [0], engineScale: 1.35,
    inlet: [0.539, 0.23, -1.34, 1.08],
    sections: [[-4.968, 0, 0.46, 0, 0], [-4.277, 0.18, 0.465, 0.195, 0.195], [-3.704, 0.32, 0.475, 0.305, 0.305],
      [-3.046, 0.38, 0.49, 0.42, 0.4], [-2.333, 0.45, 0.49, 0.48, 0.45], [-1.663, 0.55, 0.49, 0.51, 0.46],
      [-0.918, 0.65, 0.49, 0.46, 0.49], [0.292, 0.71, 0.46, 0.41, 0.52], [1.436, 0.66, 0.46, 0.36, 0.55],
      [2.408, 0.51, 0.46, 0.34, 0.58], [2.786, 0.39, 0.46, 0.23, 0.47], [3.132, 0, 0.36, 0, 0]],
    finish: { color: '#c3ae8c', name: '沙漠双色', accent: '#853d28', glass: '#345866', number: '06' },
    canopy: { width: 0.31, height: 0.35, length: 0.95, z: -1.95 } },
  { ...falcon, id: 'nomad', style: '前掠翼实验型', length: 1.02,
    wing: [[0.58, -0.06], [2.95, -1.45], [3.05, -0.81], [0.58, 1.72]], tailplane: undefined, strake: undefined,
    canard: [[0.32, -2.41], [1.38, -1.91], [1.27, -1.49], [0.32, -1.61]],
    fin: [[1.35, 0], [1.85, 1.4], [2.58, 1.4], [3.05, 0]], finX: [-0.6, 0.6], cant: 0.27,
    engineX: [-0.5, 0.5], engineScale: 1.05,
    inlet: [0.68, 0.22, -1.14, 1.24],
    sections: [[-4.692, 0, 0.42, 0, 0], [-4.039, 0.2, 0.45, 0.19, 0.19], [-3.499, 0.36, 0.48, 0.32, 0.32],
      [-2.876, 0.43, 0.49, 0.43, 0.4], [-2.203, 0.47, 0.49, 0.5, 0.46], [-1.571, 0.54, 0.49, 0.53, 0.47],
      [-0.867, 0.77, 0.49, 0.51, 0.48], [0.275, 0.93, 0.46, 0.5, 0.39], [1.357, 0.95, 0.46, 0.43, 0.35],
      [2.275, 0.84, 0.46, 0.32, 0.28], [2.632, 0.42, 0.46, 0.22, 0.25], [2.958, 0, 0.43, 0, 0]],
    finish: { color: '#464f59', name: '暗夜银翼', accent: '#d6e3ee', glass: '#467990', number: '09' },
    canopy: { width: 0.34, height: 0.38, length: 0.97, z: -1.55 } },
  { ...falcon, id: 'thunder', style: '长机身截击型', length: 1.15,
    wing: [[0.62, -1.35], [1.48, -0.72], [3.03, 1.75], [2.88, 2.25], [1.02, 1.05], [0.58, 0.8]],
    tailplane: [[0.5, 2.05], [1.98, 2.95], [1.78, 3.65], [0.45, 3.05]],
    strake: [[0.3, -2.85], [1.15, -1.1], [1.45, -0.25], [0.65, 0.4]],
    fin: [[1.6, 0], [2.5, 1.65], [3.05, 1.65], [3.55, 0]], finX: [-0.62, 0.62], cant: 0.12,
    engineX: [-0.56, 0.56], engineScale: 1.05,
    inlet: [0.75, 0.24, -1.63, 1.32],
    sections: [[-5.29, 0, 0.46, 0, 0], [-4.554, 0.18, 0.46, 0.2, 0.2], [-3.944, 0.31, 0.48, 0.32, 0.32],
      [-3.381, 0.38, 0.49, 0.42, 0.4], [-2.725, 0.42, 0.49, 0.49, 0.45], [-1.863, 0.55, 0.49, 0.5, 0.48],
      [-0.977, 0.83, 0.49, 0.49, 0.51], [0.31, 1.02, 0.46, 0.48, 0.45], [1.529, 1.05, 0.46, 0.46, 0.37],
      [2.564, 0.92, 0.46, 0.37, 0.31], [2.967, 0.41, 0.46, 0.16, 0.25], [3.335, 0, 0.41, 0, 0]],
    finish: { color: '#7c8f9b', name: '寒带灰', accent: '#d9e4e5', glass: '#426684', number: '08' },
    canopy: { width: 0.32, height: 0.36, length: 1.06, z: -1.96 } },
  { ...falcon, id: 'vortex', style: '隐身菱形翼', length: 1.02, faceted: true,
    wing: [[0.55, -1.72], [3.04, 0.4], [2.82, 1.05], [0.67, 1.35]],
    tailplane: [[0.63, 1.65], [1.92, 2.25], [1.45, 3.25], [0.52, 2.8]],
    strake: [[0.17, -3.35], [1.06, -1.62], [1.3, -0.25], [0.68, 0.65]],
    fin: [[1.28, 0], [1.92, 1.2], [2.64, 1.2], [3.15, 0]], finX: [-0.7, 0.7], cant: 0.4,
    engineX: [-0.53, 0.53], engineScale: 1.1, nozzle: 'rectangular',
    inlet: [0.77, 0.26, -1.7, 1.32],
    sections: [[-4.692, 0, 0.48, 0, 0], [-4.039, 0.24, 0.485, 0.175, 0.175], [-3.499, 0.4, 0.505, 0.275, 0.275],
      [-2.876, 0.49, 0.49, 0.41, 0.32], [-2.203, 0.61, 0.49, 0.48, 0.4], [-1.571, 0.87, 0.49, 0.51, 0.41],
      [-0.867, 1.12, 0.49, 0.44, 0.44], [0.275, 1.18, 0.46, 0.39, 0.38], [1.357, 1.12, 0.46, 0.3, 0.35],
      [2.275, 1, 0.46, 0.23, 0.33], [2.632, 0.55, 0.46, 0.14, 0.28], [2.958, 0, 0.41, 0, 0]],
    finish: { color: '#717d88', name: '钛灰折面', accent: '#c6d3da', glass: '#bb8c45', number: '22' },
    canopy: { width: 0.33, height: 0.32, length: 1, z: -1.66 } },
  { ...falcon, id: 'summit', style: '宽翼重型', length: 1.04,
    wing: [[0.6, -1.02], [2.97, -0.36], [3.1, -0.19], [3.1, 0.56], [2.96, 0.65], [0.6, 1.24]],
    tailplane: [[0.5, 1.9], [1.88, 2.39], [1.79, 3.03], [0.5, 3.07]],
    strake: [[0.33, -2.4], [0.98, -1.0], [0.78, 0.45]],
    fin: [[1.5, 0], [1.95, 1.5], [2.7, 1.5], [3.15, 0]], finX: [-0.82, 0.82], cant: 0.08,
    engineX: [-0.61, 0.61], engineScale: 1.15,
    inlet: [0.78, 0.21, -1.51, 1.48],
    sections: [[-4.784, 0, 0.4, 0, 0], [-4.118, 0.26, 0.47, 0.23, 0.23], [-3.567, 0.4, 0.485, 0.345, 0.345],
      [-2.933, 0.47, 0.49, 0.43, 0.44], [-2.246, 0.53, 0.49, 0.5, 0.47], [-1.602, 0.63, 0.49, 0.54, 0.5],
      [-0.884, 0.92, 0.49, 0.49, 0.54], [0.281, 1.09, 0.46, 0.46, 0.46], [1.383, 1.12, 0.46, 0.41, 0.38],
      [2.319, 0.92, 0.46, 0.32, 0.33], [2.683, 0.46, 0.46, 0.16, 0.27], [3.016, 0, 0.4, 0, 0]],
    finish: { color: '#b4c3cc', name: '浅空灰', accent: '#3c5466', glass: '#3c6583', number: '15' },
    canopy: { width: 0.35, height: 0.37, length: 1.01, z: -1.6 } },
  { ...falcon, id: 'manta', style: '无垂尾飞翼', length: 0.73, faceted: true,
    wing: [[0.38, -2.74], [3.15, 0.42], [3.15, 0.95], [2.36, 0.47], [1.58, 1.67], [1.23, 1.39], [0.86, 2.32], [0.38, 2.55]],
    tailplane: undefined, strake: undefined, finX: [], cant: 0,
    engineX: [-0.54, 0.54], engineScale: 1.18, nozzle: 'rectangular',
    inlet: [0.73, 0.24, -1.46, 1.24],
    sections: [[-3.28, 0, 0.47, 0, 0], [-3.01, 0.24, 0.495, 0.155, 0.155], [-2.75, 0.44, 0.515, 0.255, 0.255],
      [-2.397, 0.55, 0.49, 0.39, 0.32], [-1.836, 0.71, 0.49, 0.49, 0.4], [-1.309, 0.98, 0.49, 0.5, 0.42],
      [-0.816, 1.49, 0.49, 0.41, 0.42], [-0.034, 1.77, 0.46, 0.3, 0.33], [0.646, 1.36, 0.46, 0.23, 0.31],
      [1.351, 1.15, 0.46, 0.19, 0.34], [1.938, 0.84, 0.46, 0.1, 0.29], [2.38, 0, 0.43, 0, 0]],
    finish: { color: '#465863', name: '深海蓝黑', accent: '#90aabb', glass: '#849d9f', number: '48' },
    canopy: { width: 0.35, height: 0.25, length: 0.8, z: -1.65 } },
  { ...falcon, id: 'kestrel', style: '双三角翼', length: 1.01,
    wing: [[0.33, -2.8], [1.3, -1.1], [3, 0.45], [3, 1.45], [0.45, 1.95]],
    tailplane: undefined, strake: undefined,
    fin: [[1.05, 0], [1.95, 1.55], [2.55, 1.55], [3, 0]], finX: [0], cant: 0,
    engineX: [0], engineScale: 1.28,
    inlet: [0.55, 0.24, -1.5, 1.12],
    sections: [[-4.646, 0, 0.42, 0, 0], [-4, 0.21, 0.435, 0.215, 0.215], [-3.464, 0.34, 0.47, 0.33, 0.33],
      [-2.848, 0.41, 0.49, 0.41, 0.41], [-2.182, 0.43, 0.49, 0.47, 0.45], [-1.555, 0.54, 0.49, 0.51, 0.45],
      [-0.858, 0.74, 0.49, 0.48, 0.47], [0.273, 0.78, 0.46, 0.43, 0.5], [1.343, 0.69, 0.46, 0.37, 0.53],
      [2.252, 0.5, 0.46, 0.33, 0.56], [2.606, 0.42, 0.46, 0.21, 0.48], [2.929, 0, 0.36, 0, 0]],
    finish: { color: '#bac1c4', name: '极地银灰', accent: '#c25730', glass: '#48718c', number: '07' },
    canopy: { width: 0.31, height: 0.36, length: 0.92, z: -1.75 } },
  { ...falcon, id: 'specter', style: '大倾角 V 尾', length: 1.1, faceted: true,
    wing: [[0.6, -1.35], [2.85, 0.55], [1.65, 1.65], [0.65, 1.15]], tailplane: undefined,
    strake: [[0.25, -3.05], [0.98, -1.15], [0.7, 0.5]],
    fin: [[1.1, 0], [2, 1.7], [3.05, 1.7], [3.3, 0]], finX: [-0.62, 0.62], cant: 0.95,
    engineX: [-0.52, 0.52], engineScale: 1.08, nozzle: 'rectangular',
    inlet: [0.72, 0.24, -1.5, 1.21],
    sections: [[-5.06, 0, 0.47, 0, 0], [-4.356, 0.25, 0.485, 0.195, 0.195], [-3.773, 0.38, 0.49, 0.3, 0.3],
      [-3.102, 0.45, 0.49, 0.41, 0.37], [-2.376, 0.53, 0.49, 0.48, 0.42], [-1.694, 0.67, 0.49, 0.5, 0.45],
      [-0.935, 0.92, 0.49, 0.46, 0.45], [0.297, 1.18, 0.46, 0.39, 0.39], [1.463, 1.13, 0.46, 0.31, 0.34],
      [2.453, 0.92, 0.46, 0.22, 0.3], [2.838, 0.58, 0.46, 0.1, 0.26], [3.19, 0, 0.39, 0, 0]],
    finish: { color: '#5d6671', name: '玄武岩灰', accent: '#ccd4d8', glass: '#997346', number: '23' },
    canopy: { width: 0.32, height: 0.32, length: 0.98, z: -1.85 } },
  { ...falcon, id: 'lancer', style: '刀锋短翼截击型', length: 1.24,
    wing: [[0.34, -0.61], [1.98, -0.09], [1.98, 0.56], [0.34, 0.99]],
    tailHeight: 2.33, tailplane: [[0, 2.66], [1.07, 3.09], [1, 3.61], [0, 3.52]], strake: undefined,
    fin: [[1.95, 0], [2.8, 1.74], [3.5, 1.74], [3.85, 0]], finX: [0], cant: 0,
    engineX: [0], engineScale: 1.05,
    inlet: [0.425, 0.34, -1.49, 0.89],
    sections: [[-5.704, 0, 0.46, 0, 0], [-4.91, 0.15, 0.465, 0.175, 0.175], [-4.253, 0.26, 0.47, 0.29, 0.29],
      [-3.497, 0.32, 0.49, 0.41, 0.37], [-2.678, 0.37, 0.49, 0.48, 0.42], [-1.91, 0.39, 0.49, 0.5, 0.44],
      [-1.054, 0.43, 0.49, 0.43, 0.47], [0.335, 0.45, 0.46, 0.42, 0.46], [1.649, 0.44, 0.46, 0.38, 0.48],
      [2.765, 0.4, 0.46, 0.32, 0.48], [3.199, 0.33, 0.46, 0.24, 0.42], [3.596, 0, 0.36, 0, 0]],
    finish: { color: '#cacbc7', name: '裸铝橙尾', accent: '#e25420', glass: '#3b6275', number: '04' },
    canopy: { width: 0.25, height: 0.32, length: 0.84, z: -2.1 } },
  { ...falcon, id: 'tomcat', style: 'F-14 自动可变后掠翼', length: 0.94,
    wing: [[0.93, -0.64], [3.15, 0.17], [3.15, 0.66], [0.93, 0.65]],
    tailplane: [[0.47, 1.56], [1.73, 2.34], [1.54, 3.05], [0.47, 2.56]],
    strake: [[0.29, -2.26], [1.23, -0.67], [1.16, 0.78], [0.5, 1.41]],
    fin: [[1.12, 0], [1.84, 1.37], [2.36, 1.37], [2.77, 0]], finX: [-0.65, 0.65], cant: 0.1,
    engineX: [-0.58, 0.58], engineScale: 0.99,
    sweep: { pivotX: 0.98, pivotZ: -0.37, min: 20, max: 68, startSpeed: 400 / 3.6, endSpeed: 950 / 3.6 },
    inlet: [0.68, 0.21, -1.39, 1.27],
    sections: [[-4.26, 0, 0.37, 0, 0], [-3.83, 0.19, 0.43, 0.19, 0.17], [-3.26, 0.31, 0.465, 0.31, 0.29],
      [-2.78, 0.37, 0.49, 0.4, 0.37], [-2.24, 0.39, 0.49, 0.47, 0.39], [-1.51, 0.46, 0.49, 0.5, 0.41],
      [-0.81, 0.88, 0.49, 0.48, 0.41], [0.26, 1.03, 0.46, 0.4, 0.31], [1.26, 0.98, 0.46, 0.31, 0.24],
      [2.1, 0.89, 0.46, 0.22, 0.19], [2.47, 0.43, 0.46, 0.16, 0.18], [2.76, 0, 0.41, 0, 0]],
    finish: { color: '#afb7bc', name: '舰队灰黄尾', accent: '#efb82a', glass: '#447486', number: '14' },
    canopy: { width: 0.29, height: 0.34, length: 1.04, z: -1.72, seats: 2 } },
  { ...falcon, id: 'j20', style: '歼-20 鸭翼三角翼', length: 1.2, faceted: true,
    wing: [[0.76, -1.17], [2.93, 1.61], [2.86, 2.22], [1.16, 2.82], [0.69, 2.48]],
    tailplane: undefined, canard: [[0.51, -2.51], [1.68, -1.62], [1.58, -1.19], [0.54, -1.36]],
    strake: [[0.22, -4.18], [0.78, -2.57], [1.09, -1.4], [1.19, -0.32], [0.53, 0.68]],
    fin: [[1.18, 0], [2.32, 1.26], [3.03, 1.26], [3.36, 0]], finX: [-0.83, 0.83], cant: 0.41,
    engineX: [-0.54, 0.54], engineScale: 1.12,
    inlet: [0.79, 0.23, -2.13, 1.32],
    canopy: { width: 0.3, height: 0.3, length: 0.94, z: -2.59 },
    sections: [[-5.52, 0, 0.46, 0, 0], [-4.64, 0.29, 0.49, 0.21, 0.19], [-4.02, 0.43, 0.51, 0.28, 0.27],
      [-3.37, 0.53, 0.53, 0.39, 0.35], [-2.47, 0.65, 0.54, 0.45, 0.42], [-1.67, 0.94, 0.53, 0.48, 0.46],
      [-0.86, 1.13, 0.5, 0.47, 0.45], [0.6, 1.17, 0.5, 0.38, 0.44], [1.8, 1.11, 0.5, 0.31, 0.4],
      [2.88, 0.94, 0.48, 0.23, 0.32], [3.38, 0.43, 0.47, 0.12, 0.2], [3.74, 0, 0.46, 0, 0]],
    finish: { color: '#89959e', name: '石墨灰迷彩', accent: '#d9e1df', glass: '#bd8b47', number: '20' } },
  { ...falcon, id: 'su35', style: '苏-35 宽边条后掠翼', length: 1.17,
    wing: [[0.76, -1.24], [3.11, 1.09], [3.11, 1.74], [0.82, 1.88]],
    tailplane: [[0.73, 2.1], [2.08, 3.13], [1.84, 3.67], [0.61, 3.48]],
    strake: [[0.31, -3.23], [0.77, -2.17], [1.11, -1.3], [1.41, -0.48], [0.63, 0.69]],
    fin: [[1.25, 0], [2.12, 1.63], [2.87, 1.63], [3.23, 0]], finX: [-0.91, 0.91], cant: 0.05,
    engineX: [-0.69, 0.69], engineScale: 1.17,
    inlet: [0.74, 0.23, -1.76, 1.32],
    canopy: { width: 0.32, height: 0.36, length: 0.93, z: -2.28 },
    sections: [[-5.38, 0, 0.33, 0, 0], [-4.58, 0.27, 0.39, 0.26, 0.21], [-3.96, 0.39, 0.45, 0.36, 0.3],
      [-3.21, 0.44, 0.5, 0.41, 0.35], [-2.25, 0.49, 0.52, 0.45, 0.39], [-1.38, 0.72, 0.53, 0.49, 0.42],
      [-0.56, 1.01, 0.5, 0.46, 0.37], [0.65, 1.06, 0.47, 0.4, 0.33], [1.59, 0.95, 0.46, 0.33, 0.26],
      [2.49, 0.66, 0.46, 0.23, 0.21], [3.18, 0.23, 0.47, 0.17, 0.15], [4.33, 0.13, 0.48, 0.11, 0.1],
      [4.65, 0, 0.48, 0, 0]],
    finish: { color: '#93aec3', name: '冰蓝迷彩', accent: '#e5e8e7', glass: '#57869d', number: '35' } },
  { ...falcon, id: 'rafale', style: '阵风 近耦鸭翼三角翼', length: 0.99,
    wing: [[0.46, -1.62], [1.19, -0.81], [3.03, 1.48], [3.03, 1.96], [1.27, 2.16], [0.46, 2.5]],
    tailplane: undefined, canard: [[0.36, -2.15], [1.51, -1.24], [1.48, -0.98], [0.36, -1.24]],
    strake: [[0.26, -2.58], [0.75, -1.7], [1.22, -0.75], [0.56, 0.49]],
    fin: [[0.78, 0], [2.02, 1.75], [2.56, 1.75], [2.81, 0]], finX: [0], cant: 0,
    engineX: [-0.4, 0.4], engineScale: 0.93, inlet: [0.565, 0.215, -1.92, 1.17],
    canopy: { width: 0.306, height: 0.36, length: 0.86, z: -2.04 },
    sections: [[-4.54, 0, 0.32, 0, 0], [-4.08, 0.2, 0.39, 0.206, 0.17], [-3.57, 0.31, 0.44, 0.31, 0.28],
      [-2.93, 0.395, 0.49, 0.41, 0.365], [-2.16, 0.434, 0.51, 0.47, 0.4], [-1.48, 0.545, 0.5, 0.51, 0.415],
      [-0.71, 0.835, 0.475, 0.54, 0.42], [0.24, 0.95, 0.46, 0.505, 0.394], [1.21, 0.897, 0.455, 0.42, 0.35],
      [2.04, 0.787, 0.445, 0.32, 0.3], [2.55, 0.53, 0.435, 0.24, 0.25], [2.94, 0, 0.44, 0, 0]],
    finish: { color: '#afb8bd', name: '银灰蓝尾', accent: '#284769', glass: '#456785', number: '27' } },
  { ...falcon, id: 'f35a', style: 'F-35A 单发外倾双尾', length: 0.98, faceted: true,
    wing: [[0.68, -1.35], [2.89, 0.51], [2.89, 1.13], [1.1, 1.58], [0.68, 1.48]],
    tailplane: [[0.43, 1.69], [1.97, 2.61], [1.58, 3.36], [0.48, 3.03]], tailHeight: 0.49,
    strake: [[0.18, -3.82], [0.79, -2.1], [1.16, -0.96], [0.64, 0.17]],
    fin: [[1.02, 0], [2.08, 1.44], [2.72, 1.44], [2.65, 0]], finX: [-0.68, 0.68], cant: 0.43,
    engineX: [0], engineScale: 1.44, inlet: [0.714, 0.312, -1.855, 1.27],
    canopy: { frameless: true, width: 0.355, height: 0.395, length: 0.944, z: -1.85 },
    sections: [[-4.48, 0, 0.39, 0, 0], [-4.05, 0.3, 0.45, 0.195, 0.16], [-3.51, 0.485, 0.48, 0.318, 0.285],
      [-2.86, 0.53, 0.505, 0.41, 0.36], [-2.05, 0.625, 0.51, 0.49, 0.46], [-1.49, 0.898, 0.5, 0.536, 0.51],
      [-0.84, 1.048, 0.48, 0.606, 0.545], [0.22, 1.15, 0.45, 0.617, 0.55], [1.25, 1.063, 0.436, 0.551, 0.544],
      [2.07, 0.926, 0.421, 0.488, 0.521], [2.53, 0.675, 0.412, 0.43, 0.483], [2.91, 0, 0.36, 0, 0]],
    finish: { color: '#606b78', name: '石墨灰折线', accent: '#b9c5ca', glass: '#c7974d', number: '35' } },
];
export type FlightFrame = AirframeDefinition | typeof SKYBOARD | MagicRide;
export const AIRFRAMES: readonly FlightFrame[] = [...JET_AIRFRAMES, SKYBOARD, CARPET, CLOUD, SWORD];
export const getAirframe = (id: unknown) => AIRFRAMES.find(frame => frame.id === id) ?? falcon;

// Give the rolled metal cuff enough overlap to cover the lower-resolution duct rim.
export const AIRFRAME_NOZZLE_PROFILE: AirframeOutline = [[0.3, 2.25], [0.384, 2.55], [0.36, 2.9], [0.3, 3.45], [0.24, 3.45], [0.23, 3.12]];
/** Outer chamfers followed by the rolled lip and recessed inner return. */
export const FLAT_NOZZLE_SECTIONS = [
  [0.35, 0.21, 2.64, 0.067], [0.36, 0.22, 2.84, 0.062], [0.36, 0.216, 2.91, 0.058],
  [0.344, 0.184, 3.39, 0.046], [0.335, 0.178, 3.45, 0.039], [0.30, 0.14, 3.45, 0.033],
  [0.283, 0.132, 3.36, 0.026], [0.27, 0.13, 3, 0.024],
] as const;

/** Each ring starts at the keel and runs up the right side. The tips collapse to a single point. */
export function airframeBodyRings(frame: AirframeDefinition) {
  const count = frame.faceted ? 12 : 16;
  return frame.sections.map(([z, width, y, rise, drop], row) => Array.from({ length: count }, (_, i): AirframePoint => {
    const angle = i * Math.PI * 2 / count;
    const height = -Math.cos(angle);
    // Narrow dorsal spine above a broad, flattened wing box. Keep the nose round.
    const shoulder = row >= 5 && row <= 10 && width > 0.65;
    const taper = shoulder && height > 0 ? 1 - 0.36 * height * height : 1;
    const camber = shoulder && height > 0 ? height * height : height;
    return [Math.sin(angle) * width * taper, y + camber * (height > 0 ? rise : drop), z];
  }));
}

/** Game airspeed schedule in metres/second; pose is deterministic for replay and collision. */
export function airframeWingSweep(frame: AirframeDefinition, speed = 0) {
  if (!frame.sweep) return 0;
  const wing = frame.sweep;
  const t = Math.max(0, Math.min(1, (speed - wing.startSpeed) / (wing.endSpeed - wing.startSpeed)));
  return (wing.min + (wing.max - wing.min) * t * t * (3 - 2 * t)) * Math.PI / 180;
}
export function airframeWingTransform(frame: AirframeDefinition, speed: number, side: number) {
  const angle = -side * (airframeWingSweep(frame, speed) - (frame.sweep?.min ?? 0) * Math.PI / 180);
  return { x: side * (frame.sweep?.pivotX ?? 0), z: frame.sweep?.pivotZ ?? 0, cos: Math.cos(angle), sin: Math.sin(angle) };
}
export function transformAirframeWing([x, y, z]: AirframePoint, t: ReturnType<typeof airframeWingTransform>): AirframePoint {
  return [t.x + t.cos * (x - t.x) + t.sin * (z - t.z), y, t.z - t.sin * (x - t.x) + t.cos * (z - t.z)];
}
export function airframeSurfaces(frame: AirframeDefinition): AirframeSurface[] {
  const surfaces: AirframeSurface[] = [{ kind: 'wing', outline: frame.wing, height: 0.42, thickness: 0.13 }];
  if (frame.tailplane) surfaces.push({ kind: 'tailplane', outline: frame.tailplane, height: frame.tailHeight ?? 0.51, thickness: 0.1 });
  if (frame.canard) surfaces.push({ kind: 'canard', outline: frame.canard, height: 0.56, thickness: 0.08 });
  if (frame.strake) surfaces.push({ kind: 'strake', outline: frame.strake, height: frame.sweep ? 0.48 : 0.45, thickness: 0.045 });
  return surfaces;
}

/** Cross sections pass through every corner, including notches in trailing edges. */
function sectionStations(surface: AirframeSurface) {
  const xs = [...new Set(surface.outline.map(p => p[0]))].sort((a, b) => a - b);
  const root = xs[0], width = xs.at(-1)! - root;
  const pointed = (x: number) => surface.outline.filter(p => p[0] === x).length === 1;
  if (pointed(root) && xs[1] > root + width * 0.16) xs.splice(1, 0, root + width * 0.14);
  if (pointed(xs.at(-1)!) && xs.at(-2)! < root + width * 0.8) xs.splice(-1, 0, root + width * 0.84);
  const shoulder = pointed(root) ? xs[1] : root;
  return xs.map(x => {
    const zs: number[] = [];
    surface.outline.forEach(([ax, az], i, outline) => {
      const [bx, bz] = outline[(i + 1) % outline.length];
      if (ax === x) zs.push(az);
      if ((ax - x) * (bx - x) < 0) zs.push(az + (bz - az) * (x - ax) / (bx - ax));
    });
    const front = Math.min(...zs), chord = Math.max(...zs) - front;
    const taper = 1 - 0.72 * (x - shoulder) / (root + width - shoulder);
    return { span: (x - root) / width, x, front, chord, half: chord ? surface.thickness * taper / 2 : 0 };
  });
}

const stationCache = new WeakMap<AirframeSurface, ReturnType<typeof sectionStations>>();
export function wingStations(surface: AirframeSurface) {
  let stations = stationCache.get(surface);
  if (!stations) {
    stations = sectionStations(surface);
    stationCache.set(surface, stations);
  }
  return stations;
}

// Normalized chord and half-thickness. The flatter top carries the painted panels.
const upperSkin = [[0, 0], [0.04, 0.76], [0.11, 1], [0.78, 1], [0.96, 0.32], [1, 0]];
const wingProfile = [...upperSkin, [0.78, -0.54], [0.33, -1], [0.07, -0.69]];
export function wingRings(surface: AirframeSurface) {
  return wingStations(surface).map(({ x, front, chord, half }) =>
    wingProfile.map(([t, rise]): AirframePoint => [x, surface.height + rise * half, front + t * chord]));
}

/** Interpolate the baked top skin, with a small clearance for painted details. */
export function airframeSurfacePoint(surface: AirframeSurface, span: number, chord: number, offset = 0.008): AirframePoint {
  const stations = wingStations(surface);
  const i = stations.findIndex((s, j) => j > 0 && s.span >= span);
  const a = stations[i - 1], b = stations[i], t = (span - a.span) / (b.span - a.span);
  const j = upperSkin.findIndex(([u], k) => k > 0 && u >= chord);
  const [u, h] = upperSkin[j - 1], [v, k] = upperSkin[j];
  const mix = (left: number, right: number) => left + t * (right - left);
  const length = mix(a.chord, b.chord);
  // Blender splits the quad from the inboard rear corner to the outboard front.
  // At fixed span, the two triangles contribute these lengths along the chord.
  const distance = length * (chord - u) / (v - u);
  const inner = Math.min(distance, (1 - t) * a.chord);
  const rise = (a.chord ? inner * a.half / a.chord : 0)
    + (b.chord ? (distance - inner) * b.half / b.chord : 0);
  return [mix(a.x, b.x), surface.height + h * mix(a.half, b.half) + (k - h) * rise + offset,
    mix(a.front, b.front) + length * chord];
}

export function airframeFinPoint(frame: AirframeDefinition, x: number, z: number, height: number, depth = 0): AirframePoint {
  const angle = -Math.sign(x) * frame.cant;
  return [x + depth * Math.cos(angle) - height * Math.sin(angle), 0.6 + depth * Math.sin(angle) + height * Math.cos(angle), z];
}

// The vertical skin, tail codes and contact points use the same taper.
export const finHalfWidth = (t: number) => 0.056 - t * 0.036;
export const finProfile = [[0, 0], [0.14, 1], [0.78, 1], [1, 0]] as const;
export function finRings(frame: AirframeDefinition) {
  const [a, b, c, d] = frame.fin;
  return [0, 1].map(t => {
    const front = t ? b[0] : a[0], rear = t ? c[0] : d[0];
    const edge = finProfile.map(([chord, width]): AirframePoint =>
      [width * finHalfWidth(t), b[1] * t, front + chord * (rear - front)]);
    return [...edge, ...edge.slice(1, -1).reverse().map(([x, y, z]): AirframePoint => [-x, y, z])];
  });
}

export function airframeIntakes(frame: AirframeDefinition) {
  const [x, y, z, scale] = frame.inlet;
  return (x === 0 ? [0] : [-x, x]).map(offset => ({ x: offset, y, z, scale }));
}

/** Right-hand inlet (or central chin), blending into the engine shoulder. Shared with Blender. */
export function airframeDuct(frame: AirframeDefinition) {
  const [x, y, z, scale] = frame.inlet;
  const engine = frame.engineX.at(-1)!;
  const flat = frame.nozzle === 'rectangular';
  const round = x === 0 || (!engine && !frame.faceted) || frame.id === 'rafale';
  const r = 0.36 * frame.engineScale;
  const end = engine ? 2.71 * frame.length : 0.83;
  const rings = [
    [x, y, z, 0.238 * scale, 0.185 * scale, round ? 0.74 : 0.33, 1],
    [x, y + 0.015, z + 0.34, 0.249 * scale, 0.202 * scale, round ? 0.82 : 0.38, 0.6],
    [engine ? (engine + x) / 2 : x * 0.76, 0.295, -0.44, r, flat ? 0.255 : 0.32, 0.54, 0],
    [engine, 0.36, engine ? 0.7 : 0.31, r * 1.09, flat ? 0.30 : r * 1.12, flat ? 0.42 : 0.82, 0],
    [engine, 0.36, end * 0.79, r * 1.055, flat ? 0.27 : r * 1.08, flat ? 0.35 : 1, 0],
    [engine, 0.36, end, r, flat ? 0.22 * frame.engineScale : r, flat ? 0.23 : 1, 0],
  ];
  const signedPow = (v: number, power: number) => Math.abs(v) < 1e-8 ? 0 : Math.sign(v) * Math.abs(v) ** power;
  return rings.map(([cx, cy, cz, w, h, power, sweep]) => Array.from({ length: 12 }, (_, i): AirframePoint => {
    const angle = i * Math.PI / 6;
    const dx = w * signedPow(Math.cos(angle), power), dy = h * signedPow(Math.sin(angle), power);
    return [cx + dx + (frame.faceted ? dy * 0.36 * sweep : 0), cy + dy,
      cz + sweep * ((frame.faceted ? dx * 0.55 : 0) - dy * (round ? 0.34 : 0.78))];
  }));
}

/** Raked windscreen, with the crown just aft of centre. */
export const canopyRise = (t: number) => Math.sqrt(1 - t * t) * (1 + 0.14 * t - 0.54 * t * t);
export const canopyBows = (frame: AirframeDefinition) => frame.canopy.frameless ? [] : frame.canopy.seats === 2 ? [-0.78, 0, 0.78] : [-0.48, 0.62];
export const airframeExhaustPorts = (frame: FlightFrame): readonly AirframePoint[] =>
  frame.nozzle === 'none' ? [] : 'deck' in frame ? frame.engineX.map(x => [x, frame.engineY, frame.nozzleZ] as const) :
  frame.engineX.map(x => [x, 0.36, 3.45 * frame.length + 0.05] as const);

const contactCache = new WeakMap<AirframeDefinition, readonly AirframePoint[]>();
const movingContacts = new WeakMap<AirframeDefinition, readonly number[]>();
/** Contact hull follows the selected geometry; it does not require Three.js or a renderer. */
const standingContacts = {
  skyboard: skyboardContactSource()(0),
  carpet: skyboardContactSource(undefined, 'carpet')(0),
  cloud: skyboardContactSource(undefined, 'cloud')(0),
  sword: skyboardContactSource(undefined, 'sword')(0),
};
export function airframeContacts(frame: FlightFrame): readonly AirframePoint[] {
  if ('deck' in frame) return standingContacts[frame.id];
  const cached = contactCache.get(frame); if (cached) return cached;
  const points: AirframePoint[] = []; const moving: number[] = [];
  const rings = airframeBodyRings(frame);
  points.push(rings[0][0], rings.at(-1)![0]);
  for (let i = 1; i < rings.length - 1; i++) points.push(...rings[i]);
  const [lightX, lightY, lightZ] = airframeSurfacePoint(airframeSurfaces(frame)[0], 0.975, 0.6);
  for (const side of [-1, 1]) {
    if (frame.sweep) moving.push(points.length, points.length + 1, points.length + 2);
    points.push([side * (lightX + 0.025), lightY + 0.041, lightZ],
      [side * (lightX + 0.025), lightY - 0.041, lightZ], [side * (lightX + 0.041), lightY, lightZ]);
  }
  for (const surface of airframeSurfaces(frame)) for (const ring of wingRings(surface)) {
    const section = ring[0][1] === ring[2][1] ? ring.slice(0, 1) : ring;
    for (const side of [-1, 1]) for (const [x, y, z] of section) {
      if (surface.kind === 'wing' && frame.sweep) moving.push(points.length);
      points.push([side * x, y, z]);
    }
  }
  const fin = finRings(frame).flat();
  for (const x of frame.finX) for (const [depth, height, z] of fin) {
    points.push(airframeFinPoint(frame, x, z, height, depth));
  }
  for (const ring of airframeDuct(frame)) for (const [x, y, z] of ring) {
    points.push([x, y, z]);
    if (frame.inlet[0]) points.push([-x, y, z]);
  }
  for (const x of frame.engineX) {
    if (frame.nozzle === 'rectangular') {
      for (const [width, height, z, cut] of FLAT_NOZZLE_SECTIONS.slice(0, 5)) {
        for (const side of [-1, 1]) for (const sign of [-1, 1]) {
          const dx = side * frame.engineScale, dy = sign * frame.engineScale;
          points.push([x + width * dx, 0.36 + (height - cut) * dy, z * frame.length],
            [x + (width - cut) * dx, 0.36 + height * dy, z * frame.length]);
        }
      }
    } else for (const [radius, z] of AIRFRAME_NOZZLE_PROFILE) for (let i = 0; i < 20; i++) {
      const angle = i / 20 * Math.PI * 2;
      points.push([x + Math.sin(angle) * radius * frame.engineScale, 0.36 - Math.cos(angle) * radius * frame.engineScale, z * frame.length]);
    }
  }
  // In a pitched inverted roll the rim of a canopy bow can touch before the crown.
  const c = frame.canopy;
  for (const t of canopyBows(frame)) {
    const r = Math.sqrt(1 - t * t);
    for (let i = -2; i <= 2; i++) {
      const angle = i * Math.PI / 12;
      points.push([Math.sin(angle) * ((c.width + 0.006) * r + 0.014),
        0.94 + Math.cos(angle) * ((c.height + 0.007) * canopyRise(t) + 0.014), c.z + t * c.length]);
    }
  }
  // Include the windscreen rim and the curved centre strip between the bows.
  points.push([0, 0.958, c.z - c.length - 0.005]);
  const bows = canopyBows(frame);
  for (let i = 0; i <= 12; i++) {
    const t = c.frameless ? -Math.cos(i * Math.PI / 12) : bows[0] + (bows.at(-1)! - bows[0]) * i / 12;
    const y = c.frameless ? 0.94 + c.height * canopyRise(t) : 0.949 + (c.height + 0.007) * canopyRise(t);
    points.push([0, y, c.z + t * c.length]);
  }
  contactCache.set(frame, points); movingContacts.set(frame, moving); return points;
}

export type AirframeContactSource = readonly AirframePoint[] | ((speed: number, steering?: number) => readonly AirframePoint[]);
/** A private mutable hull per flight; static aircraft keep sharing their cached points. */
export function airframeContactSource(frame: FlightFrame, motion?: LongboardMotion): AirframeContactSource {
  if ('deck' in frame) return skyboardContactSource(motion, frame.id);
  const base = airframeContacts(frame);
  if (!frame.sweep) return base;
  const points = base.slice(); const moving = movingContacts.get(frame)!; let last = NaN;
  return (speed: number) => {
    const angle = airframeWingSweep(frame, speed);
    if (angle !== last) {
      const left = airframeWingTransform(frame, speed, -1), right = airframeWingTransform(frame, speed, 1);
      for (const i of moving) points[i] = transformAirframeWing(base[i], base[i][0] < 0 ? left : right);
      last = angle;
    }
    return points;
  };
}
