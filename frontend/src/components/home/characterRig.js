import * as THREE from "three";

/**
 * Pose logic for the Bip01/Bip02 "biped" characters.
 * Everything is done with WORLD-space rotations, so it does not depend on the
 * odd local bone axes of 3ds Max biped rigs.
 *
 * Model space: character faces +Z, up is +Y, character's LEFT is +X.
 */

const AX = new THREE.Vector3(1, 0, 0);
const AY = new THREE.Vector3(0, 1, 0);
const AZ = new THREE.Vector3(0, 0, 1);

const _pw = new THREE.Quaternion();
const _qt = new THREE.Quaternion();
const _qd = new THREE.Quaternion();
const _qa = new THREE.Quaternion();
const _qb = new THREE.Quaternion();
const _qc = new THREE.Quaternion();
const _p1 = new THREE.Vector3();
const _p2 = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _tgt = new THREE.Vector3();

const smooth = (w) => w * w * (3 - 2 * w);
const clamp01 = (v) => Math.max(0, Math.min(1, v));

/* ---------------- WAVE TUNING (edit these) ---------------- */
export const WAVE_MS = 1900;      // total length of the greeting
const WAVE_CYCLES = 3;            // how many left-right swings
const WAVE_SWING = 0.28;          // forearm side-to-side amount (~17deg)
const WAVE_OUT = 0.17;            // how far the elbow sticks out sideways (bigger = hand may clip the card edge)
const HI_START = 0.08;            // when the mouth opens for "Hi" (0..1 of the wave)
const HI_LEN = 0.2;               // how long the single open-close takes (0..1 of the wave)
const HI_OPEN = 0.17;             // how wide the mouth opens
const PALM_TWIST_OFFSET = 0;      // palm looks wrong? try Math.PI, Math.PI / 2 or -Math.PI / 2
const FINGER_OPEN = 0.7;          // 0 = leave fingers as in model, 1 = fully straight
/* ---------------------------------------------------------- */

const _axis = new THREE.Vector3();
const _n = new THREE.Vector3();
const _t = new THREE.Vector3();
const _c = new THREE.Vector3();
const _fdir = new THREE.Vector3();
const _qh = new THREE.Quaternion();
const _palmTarget = new THREE.Vector3();

// three.js turns "Bip01 Head" into "Bip01_Head", so accept both.
const find = (root, suffix) => {
  const re = new RegExp(`^Bip0\\d[ _]${suffix}$`);
  let found = null;
  root.traverse((o) => {
    if (!found && re.test(o.name)) found = o;
  });
  return found;
};

export function buildRig(root, side = "L") {
  const bones = {
    spine: find(root, "Spine2"),
    neck: find(root, "Neck"),
    head: find(root, "Head"),
    reye: find(root, "REye"),
    leye: find(root, "LEye"),
    jaw: find(root, "MJaw"),
    lUpper: find(root, "L[ _]UpperArm"),
    lFore: find(root, "L[ _]Forearm"),
    lHand: find(root, "L[ _]Hand"),
    rUpper: find(root, "R[ _]UpperArm"),
    rFore: find(root, "R[ _]Forearm"),
    rHand: find(root, "R[ _]Hand"),
  };
  const rest = {};
  for (const k in bones) if (bones[k]) rest[k] = bones[k].quaternion.clone();

  // Finger chains + palm direction of the waving hand (measured in the rest pose)
  root.updateMatrixWorld(true);
  const fingers = collectFingers(root, side);
  const palmLocal = computePalmLocal(side === "L" ? bones.lHand : bones.rHand, fingers, side);

  return { root, bones, rest, side, fingers, palmLocal };
}

/** Finger chains of one hand, e.g. fingers[1] = [Finger1, Finger11, Finger12, ...nub] (0 = thumb). */
function collectFingers(root, side) {
  const any = new RegExp(`^Bip0\\d[ _]${side}[ _]Finger[0-4]\\d*(Nub)?$`);
  const chains = {};
  for (let i = 0; i <= 4; i++) {
    const start = find(root, `${side}[ _]Finger${i}`);
    if (!start) continue;
    const chain = [];
    let node = start;
    while (node) {
      chain.push(node);
      node = node.children.find((c) => any.test(c.name));
    }
    chains[i] = chain;
  }
  return chains;
}

/**
 * Palm normal expressed in the hand bone's local space, so we always know which
 * way the palm faces, whatever the rig's odd local axes are.
 * Uses anatomy: normal = fingerDir x (index - pinky), mirrored for the right hand.
 */
function computePalmLocal(hand, fingers, side) {
  if (!hand) return null;
  const sg = side === "L" ? 1 : -1;
  const idx = fingers[1]?.[0];
  const mid = fingers[2]?.[0];
  const pinky = fingers[4]?.[0];
  const n = new THREE.Vector3();
  if (idx && mid && pinky) {
    const hp = hand.getWorldPosition(new THREE.Vector3());
    const fwd = mid.getWorldPosition(new THREE.Vector3()).sub(hp).normalize();
    const across = idx
      .getWorldPosition(new THREE.Vector3())
      .sub(pinky.getWorldPosition(new THREE.Vector3()));
    n.crossVectors(fwd, across).normalize().multiplyScalar(sg);
  } else {
    n.set(-sg, 0, 0); // fallback: palm faces the thigh in the relaxed pose
  }
  const hq = hand.getWorldQuaternion(new THREE.Quaternion());
  return n.applyQuaternion(hq.invert());
}

/** Rotate the forearm about its own axis so the palm faces `target` (world dir). */
function twistPalm(fore, hand, palmLocal, target, w) {
  if (!fore || !hand || !palmLocal) return;
  fore.getWorldPosition(_p1);
  hand.getWorldPosition(_p2);
  _axis.subVectors(_p2, _p1).normalize();
  hand.getWorldQuaternion(_qh);
  _n.copy(palmLocal).applyQuaternion(_qh);
  _n.addScaledVector(_axis, -_n.dot(_axis));
  _t.copy(target).addScaledVector(_axis, -target.dot(_axis));
  if (_n.lengthSq() < 1e-6 || _t.lengthSq() < 1e-6) return;
  _n.normalize();
  _t.normalize();
  const ang = Math.atan2(_axis.dot(_c.crossVectors(_n, _t)), _n.dot(_t));
  _qd.setFromAxisAngle(_axis, (ang + PALM_TWIST_OFFSET) * w);
  applyWorld(fore, fore.quaternion.clone(), _qd, 1);
}

/** Straighten + open the four fingers (not the thumb) along the hand direction. */
function openFingers(hand, fingers, amount) {
  const mid = fingers?.[2]?.[0];
  if (!hand || !mid || amount <= 0.002) return;
  hand.getWorldPosition(_p1);
  mid.getWorldPosition(_p2);
  _fdir.subVectors(_p2, _p1).normalize();
  for (let i = 1; i <= 4; i++) {
    const ch = fingers[i];
    if (!ch) continue;
    // the last bone has no child to aim at, so it just follows its parent
    for (let k = 0; k < ch.length - 1; k++) aimBone(ch[k], ch[k + 1], _fdir, amount);
  }
}

/** delta rotation from yaw (around world Y), pitch (X), roll (Z). */
function delta(yaw, pitch, roll) {
  _qa.setFromAxisAngle(AY, yaw);
  _qb.setFromAxisAngle(AX, pitch);
  _qc.setFromAxisAngle(AZ, roll);
  return _qd.copy(_qa).multiply(_qb).multiply(_qc);
}

/** local = inv(parentWorld) * delta * parentWorld * rest, blended by w */
function applyWorld(bone, restQ, d, w = 1) {
  if (!bone || !bone.parent) return;
  bone.parent.getWorldQuaternion(_pw);
  _qt.copy(_pw).invert().multiply(d).multiply(_pw).multiply(restQ);
  if (w >= 1) bone.quaternion.copy(_qt);
  else bone.quaternion.slerpQuaternions(restQ, _qt, w);
}

/** Aim a bone from its current child-bone world direction toward targetDir. */
function aimBone(bone, childBone, targetDir, w = 1) {
  if (!bone || !childBone) return;
  bone.updateWorldMatrix(true, true);
  bone.getWorldPosition(_p1);
  childBone.getWorldPosition(_p2);
  _dir.subVectors(_p2, _p1).normalize();
  _qd.setFromUnitVectors(_dir, targetDir);
  applyWorld(bone, bone.quaternion.clone(), _qd, w);
}

/**
 * hx, hy : smoothed head target, -1..1 (x right, y down on screen)
 * ex, ey : faster eye target, -1..1
 * wave   : 0..1 how much the greeting wave is blended in
 * t      : time in seconds
 */
export function poseRig(rig, { hx, hy, ex, ey, wave, wavePhase = 0, t }) {
  const { root, bones: b, rest: r, side } = rig;

  // Start from the rest pose every frame, then stack the motions on top.
  for (const k in b) if (b[k]) b[k].quaternion.copy(r[k]);
  root.updateMatrixWorld(true);

  // Breathing + gentle body turn
  const breathe = Math.sin(t * 1.7) * 0.008;
  applyWorld(b.spine, r.spine, delta(hx * 0.1, hy * 0.03 + breathe, 0));

  // Neck then head share the turn (negative pitch = looking up)
  applyWorld(b.neck, r.neck, delta(hx * 0.22, hy * 0.12, -hx * 0.03));
  applyWorld(b.head, r.head, delta(hx * 0.33, hy * 0.2, -hx * 0.05));

  // Eyes lead the head
  applyWorld(b.reye, r.reye, delta(ex * 0.3, ey * 0.22, 0));
  applyWorld(b.leye, r.leye, delta(ex * 0.3, ey * 0.22, 0));

  // Relaxed standing pose: lower both arms naturally to the sides (model rest pose is A-pose)
  aimBone(b.lUpper, b.lFore, _tgt.set(0.11, -1, 0.04).normalize(), 1);
  aimBone(b.lFore, b.lHand, _tgt.set(0.05, -1, 0.12).normalize(), 1);
  aimBone(b.rUpper, b.rFore, _tgt.set(-0.11, -1, 0.04).normalize(), 1);
  aimBone(b.rFore, b.rHand, _tgt.set(-0.05, -1, 0.12).normalize(), 1);

  // Greeting wave (blended from the relaxed pose)
  const wUpper = side === "L" ? b.lUpper : b.rUpper;
  const wFore = side === "L" ? b.lFore : b.rFore;
  const wHand = side === "L" ? b.lHand : b.rHand;
  if (wave > 0.002 && wUpper && wFore && wHand) {
    const phase = clamp01(wavePhase);

    // raise (first 18%) -> wave -> lower (last 18%)
    const env = smooth(clamp01(phase / 0.18)) * smooth(clamp01((1 - phase) / 0.18));
    const e = smooth(Math.min(1, wave)) * env;
    if (e <= 0.002) return;

    // side-to-side swing only while the arm is fully up
    const osc = smooth(clamp01((phase - 0.12) / 0.2)) * smooth(clamp01((0.92 - phase) / 0.15));
    const ang = phase * Math.PI * 2 * WAVE_CYCLES;
    const swing = Math.sin(ang) * osc;
    const lag = Math.sin(ang - 0.9) * osc; // wrist trails the forearm a little
    const sg = side === "L" ? 1 : -1;

    // 1) upper arm: mostly FORWARD (in front of the chest) with only a little sideways,
    //    so the elbow and hand stay inside the card instead of being cut off
    aimBone(wUpper, wFore, _tgt.set(sg * WAVE_OUT, -0.3, 0.94).normalize(), e);

    // 2) forearm up and slightly inward (toward the head), rocking left <-> right = the wave
    aimBone(wFore, wHand, _tgt.set(sg * (-0.08 + swing * WAVE_SWING), 0.93, 0.15).normalize(), e);

    // 3) PALM FACES THE CAMERA (twist the forearm about its own axis)
    _palmTarget.set(-sg * 0.25, 0, 1).normalize();
    twistPalm(wFore, wHand, rig.palmLocal, _palmTarget, e);

    // 4) wrist follows the swing, slightly behind it
    applyWorld(wHand, wHand.quaternion.clone(), delta(0, 0, -sg * lag * 0.25), e);

    // 5) open, relaxed fingers instead of the rest-pose curl
    openFingers(wHand, rig.fingers, FINGER_OPEN * e);

    // 6) mouth opens ONCE for "Hi", then stays closed for the rest of the wave
    const p = clamp01((phase - HI_START) / HI_LEN);
    const open = HI_OPEN * Math.sin(Math.PI * p);
    if (open > 0.001) applyWorld(b.jaw, r.jaw, delta(0, open, 0));
  }
}