import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { showroomPaths, showroomModels } from '../src/ui/showroom-catalog.ts';

export const hinges={
  rxvision:-.42,tz3:-.49,z8coupe:-.52,supraa90:-.56,
  sagaris:-.47,db7zagato:-.48,
  one77:-.66,alfa8c:-.46,corvettec7:-.5,
};
export function protectedModel(v) {
  const marks=JSON.parse(readFileSync('showroom-satisfied.json','utf8'));
  assert(marks && typeof marks==='object' && !Array.isArray(marks));
  const {brand,model}=showroomPaths[showroomModels.indexOf(v)];
  const ids=[model.id,...model.variants.map(t=>t.vehicle.id)];
  return Object.entries(marks).some(([key,entry])=>{
    assert(Array.isArray(entry.vehicleIds)&&typeof entry.name==='string');
    return ids.includes(key)||entry.vehicleIds.some(id=>ids.includes(id))||
      [model.name,brand.name+' '+model.name,v.name].includes(entry.name);
  });
}
