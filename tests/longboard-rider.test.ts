import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { LONGBOARDS } from '../src/content/vehicles.ts';
import { boardOutline } from '../src/content/board-outline.ts';
import { LongboardRider } from '../src/render/longboard.ts';
import { idleLongboardPose, LongboardMotion, type LongboardPose } from '../src/simulation/longboard-motion.ts';
import { disposeObject } from '../src/render/dispose.ts';

const point = (rider: LongboardRider, name: string, offset = new THREE.Vector3()) =>
  rider.group.getObjectByName(name)!.localToWorld(offset);

test('rail recovery bends the knees and opens the free arm without shifting the shoes in either stance', () => {
  const rider = new LongboardRider();
  try {
    for (const stanceYaw of [0, Math.PI]) for (const side of [-1, 1]) {
      rider.group.rotation.y = stanceYaw;
      const frame = (scale: number, reduced = false) => {
        const pose = { ...idleLongboardPose(), stanceYaw, railSway: side * .6 * scale, railBrace: side * .85 * scale };
        rider.update(24, 0, 0, false, false, 0, false, false, pose, reduced);
        return ['rider-pelvis', 'full-face-helmet', 'left-foot', 'right-foot',
          side > 0 ? 'left-slide-glove' : 'right-slide-glove'].map(name => point(rider, name));
      };
      const rest = frame(0), catchPose = frame(1), reduced = frame(1, true);
      assert.ok(catchPose[0].y < rest[0].y && catchPose[0].y > rest[0].y - .04);
      assert.ok(side * (catchPose[1].x - rest[1].x) < -.01);
      assert.ok(side * (catchPose[4].x - rest[4].x) < -.12);
      for (const i of [2, 3]) assert.ok(catchPose[i].distanceTo(rest[i]) < 1e-6);
      assert.ok(reduced[4].distanceTo(rest[4]) < .5 * catchPose[4].distanceTo(rest[4]));
      assert.deepEqual(frame(0), rest);
    }
  } finally { disposeObject(rider.group); }
});

// Contact rolls forward along the curved sole as the heel rises. Check the
// actual shoe against the deck instead of assuming a fixed point on the insole.
function soleHeight(rider: LongboardRider, name: string) {
  const shoe = rider.group.getObjectByName(name) as THREE.Mesh;
  const vertices = shoe.geometry.getAttribute('position');
  const p = new THREE.Vector3();
  let lowest = Infinity;
  for (let i = 0; i < vertices.count; i++) {
    lowest = Math.min(lowest, p.fromBufferAttribute(vertices, i).applyMatrix4(shoe.matrix).y);
  }
  return lowest;
}

function pose(rider: LongboardRider, values: Partial<LongboardPose>, drift = 0, steering = 0) {
  const state = { ...idleLongboardPose(), ...values };
  state.supportSide = values.supportSide ?? Math.sign(drift || -1);
  rider.group.rotation.y = state.stanceYaw + drift;
  rider.update(20, steering, drift, false, false, 0, false, false, state);
  rider.group.updateMatrixWorld(true);
}

test('a footbrake turns the supporting foot along travel before unloading the rear foot', () => {
  const rider = new LongboardRider();
  for (const stanceYaw of [0, Math.PI]) {
    pose(rider, { stanceYaw, footbrake: 1 });
    const shoe = rider.group.getObjectByName(stanceYaw === 0 ? 'left-foot' : 'right-foot')!;
    const direction = new THREE.Vector3(0, 0, -1).applyQuaternion(shoe.getWorldQuaternion(new THREE.Quaternion()));
    assert.ok(direction.dot(new THREE.Vector3(0, 0, -1)) > .97, 'the supporting ankle cannot stay twisted sideways');
    const ankle = shoe.localToWorld(new THREE.Vector3(0, .069, .035));
    const knee = point(rider, stanceYaw === 0 ? 'left-knee' : 'right-knee');
    assert.ok(ankle.z - knee.z < .28, 'footbraking does not collapse into a deep forward squat');
  }
  disposeObject(rider.group);
});

test('the tuck compacts the rear knee toward the front calf without thrusting the front knee out', () => {
  const rider = new LongboardRider();
  for (const stanceYaw of [0, Math.PI]) {
    pose(rider, { stanceYaw, tuck: 1 });
    const front = stanceYaw === 0 ? 'left' : 'right'; const rear = stanceYaw === 0 ? 'right' : 'left';
    const ankle = point(rider, `${front}-foot`, new THREE.Vector3(0, .069, .035));
    const knee = point(rider, `${front}-knee`);
    assert.ok(ankle.z - knee.z < .22, 'front shin leans excessively beyond the toes');
    const calf = new THREE.Line3(ankle, knee).closestPointToPoint(point(rider, `${rear}-knee`), true, new THREE.Vector3());
    assert.ok(calf.distanceTo(point(rider, `${rear}-knee`)) < .24, 'rear knee should fold beside the front calf');
  }
  disposeObject(rider.group);
});

test('a held cross brake keeps the rear shin aligned over the ball of the foot as the torso settles', () => {
  const rider = new LongboardRider();
  for (const stanceYaw of [0, Math.PI]) for (const sign of [-1, 1]) {
    const rear = stanceYaw === 0 ? 'right' : 'left';
    const state = { ...idleLongboardPose(), stanceYaw, slide: 1, handsDown: 1, supportSide: sign };
    const deck = (name: string, offset?: THREE.Vector3) => rider.suspension.worldToLocal(point(rider, name, offset));
    const foot = (y: number, z: number) => deck(rear + '-foot', new THREE.Vector3(0, y, z));
    let contact: THREE.Vector3 | undefined;
    const heights: number[] = [];
    const chest = rider.group.getObjectByName('rider-torso')!;
    let tilt = 0;
    let initial: THREE.Quaternion | undefined;
    for (let tick = 0; tick < 150; tick++) {
      const yaw = sign * Math.min(1.18, .8 + tick / 60);
      rider.group.rotation.y = stanceYaw + yaw;
      rider.update(22, -sign, yaw, false, true, 1/60, false, false, state);
      const ball = foot(-.045, -.10);
      contact ??= ball;
      assert.ok(ball.distanceTo(contact) < .002, 'the rear shoe pivots without sliding along the deck');
      const lift = foot(-.045, .10).y - ball.y;
      assert.ok(lift > .04 && lift < .08, 'keep the heel low without flattening the shoe');
      const ankle = foot(.069, .035);
      const shin = deck(rear + '-knee').sub(ankle);
      const shoe = foot(.069, -.065).sub(ankle);
      const flex = THREE.MathUtils.radToDeg(shin.angleTo(shoe));
      assert.ok(flex > 60 && flex < 85, 'leave space between the shin and the top of the shoe');
      assert.ok(shin.setY(0).angleTo(shoe.setY(0)) < THREE.MathUtils.degToRad(15), 'knee tracks the toes');
      if (tick >= 30) {
        const advance = -shin.z * Math.cos(stanceYaw);
        assert.ok(advance > .12 && advance < .28, 'rear knee folds toward the nose without crossing the front leg');
        const spacing = deck('left-knee').distanceTo(deck('right-knee'));
        assert.ok(spacing > .23 && spacing < .40, 'keep a compact stance as the hips settle');
        heights.push(deck('rider-pelvis').y);
        initial ??= chest.quaternion.clone();
        tilt = Math.max(tilt, initial.angleTo(chest.quaternion));
      }
    }
    const travel = Math.max(...heights) - Math.min(...heights);
    assert.ok(travel > .01 && travel < .035 && tilt > .025 && tilt < .15, 'subtle hip and shoulder motion');
    rider.update(22, -sign, sign * 1.18, false, true, 1/60, false, false, state, true);
    const still = deck('rider-pelvis');
    rider.update(22, -sign, sign * 1.18, false, true, 1/60, false, false, state, true);
    assert.ok(still.distanceTo(deck('rider-pelvis')) < 1e-6, 'reduced motion disables the weight shifts');
  }
  disposeObject(rider.group);
});

test('a shallow sweeper keeps the tuck closed while the shoulders follow the turn', () => {
  const rider = new LongboardRider();
  const input = { speed: 30, steering: 0, tuck: true, slide: false, brake: false, push: false, standup: false };
  for (const stanceYaw of [0, Math.PI]) {
    const motion = new LongboardMotion();
    const sample = (steering: number) => {
      for (let i = 0; i < 100; i++) motion.update(1/60, { ...input, steering });
      pose(rider, { ...motion.pose, stanceYaw }, 0, steering);
      const head = point(rider, 'full-face-helmet');
      const hips = point(rider, 'rider-pelvis');
      assert.ok(head.y - hips.y < .23 && hips.z - head.z > .38, 'chest folds toward the front thigh');
      for (const side of ['left', 'right']) {
        const hand = point(rider, side + '-slide-glove');
        assert.ok(rider.group.getObjectByName('rider-torso')!.worldToLocal(hand).z > .12, 'hands stay behind the back');
      }
      return head.x - hips.x;
    };
    const centre = sample(0);
    for (const steering of [-.30, .30]) {
      assert.ok((sample(steering) - centre) * Math.sign(steering) > .035);
    }
  }
  disposeObject(rider.group);
});

test('cross brakes compress before full yaw and counterbalance in both stances', () => {
  const rider = new LongboardRider();
  const input = { speed: 25, steering: 0, tuck: false, slide: false, brake: false, push: false, standup: false };
  for (const switched of [false, true]) for (const steering of [-.5, .5]) {
    const motion = new LongboardMotion(() => 'cross');
    if (switched) {
      motion.requestSwitch(input.speed, 1);
      for (let i = 0; i < 90; i++) motion.update(1/60, input);
    }
    for (let tick = 1; tick <= 60; tick++) {
      motion.update(1/60, { ...input, steering, slide: true });
      pose(rider, motion.pose, motion.angle, steering);
      const left = point(rider, 'left-slide-glove');
      const right = point(rider, 'right-slide-glove');
      assert.ok(Math.min(left.y, right.y) > .28, 'both hands clear the road throughout entry');
      if (tick === 16) {
        assert.ok(Math.abs(motion.angle) < Math.PI / 4);
        assert.ok(point(rider, 'rider-pelvis').y < .76, 'bend the knees before full yaw');
      }
      if (tick === 18) {
        assert.ok((left.y - right.y) * Math.sign(steering) > .05, 'the high arm leads the tail out');
      }
      if (tick === 60) {
        const hips = point(rider, 'rider-pelvis');
        assert.ok(hips.x - left.x > .44 && right.x - hips.x > .44, 'reach out on both sides of the hips');
        const separation = (left.y - right.y) * Math.sign(steering);
        assert.ok(separation > .23 && separation < .38, 'the high and low hands swap with the slide direction');
        assert.ok(Math.min(left.y, right.y) > hips.y - .10, 'the low hand stays near hip height');
        for (const arm of ['left', 'right']) {
          const elbow = point(rider, arm + '-elbow');
          const upper = point(rider, arm + '-upper-arm').sub(elbow);
          const forearm = point(rider, arm + '-slide-glove', new THREE.Vector3(0, .004, .049)).sub(elbow);
          const bend = THREE.MathUtils.radToDeg(upper.angleTo(forearm));
          assert.ok(bend > 105 && bend < 165, 'both elbows stay open but unlocked');
        }
        const chest = rider.group.getObjectByName('rider-torso')!;
        const facing = new THREE.Vector3(0, 0, -1).applyQuaternion(chest.getWorldQuaternion(new THREE.Quaternion()));
        assert.ok(facing.z < -.15, 'chest still faces downhill when the tail swings out');
      }
    }
  }
  disposeObject(rider.group);
});

test('cross brakes stay over the centre through yaw and catch the returning deck low in either stance', () => {
  const rider = new LongboardRider();
  for (const switched of [false, true]) for (const steering of [-.5, .5]) {
    const motion = new LongboardMotion(() => 'cross');
    const idle = { speed: 22, steering: 0, slide: false, standup: false, brake: false, tuck: false, push: false };
    if (switched) {
      motion.requestSwitch(idle.speed, 1);
      for (let i = 0; i < 90; i++) motion.update(1/60, idle);
    }
    const shoe = switched ? 'left-foot' : 'right-foot';
    const deck = (name: string, p?: THREE.Vector3) => rider.suspension.worldToLocal(point(rider, name, p));
    function advance(ticks: number, slide: boolean) {
      for (let i = 0; i < ticks; i++) {
        motion.update(1/60, slide ? { ...idle, steering, slide } : idle);
        pose(rider, motion.pose, motion.angle, slide ? steering : 0);
      }
      const hip = deck('rider-pelvis');
      const lift = deck(shoe, new THREE.Vector3(0, -.045, .10)).y - deck(shoe, new THREE.Vector3(0, -.045, -.10)).y;
      return { height: hip.y, forward: hip.z * (switched ? 1 : -1), lift };
    }
    const entry = advance(18, true);
    const across = advance(42, true);
    const catchBoard = advance(6, false);
    const exit = advance(18, false);
    for (const stage of [entry, across, catchBoard]) {
      assert.ok(Math.abs(stage.forward) < .06, 'hips stay within six centimetres of the deck midpoint');
    }
    assert.ok(catchBoard.height < across.height - .01 && exit.height > across.height + .10, 'absorb before rising');
    assert.ok(across.lift > catchBoard.lift && catchBoard.lift > exit.lift && exit.lift < .015);
  }
  disposeObject(rider.group);
});

test('the rear knee tracks the returning deck while the high arm stays open', () => {
  const rider = new LongboardRider();
  const idle = { speed: 22, steering: 0, slide: false, standup: false, brake: false, tuck: false, push: false };
  for (const switched of [false, true]) for (const steering of [-1, 1]) {
    const motion = new LongboardMotion(() => 'cross');
    if (switched) {
      motion.requestSwitch(idle.speed, 1);
      for (let i = 0; i < 90; i++) motion.update(1/60, idle);
    }
    for (let i = 0; i < 60; i++) motion.update(1/60, { ...idle, slide: true, steering });
    pose(rider, motion.pose, motion.angle, steering);
    const high = steering > 0 ? 'left-slide-glove' : 'right-slide-glove';
    const start = point(rider, high);
    const rear = switched ? 'left' : 'right';
    const ankle = () => point(rider, rear + '-foot', new THREE.Vector3(0, .069, .035));
    for (let tick = 1; tick <= 14; tick++) {
      motion.update(1/60, idle);
      pose(rider, motion.pose, motion.angle);
      const shin = point(rider, rear + '-knee').sub(ankle()).setY(0);
      const toes = point(rider, rear + '-foot', new THREE.Vector3(0, .069, -.065)).sub(ankle()).setY(0);
      assert.ok(shin.angleTo(toes) < THREE.MathUtils.degToRad(12), 'avoid a sideways kick as the heel settles');
      if (tick === 10) {
        const glove = point(rider, high);
        assert.ok(glove.y > start.y - .15 && Math.abs(glove.x) > .42, 'balance through the catch');
        assert.ok(Math.abs(rider.suspension.worldToLocal(point(rider, 'rider-pelvis')).z) < .05);
      }
    }
  }
  disposeObject(rider.group);
});

test('cross brake entry and release keep the gloves clear of the knees without snapping', () => {
  const rider = new LongboardRider();
  const input = { speed: 22, steering: 0, slide: false, standup: false, brake: false, tuck: false, push: false };
  const joints = ['left-slide-glove', 'right-slide-glove', 'left-knee', 'right-knee'];
  for (const switched of [false, true]) for (const steering of [-.5, 0, .5]) {
    const motion = new LongboardMotion(() => 'cross');
    if (switched) {
      motion.requestSwitch(input.speed, 1);
      for (let i = 0; i < 90; i++) motion.update(1/60, input);
    }
    pose(rider, motion.pose);
    let steerVisual = 0;
    let previous = joints.map(name => point(rider, name));
    for (let tick = 0; tick < 120; tick++) {
      const slide = tick < 60;
      const target = slide ? steering : 0;
      motion.update(1/60, { ...input, slide, steering: target });
      steerVisual += (target - steerVisual) * (1 - Math.exp(-(target ? 8 : 14) / 60));
      pose(rider, motion.pose, motion.angle, steerVisual);
      const current = joints.map(name => point(rider, name));
      current.forEach((joint, i) => assert.ok(joint.distanceTo(previous[i]!) < .12, joints[i] + ' jumped at ' + tick));
      for (const arm of ['left', 'right']) {
        const forearm = new THREE.Line3(point(rider, arm + '-elbow'), point(rider, arm + '-slide-glove', new THREE.Vector3(0, .004, .049)));
        for (const knee of current.slice(2)) {
          assert.ok(forearm.closestPointToPoint(knee, true, new THREE.Vector3()).distanceTo(knee) > .13);
        }
      }
      previous = current;
    }
    assert.ok(Math.abs(motion.angle) < .01 && motion.pose.handsDown < .01);
  }
  disposeObject(rider.group);
});

test('corner braking carries the inside puck through the apex and releases it before standing', () => {
  const rider = new LongboardRider();
  for (const switched of [false, true]) for (const steering of [-1, 1]) {
    const motion = new LongboardMotion(() => 'hand');
    const input = { speed: 22, steering, tuck: false, slide: false, brake: false, push: false, standup: false };
    if (switched) {
      motion.requestSwitch(input.speed, 1);
      for (let i = 0; i < 60; i++) motion.update(1/60, { ...input, steering: 0 });
    }
    const inside = steering > 0 ? 'right' : 'left';
    const outside = steering > 0 ? 'left' : 'right';
    const puck = () => point(rider, inside + '-slide-glove', new THREE.Vector3(0, -.045, -.012));
    for (let i = 0; i < 90; i++) motion.update(1/60, input);
    for (let i = 0; i < 32; i++) {
      motion.update(1/60, { ...input, slide: true });
      pose(rider, motion.pose, motion.angle, steering);
      assert.ok(puck().y >= -.001 && puck().y < .012, 'no pop or penetration while adding brake');
    }
    assert.ok(Math.abs(puck().y) < .002 && puck().x * steering > .45);
    assert.ok(Math.abs(motion.angle) > .32 && Math.abs(motion.angle) < .42, 'tail follows the bend');
    assert.ok(motion.label.includes(steering > 0 ? '右手' : '左手'));
    const hand = rider.suspension.worldToLocal(point(rider, outside + '-slide-glove'));
    const heelTurn = steering * (switched ? -1 : 1) < 0;
    const targetZ = heelTurn ? 0 : switched ? .5 : -.5;
    assert.ok(Math.abs(hand.z - targetZ) < .01 && hand.y < .19, 'hold the selected rail through braking');
    const gaze = rider.group.getObjectByName('full-face-helmet')!.getWorldDirection(new THREE.Vector3()).negate();
    assert.ok(gaze.z < -.85 && gaze.x * steering > 0, 'look along the exit');
    const seatedHeight = point(rider, 'rider-pelvis').y;
    for (let i = 0; i < 3; i++) motion.update(1/60, { ...input, steering: 0, slide: false });
    pose(rider, motion.pose, motion.angle);
    assert.ok(puck().y > .035 && point(rider, 'rider-pelvis').y < seatedHeight + .02, 'lift the puck before standing');
    for (let i = 3; i < 7; i++) motion.update(1/60, { ...input, steering: 0, slide: false });
    pose(rider, motion.pose, motion.angle);
    assert.ok(puck().y > .06 && point(rider, 'rider-pelvis').y < .71, 'unweight the hand while still low');
  }
  disposeObject(rider.group);
});

test('a board sliding across a slope keeps every wheel tangent to the road', () => {
  const rider = new LongboardRider();
  const heading = .72;
  rider.alignToRoad(2, -.13, heading, false);
  assert.equal(rider.group.getObjectByName('longboard-contact-shadow'), undefined);
  for (const grade of [-.13, .08]) {
    const normal = new THREE.Vector3(grade * Math.sin(heading), 1, grade * Math.cos(heading)).normalize();
    for (const yaw of [-Math.PI, -1.18, -.4, 0, .4, 1.18, Math.PI]) {
      rider.group.rotation.y = heading + yaw;
      rider.alignToRoad(2, grade, heading);
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(rider.group.quaternion);
      assert.ok(up.distanceTo(normal) < 1e-8);
      for (const wheel of rider.wheels) {
        const height = wheel.getWorldPosition(new THREE.Vector3()).sub(rider.group.position).dot(normal);
        assert.ok(Math.abs(height - rider.vehicle.board!.wheelRadius) < 1e-8);
      }
    }
  }
  assert.equal(rider.group.children.filter(child => child.name === 'longboard-contact-shadow').length, 1);
  disposeObject(rider.group);
});

test('a short corner brake works from tuck and countersteer unloads without swapping hands', () => {
  const rider = new LongboardRider();
  for (const speed of [14, 22]) for (const steering of [-1, 1]) {
    const motion = new LongboardMotion(() => 'hand');
    const input = { speed, steering, tuck: false, slide: true, brake: false, push: false, standup: false };
    for (let i = 0; i < 90; i++) motion.update(1/60, { ...input, steering: 0, slide: false, tuck: true });
    for (let i = 0; i < 33; i++) motion.update(1/60, input);
    assert.match(motion.label, /手刹/);
    assert.ok(motion.pose.carve * steering > .82);
    pose(rider, motion.pose, motion.angle, steering);
    assert.ok(point(rider, (steering > 0 ? 'right' : 'left') + '-slide-glove').y < .065);
    const angle = Math.abs(motion.angle);
    for (let i = 0; i < 18; i++) motion.update(1/60, { ...input, steering: -steering });
    pose(rider, motion.pose, motion.angle, -steering);
    assert.ok(Math.abs(motion.angle) < angle && motion.direction === steering);
    for (const side of ['left', 'right']) assert.ok(point(rider, side + '-slide-glove').y > .25);
  }
  disposeObject(rider.group);
});

test('the inside hand leaves the tuck first without lifting the head into a standing pose', () => {
  const rider = new LongboardRider();
  const input = { speed: 22, steering: 0, tuck: true, slide: false, brake: false, push: false, standup: false };
  for (const stanceYaw of [0, Math.PI]) for (const steering of [-1, 1]) {
    const motion = new LongboardMotion();
    for (let i = 0; i < 100; i++) motion.update(1/60, input);
    for (let i = 1; i <= 8; i++) {
      motion.update(1/60, { ...input, steering });
      pose(rider, { ...motion.pose, stanceYaw }, 0, steering * (1 - Math.exp(-8 * i / 60)));
      assert.ok(point(rider, 'full-face-helmet').y < 1.02, 'the head stays low during the reach');
    }
    const left = point(rider, 'left-slide-glove'), right = point(rider, 'right-slide-glove');
    assert.ok((left.y - right.y) * steering > .15, 'the inside hand drops ahead of the outside hand');
  }
  disposeObject(rider.group);
});

test('both stances balance over the deck centre in cross brakes and the leading foot in other moves', () => {
  const rider = new LongboardRider();
  const actions: [Partial<LongboardPose>, number][] = [
    [{}, 0], [{ tuck: 1 }, 0], [{ carve: 1 }, 0], [{ carve: -1 }, 0],
    [{ slide: 1 }, -.65], [{ slide: 1 }, .65],
    ...[-1.18, -.65, .65, 1.18].map(drift => [{ slide: 1, handsDown: 1 }, drift] as [Partial<LongboardPose>, number]),
  ];
  for (const stanceYaw of [0, Math.PI]) for (const [action, drift] of actions) {
    pose(rider, { stanceYaw, ...action }, drift);
    const front = point(rider, stanceYaw === 0 ? 'left-foot' : 'right-foot');
    const rear = point(rider, stanceYaw === 0 ? 'right-foot' : 'left-foot');
    const axis = front.clone().sub(rear); axis.y = 0;
    const hips = point(rider, 'rider-pelvis');
    // A visual balance proxy, independent of the rig's hip offsets (not a physics mass).
    const balance = hips.clone().multiplyScalar(.4)
      .addScaledVector(point(rider, 'rider-torso', new THREE.Vector3(0, .2, 0)), .4)
      .addScaledVector(point(rider, 'full-face-helmet'), .2);
    const fraction = (p: THREE.Vector3) => p.clone().sub(rear).dot(axis) / axis.lengthSq();
    const label = `${stanceYaw}/${JSON.stringify(action)}/${drift}`;
    if (action.handsDown) {
      const centre = rider.suspension.worldToLocal(balance);
      assert.ok(Math.abs(centre.z) < .065 && Math.abs(centre.x) < .14, `balance over deck centre: ${label}`);
      assert.ok(Math.abs(rider.suspension.worldToLocal(hips).z) < .05);
    } else {
      assert.ok(fraction(hips) > .68, `hips load the front half: ${label}`);
      assert.ok(fraction(balance) > .62, `the upper body cannot sit over the rear foot: ${label}`);
    }
    for (const side of ['left', 'right']) {
      const shoe = rider.group.getObjectByName(`${side}-foot`)!;
      const isRear = side === (stanceYaw === 0 ? 'right' : 'left');
      if ((action.handsDown || action.tuck) && isRear) {
        const sole = soleHeight(rider, shoe.name);
        assert.ok(sole > .153 && sole < .166, 'sole stays at deck height');
        const toe = shoe.localToWorld(new THREE.Vector3(0, -.045, -.10));
        const heel = shoe.localToWorld(new THREE.Vector3(0, -.045, .10));
        assert.ok(Math.abs(toe.y - .166) < 1e-6, 'rear toe stays on the deck');
        assert.ok(heel.y - toe.y > .04 && heel.y - toe.y < .08, 'rear heel lifts moderately');
      } else assert.ok(Math.abs(shoe.position.y - .211) < 1e-6, 'loaded foot stays planted');
      assert.ok(rider.group.getObjectByName(`${side}-knee`)!.position.y >= .25 - 1e-6);
    }
  }
  disposeObject(rider.group);
});

test('footbrake setup finishes the support-foot pivot before the rear foot descends', () => {
  const rider = new LongboardRider();
  for (const stanceYaw of [0, Math.PI]) for (const action of ['footbrake', 'push'] as const) {
    for (let frame = 0; frame <= 60; frame++) {
      // Reverse this same sequence to check planting before the support foot pivots back.
      pose(rider, { stanceYaw, [action]: frame / 60 });
      const front = rider.group.getObjectByName(stanceYaw === 0 ? 'left-foot' : 'right-foot')!;
      const rear = point(rider, stanceYaw === 0 ? 'right-foot' : 'left-foot');
      assert.ok(Math.abs(front.position.y - .211) < 1e-6, 'the support foot cannot lift');
      if (rear.y < .205) {
        const toes = new THREE.Vector3(0, 0, -1).applyQuaternion(front.getWorldQuaternion(new THREE.Quaternion()));
        assert.ok(toes.z < -.97, 'the supporting toes point along travel before unloading');
      }
    }
  }
  disposeObject(rider.group);
});

test('a dive lowers the helmet and trails loose, wind-driven hands behind both hips', () => {
  const rider = new LongboardRider();
  for (const stanceYaw of [0, Math.PI]) {
    pose(rider, { stanceYaw, tuck: 1 });
    const tuckedHeight = point(rider, 'full-face-helmet').y;
    const state = { ...idleLongboardPose(), stanceYaw, tuck: 1, dive: 1 };
    const sample = (speed: number, reduced = false) => {
      rider.update(speed, 0, 0, false, false, 1 / 60, false, false, state, reduced);
      return ['left', 'right'].map(side => {
        const glove = rider.group.getObjectByName(side + '-slide-glove')!;
        const rotation = glove.getWorldQuaternion(new THREE.Quaternion());
        assert.ok(new THREE.Vector3(0, -1, 0).applyQuaternion(rotation).y > .99, side + ' palm faces up');
        assert.ok(new THREE.Vector3(0, 0, -1).applyQuaternion(rotation).z > .99, side + ' fingers trail behind');
        const wrist = glove.localToWorld(new THREE.Vector3(0, .004, .049));
        const span = wrist.distanceTo(point(rider, side + '-upper-arm'));
        assert.ok(span > .558 && span < .569, side + ' arm reaches back without locking the elbow');
        return glove.getWorldPosition(new THREE.Vector3());
      });
    };
    const still = sample(0);
    assert.deepEqual(sample(0), still);
    assert.ok(point(rider, 'full-face-helmet').y < tuckedHeight - .025);
    const hip = point(rider, 'rider-pelvis');
    const frames = Array.from({ length: 480 }, () => sample(55));
    for (const i of [0, 1]) {
      const heights = frames.map(hands => hands[i].y);
      const widths = frames.map(hands => (i ? 1 : -1) * (hands[i].x - hip.x));
      const rise = Math.max(...heights) - Math.min(...heights);
      const sway = Math.max(...widths) - Math.min(...widths);
      assert.ok(rise > .06 && rise < .085);
      assert.ok(sway > .025 && sway < .045);
      assert.ok(Math.min(...widths) > .27 && Math.max(...widths) < .34);
      // Time successive upstrokes to catch a rigid loop or rapid wrist flutter.
      const middle = (Math.min(...heights) + Math.max(...heights)) / 2;
      const crossings = heights.flatMap((y, t) => heights[t - 1] < middle && y >= middle ? [t] : []);
      const periods = crossings.slice(1).map((t, j) => (t - crossings[j]) / 60);
      assert.ok(periods.length >= 3 && periods.every(seconds => seconds > 1 && seconds < 2.3));
      assert.ok(Math.max(...periods) - Math.min(...periods) > .15);
      for (const hands of frames) {
        assert.ok(hands[i].z > hip.z + .25);
        assert.ok(hands[i].y > hip.y + .025 && hands[i].y < hip.y + .12);
      }
    }
    assert.deepEqual(sample(55, true), sample(55, true));
  }
  disposeObject(rider.group);
});

test('dive wind ripples through the fingertips relative to a rigid palm and stops on release', () => {
  const rider = new LongboardRider();
  const state = { ...idleLongboardPose(), tuck: 1, dive: 1 };
  const step = (speed: number, reduced = false) =>
    rider.update(speed, 0, 0, false, false, 1 / 60, false, false, state, reduced);
  try {
    const hands = ['left', 'right'].map(side => {
      const glove = rider.group.getObjectByName(side + '-slide-glove') as THREE.Mesh;
      const p = glove.geometry.attributes.position;
      const v = new THREE.Vector3();
      // Sample the tip centres in glove space, independent of the wrist's motion.
      const tips = [[60,-23,-61], [39,-13,-108], [13,-16,-116], [-14,-20,-109], [-42,-23,-92]].map(([x,y,z]) => {
        const tip = new THREE.Vector3(side === 'left' ? x : -x, y, z).multiplyScalar(.001);
        for (let j = 0; j < p.count; j++) if (v.fromBufferAttribute(p, j).distanceTo(tip) < .001) return j;
        assert.fail('missing fingertip');
      });
      for (let j = 0; j < p.count; j++) {
        if (p.getY(j) > -.044 && p.getZ(j) < .04) continue;
        for (const shape of glove.geometry.morphAttributes.position!) {
          assert.equal(shape.getY(j), p.getY(j), 'puck and cuff stay rigid');
          assert.equal(shape.getZ(j), p.getZ(j), 'puck and cuff stay rigid');
        }
      }
      return () => tips.map(j => glove.getVertexPosition(j, v).y - p.getY(j));
    });
    const frames = Array.from({ length: 120 }, () => {
      step(55);
      return hands.map(sample => sample());
    });
    for (const side of [0, 1]) {
      let previousCrossing = -1;
      for (let digit = 0; digit < 5; digit++) {
        const heights = frames.map(frame => frame[side][digit]);
        const peak = Math.max(...heights);
        assert.ok(peak > .001 && peak < .007 && Math.min(...heights) < -.001);
        const crossing = heights.findIndex((y, i) => y > 0 && heights[i - 1] <= 0);
        assert.ok(crossing > previousCrossing, 'each finger follows its neighbour');
        previousCrossing = crossing;
      }
    }
    for (const [speed, reduced] of [[55, true], [0, false]] as const) {
      step(55);
      step(speed, reduced);
      assert.ok(hands.every(sample => sample().every(y => y === 0)));
    }
    step(55);
    state.dive = 0;
    step(55);
    assert.ok(hands.every(sample => sample().every(y => y === 0)));
  } finally { disposeObject(rider.group); }
});

test('each player glove has five separate digits, staggered fingertips and a clear palm puck', () => {
  const rider = new LongboardRider();
  try {
    const ray = new THREE.Raycaster();
    ray.ray.direction.set(0, 1, 0);
    for (const side of ['left', 'right']) {
      const glove = rider.group.getObjectByName(side + '-slide-glove') as THREE.Mesh;
      // Inspect the silhouette from the palm side in glove-local millimetres.
      const hits = (x: number, length: number) => {
        ray.ray.origin.set((side === 'left' ? x : -x) / 1000, -.06, -length / 1000);
        return ray.intersectObject(glove)[0]?.point.y;
      };
      for (const x of [-34, -11, 11, 33, 62]) assert.ok(hits(x, 58)! > -.045);
      for (const x of [-23, 0, 22, 49]) assert.equal(hits(x, 58), undefined);
      assert.equal(hits(-42, 96), undefined, 'pinky ends first');
      assert.ok(hits(-14, 102)! < hits(38, 102)!, 'ring finger curls more than the index');
      assert.ok(hits(13, 113)! > -.045, 'middle fingertip extends furthest');
    }
  } finally { disposeObject(rider.group); }
});

test('tucked hands stay beside one another at the lower back with elbows close to the body', () => {
  const rider = new LongboardRider();
  for (const stanceYaw of [0, Math.PI]) {
    pose(rider, { stanceYaw, tuck: 1 });
    const torso = rider.group.getObjectByName('rider-torso')!;
    const hands = ['left', 'right'].map(side => {
      const hand = torso.worldToLocal(point(rider, `${side}-slide-glove`));
      const elbow = torso.worldToLocal(point(rider, `${side}-elbow`));
      assert.ok(hand.y > -.02 && hand.y < .20 && hand.z > .12 && hand.z < .26, 'hands rest behind the lumbar panel');
      assert.ok(Math.abs(elbow.x) < .28, 'elbows do not flare sideways in the tuck');
      assert.ok(point(rider, `${side}-elbow`).y < point(rider, 'rider-pelvis').y + .07, 'elbows hang beside the waist instead of rising behind the helmet');
      const glove = rider.group.getObjectByName(`${side}-slide-glove`)!;
      const vertices = (glove as THREE.Mesh).geometry.getAttribute('position');
      const vertex = new THREE.Vector3();
      for (let i = 0; i < vertices.count; i++) {
        const local = torso.worldToLocal(glove.localToWorld(vertex.fromBufferAttribute(vertices, i)));
        assert.ok(local.x * Math.sign(hand.x) > 0, 'fingers stay on their own side of the spine');
      }
      const palm = new THREE.Vector3(0, -1, 0).applyQuaternion(glove.getWorldQuaternion(new THREE.Quaternion()));
      const back = new THREE.Vector3(0, 0, -1).applyQuaternion(torso.getWorldQuaternion(new THREE.Quaternion()));
      assert.ok(palm.dot(back) > .97, 'the palms rest toward the back');
      return hand;
    });
    assert.ok(hands[0].distanceTo(hands[1]) > .065, 'the gloves must not overlap');
    assert.ok(hands[0].distanceTo(hands[1]) < .20, 'hands stay together behind the back');
  }
  disposeObject(rider.group);
});

test('leaving a tuck for braking, pushing or Switch keeps planted support and continuous joints', () => {
  const rider = new LongboardRider();
  const names = ['rider-pelvis', 'full-face-helmet', 'left-knee', 'right-knee', 'left-slide-glove', 'right-slide-glove', 'left-foot', 'right-foot'];
  const vertex = new THREE.Vector3();
  const input = { speed: 22, steering: 0, slide: false, standup: false, brake: false, tuck: true, push: false };
  for (const switched of [false, true]) for (const action of ['brake', 'push', 'switch'] as const) {
    const motion = new LongboardMotion();
    if (switched) {
      motion.requestSwitch(22, 0);
      for (let tick = 0; tick < 60; tick++) motion.update(1 / 60, { ...input, tuck: false });
    }
    for (let tick = 0; tick < 120; tick++) motion.update(1 / 60, input);
    pose(rider, motion.pose, motion.angle);
    let previous = names.map(name => point(rider, name));
    if (action === 'switch') motion.requestSwitch(22, 0);
    // Keep Shift held during the action and return to tuck on release.
    for (let tick = 0; tick < 180; tick++) {
      motion.update(1 / 60, { ...input, brake: action === 'brake' && tick < 90, push: action === 'push' && tick < 90 });
      pose(rider, motion.pose, motion.angle);
      const next = names.map(name => point(rider, name));
      next.forEach((p, i) => assert.ok(p.distanceTo(previous[i]) < .12, `${action}: ${names[i]} snaps at frame ${tick}`));
      if (action !== 'switch') {
        const front = rider.group.getObjectByName(switched ? 'right-foot' : 'left-foot')!;
        assert.ok(Math.abs(front.position.y - .211) < 1e-6, 'support foot stays on the deck throughout the transition');
      }
      for (const side of ['left', 'right']) {
        const shoe = rider.group.getObjectByName(`${side}-foot`) as THREE.Mesh;
        const vertices = shoe.geometry.getAttribute('position');
        for (let i = 0; i < vertices.count; i++) {
          shoe.localToWorld(vertex.fromBufferAttribute(vertices, i));
          assert.ok(vertex.y >= -.005, `${action}: the shoe penetrates the road`);
        }
      }
      previous = next;
    }
  }
  disposeObject(rider.group);
});

test('the front leg supports a complete push stroke and footbrake without shifting back', () => {
  const rider = new LongboardRider();
  for (const stanceYaw of [0, Math.PI]) for (const action of ['push', 'footbrake']) for (let frame = 0; frame <= 60; frame++) {
    pose(rider, { stanceYaw, [action]: 1, pushPhase: frame / 60 * Math.PI * 2 });
    const foot = point(rider, stanceYaw === 0 ? 'left-foot' : 'right-foot');
    const hips = point(rider, 'rider-pelvis');
    assert.ok(Math.hypot(hips.x - foot.x, hips.z - foot.z) < .09, `${action}: hips stay above the supporting foot`);
    assert.ok(Math.abs(foot.y - .211) < 1e-6, 'the planted foot does not slide or lift');
  }
  disposeObject(rider.group);
});

test('the pushing foot finishes its ground stroke before lifting and the arms counter-swing', () => {
  const rider = new LongboardRider();
  for (const stanceYaw of [0, Math.PI]) {
    const rear = stanceYaw === 0 ? 'right' : 'left';
    const front = stanceYaw === 0 ? 'left' : 'right';
    const start = new Map<string, THREE.Vector3>();
    for (let frame = 0; frame <= 60; frame++) {
      pose(rider, { stanceYaw, push: 1, pushPhase: frame / 60 * Math.PI });
      const foot = point(rider, `${rear}-foot`);
      assert.ok(Math.abs(foot.y - .066) < .002, 'the push cannot lose ground contact before the stroke ends');
      for (const side of [front, rear]) {
        const hand = point(rider, `${side}-slide-glove`);
        if (frame === 0) start.set(side, hand);
        if (frame === 60) {
          const travel = hand.z - start.get(side)!.z;
          assert.ok(side === rear ? travel < -.18 : travel > .18, 'arms swing opposite to the working leg');
        }
      }
    }
    pose(rider, { stanceYaw, push: 1, pushPhase: Math.PI * 1.5 });
    assert.ok(point(rider, `${rear}-foot`).y > .24, 'the returning foot clears the road');
  }
  disposeObject(rider.group);
});

test('gloves and forearms clear the shorts throughout a relaxed glide in either stance', () => {
  const rider = new LongboardRider(undefined, LONGBOARDS[0], 'alpine');
  const vertex = new THREE.Vector3(), nearest = new THREE.Vector3();
  try {
    for (const stanceYaw of [0, Math.PI]) for (const speed of [5, 20, 35]) {
      const state = { ...idleLongboardPose(), stanceYaw };
      for (let frame = 0; frame <= 40; frame++) {
        rider.update(speed, 0, 0, false, false, frame ? .1 : 0, false, false, state, frame === 0);
        rider.group.updateMatrixWorld(true);
        for (const side of ['left', 'right']) {
          const thigh = rider.group.getObjectByName(side + '-thigh') as THREE.Mesh;
          const vertices = thigh.geometry.getAttribute('position');
          // Relaxed fingers follow the forearm. Check the wind-deformed cloth
          // against a 55 mm radius from the elbow through the glove.
          const arm = new THREE.Line3(
            thigh.worldToLocal(point(rider, side + '-elbow')),
            thigh.worldToLocal(point(rider, side + '-slide-glove', new THREE.Vector3(0, 0, -.054))),
          );
          let clearance = Infinity;
          for (let i = 0; i < vertices.count; i++) {
            vertex.fromBufferAttribute(vertices, i);
            arm.closestPointToPoint(vertex, true, nearest);
            clearance = Math.min(clearance, vertex.distanceToSquared(nearest));
          }
          assert.ok(clearance > .055 ** 2, `${side} arm clips shorts at ${stanceYaw}/${speed}/${frame}`);
        }
      }
    }
  } finally { disposeObject(rider.group); }
});

test('cruising relaxes the elbows and folds the torso progressively with speed', () => {
  const rider = new LongboardRider();
  for (const stanceYaw of [0, Math.PI]) {
    rider.group.rotation.y = stanceYaw;
    const sample = (speed: number) => {
      rider.update(speed, 0, 0, false, false, 0, false, false, { ...idleLongboardPose(), stanceYaw });
      return point(rider, 'full-face-helmet').sub(point(rider, 'rider-pelvis'));
    };
    const slow = sample(5);
    for (const side of ['left', 'right']) {
      const elbow = point(rider, `${side}-elbow`);
      const upper = point(rider, `${side}-upper-arm`).sub(elbow);
      const forearm = point(rider, `${side}-slide-glove`, new THREE.Vector3(0, .004, .049)).sub(elbow);
      assert.ok(upper.angleTo(forearm) > 2.1, 'low-speed arms hang with a soft bend');
    }
    const fast = sample(45);
    assert.ok(fast.z < slow.z - .12 && fast.y < slow.y - .07, 'fold from the hips as speed builds');
  }
  disposeObject(rider.group);
});

test('deep turns keep the knees gathered instead of spreading beyond the stance', () => {
  const rider = new LongboardRider();
  for (const stanceYaw of [0, Math.PI]) for (const carve of [-1, 1]) {
    pose(rider, { stanceYaw, carve }, 0, carve);
    const left = point(rider, 'left-knee'), right = point(rider, 'right-knee');
    assert.ok(left.distanceTo(right) < .60, 'the knees cannot form a wide split during a compressed turn');
    const hips = point(rider, 'rider-pelvis'), head = point(rider, 'full-face-helmet');
    assert.ok(head.z < hips.z - .15, 'the torso stays folded forward on both edges');
    for (const side of ['left', 'right']) {
      const ankle = point(rider, `${side}-foot`, new THREE.Vector3(0, .069, .035));
      assert.ok(point(rider, `${side}-knee`).y > ankle.y + .06, 'the shin cannot fold flat onto the deck');
    }
    const leading = stanceYaw === 0 ? 'left' : 'right';
    const foot = rider.group.getObjectByName(`${leading}-foot`)!;
    const ankle = foot.localToWorld(new THREE.Vector3(0, .069, .035));
    const bend = point(rider, `${leading}-knee`).sub(ankle); bend.y = 0;
    const toes = new THREE.Vector3(0, 0, -1).applyQuaternion(foot.getWorldQuaternion(new THREE.Quaternion())); toes.y = 0;
    assert.ok(bend.angleTo(toes) < Math.PI / 4, 'the support knee follows the toes');
  }
  disposeObject(rider.group);
});

test('reversing a deep carve keeps knee positions and joint rotations continuous', () => {
  const rider = new LongboardRider();
  const input = { speed: 25, steering: 1, slide: false, standup: false, brake: false, tuck: false, push: false };
  const names = ['left-knee', 'right-knee', 'left-foot', 'right-foot'];
  const sample = () => names.map(name => {
    const part = rider.group.getObjectByName(name)!;
    return { position: part.getWorldPosition(new THREE.Vector3()), rotation: part.getWorldQuaternion(new THREE.Quaternion()) };
  });
  for (const switched of [false, true]) {
    const motion = new LongboardMotion();
    if (switched) {
      motion.requestSwitch(25, 0);
      for (let frame = 0; frame < 60; frame++) motion.update(1 / 60, { ...input, steering: 0 });
    }
    for (let frame = 0; frame < 100; frame++) motion.update(1 / 60, input);
    pose(rider, motion.pose, 0, 1);
    let previous = sample();
    for (let frame = 0; frame < 140; frame++) {
      motion.update(1 / 60, { ...input, steering: -1 });
      pose(rider, motion.pose, 0, -1);
      const current = sample();
      current.forEach((part, i) => {
        assert.ok(part.position.distanceTo(previous[i].position) < .12, `${names[i]} jumps at frame ${frame}`);
        assert.ok(part.rotation.angleTo(previous[i].rotation) < .65, `${names[i]} twists at frame ${frame}`);
      });
      previous = current;
    }
  }
  disposeObject(rider.group);
});

test('the collar and helmet remain connected throughout tuck and low-turn transitions', () => {
  const rider = new LongboardRider();
  for (const stanceYaw of [0, Math.PI]) for (let frame = 0; frame <= 30; frame++) {
    for (const action of ['tuck', 'handsDown', 'carve'] as const) {
      const weight = frame / 30;
      pose(rider, { stanceYaw, [action]: weight, ...(action === 'handsDown' ? { slide: weight } : {}) });
      const collar = point(rider, 'rider-torso', new THREE.Vector3(0, .386, 0));
      const helmet = point(rider, 'full-face-helmet', new THREE.Vector3(0, -.085, .008));
      assert.ok(point(rider, 'rider-neck').distanceTo(collar) < 1e-6);
      assert.ok(point(rider, 'rider-neck', new THREE.Vector3(0, .12, 0)).distanceTo(helmet) < 1e-6);
    }
  }
  disposeObject(rider.group);
});

test('only the player carries the detailed equipment, with no extra draws per joint', () => {
  for (const detail of ['compact', 'player'] as const) {
    for (const outfit of ['leathers', 'alpine', 'varsity'] as const) {
      const rider = new LongboardRider(undefined, undefined, outfit, detail);
      let meshes = 0, triangles = 0;
      rider.group.traverse(node => {
        if (!(node instanceof THREE.Mesh)) return;
        meshes++;
        triangles += (node.geometry.index?.count ?? node.geometry.getAttribute('position').count) / 3;
      });
      assert.ok(meshes <= (outfit === 'leathers' ? 30 : 32));
      if (detail === 'compact') assert.ok(triangles < 15000);
      else assert.ok(triangles > 30000 && triangles < 40000);
      disposeObject(rider.group);
    }
  }
});

test('the exported player patches survive quantization and both palm pucks meet the same plane', () => {
  const rider = new LongboardRider();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  rider.group.getObjectByName('downhill-athlete')!.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return;
    const indices = node.geometry.index!.array;
    const p = node.geometry.getAttribute('position');
    if (node.name.endsWith('slide-glove')) {
      node.geometry.computeBoundingBox();
      assert.ok(Math.abs(node.geometry.boundingBox!.min.y + .045) < 1e-6);
    }
    for (let i = 0; i < indices.length; i += 3) {
      a.fromBufferAttribute(p, indices[i]);
      b.fromBufferAttribute(p, indices[i + 1]).sub(a);
      c.fromBufferAttribute(p, indices[i + 2]).sub(a);
      assert.ok(b.cross(c).lengthSq() > 0, node.name + ' triangle ' + i / 3);
    }
  });
  disposeObject(rider.group);
});

test('elbows, sleeves and wrists move continuously through turns, pushing, tuck and Switch', () => {
  const rider = new LongboardRider();
  const names = ['left-upper-arm', 'right-upper-arm', 'left-forearm', 'right-forearm', 'left-slide-glove', 'right-slide-glove'];
  const input = { speed: 25, steering: 1, slide: false, standup: false, brake: false, tuck: false, push: false };
  const sample = () => names.map(name => {
    const part = rider.group.getObjectByName(name)!;
    return { position: part.getWorldPosition(new THREE.Vector3()), rotation: part.getWorldQuaternion(new THREE.Quaternion()) };
  });
  for (const switched of [false, true]) for (const action of ['turn', 'push', 'tuck', 'dive', 'switch']) {
    const motion = new LongboardMotion(() => 'cross');
    if (switched) {
      motion.requestSwitch(25, 0);
      for (let frame = 0; frame < 60; frame++) motion.update(1 / 60, { ...input, steering: 0 });
    }
    for (let frame = 0; frame < 100; frame++) {
      motion.update(1 / 60, { ...input, steering: action === 'turn' ? 1 : 0, slide: action === 'switch' });
    }
    pose(rider, motion.pose, motion.angle, action === 'turn' ? 1 : 0);
    let previous = sample();
    if (action === 'switch') motion.requestSwitch(25, 1);
    for (let frame = 0; frame < 150; frame++) {
      const steering = action === 'turn' ? -1 : 0;
      motion.update(1 / 60, { ...input, steering, push: action === 'push' && frame < 90,
        tuck: action === 'tuck' && frame < 90, dive: action === 'dive' && frame < 90 });
      pose(rider, motion.pose, motion.angle, steering);
      const current = sample();
      current.forEach((part, i) => {
        assert.ok(part.position.distanceTo(previous[i].position) < .14, `${switched}/${action}: ${names[i]} jumps at ${frame}`);
        assert.ok(part.rotation.angleTo(previous[i].rotation) < .75, `${switched}/${action}: ${names[i]} twists at ${frame}`);
      });
      previous = current;
    }
  }
  disposeObject(rider.group);
});

test('releasing a high-speed stand-up slide lowers both arms smoothly', () => {
  const rider = new LongboardRider();
  const input = { speed: 55, steering: 0, slide: false, standup: false, brake: false, tuck: false, push: false };
  const names = ['left-slide-glove', 'right-slide-glove', 'left-elbow', 'right-elbow'];
  for (const switched of [false, true]) for (const steering of [-1, 1]) {
    const motion = new LongboardMotion();
    if (switched) {
      motion.requestSwitch(input.speed, steering);
      for (let i = 0; i < 90; i++) motion.update(1 / 60, input);
    }
    for (let i = 0; i < 90; i++) motion.update(1 / 60, { ...input, steering, slide: true, standup: true });
    let steer = steering;
    const sample = () => {
      rider.group.rotation.y = motion.pose.stanceYaw + motion.angle;
      rider.update(input.speed, steer, motion.angle, false, false, 0, false, false, motion.pose);
      return names.map(name => point(rider, name));
    };
    let previous = sample();
    for (let i = 0; i < 60; i++) {
      motion.update(1 / 60, input);
      steer *= Math.exp(-14 / 60);
      const next = sample();
      next.forEach((p, j) => assert.ok(p.distanceTo(previous[j]) < .15, `${names[j]} jumps on release at frame ${i}`));
      previous = next;
    }
  }
  disposeObject(rider.group);
});

test('relaxed hands face inward beside the body instead of holding the palms down', () => {
  const rider = new LongboardRider();
  for (const stanceYaw of [0, Math.PI]) for (const footbrake of [0, 1]) {
    pose(rider, { stanceYaw, footbrake });
    const torso = rider.group.getObjectByName('rider-torso')!;
    for (const [side, sign] of [['left', -1], ['right', 1]] as const) {
      const glove = rider.group.getObjectByName(`${side}-slide-glove`)!;
      const palm = new THREE.Vector3(0, -1, 0).applyQuaternion(glove.getWorldQuaternion(new THREE.Quaternion()));
      const inward = new THREE.Vector3(-sign, 0, 0).applyQuaternion(torso.getWorldQuaternion(new THREE.Quaternion()));
      assert.ok(palm.dot(inward) > .65, `${side}: relaxed palm faces the body`);
    }
  }
  disposeObject(rider.group);
});

test('limbs keep their length and remain connected through every action in both stances', () => {
  const rider = new LongboardRider();
  for (const stanceYaw of [0, Math.PI]) for (let frame = 0; frame <= 36; frame++) {
    const weight = frame / 36;
    for (const action of ['tuck', 'handsDown', 'footbrake', 'push', 'slide', 'carve'] as const) {
      pose(rider, { stanceYaw, [action]: weight, ...(action === 'handsDown' ? { slide: weight } : {}), pushPhase: weight * Math.PI * 2 }, -.95);
      for (const side of ['left', 'right']) {
        const knee = point(rider, `${side}-knee`), elbow = point(rider, `${side}-elbow`);
        assert.ok(point(rider, `${side}-thigh`, new THREE.Vector3(0, .41, 0)).distanceTo(knee) < 1e-6);
        const ankle = point(rider, `${side}-foot`, new THREE.Vector3(0, .069, .035));
        assert.ok(point(rider, `${side}-shin`, new THREE.Vector3(0, .39, 0)).distanceTo(ankle) < 1e-6);
        assert.ok(point(rider, `${side}-upper-arm`, new THREE.Vector3(0, .29, 0)).distanceTo(elbow) < 1e-6);
        const wrist = point(rider, `${side}-slide-glove`, new THREE.Vector3(0, .004, .049));
        assert.ok(point(rider, `${side}-forearm`, new THREE.Vector3(0, .28, 0)).distanceTo(wrist) < 1e-6);
        assert.ok(Math.abs(point(rider, `${side}-thigh`).distanceTo(knee) - .41) < 1e-6);
        assert.ok(Math.abs(knee.distanceTo(ankle) - .39) < 1e-6);
        assert.ok(Math.abs(elbow.distanceTo(wrist) - .28) < 1e-6);
      }
    }
  }
  disposeObject(rider.group);
});

test('the low slide keeps the chest above the hips and opens the arms at full yaw', () => {
  const rider = new LongboardRider();
  for (const stanceYaw of [0, Math.PI, -Math.PI, Math.PI * 2]) for (const drift of [-1.18, -.65, .65, 1.18]) {
    pose(rider, { stanceYaw, slide: 1, handsDown: 1 }, drift);
    const hips = point(rider, 'rider-pelvis');
    const helmet = rider.group.getObjectByName('full-face-helmet')!;
    const gaze = new THREE.Vector3(0, 0, -1).applyQuaternion(helmet.getWorldQuaternion(new THREE.Quaternion()));
    assert.ok(gaze.z < -.4, 'keep looking down the road as the deck slides sideways');
    assert.ok(hips.y > .60 && hips.y < .76, 'bend into the slide without kneeling');
    assert.ok(point(rider, 'full-face-helmet').y > hips.y + .32, 'keep the chest lifted');
    const hands = ['left', 'right'].map(side => point(rider, side + '-slide-glove').y);
    assert.ok(Math.min(...hands) > .32, 'both gloves clear the road');
    if (Math.abs(drift) > 1) {
      assert.ok(hands.every(y => y > hips.y - .10 && y < hips.y + .26));
      assert.ok(Math.abs(point(rider, 'full-face-helmet').x) < .17, 'head stays over the middle in chase view');
    }
    for (const side of ['left', 'right']) {
      assert.ok(point(rider, side + '-knee').y > .42, 'knees clear the deck');
    }
  }
  disposeObject(rider.group);
});

test('both arms clear the knees as the board rotates across travel', () => {
  const rider = new LongboardRider();
  for (const stanceYaw of [0, Math.PI]) for (const supportSide of [-1, 1]) {
    for (let i = 0; i <= 60; i++) {
      const yaw = supportSide * 1.18 * i / 60;
      pose(rider, { stanceYaw, supportSide, slide: 1, handsDown: 1 }, yaw, -supportSide);
      const spacing = point(rider, 'left-knee').distanceTo(point(rider, 'right-knee'));
      assert.ok(spacing > .16, 'knees stay apart throughout rotation');
      for (const arm of ['left', 'right']) {
        const wrist = point(rider, arm + '-slide-glove', new THREE.Vector3(0, .004, .049));
        const elbow = point(rider, arm + '-elbow');
        const shoulder = point(rider, arm + '-upper-arm');
        assert.ok(wrist.y > .30 && wrist.y < shoulder.y - .08, 'hands hang naturally below the shoulders');
        for (const leg of ['left', 'right']) {
          const knee = point(rider, leg + '-knee');
          for (const end of [shoulder, wrist]) {
            const nearest = new THREE.Line3(elbow, end).closestPointToPoint(knee, true, new THREE.Vector3());
            assert.ok(nearest.distanceTo(knee) > .13, `sleeve clearance at ${yaw} for ${arm} arm and ${leg} knee`);
          }
        }
      }
    }
  }
  disposeObject(rider.group);
});

test('switch turns continuously while both feet stay on the deck', () => {
  const rider = new LongboardRider();
  let previous: THREE.Vector3[] | undefined;
  for (let frame = 0; frame <= 90; frame++) {
    const progress = frame / 90;
    pose(rider, { stanceYaw: -Math.PI * progress, switchWeight: Math.sin(progress * Math.PI), slide: Math.sin(progress * Math.PI) * .7 });
    const next = ['full-face-helmet', 'left-knee', 'right-knee', 'left-slide-glove', 'right-slide-glove'].map(name => point(rider, name));
    if (previous) next.forEach((p, i) => assert.ok(p.distanceTo(previous![i]) < .07, 'no joint snaps between frames'));
    for (const name of ['left-foot', 'right-foot']) assert.ok(Math.abs(point(rider, name).y - .211) < 1e-6);
    previous = next;
  }
  disposeObject(rider.group);
});

test('reference turns plant the inside palm and grip the outside rail in both stances', () => {
  const rider = new LongboardRider();
  for (const stanceYaw of [0, -Math.PI]) for (const carve of [-1, 1]) {
    pose(rider, { stanceYaw, carve }, 0, carve);
    const plantedSide = carve > 0 ? 'right' : 'left';
    const freeSide = carve > 0 ? 'left' : 'right';
    const palm = point(rider, `${plantedSide}-slide-glove`);
    const grip = point(rider, `${freeSide}-slide-glove`);
    assert.ok(palm.x * carve > .3, 'support hand sits inside the turn');
    assert.ok(Math.abs(palm.y - .054) < .005, 'puck follows the road while the deck banks');
    assert.ok(grip.x * carve < -.10, 'outside hand stays on the opposite edge');
    const heelTurn = carve * Math.cos(stanceYaw) < 0;
    assert.ok(heelTurn ? Math.abs(grip.z) < .01 : grip.z < -.44);
    assert.ok(grip.y > .16 && grip.y < .20);
    const hips = point(rider, 'rider-pelvis');
    assert.ok(hips.y > .48 && hips.y < .58 && hips.x * carve > .08);
    for (const side of ['left', 'right']) {
      assert.ok(Math.abs(rider.group.getObjectByName(`${side}-foot`)!.position.y - .211) < 1e-6);
      assert.ok(point(rider, `${side}-knee`).y > .16, 'knees stay above the asphalt');
    }
  }
  disposeObject(rider.group);
});

test('the outside glove meets each deck outline without stretching or crossing the front knee', () => {
  for (const vehicle of LONGBOARDS) {
    const rider = new LongboardRider(undefined, vehicle);
    const rail = boardOutline(vehicle.board!).map(([x, z]) => new THREE.Vector3(x, .152, z));
    for (const stance of [-1, 1]) for (const carve of [-1, 1]) for (const slide of [0, 1]) {
      pose(rider, { stanceYaw: stance > 0 ? 0 : Math.PI, carve, slide, handsDown: slide }, -.4 * carve * slide, carve);
      const side = carve > 0 ? 'left' : 'right';
      const glove = side + '-slide-glove';
      const grip = rider.suspension.worldToLocal(point(rider, glove, new THREE.Vector3(0, -.045, 0)));
      assert.ok(grip.x * stance * carve < 0, 'outside rail');
      if (carve * stance < 0) assert.ok(Math.abs(grip.z) < .002, 'heelside grips between the trucks');
      else assert.ok(grip.z * stance < -.45, 'toeside grips ahead of the leading shoe');
      const distance = (line: THREE.Line3, p: THREE.Vector3) =>
        line.closestPointToPoint(p, true, new THREE.Vector3()).distanceTo(p);
      assert.ok(rail.some((a, i) => distance(new THREE.Line3(a, rail[(i + 1) % rail.length]), grip) < .002), vehicle.id);
      const shoulder = point(rider, side + '-upper-arm'), elbow = point(rider, side + '-elbow');
      const wrist = point(rider, glove, new THREE.Vector3(0, .004, .049));
      const knee = point(rider, (stance > 0 ? 'left' : 'right') + '-knee');
      assert.ok(Math.abs(elbow.distanceTo(shoulder) - .29) < 1e-5);
      assert.ok(Math.abs(elbow.distanceTo(wrist) - .28) < 1e-5);
      for (const joint of [shoulder, wrist]) assert.ok(distance(new THREE.Line3(joint, elbow), knee) > .14);
    }
    disposeObject(rider.group);
  }
});

test('mid-rail grabs keep knees below the waist and aligned with the shoes', () => {
  const rider = new LongboardRider();
  for (const stance of [1, -1]) for (const slide of [0, 1]) {
    pose(rider, {
      stanceYaw: stance > 0 ? 0 : Math.PI, carve: -stance, slide, handsDown: slide,
    }, .4 * stance * slide, -stance);
    const inDeck = (p: THREE.Vector3) => rider.suspension.worldToLocal(p);
    const hip = inDeck(point(rider, 'rider-pelvis'));
    const shoulderLine = inDeck(point(rider, 'rider-torso', new THREE.Vector3(0, .317, 0)));
    const torso = new THREE.Line3(hip, shoulderLine);
    for (const side of ['left', 'right']) {
      const shoe = rider.group.getObjectByName(side + '-foot')!;
      const knee = inDeck(point(rider, side + '-knee'));
      const ankle = inDeck(shoe.localToWorld(new THREE.Vector3(0, .069, .035)));
      assert.ok(knee.y < hip.y, 'keep the knee below the hips relative to the banked deck');
      assert.ok(torso.closestPointToPoint(knee, true, new THREE.Vector3()).distanceTo(knee) > .22);
      assert.ok(knee.y > ankle.y + .09, 'leave room for ankle flexion');
      const toes = inDeck(shoe.localToWorld(new THREE.Vector3(0, .069, -.065))).sub(ankle);
      const bend = knee.sub(ankle);
      bend.y = toes.y = 0;
      assert.ok(bend.angleTo(toes) < Math.PI / 6, 'shins follow the toe direction');
    }
  }
  disposeObject(rider.group);
});

test('linked bends keep the knees loaded through centre and delay the reach until a sustained turn', () => {
  const rider = new LongboardRider();
  const input = { speed: 25, tuck: false, slide: false, brake: false, push: false, standup: false };
  for (const stanceYaw of [0, Math.PI]) for (const direction of [-1, 1]) {
    const motion = new LongboardMotion();
    let steer = 0;
    function step(steering: number, ticks: number) {
      for (let i = 0; i < ticks; i++) {
        const response = steering * steer < 0 ? 11 : 8;
        steer += (steering - steer) * (1 - Math.exp(-response / 60));
        motion.update(1 / 60, { ...input, steering });
      }
      rider.group.rotation.y = stanceYaw;
      rider.update(input.speed, steer, 0, false, false, 0, false, false, { ...motion.pose, stanceYaw });
      const left = point(rider, 'left-slide-glove'), right = point(rider, 'right-slide-glove');
      return { hips: point(rider, 'rider-pelvis'), left, right };
    }
    const entry = step(direction, 12);
    assert.ok(entry.hips.x * direction > .10 && entry.hips.y < .80, 'load the edge during a short steer');
    assert.ok(Math.min(entry.left.y, entry.right.y) > .22, 'keep the gloves off the road on entry');
    assert.ok((entry.left.y - entry.right.y) * direction > .15, 'inside hand descends first');
    const deep = step(direction, 51);
    assert.ok(Math.abs((direction > 0 ? deep.right : deep.left).y - .054) < .006, 'plant on sustained lock');
    const crossing = step(-direction, 19);
    assert.ok(Math.abs(motion.pose.carve) < .06, 'sample the change of edge');
    assert.ok(crossing.hips.y > deep.hips.y + .12 && crossing.hips.y < .83, 'unload without standing upright');
    assert.ok(crossing.right.x - crossing.left.x > .60, 'arms stay open through centre');
    for (const hand of [crossing.left, crossing.right]) {
      assert.ok(hand.y > .35 && hand.y < crossing.hips.y, 'both hands pass low and clear');
    }
    const rear = stanceYaw === 0 ? 'right' : 'left';
    assert.ok(point(rider, rear + '-knee').z < .10, 'the trailing knee folds forward through the turn');
    const exit = step(-direction, 65);
    assert.ok(Math.abs((direction > 0 ? exit.left : exit.right).y - .054) < .006, 'opposite palm takes over');
  }
  disposeObject(rider.group);
});

test('the heel edge sits lower and brings the outside hand back between the feet', () => {
  const rider = new LongboardRider();
  for (const stanceYaw of [0, Math.PI]) {
    const heel = stanceYaw === 0 ? -1 : 1;
    const sample = (carve: number) => {
      pose(rider, { stanceYaw, carve }, 0, carve);
      const free = carve > 0 ? 'left' : 'right';
      const grip = rider.suspension.worldToLocal(point(rider, free + '-slide-glove'));
      return { hips: point(rider, 'rider-pelvis'), grip };
    };
    const seated = sample(heel), folded = sample(-heel);
    assert.ok(seated.hips.y < folded.hips.y - .025, 'sit into the heel edge');
    assert.ok(seated.grip.x * folded.grip.x < 0, 'opposite rails');
    assert.ok(Math.abs(seated.grip.z) < .002 && Math.abs(folded.grip.z) > .45);
  }
  disposeObject(rider.group);
});

test('changing turn direction lifts through centre smoothly before planting the other hand', () => {
  const motion = new LongboardMotion(); const rider = new LongboardRider();
  const input = { speed: 25, steering: 1, slide: false, standup: false, brake: false, tuck: false, push: false };
  for (let tick = 0; tick < 90; tick++) motion.update(1 / 60, input);
  pose(rider, motion.pose);
  const names = ['full-face-helmet', 'rider-pelvis', 'left-slide-glove', 'right-slide-glove'];
  let previous = names.map(name => point(rider, name));
  let raised = false;
  for (let tick = 0; tick < 90; tick++) {
    motion.update(1 / 60, { ...input, steering: -1 }); pose(rider, motion.pose);
    const next = names.map(name => point(rider, name));
    next.forEach((p, i) => assert.ok(p.distanceTo(previous[i]) < .16, `${names[i]} snaps at frame ${tick}`));
    if (point(rider, 'rider-pelvis').y > .85) raised = true;
    previous = next;
  }
  assert.ok(raised, 'the rider unloads before leaning into the opposite turn');
  assert.ok(point(rider, 'left-slide-glove').y < .08);
  disposeObject(rider.group);
});

test('both low slides and planted turns rise into Switch without joint snaps or a backwards neck', () => {
  const rider = new LongboardRider();
  const names = ['full-face-helmet', 'rider-pelvis', 'left-knee', 'right-knee', 'left-slide-glove', 'right-slide-glove'];
  for (const switched of [false, true]) for (const steering of [-1, -.5, .5, 1]) {
    const motion = new LongboardMotion(() => Math.abs(steering) === 1 ? 'hand' : 'cross');
    const input = { speed: 22, steering, slide: false, standup: false, brake: false, tuck: false, push: false };
    if (switched) {
      motion.requestSwitch(22, 0);
      for (let tick = 0; tick < 60; tick++) motion.update(1 / 60, input);
    }
    for (let tick = 0; tick < 40; tick++) motion.update(1 / 60, { ...input, slide: true });
    pose(rider, motion.pose, motion.angle);
    let previous = names.map(name => point(rider, name));
    const supportSide = motion.pose.supportSide;
    motion.requestSwitch(22, steering);
    for (let tick = 0; tick < 60; tick++) {
      motion.update(1 / 60, input);
      pose(rider, motion.pose, motion.angle);
      assert.equal(motion.pose.supportSide, supportSide, 'hold the slide direction as the knees unload');
      const next = names.map(name => point(rider, name));
      next.forEach((p, i) => assert.ok(p.distanceTo(previous[i]) < .14, `${names[i]} snaps at frame ${tick}`));
      const torso = rider.group.getObjectByName('rider-torso')!;
      const helmet = rider.group.getObjectByName('full-face-helmet')!;
      const chestForward = new THREE.Vector3(0, 0, -1).applyQuaternion(torso.quaternion);
      const gaze = new THREE.Vector3(0, 0, -1).applyQuaternion(helmet.quaternion);
      assert.ok(chestForward.angleTo(gaze) < Math.PI / 2, 'the head follows the torso through the turn');
      for (const name of ['left-foot', 'right-foot']) {
        const ball = point(rider, name, new THREE.Vector3(0, -.045, -.10));
        assert.ok(Math.abs(ball.y - .166) < 1e-6, 'the ball stays planted through the pivot');
        assert.ok(soleHeight(rider, name) > .152, 'the sole stays above the wood during the pivot');
        if (motion.pose.handsDown === 0) {
          assert.ok(Math.abs(point(rider, name).y - .211) < 1e-6, 'both shoes settle flat during the pivot');
        }
      }
      previous = next;
    }
  }
  disposeObject(rider.group);
});

test('Blender gear uses metre-scale joint origins and keeps the visor independent of the livery', () => {
  const rider = new LongboardRider();
  const mesh = (name: string) => rider.group.getObjectByName(name) as THREE.Mesh;
  const lens = mesh('smoked-wraparound-visor');
  const tint = lens.geometry.getAttribute('color').array.slice();
  const gear = ['helmet-shell', 'rider-torso', 'left-foot', 'right-foot'].map(mesh);
  const original = gear.map(part => part.geometry.getAttribute('color').array.slice());
  rider.setLivery(2);
  for (const [i, part] of gear.entries()) {
    const geometry = part.geometry;
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    assert.ok(box.containsPoint(new THREE.Vector3()), part.name);
    assert.ok(box.max.length() < .55 && box.min.length() < .3, part.name);
    assert.notDeepEqual(geometry.getAttribute('color').array, original[i], part.name);
    assert.ok(geometry.index && geometry.getAttribute('position').count < geometry.index.count);
  }
  assert.deepEqual(lens.geometry.getAttribute('color').array, tint);
  const front = (part: THREE.Mesh) => {
    part.geometry.computeBoundingBox();
    return part.geometry.boundingBox!.min.z;
  };
  assert.ok(front(lens) < -.15 && front(lens) > front(mesh('helmet-shell')));
  disposeObject(rider.group);
});

test('repeated render-time livery selection does not recolor or reupload the rider every frame', () => {
  const rider = new LongboardRider(); rider.setLivery(0);
  const torso = rider.group.getObjectByName('rider-torso') as THREE.Mesh;
  const color = torso.geometry.getAttribute('color') as THREE.BufferAttribute;
  const baseline = color.array.slice(), version = color.version;
  for (let frame = 0; frame < 120; frame++) rider.setLivery(0);
  assert.equal(color.version, version);
  rider.setLivery(1);
  assert.equal(color.version, version + 1); assert.notDeepEqual(color.array, baseline);
  assert.equal(torso.material instanceof THREE.MeshStandardMaterial, true);
  disposeObject(rider.group);
});

test('knees and elbows follow both sides of each bend without separating from the hinge', () => {
  const rider = new LongboardRider();
  const origin = new THREE.Vector3(), axis = new THREE.Vector3(0, 1, 0);
  const object = (name: string) => rider.group.getObjectByName(name)!;
  for (const stanceYaw of [0, Math.PI]) for (const carve of [-1, 0, 1]) {
    pose(rider, { stanceYaw, carve }, 0, carve);
    for (const side of ['left', 'right']) {
      for (const [upper, joint, lower] of [['thigh', 'knee', 'shin'], ['upper-arm', 'elbow', 'forearm']]) {
        const [a, b, c] = [upper, joint, lower].map(name => object(side + '-' + name));
        const tangent = axis.clone().applyQuaternion(a.quaternion).add(axis.clone().applyQuaternion(c.quaternion)).normalize();
        assert.ok(origin.copy(b.position).distanceTo(c.position) < 1e-6);
        assert.ok(tangent.dot(axis.clone().applyQuaternion(b.quaternion)) > .999);
        assert.ok(b.scale.y >= .84 && b.scale.y <= 1);
      }
    }
  }
  disposeObject(rider.group);
});

test('the 01:40 hand slide loads the rear leg without sitting out over the tail', () => {
  const rider = new LongboardRider();
  for (const stance of [1, -1]) {
    const front = stance > 0 ? 'left' : 'right';
    const rear = stance > 0 ? 'right' : 'left';
    pose(rider, { stanceYaw: stance > 0 ? 0 : Math.PI, carve: stance, slide: 1, handsDown: 1 }, -.4 * stance, stance);
    const foot = (side: string) => point(rider, side + '-foot');
    const line = new THREE.Line3(foot(rear), foot(front));
    const hips = point(rider, 'rider-pelvis');
    const upper = point(rider, 'rider-torso', new THREE.Vector3(0, .2, 0));
    const balance = hips.clone().multiplyScalar(.4).addScaledVector(upper, .4)
      .addScaledVector(point(rider, 'full-face-helmet'), .2);
    // A positional proxy only. Zero at the back shoe, one at the front.
    const progress = line.closestPointToPointParameter(hips, false);
    assert.ok(progress > .07 && progress < .27, 'sit forward of the back ankle');
    assert.ok(line.closestPointToPointParameter(balance, false) < .42, 'upper body stays on the rear half');
    const bend = (side: string) => {
      const knee = point(rider, side + '-knee');
      const ankle = point(rider, side + '-foot', new THREE.Vector3(0, .069, .035));
      return point(rider, side + '-thigh').sub(knee).angleTo(ankle.sub(knee));
    };
    assert.ok(bend(front) > bend(rear) + .7, 'fold the supporting knee and extend the leading leg');
    const deck = (p: THREE.Vector3) => rider.suspension.worldToLocal(p);
    // Check the deck as well as the shoes: the rear foot moves in with the hips.
    const pelvis = deck(hips);
    assert.ok(pelvis.z * stance > .07 && pelvis.z * stance < .11, 'stay just behind the deck midpoint');
    assert.ok(Math.abs(pelvis.x) < .15, 'keep the hips inboard');
    const rearKnee = deck(point(rider, rear + '-knee'));
    const ankle = deck(point(rider, rear + '-foot', new THREE.Vector3(0, .069, .035)));
    const shin = rearKnee.clone().sub(ankle);
    const toes = deck(point(rider, rear + '-foot', new THREE.Vector3(0, .069, -.065))).sub(ankle);
    assert.ok(-shin.z * stance > .10, 'rear knee folds toward the nose');
    assert.ok(shin.y > .25 && bend(rear) > .59, 'leave space above the shoe and behind the knee');
    assert.ok(shin.setY(0).angleTo(toes.setY(0)) < THREE.MathUtils.degToRad(6), 'rear shin tracks the shoe');
    assert.ok(rearKnee.y - pelvis.y < .09, 'rear knee stays near hip height');
    const hipAxis = deck(point(rider, rear + '-thigh')).sub(deck(point(rider, front + '-thigh')));
    assert.ok(Math.abs(hipAxis.z) < .09, 'pelvis remains square enough for both hips to face forward');
    const shoulders = deck(point(rider, rear + '-upper-arm')).sub(deck(point(rider, front + '-upper-arm')));
    assert.ok(shoulders.setY(0).angleTo(hipAxis.setY(0)) < THREE.MathUtils.degToRad(12), 'avoid twisting the waist');
    assert.ok(point(rider, front + '-knee').distanceTo(upper) > .16, 'front knee clears the chest');
    assert.ok(deck(point(rider, front + '-knee')).z * stance < -.14, 'fold the leading knee toward the nose');
    const support = point(rider, rear + '-slide-glove');
    assert.ok(support.x * stance > .43 && support.x * stance < .50, 'keep the palm near the rider and clear of the wheels');
    const socket = point(rider, 'rider-torso', new THREE.Vector3(.19 * stance, .317, 0));
    assert.ok(socket.distanceTo(point(rider, rear + '-upper-arm')) < .065, 'keep the shoulder inside the sleeve');
    for (const side of [rear, front]) {
      const elbow = point(rider, side + '-elbow');
      const shoulder = point(rider, side + '-upper-arm');
      const wrist = point(rider, side + '-slide-glove', new THREE.Vector3(0, .004, .049));
      if (side === rear) {
        const projected = new THREE.Line3(shoulder.clone().setZ(0), wrist.clone().setZ(0));
        const joint = elbow.clone().setZ(0);
        assert.ok(projected.closestPointToPoint(joint, true, new THREE.Vector3()).distanceTo(joint) < .025,
          'the supporting elbow trails behind the arm without flaring in the chase view');
      }
      const angle = THREE.MathUtils.radToDeg(shoulder.sub(elbow).angleTo(wrist.sub(elbow)));
      if (side === rear) assert.ok(angle > 150, 'the planted arm stays nearly straight under load');
      assert.ok(angle > 120 && angle < 165, 'keep both elbows soft while holding the rail');
    }
    for (const z of [-.1, .1]) {
      const sole = point(rider, rear + '-foot', new THREE.Vector3(0, -.045, z));
      assert.ok(Math.abs(rider.suspension.worldToLocal(sole).y - .166) < .001, 'rear heel and toe on deck');
    }
  }
  disposeObject(rider.group);
});

test('the loaded shin follows the foot smoothly into and out of the hand brake', () => {
  const rider = new LongboardRider();
  for (const stance of [1, -1]) for (const steering of [0, stance]) {
    const motion = new LongboardMotion(() => 'hand');
    const input = { speed: 22, steering: 0, slide: false, standup: false, brake: false, tuck: false, push: false };
    if (stance < 0) motion.requestSwitch(22, 1);
    const rear = stance > 0 ? 'right' : 'left';
    let previous: THREE.Vector3 | undefined;
    for (let tick = -120; tick < 84; tick++) {
      const turn = tick < 48 && tick >= -60 ? steering : 0;
      motion.update(1/60, { ...input, steering: turn, slide: tick >= 0 && tick < 48 });
      if (tick < -1) continue;
      pose(rider, motion.pose, motion.angle, turn);
      const leadingKnee = point(rider, (stance > 0 ? 'left' : 'right') + '-knee');
      const elbow = point(rider, rear + '-elbow');
      const socket = point(rider, 'rider-torso', new THREE.Vector3(.19 * stance, .317, 0));
      assert.ok(socket.distanceTo(point(rider, rear + '-upper-arm')) < .07, 'the shoulder stays attached through the reach');
      if (tick >= 36 && tick < 48) {
        const puck = point(rider, rear + '-slide-glove', new THREE.Vector3(0, -.045, -.012));
        assert.ok(Math.abs(puck.y) < .002 && puck.x * stance > .43 && puck.x * stance < .51,
          'Space alone and braking in a turn both plant the palm beside the rider');
      }
      for (const joint of ['upper-arm', 'slide-glove']) {
        const segment = new THREE.Line3(elbow, point(rider, rear + '-' + joint));
        const nearest = segment.closestPointToPoint(leadingKnee, true, new THREE.Vector3());
        assert.ok(nearest.distanceTo(leadingKnee) > .12, 'bracing arm clears the leading knee through entry and release');
      }
      const knee = rider.suspension.worldToLocal(point(rider, rear + '-knee'));
      const ankle = rider.suspension.worldToLocal(point(rider, rear + '-foot', new THREE.Vector3(0, .069, .035)));
      const shin = knee.sub(ankle);
      if (previous) assert.ok(shin.angleTo(previous) < .15, 'no sudden change in shin inclination');
      if (tick >= 30 && tick < 48) assert.ok(shin.y > .25, 'ankle stays open under load');
      if (tick >= 20 && tick <= 56) {
        const toe = rider.suspension.worldToLocal(point(rider, rear + '-foot', new THREE.Vector3(0, .069, -.065)));
        const heading = toe.sub(ankle).setY(0);
        assert.ok(shin.clone().setY(0).angleTo(heading) < THREE.MathUtils.degToRad(8), 'track toes during load and release');
      }
      previous = shin;
    }
  }
  disposeObject(rider.group);
});

test('relaxed glide shifts weight without moving the shoes, even at rest and in Switch', () => {
  for (const stanceYaw of [0, Math.PI]) for (const speed of [0, 22]) {
    const rider = new LongboardRider();
    const state = { ...idleLongboardPose(), stanceYaw };
    const sample = (dt: number, reduced = false) => {
      rider.update(speed, 0, 0, false, false, dt, false, false, state, reduced);
      return ['rider-pelvis', 'left-slide-glove', 'right-slide-glove', 'left-foot', 'right-foot']
        .map(name => point(rider, name));
    };
    const rest = sample(0);
    let last = rest;
    const travel = rest.map(() => 0);
    for (let i = 0; i < 240; i++) {
      const next = sample(1/60);
      next.forEach((position, j) => {
        assert.ok(position.distanceTo(last[j]) < .01, 'no joint snaps during glide');
        travel[j] = Math.max(travel[j], position.distanceTo(rest[j]));
      });
      last = next;
    }
    assert.ok(travel[0] > .01 && travel[0] < .035, 'small hip shift');
    assert.ok(travel.slice(1, 3).every(d => d > .02 && d < .12), 'loose arms');
    assert.ok(travel.slice(3).every(d => d < 1e-6), 'both feet planted');
    assert.deepEqual(sample(0), last);
    assert.deepEqual(sample(.1, true), rest);
    disposeObject(rider.group);
  }
});
