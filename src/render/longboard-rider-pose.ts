import { boardOutline, type Deck } from '../content/board-outline';
import { motionCurve } from '../content/longboard-curves';
import * as THREE from 'three';
import { idleLongboardPose, longboardCarve, updateLowSlide, updateStance, type LongboardPose } from '../simulation/longboard-motion';
import { RiderModel } from './longboard-rider-model';

const v = () => new THREE.Vector3();
const clamp = THREE.MathUtils.clamp;
const smooth = (t: number) => t * t * (3 - 2 * t);

/** Fixed bone lengths and bend poles keep elbows/knees articulated throughout transitions. */
export class RiderRig {
  fallExtension = 0;
  fallBrace = 0;
  private hip = v(); private shoulder = v(); private ankle = v(); private wrist = v();
  private joint = v(); private end = v(); private pole = v(); private front = v();
  private axis = v(); private bend = v(); private x = v(); private y = v(); private z = v();
  private target = v(); private foot = v(); private hand = v();
  private lift = v(); private hinge = v();
  private frontAnkle = v(); private frontKnee = v();
  private armGuide = v();
  private matrix = new THREE.Matrix4();
  private pelvisRotation = new THREE.Quaternion();
  private footRotation = new THREE.Quaternion();
  private targetRotation = new THREE.Quaternion();
  private euler = new THREE.Euler();

  private readonly gripZ = .50;
  private readonly midWidth: number;
  private readonly noseWidth: number;
  private readonly tailWidth: number;
  private gripRotation = new THREE.Quaternion();

  constructor(readonly model: RiderModel, private readonly board: Deck, private readonly wideSurface = false) {
    // Sample both ends. A pintail's leading rail changes width after a 180.
    const outline = boardOutline(board);
    const railAt = (z: number) => {
      for (let i = 1; i < outline.length; i++) {
        const [x0, z0] = outline[i - 1], [x1, z1] = outline[i];
        if (z0 <= z && z < z1) return THREE.MathUtils.lerp(x0, x1, (z - z0) / (z1 - z0));
      }
      return board.width / 2;
    };
    this.midWidth = railAt(0);
    this.noseWidth = railAt(-this.gripZ);
    this.tailWidth = railAt(this.gripZ);
  }

  private solve(root: THREE.Vector3, target: THREE.Vector3, pole: THREE.Vector3, upper: number, lower: number, jointFloor = -Infinity) {
    this.axis.subVectors(target, root);
    const distance = clamp(this.axis.length(), Math.abs(upper - lower) + .001, upper + lower - .001);
    this.axis.normalize();
    this.end.copy(root).addScaledVector(this.axis, distance);
    const along = (upper * upper - lower * lower + distance * distance) / (2 * distance);
    const height = Math.sqrt(Math.max(0, upper * upper - along * along));
    this.bend.subVectors(pole, root).addScaledVector(this.axis, -this.bend.dot(this.axis)).normalize();
    this.joint.copy(root).addScaledVector(this.axis, along).addScaledVector(this.bend, height);
    if (this.joint.y < jointFloor) {
      // Rotate the bend around its bone axis instead of lifting the foot or stretching a leg.
      this.lift.set(0, 1, 0).addScaledVector(this.axis, -this.axis.y);
      const verticalReach = this.lift.length();
      if (verticalReach > 1e-6 && height > 1e-6) {
        this.lift.divideScalar(verticalReach);
        const amount = clamp((jointFloor - root.y - this.axis.y * along) / (height * verticalReach), -1, 1);
        this.hinge.copy(this.bend).addScaledVector(this.lift, -this.bend.dot(this.lift));
        if (this.hinge.lengthSq() < 1e-8) this.hinge.crossVectors(this.axis, this.lift);
        this.hinge.normalize();
        this.bend.copy(this.lift).multiplyScalar(amount).addScaledVector(this.hinge, Math.sqrt(1 - amount * amount));
        this.joint.copy(root).addScaledVector(this.axis, along).addScaledVector(this.bend, height);
      }
    }
  }

  private segment(mesh: THREE.Mesh, from: THREE.Vector3, to: THREE.Vector3, front: THREE.Vector3) {
    this.y.subVectors(to, from).normalize();
    this.z.copy(front).negate().addScaledVector(this.y, front.dot(this.y)).normalize();
    this.x.crossVectors(this.y, this.z).normalize(); this.z.crossVectors(this.x, this.y);
    this.matrix.makeBasis(this.x, this.y, this.z);
    mesh.position.copy(from); mesh.quaternion.setFromRotationMatrix(this.matrix);
  }

  /** Center the rounded joint between the two segments as the limb bends. */
  private bendJoint(joint: THREE.Mesh, upper: THREE.Mesh, lower: THREE.Mesh) {
    joint.position.copy(lower.position);
    joint.quaternion.slerpQuaternions(upper.quaternion, lower.quaternion, .5);
    const halfCos = upper.quaternion.dot(lower.quaternion);
    const compression = 1 - halfCos * halfCos;
    joint.scale.set(1 + .02 * compression, 1 - .06 * compression, 1 + .025 * compression);
  }

  private fallbackPose = idleLongboardPose();
  private lean = 0;
  private glideTime = 0;

  /** Shared by the downhill suspension and the skyboard's rotating deck. */
  animate(deck: THREE.Group, speed: number, steering: number, driftAngle: number, brake: boolean, sliding: boolean,
    dt: number, tucking = false, pushing = false, pose?: LongboardPose, reduced = false, windDetail = 1) {
    const damping = dt > 0 ? 1 - Math.exp(-dt * 9) : 1;
    const state = pose ?? this.fallbackPose;
    if (!pose) {
      const carve = brake || sliding || pushing ? 0 : longboardCarve(speed, steering);
      const support = sliding ? Math.sign(driftAngle || -steering || -1) : state.supportSide;
      updateLowSlide(state, dt, Number(sliding), support);
      state.slide += (Number(sliding) - state.slide) * damping;
      updateStance(state, dt, speed, carve, tucking && !sliding && !brake, brake, pushing);
    }
    const leanTarget = -steering * Math.cos(state.stanceYaw) * Math.min(1, speed / 7) * (0.28 - state.handsDown * 0.22);
    this.lean = pose ? leanTarget : this.lean + (leanTarget - this.lean) * damping;
    deck.rotation.z = this.lean * 0.16;
    if (!reduced && dt > 0) this.glideTime += dt;
    this.update(state, this.lean, driftAngle, speed, reduced ? 0 : this.glideTime, reduced);
    this.model.clothing?.update(speed, dt, state.stanceYaw + driftAngle, steering, state.tuck, reduced, this.model.legs, this.model.shoes, windDetail);
    return state;
  }

  update(pose: LongboardPose, lean: number, driftAngle: number, speed: number, glideTime = 0, reduced = false) {
    const { handsDown: slideLoad, footbrake, push, switchWeight, stanceYaw, switchCompression, switchLead } = pose;
    // Total deck orientation stays continuous when a slide becomes a Switch.
    const boardYaw = stanceYaw + driftAngle;
    const forward = Math.cos(boardYaw), turning = Math.sin(boardYaw);
    // A sideways slide still loads its leading foot; only a pivot transfers that load.
    const supportForward = forward * Math.sqrt(1.09 / (.09 + forward * forward));
    // Follow the leading leg until the deck is nearly broadside. Fade the
    // edge-specific pose before the new front foot takes over in a pivot.
    const stance = clamp(forward / .36, -1, 1);
    const stand = pose.slide * (1 - slideLoad);
    // Recover from the low slide before moving the feet. A push can turn into a brake without reboarding.
    const released = (1 - slideLoad) ** 2;
    const oneFoot = Math.min(1, footbrake + push) * released * (1 - smooth(Math.abs(pose.carve)));
    const drive = push / Math.max(.001, footbrake + push);
    const cycle = pose.pushPhase / (2 * Math.PI) % 1;
    const pushStroke = motionCurve('drive', cycle);
    const pushSwing = motionCurve('swing', cycle);
    const pushLift = motionCurve('lift', cycle);
    const out = motionCurve('outward', oneFoot);
    const lower = motionCurve('descend', oneFoot);
    const reach = motionCurve('reach', oneFoot);
    const clearance = motionCurve('clearance', oneFoot);
    // The deck rolls through centre ahead of the hips. Keep the knees loaded
    // and both hands clear during that crossover (06:52–06:55).
    const available = (1 - smooth(pose.tuck)) * (1 - Math.max(slideLoad, pose.slide, oneFoot, switchWeight));
    const edge = Math.abs(pose.carve);
    const load = Math.max(edge, Math.abs(lean) / .35 * THREE.MathUtils.smoothstep(speed, 4, 18) * available ** 3);
    const sweep = THREE.MathUtils.smoothstep(load, 0, .68) * available * (1 - pose.tuck) ** 3;
    // The low slide shares the deep bank instead of resetting the shoulders
    // when Space is pressed. Leave room for the pivot and one-foot actions.
    const bank = (1 - smooth(pose.tuck)) * (1 - Math.max(pose.slide - slideLoad, oneFoot, smooth(switchWeight)));
    const carve = THREE.MathUtils.smoothstep(edge, .26, 1 - .10 * slideLoad) * bank;
    const carveSide = Math.sign(pose.carve);
    // The projected clips have different clocks. Use the continuous edge
    // weight for phase so ghosts and a mid-turn reversal retrace the same pose.
    const incline = motionCurve('incline', carve);
    const shoulderDip = motionCurve('shoulderDip', carve);
    const compression = motionCurve('edgeLoad', carve);
    const palm = motionCurve('puckReach', carve);
    const railHand = motionCurve('railReach', carve);
    const corner = carve * slideLoad;
    const crouch = slideLoad - corner;
    const toeside = crouch * (1 + pose.supportSide * stance) * .5;
    const heelside = crouch - toeside;
    const low = crouch + carve;
    const side = low > .0001 ? (pose.supportSide * crouch + carveSide * carve) / low : pose.supportSide;
    // In deck space the heels are on -X, including after a 180.
    const heelEdge = (1 - side * stance) * .5;
    const toeEdge = 1 - heelEdge;
    // Preserve the slide stance as the tail turns away from the direction of travel.
    const carveShare = low > .0001 ? carve / low : 0;
    // 04:35 and 05:30. A hands-free check opens up as the tail clears
    // the line of travel. Use total yaw so entering a 180 stays continuous.
    const cross = crouch * THREE.MathUtils.smoothstep(Math.abs(turning), .40, .92)
      * (1 - THREE.MathUtils.smoothstep(switchWeight, 0, .65));
    // Start clearing the knee before full yaw, but leave loaded carves alone.
    const freeSlide = THREE.MathUtils.smoothstep(Math.abs(turning) - edge, .10, .22);
    // Shift over the deck as the rear wheels break loose.
    const looseTail = freeSlide * crouch * (1 - switchWeight);
    const sweepLoad = looseTail * THREE.MathUtils.smoothstep(Math.abs(turning), .06, .78);
    const tuck = Math.min(pose.tuck * released, 1 - Math.max(carve, crouch, pose.slide, oneFoot, switchWeight));
    // A closing elbow trails the ribcage. Let the shoulder fold once,
    // without multiplying the tuck release by every overlapping slide weight.
    const folding = Math.min(pose.tuck, 1 - Math.max(low, oneFoot, switchWeight));
    const fold = motionCurve('fold', folding), armPush = smooth(push);
    // Carry the forward fold through the weight transfer, before the inside shoulder drops.
    const tuckTurn = Math.min(1, 10.5 * tuck * (1 - tuck) * edge);
    // The inside hand drops first, while the outside arm arcs into balance.
    const openingTurn = tuckTurn * (1 - THREE.MathUtils.smoothstep(oneFoot, 0, .15));
    const handLead = fold * (1 - fold) * openingTurn * 1.42;
    // Ease out of a speed check before opening the arms for Switch.
    const counterbalance = THREE.MathUtils.lerp(stand, smooth(stand), .4) * (1 - switchWeight);
    const spread = Math.max(counterbalance, switchWeight * switchWeight) * released * (1 - smooth(pose.tuck));
    const balance = motionCurve('counter', low);
    // On the heel edge the outside hand reaches between the shoes. On
    // the toe edge the opposite arm reaches around the leading knee.
    const midGrip = (1 - carveSide * stance) * .5;
    const leadingRail = THREE.MathUtils.lerp(this.tailWidth, this.noseWidth, (stance + 1) / 2);
    const rail = THREE.MathUtils.lerp(leadingRail, this.midWidth, midGrip);
    // 01:40.43: load the rear leg without hanging the hips over the tail.
    const seat = corner * toeEdge;
    const cruise = THREE.MathUtils.smoothstep(speed, 6, 42) * (1 - Math.max(low, pose.slide, tuck, oneFoot, switchWeight));
    // 11:32–11:37. Knees absorb the load first. The shoulder line and loose
    // gloves follow a little later, without steering or moving either shoe.
    const glide = available ** 2 * (1 - THREE.MathUtils.smoothstep(load, 0, .47))
      * THREE.MathUtils.smoothstep(glideTime, 0, .65);
    const phase = glideTime * 2.05 + .44 * Math.sin(glideTime * 1.19);
    const sway = glide * (.74 * Math.sin(phase) + .26 * Math.sin(glideTime * 3.57));
    const flex = glide * (.62 * Math.sin(phase * 1.56) + .38 * Math.sin(phase - .8));
    const shoulders = glide * Math.sin(phase - .33);
    const swing = glide * Math.sin(phase - .65);
    const roll = lean * .16;
    const ridingYaw = -Math.PI / 2 + (.79 + .17 * cruise - .36 * switchWeight) * forward + turning * .2;
    const yaw = THREE.MathUtils.lerp(ridingYaw + switchLead,
      -Math.PI / 2 + forward * (Math.PI / 2 - .16), oneFoot) + push * pushSwing * .10 * forward;
    // A heelside slide turns the board away from travel. Counter-rotate the
    // helmet toward the exit, then follow the shoulders in a 180.
    const heelRotation = Math.min(0, turning) ** 2 * (1 - smooth(switchWeight));
    // As the board yaws, keep the gaze and the balancing arms aligned with travel.
    const tail = THREE.MathUtils.smoothstep(Math.abs(turning), .15, .93) * (1 - smooth(switchWeight));
    // Eyes pick up the exit before the board settles onto the new edge.
    const glance = lean * forward * .37 * available;
    const heading = -Math.PI / 2 + 1.53 * forward + turning * .12 - pose.carve * .32
      + switchLead * 1.18 + push * pushSwing * .05 * forward;
    const lookYaw = heading + glance + .052 * sway * forward + heelRotation * Math.max(stand, crouch) * supportForward * 2.15
      - turning * supportForward * corner;
    const model = this.model;

    // Leave space between the front hip and ankle for the shin to incline naturally.
    this.hip.set(-lean * .18 + pose.carve * forward * sweep * .17,
      .944 - .102 * cruise - .103 * sweep, -(.135 + .018 * cruise + .022 * sweep) * forward);
    this.hip.lerp(this.target.set(.008 - lean * .20, .715, -.20 * forward), tuck);
    this.hip.lerp(this.target.set(-lean * .26, .795, -.17 * forward), stand);
    // Low speed check (10:24–10:28): sit over the feet, then let the tail move
    // underneath the hips. A steering-only carve keeps its separate low bank.
    this.hip.lerp(this.target.set(carveSide * forward * (.077 + .029 * midGrip + .012 * seat + .022 * corner * midGrip),
      .54 - .038 * midGrip - .026 * seat, -(.202 - .082 * midGrip - .074 * corner * midGrip) * supportForward), carve);
    this.hip.z += .298 * supportForward * seat;
    // Shift across before sitting back so the loaded shin can stay upright.
    const transfer = seat * (1 - seat);
    this.hip.y += .043 * seat;
    this.hip.x -= .224 * seat + .21 * transfer;
    // The shoulders roll in before the last part of the squat. Keep the
    // pelvis low as the braking hand unloads and the deck straightens.
    const unload = Math.max(0, slideLoad - pose.slide);
    // Clear the bracing arm early, then let the knee unfold more slowly on release.
    const kneeLead = THREE.MathUtils.smoothstep(seat, 0, .22 + .42 * unload);
    const rise = motionCurve('rise', 1 - carve);
    // 07:34: unload the puck while the legs are still flexed. Stay planted
    // if the brake is released but the rider continues to hold the bend.
    const handRelease = THREE.MathUtils.smoothstep(unload, .12, .37) * (1 - rise) * THREE.MathUtils.smoothstep(1 - edge, 0, .25);
    this.hip.y -= .048 * (carve - compression) + .042 * handRelease;
    this.hip.z += .056 * seat * handRelease * supportForward;
    this.hip.x += carveSide * forward * (.07 * (incline - carve) + .006 * midGrip * carve);
    this.hip.lerp(this.target.set(-.085 + .14 * toeEdge, .735 - .052 * heelEdge - .026 * tail,
      -(.215 + .036 * toeEdge) * supportForward), crouch);
    // Let the shoulders follow the small vertical weight shifts.
    const moving = cross > 0 ? THREE.MathUtils.smoothstep(glideTime, 0, .5) : 0;
    const settle = moving * Math.sin(phase * 1.42);
    const follow = moving * Math.sin(phase * 1.42 - .48);
    // On release the slide signal decays before knee compression. Use the
    // overlap to catch the returning deck with bent knees (04:35–04:36).
    const catchLoad = THREE.MathUtils.smoothstep(sweepLoad, 0, .65) * THREE.MathUtils.smoothstep(unload, .14, .52);
    // Keep the rear hip over the shoe until the tail has nearly returned.
    const returnLoad = THREE.MathUtils.smoothstep(Math.abs(turning) - edge, .03, .46)
      * (1 - switchWeight) ** 2 * THREE.MathUtils.smoothstep(unload, .05, .49);
    const centered = THREE.MathUtils.smoothstep(sweepLoad, 0, .86);
    const supportLoad = centered + (1 - centered) * returnLoad;
    // The high arm leads the yaw (04:34.8). Both hands stay out while the
    // wheels hook up, with the low glove sweeping forward (05:31).
    const fan = looseTail * THREE.MathUtils.smoothstep(Math.abs(turning), 0, .53);
    const recovery = returnLoad * crouch
      * (1 - .88 * THREE.MathUtils.smoothstep(Math.abs(turning), .65, .93));
    const pivot = sweepLoad * (1 - THREE.MathUtils.smoothstep(Math.abs(turning), .36, .68)) * pose.slide;
    const armSpread = THREE.MathUtils.lerp(cross, sweepLoad, .68);
    // Set the pelvis just behind the deck midpoint to counter the forward
    // reach of the chest. Both knees stay loaded through the return.
    this.hip.lerp(this.target.set(-.132 - .018 * cross + .009 * settle, .736 + .003 * toeEdge - .013 * settle,
      (.026 + .011 * toeEdge + .007 * settle) * stance), supportLoad);
    this.hip.y -= .031 * catchLoad;
    this.hip.lerp(this.target.set(-.012 + push * pushStroke * .019, .90 - drive * motionCurve('load', cycle),
      -(.266 - push * pushStroke * .013) * forward), oneFoot);
    this.hip.y += switchWeight * .04 - switchCompression * .10 - .066 * tuckTurn;

    this.hip.x += .016 * sway;
    this.hip.y -= .017 * flex;
    this.hip.z += .015 * sway * forward;

    // Absorb the bump through both knees before the shoulders counter-roll.
    // Work in travel space so Switch reverses the deck, not the impulse.
    const freedom = (reduced ? .35 : 1) * (1 - .75 * Math.max(low, switchWeight, oneFoot)) * (1 - .35 * tuck);
    const jolt = (pose.railSway ?? 0) * freedom;
    const brace = (pose.railBrace ?? 0) * freedom;
    this.hip.x -= .023 * jolt * forward;
    this.hip.z -= .023 * jolt * turning;
    this.hip.y -= .024 * Math.abs(jolt) + .008 * Math.abs(brace);

    const opening = THREE.MathUtils.lerp(.42 * forward, (1.32 + .09 * side * forward) * supportForward, low);
    // Keep the seated pelvis facing with the chest. Over-rotating it puts
    // the trailing hip in front of the leading hip and flips the knee back.
    const hipTurn = (.39 * heelside + .23 * toeside - .58 * pivot - supportLoad * (1.23 - .05 * toeEdge)
      - carve * (.06 + .89 * midGrip) - .174 * seat) * stance;
    const pelvisYaw = THREE.MathUtils.lerp(-Math.PI / 2 + opening + tuck * .83 * forward + hipTurn + switchLead * .3,
      -Math.PI / 2 + forward * (Math.PI / 2 - .20), oneFoot) - push * pushSwing * .055 * forward;
    // Lower the rear hip socket into the folded leg as the pelvis moves
    // inboard. This keeps the knee over the shoe without twisting the waist.
    const stride = pushSwing * armPush * forward;
    this.pelvisRotation.setFromEuler(this.euler.set(.04 * cruise, pelvisYaw - stride * .07 + sway * forward * .03,
      -.30 * seat * stance - .055 * stride + .09 * lean * available, 'YXZ'));
    if (this.fallBrace) {
      // Turn out of the skating stance before touching down on the pads.
      this.hip.z += .1 * forward * this.fallBrace;
      this.targetRotation.setFromEuler(this.euler.set(0, -Math.PI / 2 + 1.49 * forward, 0, 'YXZ'));
      this.pelvisRotation.slerp(this.targetRotation, this.fallBrace);
    }
    model.pelvis.position.copy(this.hip); model.pelvis.quaternion.copy(this.pelvisRotation);

    // Fold at the hips first, then bank the shoulder line. A low inside shoulder
    // should never carry the rider's head back over the tail on a toeside turn.
    const pitch = THREE.MathUtils.lerp(.32 + .52 * cruise + .19 * stand, .34 + push * (.10 + pushStroke * .12), oneFoot);
    model.torso.position.copy(this.hip);
    const shoulderRoll = (.105 + .12 * cruise) * (1 - oneFoot) * THREE.MathUtils.lerp(1, forward, sweep);
    model.torso.rotation.set(-pitch - sweep * .28 - .027 * flex, yaw + sweep * .32 * forward + .105 * stride - .046 * shoulders * forward,
      shoulderRoll + .04 * shoulders + .078 * stride + lean * .30 - pose.carve * sweep * .49, 'YXZ');
    this.targetRotation.setFromEuler(this.euler.set(-1.365, -Math.PI / 2 + forward * 1.38, .045 * forward - pose.carve * .42, 'YXZ'));
    model.torso.quaternion.slerp(this.targetRotation, Math.min(1, tuck + .38 * tuckTurn));
    const bankYaw = -Math.PI / 2 + 1.27 * THREE.MathUtils.lerp(forward, supportForward, .54) + side * .11;
    // Turn the chest across the deck for the mid-rail grip, keeping the
    // inside shoulder low. On toeside, fold toward the front truck.
    // Leave space under the chest for the leading knee in the seated slide.
    this.targetRotation.setFromEuler(this.euler.set(-1.23 + (.01 + .11 * corner) * midGrip + .412 * seat,
      -Math.PI / 2 + (1.51 - .54 * midGrip + .20 * seat) * supportForward - carveSide * .05,
      -carveSide * (.55 + .05 * midGrip + .185 * seat), 'YXZ'));
    model.torso.quaternion.slerp(this.targetRotation, THREE.MathUtils.lerp(carve, incline, .32));
    // Rotate in board space so the inside shoulder leads on either stance.
    this.targetRotation.setFromAxisAngle(this.z.set(0, 0, 1),
      -carveSide * stance * .32 * (shoulderDip - incline));
    model.torso.quaternion.premultiply(this.targetRotation);
    // Keep the chest up on heelside and fold over the front thigh on toeside.
    const slideYaw = bankYaw + heelside * stance * heelRotation * 1.48;
    this.targetRotation.setFromEuler(this.euler.set(-.55 - .17 * toeEdge, slideYaw,
      -side * (.135 + .14 * toeEdge), 'YXZ'));
    model.torso.quaternion.slerp(this.targetRotation, crouch);
    this.targetRotation.setFromEuler(this.euler.set(-.33 - .245 * toeEdge - .045 * follow,
      -Math.PI / 2 + (1.56 - 1.08 * toeEdge) * stance, side * (.43 - .225 * toeEdge + .032 * follow), 'YXZ'));
    model.torso.quaternion.slerp(this.targetRotation, cross);
    if (jolt || brace) {
      this.targetRotation.setFromAxisAngle(this.z.set(-turning, 0, forward), .116 * jolt - .024 * brace);
      model.torso.quaternion.premultiply(this.targetRotation);
      // A tucked spine lies nearly parallel to the board. Lift the chest
      // slightly out of the tuck so the shoulders can absorb the contact.
      model.torso.rotateX((.055 + .15 * tuck) * Math.abs(brace));
    }
    if (this.fallBrace) {
      this.targetRotation.setFromEuler(this.euler.set(.02, -Math.PI / 2 + 1.45 * forward, .08, 'YXZ'));
      model.torso.quaternion.slerp(this.targetRotation, this.fallBrace);
    }
    // Fold at the hips as the deck comes back under both feet.
    if (catchLoad > 0) model.torso.rotateX(-.085 * catchLoad);
    // The top of the hip garment follows the spine while the leg roots stay
    // on the load-bearing pelvis. Prevent a rigid ledge in a deep forward fold.
    model.pelvis.quaternion.slerp(model.torso.quaternion, .12 * cruise + .25 * tuck + .28 * carve);
    model.helmet.position.set(0, .405, 0).multiply(model.torso.scale).applyQuaternion(model.torso.quaternion).add(this.hip);
    model.helmet.position.y += .118;
    model.helmet.position.x -= Math.sin(lookYaw) * .025;
    model.helmet.position.z -= Math.cos(lookYaw) * .025;
    model.helmet.rotation.set(-.055 * tuck - .065 * cruise - .06 * drive * pushStroke, lookYaw, lean * .12 + side * low * .08, 'YXZ');
    // Bridge collar and helmet with a continuous undersuit, even in a deep tuck.
    this.shoulder.set(0, .386, 0).multiply(model.torso.scale).applyQuaternion(model.torso.quaternion).add(this.hip);
    this.target.set(0, -.085, .008).applyQuaternion(model.helmet.quaternion).add(model.helmet.position);
    this.front.set(-Math.sin(lookYaw), 0, -Math.cos(lookYaw));
    this.segment(model.neck, this.shoulder, this.target, this.front);
    model.neck.scale.y = this.shoulder.distanceTo(this.target) / .12;

    const leadingLeg = forward >= 0 ? 0 : 1;
    const tuckSetup = smooth(clamp(tuck / .75, 0, 1));
    for (let order = 0; order < 2; order++) {
      const i = order === 0 ? leadingLeg : 1 - leadingLeg;
      const sign = i === 0 ? -1 : 1;
      const trailing = (1 + sign * forward) / 2;
      const rear = (1 + sign * stance) * .5;
      // In the rear-loaded brake the leading shoe opens towards the nose,
      // while the rear foot turns across the board under the folded leg.
      const seatedYaw = .67 * (1 - trailing) - .38 * trailing;
      const bankedYaw = .49 + .34 * trailing + seat * seatedYaw - 1.18 * transfer * rear
        - (.55 - .31 * trailing) * midGrip * carveShare;
      // The rear shoe starts turning with the knee, before the board goes broadside.
      const slidePivot = supportLoad * (-.25 + rear * (.27 + .225 * toeEdge)) - .29 * rear * pivot;
      const ridingFootYaw = -Math.PI / 2 + THREE.MathUtils.lerp(
        forward * (.97 - .58 * trailing), supportForward * bankedYaw, low) + stance * slidePivot;
      // Open both feet toward travel before the rear foot leaves the deck.
      const tuckedFootYaw = -Math.PI / 2 + forward * (Math.PI / 2 - .44 + trailing * .09);
      const footYaw = THREE.MathUtils.lerp(THREE.MathUtils.lerp(ridingFootYaw, tuckedFootYaw, tuckSetup),
        -Math.PI / 2 + forward * Math.PI / 2, smooth(clamp(oneFoot / .55, 0, 1)));
      // Unweight the heel briefly as the shoe pivots. The transfer term
      // vanishes at full load so both soles settle flat in the seated slide.
      const heelLift = trailing * tuckSetup * .30 + rear * (toeside * (.22 + tail * .06) + .32 * transfer + corner * .38 * midGrip
        + sweepLoad * (.275 - .18 * toeEdge));
      const toePitch = trailing * drive * lower * motionCurve('toe', cycle);
      this.footRotation.setFromEuler(this.euler.set(toePitch - heelLift, footYaw, -roll * forward * trailing * lower, 'YXZ'));
      this.foot.set(sign * .016 * THREE.MathUtils.lerp(1, stance, carve), .211, sign * .315);
      // Narrow the stance during setup, then leave the leading shoe in place.
      this.foot.z += .042 * supportLoad * (1 - rear) * stance;
      // Bring the support foot under the hips so the shin stays upright
      // and the heel can stay down in the shorter hand-slide stance.
      this.foot.x += seat * (.042 + .048 * rear) + .13 * transfer * rear;
      this.foot.z -= .15 * seat * rear * stance;
      // A small unloaded setup step narrows the tuck; then the rear heel pivots around the toes.
      this.foot.z -= forward * trailing * tuckSetup * .15;
      this.foot.y += trailing * Math.sin(Math.PI * tuckSetup) * .045;
      this.target.set(0, -.045, -.10).applyAxisAngle(this.y.set(0, 1, 0), footYaw);
      this.foot.add(this.target);
      this.target.set(0, -.045, -.10).applyQuaternion(this.footRotation);
      this.foot.sub(this.target);
      if (rear * supportLoad > 0) {
        // The ball of the foot stays planted while the heel swings around it.
        const planted = rear * supportLoad;
        this.foot.x += planted * (.13 - .005 * toeEdge - this.target.x - this.foot.x);
        this.foot.z += planted * ((.18 + .019 * toeEdge) * stance - this.target.z - this.foot.z);
      }
      if (oneFoot > 0) {
        // Lift across the deck edge first, then descend. In reverse this clears the board on re-entry.
        const outside = this.board.width / 2 + .079 + drive * motionCurve('arc', cycle);
        this.foot.x = THREE.MathUtils.lerp(this.foot.x, outside, trailing * out);
        this.foot.z = THREE.MathUtils.lerp(this.foot.z, forward * (-.12 + drive * (-.26 + pushStroke * .56)), trailing * reach);
        // A carpet or cloud still supports the working shoe beyond the stance width.
        const road = this.wideSurface ? .212 + drive * (.012 + pushLift) : (.054 + drive * (.012 + pushLift) - outside * Math.sin(roll)) / Math.cos(roll);
        this.foot.y = THREE.MathUtils.lerp(this.foot.y, road, trailing * lower) + trailing * clearance;
      }
      // Once clear of the deck the knees draw up asymmetrically.
      this.foot.y += this.fallExtension * (.16 + .14 * trailing);
      this.foot.x += this.fallExtension * sign * .14;
      if (this.fallBrace) {
        this.foot.x += sign * .17 * this.fallBrace;
        this.foot.y -= .13 * this.fallBrace;
        this.foot.z *= 1 - .78 * this.fallBrace;
      }
      this.ankle.set(0, .069, .035).applyQuaternion(this.footRotation).add(this.foot);
      this.shoulder.set(sign * .111, -.04, 0).applyQuaternion(this.pelvisRotation).add(this.hip);
      // Flex along each shoe. Keep the trailing knee high enough to clear
      // the deck while the front shin takes the load.
      this.front.set(0, .28, -1).applyQuaternion(this.footRotation);
      this.front.lerp(this.target.set(1 - .16 * trailing, .18 + .09 * trailing, supportForward * (-.05 + .13 * trailing)), low);
      // Drop the back knee towards the leading calf on the toe edge.
      this.front.y += (1 - trailing) * toeEdge * carve * .22;
      this.front.z -= forward * toeEdge * carve * (.03 + .36 * trailing);
      const gather = trailing * sweep * (1 - low);
      this.front.z -= forward * gather * .46;
      this.front.x -= gather * .14;
      // Fold the rear knee forward as a unit with the board-side hip.
      this.front.z -= rear * supportForward * crouch * (.34 + .18 * tail);
      this.front.x -= rear * crouch * .18 + (1 - rear) * seat * .28;
      // The mid-rail reach passes between the thighs, with both knees below the hips.
      this.front.y += carve * ((.26 - .28 * rear) * toeEdge - (.555 - .385 * rear) * midGrip);
      this.front.z -= (1 - rear) * supportForward * (corner * .08 - toeEdge * carve * .22);
      this.front.z += supportForward * carve * midGrip * (rear * .062 - .212);
      this.front.z += (1 - rear) * supportForward * (.30 * heelside + .29 * toeside);
      // Fold the leading knee toward the nose, between the two arms.
      this.front.y -= seat * .445 * (1 - rear);
      this.front.z -= supportForward * (.10 * seat + .48 * kneeLead) * (1 - rear);
      this.pole.copy(this.shoulder).add(this.front);
      // Fold the trailing knee toward the front calf as the heel lifts.
      if (supportLoad > 0) {
        if (order === 1) this.target.set(0, .32, -.26).applyQuaternion(this.footRotation);
        else this.target.set(.16, .29, .02 * stance);
        this.target.add(this.ankle);
        this.pole.lerp(this.target, order === 1 ? supportLoad : cross);
      }
      if (rear > 0 && seat > 0) {
        // A shoe-local bend target follows the rear toes in either stance.
        // Give the shin room to rise during the transfer, before full load.
        this.target.set(0, .265, -.247).applyQuaternion(this.footRotation).add(this.ankle);
        this.pole.lerp(this.target, rear * seat);
        this.pole.y += rear * transfer * .36;
      }
      if (order === 0) this.target.copy(this.ankle).add(this.front.set(.22, .30, -.14 * forward));
      else this.target.copy(this.frontAnkle).lerp(this.frontKnee, .28);
      this.pole.lerp(this.target, tuck);
      this.target.set(0, .18, -1).applyQuaternion(this.footRotation).add(this.shoulder);
      this.pole.lerp(this.target, oneFoot);
      // Keep the folding knee on the toe side as its floor constraint takes over.
      if (order === 1) this.pole.x += tuck * (.10 + low * .65 + (1 - tuck) * .22);
      let kneeFloor = .25 + .098 * sweep + .24 * crouch - .064 * cross * rear * toeEdge
        + carve * .013 + corner * (.107 - .03 * rear) - .04 * toeside * (1 - rear);
      if (rear * sweepLoad > 0) {
        // As the heel comes down, raise the shin target to preserve ankle clearance.
        const minHeight = this.ankle.y + .39 * Math.sin(THREE.MathUtils.degToRad(62) - heelLift);
        kneeFloor += Math.max(0, minHeight - kneeFloor) * rear * THREE.MathUtils.lerp(sweepLoad, 1, .45 * catchLoad);
      }
      this.solve(this.shoulder, this.ankle, this.pole, .41, .39, kneeFloor);
      // Keep the legs aligned with the solved bend plane throughout a turn.
      this.front.copy(this.bend);
      if (order === 0) { this.frontAnkle.copy(this.end); this.frontKnee.copy(this.joint); }
      // Reposition only an unreachable swing foot; a planted foot is never visually stretched to.
      this.foot.add(this.end).sub(this.ankle);
      model.shoes[i].position.copy(this.foot); model.shoes[i].quaternion.copy(this.footRotation);
      this.segment(model.legs[i * 2], this.shoulder, this.joint, this.front);
      this.segment(model.legs[i * 2 + 1], this.joint, this.end, this.front);
      const knee = model.knees[i];
      if (knee) this.bendJoint(knee, model.legs[i * 2], model.legs[i * 2 + 1]);
    }

    for (let i = 0; i < 2; i++) {
      const sign = i === 0 ? -1 : 1;
      const outside = Math.max(0, -sign * pose.carve);
      const openTuck = Math.max(0, -sign * brace) * tuck;
      const armTuck = Math.min(1, fold + outside * handLead) * (1 - .34 * openTuck);
      const reachAround = Math.sin(Math.PI * armTuck);
      const inside = sign === carveSide;
      const contact = inside ? THREE.MathUtils.lerp(motionCurve('plant', carve), palm, .50) * (1 - .12 * handRelease) : 0;
      const grip = inside ? 0 : THREE.MathUtils.lerp(carve, railHand, .56);
      // Fade the lateral reach through the pivot instead of flipping its sign.
      const plantSide = sign * stance;
      // Follow the ribcage, then let the scapula glide forward for a reach.
      // A deeply folded rider brings the shoulders closer to the waist.
      const reaching = Math.max(contact, grip);
      this.shoulder.set(sign * .19, .317, 0).multiply(model.torso.scale);
      this.shoulder.y -= .014 + .012 * low + .01 * sign * stride;
      this.shoulder.z += .015 * armTuck - .016 * reaching - .016 * sign * stride;
      this.shoulder.applyQuaternion(model.torso.quaternion).add(this.hip);
      // Hang from the shoulder in gravity space, with a small counter-swing.
      const lead = -sign * forward;
      this.hand.set(sign * (.065 + .096 * cruise), 0, -.052 - (.125 + .15 * cruise) * lead)
        .applyQuaternion(model.torso.quaternion).add(this.shoulder);
      this.hand.y = this.shoulder.y - .543 + .025 * lead + (.14 - .06 * lead) * cruise;
      this.hand.x += sign * .031 * swing;
      this.hand.y += .014 * swing * lead;
      this.hand.z += sign * .047 * swing;
      // During an unplanted carve, trail both hands low and let the inside
      // hand drop before the opposite arm opens.
      this.target.set(this.shoulder.x + sign * forward * (.18 + .13 * outside),
        this.shoulder.y - .49 + .095 * outside, this.shoulder.z + .045 * forward);
      this.hand.lerp(this.target, sweep);
      this.target.set(sign * .12, 0, -.12 - sign * forward * pushSwing * .26)
        .applyQuaternion(model.torso.quaternion).add(this.shoulder);
      this.target.y = this.shoulder.y - .50 + .095 * pushSwing ** 2;
      this.hand.lerp(this.target, armPush);
      // Rest the hands behind the lumbar panel instead of raising fists behind the shoulders.
      this.target.set(sign * .095, .085, .15).applyQuaternion(model.torso.quaternion).add(this.hip);
      this.hand.lerp(this.target, armTuck);
      this.target.set(sign * .068, -.135, .035).applyQuaternion(model.torso.quaternion);
      this.hand.addScaledVector(this.target, reachAround);
      this.hand.x += sign * forward * reachAround * openingTurn * outside * .32;
      this.hand.y += outside * reachAround * openingTurn * .27;
      this.target.set(sign * (.59 - switchWeight * .16), .13 + sign * (forward * .085 + switchLead * .15), -.19)
        .applyQuaternion(model.torso.quaternion).add(this.hip);
      this.hand.lerp(this.target, spread);
      // Keep the gloves low during compression (11:35–11:38).
      const leadingHand = (1 - sign * pose.supportSide) * .5;
      const openingArm = THREE.MathUtils.lerp(armSpread, fan, .44 * (1 - leadingHand));
      const armOpen = openingArm + (1 - openingArm) * recovery;
      const lateral = sign * (.18 + leadingHand * (.02 + .08 * tail));
      const ahead = .12 + .11 * leadingHand * tail;
      this.target.set(this.shoulder.x + forward * lateral + turning * ahead,
        this.shoulder.y - .465 + leadingHand * (.055 + .04 * tail),
        this.shoulder.z + turning * lateral - forward * ahead);
      this.hand.lerp(this.target, crouch);
      // Drop the leading glove and trail the other hand just below the
      // shoulder. Keep the reach relative to travel as the tail rotates.
      const width = sign * (.482 - .056 * leadingHand);
      const armReach = -.135 + .22 * leadingHand + .035 * follow + .17 * recovery * leadingHand;
      this.target.set(this.shoulder.x + forward * width + turning * armReach,
        this.shoulder.y - .12 - leadingHand * (.17 + .047 * toeEdge) + .105 * recovery,
        this.shoulder.z + turning * width - forward * armReach);
      this.hand.lerp(this.target, armOpen);
      // Let the tuck take over before the elbow folds behind the back.
      const clearanceArc = freeSlide * leadingHand * heelside * (1 - crouch) * (1 - switchWeight)
        * (1 - THREE.MathUtils.smoothstep(armTuck, .10, .75));
      this.hand.x += sign * forward * .48 * clearanceArc;
      this.hand.z += sign * turning * .48 * clearanceArc;
      this.hand.y += .14 * clearanceArc;
      // Draw the rail-side arm close and open the road-side arm a beat
      // later. Apply before the glove constraints to preserve planted hands.
      if (brace) {
        const near = sign * brace > 0;
        const open = Math.abs(brace) * (1 - .85 * armTuck) * (1 - armOpen);
        const reach = sign * (near ? -.024 : .22 + .02 * lead) * open;
        this.hand.x += forward * reach;
        this.hand.z += turning * reach;
        this.hand.y += (near ? .067 : .124 - .04 * lead) * open;
      }
      // Offset the centre of the glove along the palm normal so its 45 mm
      // puck meets the 152 mm high rail, with the fingers over the edge.
      this.target.set(plantSide * (rail + .036), this.wideSurface ? .218 : .179, -stance * this.gripZ * (1 - midGrip));
      this.hand.lerp(this.target, grip);
      // Sweep the glove past the front knee before curling over the lip.
      const arc = grip * (1 - grip) * balance;
      this.hand.x += plantSide * .32 * arc;
      this.hand.z -= stance * (1 - midGrip) * .29 * arc;
      this.hand.y += .11 * arc;
      // Reach diagonally past the knee instead of planting beside the wheels.
      const plantX = plantSide * Math.max(.32, Math.abs(this.shoulder.x + plantSide * (.095 + .225 * seat)));
      // Set the bottom of the 45 mm palm puck on the road under braking.
      const plantY = this.wideSurface ? .222 : (.054 - .009 * corner - plantX * Math.sin(roll)) / Math.cos(roll);
      const plantZ = this.shoulder.z + (.065 + .055 * corner * (1 - midGrip) - .364 * seat) * forward;
      this.hand.lerp(this.target.set(plantX, plantY + .16 * handRelease, plantZ), contact);
      if (inside) this.hand.x += plantSide * .195 * slideLoad * (1 - contact)
        * THREE.MathUtils.smoothstep(pose.carve * stance, .08, .30);
      // Lead with the inside palm and keep the outside wrist above the knee on entry.
      this.hand.y += (grip - .40 * carve) * (1 - carve) ** 2 * sweep ** 2;
      if (this.fallExtension) {
        this.target.set(sign * .51, .12 + sign * .2, -.12).applyQuaternion(model.torso.quaternion).add(this.shoulder);
        this.hand.lerp(this.target, this.fallExtension);
      }
      if (this.fallBrace) {
        // Reach ahead of the helmet and spread the elbows to break the fall.
        this.target.set(sign * .36 * forward, .28 - .12 * sign, -.14 * forward).add(this.shoulder);
        this.hand.lerp(this.target, this.fallBrace);
      }
      // Palm puck faces the asphalt only during contact; loose hands follow the forearm.
      const glove = model.gloves[i];
      glove.rotation.set(-.8 * (1 - armTuck) * (1 - contact), heading, sign * .2 * (1 - contact), 'YXZ');
      glove.quaternion.premultiply(this.targetRotation.setFromEuler(this.euler.set(0, 0, -roll * contact)));
      if (grip > 0) {
        const handSide = Math.sign(plantSide) || sign;
        this.y.set(.8 * handSide, .6, 0);
        this.z.set(-.6 * handSide, .8, 0);
        this.x.crossVectors(this.y, this.z);
        this.gripRotation.setFromRotationMatrix(this.matrix.makeBasis(this.x, this.y, this.z));
        glove.quaternion.slerp(this.gripRotation, grip);
      }
      this.wrist.set(0, .004, .049).applyQuaternion(glove.quaternion).add(this.hand);
      // Shoulder-relative directions keep the elbow plane continuous as the hand moves past it.
      this.armGuide.set(sign * .28, -.15, 1).applyQuaternion(model.torso.quaternion);
      this.target.set(sign * .1, -1, -.15).applyQuaternion(model.torso.quaternion);
      this.armGuide.lerp(this.target, armTuck);
      // Guide the elbows around the flanks on the way to the lower back.
      this.target.set(sign, 0, 0).applyQuaternion(model.torso.quaternion);
      this.armGuide.addScaledVector(this.target, reachAround * (.59 + .30 * openingTurn));
      this.armGuide.y -= .24 * reachAround * openingTurn;
      this.target.set(sign, -.65, .38).applyQuaternion(model.torso.quaternion);
      this.armGuide.lerp(this.target, spread * .6);
      // Let both elbows trail the shoulders instead of pointing out at the camera.
      this.armGuide.lerp(this.target.set(.12 * sign * forward - turning, -.35, forward + .12 * sign * turning), crouch * crouch * .50);
      this.armGuide.lerp(this.target.set(sign * forward * .31 - turning * .75, .19 - .52 * leadingHand, forward * .75 + sign * turning * .31), armOpen);
      // Let the leading elbow trail the opening wrist instead of flaring
      // past it when the chest is already rotated across the deck.
      const catchArm = Math.max(0, -sign * brace) * (1 - armTuck) * (1 - armOpen);
      if (catchArm) this.armGuide.lerp(this.target.set(-turning, -.6, forward), catchArm * (.36 + .29 * lead));
      // Guide the elbow clear of the knee as the fingers close on the rail.
      this.armGuide.lerp(this.target.set(plantSide * (.65 - 1.5 * midGrip), .12, (.94 * midGrip - .53) * stance), grip);
      this.armGuide.lerp(this.target.set(plantSide * .15, .1, (.6 - .725 * seat) * forward), contact);
      this.pole.copy(this.shoulder).add(this.armGuide);
      // Reach from both shoulder blades so the inside elbow stays soft
      // as the opposite hand closes around the rail.
      if (contact > 0) this.shoulder.lerp(this.wrist, .19 * seat * contact);
      if (grip > 0) this.shoulder.lerp(this.wrist, (.025 + .070 * midGrip + .122 * seat) * grip);
      // An unconstrained reach used to jam the elbow straight halfway
      // through a turn. Ease into extension, fading out at hard contacts.
      const span = this.axis.subVectors(this.wrist, this.shoulder).length();
      if (span > .52 && carve > 0) {
        const soft = .52 + .041 * (1 - Math.exp(-((span - .52) / .041)));
        const limit = THREE.MathUtils.lerp(soft, Math.min(span, .569), THREE.MathUtils.smoothstep(reaching, .94, 1));
        this.wrist.addScaledVector(this.axis, THREE.MathUtils.smoothstep(carve, 0, .20) * (limit / span - 1));
      }
      this.solve(this.shoulder, this.wrist, this.pole, .29, .28);
      this.targetRotation.copy(glove.quaternion);
      this.z.subVectors(this.joint, this.end).normalize();
      // Hanging palms face the thighs; raised balancing hands turn gradually toward the road.
      this.y.set(sign, 0, 0).applyQuaternion(model.torso.quaternion);
      this.y.lerp(this.target.set(0, 1, 0), Math.max(spread, armOpen * .8));
      this.x.crossVectors(this.y, this.z);
      if (this.x.lengthSq() < 1e-8) this.x.crossVectors(this.axis, this.bend);
      this.x.normalize(); this.y.crossVectors(this.z, this.x);
      this.matrix.makeBasis(this.x, this.y, this.z);
      glove.quaternion.setFromRotationMatrix(this.matrix).slerp(this.targetRotation, Math.max(contact, grip));
      // In the tuck the palms rest toward the back and the fingers point inward, with relaxed wrists.
      this.matrix.makeBasis(this.x.set(0, sign, 0), this.y.set(0, 0, 1), this.z.set(sign, 0, 0));
      this.targetRotation.setFromRotationMatrix(this.matrix).premultiply(model.torso.quaternion);
      // Let go of the lumbar panel before the forearm passes through the
      // opposite orientation, where the shortest rotation reverses sign.
      const wristFold = THREE.MathUtils.smoothstep(armTuck, .16, 1);
      glove.quaternion.slerp(this.targetRotation, wristFold);
      this.hand.set(0, .004, .049).applyQuaternion(glove.quaternion);
      glove.position.copy(this.end).sub(this.hand);
      this.front.copy(this.bend);
      this.segment(model.arms[i * 2], this.shoulder, this.joint, this.front);
      this.segment(model.arms[i * 2 + 1], this.joint, this.end, this.front);
      this.bendJoint(model.elbows[i], model.arms[i * 2], model.arms[i * 2 + 1]);
    }
  }
}
