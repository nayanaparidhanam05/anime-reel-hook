import React, {useEffect, useMemo, useState} from 'react';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {continueRender, delayRender, staticFile} from 'remotion';
import {HOOK_COLORS} from '../hookTheme';

export type ExpressionState = 'normal' | 'happy' | 'effort' | 'defeated';

export type FlipperPoseName =
  | 'rest'
  | 'brace'
  | 'toss'
  | 'cheer'
  | 'droop'
  | 'push'
  | 'splay'
  | 'drape';

export interface FlipperPosePair {
  left: [number, number, number];
  right: [number, number, number];
}

const MAX_FACE_YAW_RAD = THREE.MathUtils.degToRad(35);

function clampYaw(rad: number): number {
  return Math.max(-MAX_FACE_YAW_RAD, Math.min(MAX_FACE_YAW_RAD, rad));
}

/**
 * Exact Blender->Three.js Y-up rig constants matching exported public/mascot.glb:
 *   Body pivot in PenguinRoot: (0, 0.22, 0)
 *   FlipperL shoulder in Body: (+0.49, +0.66, +0.04), tip local: (+0.30, -0.62, +0.03)
 *   FlipperR shoulder in Body: (-0.49, +0.66, +0.04), tip local: (-0.30, -0.62, +0.03)
 */
export const MASCOT_RIG = {
  bodyPivotY: 0.22,
  shoulderX: 0.49,
  shoulderLocalY: 0.66,
  shoulderLocalZ: 0.04,
  tipLocalX: 0.30,
  tipLocalY: -0.62,
  tipLocalZ: 0.03,
  eyesLocalPos: [0, 0.89, 0.485] as [number, number, number],
  eyeOffsetX: 0.178,
} as const;

/**
 * Articulated flipper pose presets (viewer-right FlipperL = +X, viewer-left FlipperR = -X).
 * Note: +rz swings FlipperL UP/OUT (60°–140° readable on phone), -rz swings FlipperR UP/OUT.
 */
export function getFlipperPose(pose: FlipperPoseName, amt = 1): FlipperPosePair {
  const s = amt;
  switch (pose) {
    case 'brace':
      return {
        left: [-0.22 * s, 0, THREE.MathUtils.degToRad(68) * s],
        right: [-0.22 * s, 0, -THREE.MathUtils.degToRad(68) * s],
      };
    case 'toss':
      return {
        left: [-0.36 * s, 0, THREE.MathUtils.degToRad(118) * s],
        right: [-0.36 * s, 0, -THREE.MathUtils.degToRad(118) * s],
      };
    case 'cheer':
      return {
        left: [-0.18 * s, 0, THREE.MathUtils.degToRad(138) * s],
        right: [-0.18 * s, 0, -THREE.MathUtils.degToRad(138) * s],
      };
    case 'droop':
      return {
        left: [-0.46 * s, 0, -THREE.MathUtils.degToRad(12) * s],
        right: [-0.46 * s, 0, THREE.MathUtils.degToRad(12) * s],
      };
    case 'push':
      return {
        left: [-0.72 * s, 0.12 * s, THREE.MathUtils.degToRad(104) * s],
        right: [-0.12 * s, 0, -THREE.MathUtils.degToRad(26) * s],
      };
    case 'splay':
      return {
        left: [-0.28 * s, 0, THREE.MathUtils.degToRad(92) * s],
        right: [-0.28 * s, 0, -THREE.MathUtils.degToRad(92) * s],
      };
    case 'drape':
      return {
        left: [-0.88 * s, 0.24 * s, THREE.MathUtils.degToRad(58) * s],
        right: [-0.88 * s, -0.24 * s, -THREE.MathUtils.degToRad(58) * s],
      };
    case 'rest':
    default:
      return {
        left: [0, 0, THREE.MathUtils.degToRad(18) * s],
        right: [0, 0, -THREE.MathUtils.degToRad(18) * s],
      };
  }
}

export interface MascotPose {
  position: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  scaleX?: number;
  squashY?: number;
  scaleZ?: number;
  bodyTiltX?: number;
  bodyTiltZ?: number;
  bodyYaw?: number;
  bodyBobY?: number;
  flipperPose?: FlipperPoseName;
  leftFlipperRot?: [number, number, number];
  rightFlipperRot?: [number, number, number];
  leftFootRotX?: number;
  rightFootRotX?: number;
  beakTiltX?: number;
  expression?: ExpressionState;
  blink?: number;
  shadowOpacity?: number;
  shadowScale?: number;
  shadowWorldPos?: [number, number, number] | null;
  shadowRotation?: [number, number, number];
  visible?: boolean;
}

/**
 * Pure math helper returning exact 3D world position of either flipper tip for a given MascotPose.
 * Used in Beat 1 so every thrown tile leaves directly from a flipper tip and tile 6 hugs both tips!
 */
export function computeFlipperTipWorld(
  pose: MascotPose,
  side: 'L' | 'R', // 'L' = viewer-right (+X), 'R' = viewer-left (-X)
): [number, number, number] {
  const s = pose.scale ?? 1;
  const sy = pose.squashY ?? 1;
  const sx = pose.scaleX ?? 1 / Math.sqrt(Math.max(0.25, sy));
  const sz = pose.scaleZ ?? 1 / Math.sqrt(Math.max(0.25, sy));
  const sign = side === 'L' ? 1 : -1;
  const preset = pose.flipperPose ? getFlipperPose(pose.flipperPose) : {left: [0, 0, 0], right: [0, 0, 0]};
  const fRot =
    side === 'L'
      ? [
          preset.left[0] + (pose.leftFlipperRot?.[0] ?? 0),
          preset.left[1] + (pose.leftFlipperRot?.[1] ?? 0),
          preset.left[2] + (pose.leftFlipperRot?.[2] ?? 0),
        ]
      : [
          preset.right[0] + (pose.rightFlipperRot?.[0] ?? 0),
          preset.right[1] + (pose.rightFlipperRot?.[1] ?? 0),
          preset.right[2] + (pose.rightFlipperRot?.[2] ?? 0),
        ];

  const v = new THREE.Vector3(
    sign * MASCOT_RIG.tipLocalX,
    MASCOT_RIG.tipLocalY,
    MASCOT_RIG.tipLocalZ,
  );
  v.applyEuler(new THREE.Euler(fRot[0], fRot[1], fRot[2], 'XYZ'));
  v.x += sign * MASCOT_RIG.shoulderX;
  v.y += MASCOT_RIG.shoulderLocalY;
  v.z += MASCOT_RIG.shoulderLocalZ;

  const clampedBodyYaw = clampYaw(pose.bodyYaw ?? 0);
  v.applyEuler(new THREE.Euler(pose.bodyTiltX ?? 0, clampedBodyYaw, pose.bodyTiltZ ?? 0, 'XYZ'));
  v.y += MASCOT_RIG.bodyPivotY + (pose.bodyBobY ?? 0);

  v.x *= sx;
  v.y *= sy;
  v.z *= sz;

  const rot = pose.rotation ?? [0, 0, 0];
  v.applyEuler(new THREE.Euler(rot[0], clampYaw(rot[1]), rot[2], 'XYZ'));
  v.multiplyScalar(s);
  v.x += pose.position[0];
  v.y += pose.position[1];
  v.z += pose.position[2];

  return [v.x, v.y, v.z];
}

interface NodeRef {
  obj: THREE.Object3D;
  pos: THREE.Vector3;
  rot: THREE.Euler;
  scl: THREE.Vector3;
}

interface ExpressionGroup {
  happy: THREE.Group;
  effort: THREE.Group;
  defeated: THREE.Group;
}

interface RigInstance {
  scene: THREE.Group;
  nodes: {
    PenguinRoot?: NodeRef;
    Body?: NodeRef;
    FlipperL?: NodeRef;
    FlipperR?: NodeRef;
    Eyes?: NodeRef;
    FootL?: NodeRef;
    FootR?: NodeRef;
  };
  overlays: ExpressionGroup | null;
}

let cachedGltfScene: THREE.Group | null = null;
let loadingPromise: Promise<THREE.Group> | null = null;

function loadMascotGltf(): Promise<THREE.Group> {
  if (cachedGltfScene) return Promise.resolve(cachedGltfScene);
  if (!loadingPromise) {
    loadingPromise = new Promise((resolve, reject) => {
      const loader = new GLTFLoader();
      loader.load(
        staticFile('mascot.glb'),
        (gltf) => {
          cachedGltfScene = gltf.scene;
          resolve(gltf.scene);
        },
        undefined,
        (err) => reject(err),
      );
    });
  }
  return loadingPromise;
}

function captureNode(root: THREE.Object3D, ...names: string[]): NodeRef | undefined {
  for (const n of names) {
    const obj = root.getObjectByName(n);
    if (obj) {
      return {
        obj,
        pos: obj.position.clone(),
        rot: obj.rotation.clone(),
        scl: obj.scale.clone(),
      };
    }
  }
  return undefined;
}

/** Apply bright low-poly teal MeshStandardMaterial palette matching Blender export. */
function applyTealMaterialOverrides(root: THREE.Group) {
  root.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    child.castShadow = false;
    child.receiveShadow = false;
    const srcMats = Array.isArray(child.material) ? child.material : [child.material];
    const nextMats = srcMats.map((raw) => {
      const name = (raw?.name || '').toLowerCase();
      if (name.includes('cream')) {
        return new THREE.MeshStandardMaterial({
          name: raw?.name || 'Mat_CreamBelly',
          color: new THREE.Color(HOOK_COLORS.penguinBelly),
          roughness: 0.66,
          metalness: 0.0,
        });
      }
      if (name.includes('amber') || name.includes('orange') || name.includes('beak') || name.includes('foot')) {
        return new THREE.MeshStandardMaterial({
          name: raw?.name || 'Mat_AmberAccent',
          color: new THREE.Color(HOOK_COLORS.penguinAmber),
          roughness: 0.46,
          metalness: 0.0,
        });
      }
      if (name.includes('eyewhite') || name.includes('white')) {
        return new THREE.MeshStandardMaterial({
          name: raw?.name || 'Mat_EyeWhite',
          color: new THREE.Color(HOOK_COLORS.penguinEyeWhite),
          roughness: 0.16,
          metalness: 0.0,
        });
      }
      if (name.includes('pupil') || name.includes('eye')) {
        return new THREE.MeshStandardMaterial({
          name: raw?.name || 'Mat_EyePupil',
          color: new THREE.Color(HOOK_COLORS.penguinEye),
          roughness: 0.10,
          metalness: 0.05,
        });
      }
      return new THREE.MeshStandardMaterial({
        name: raw?.name || 'Mat_TealBody',
        color: new THREE.Color(HOOK_COLORS.penguinBody),
        roughness: 0.56,
        metalness: 0.0,
      });
    });
    child.material = Array.isArray(child.material) ? nextMats : nextMats[0];
  });
}

function makeBarMesh(
  len: number,
  thick: number,
  depth: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  rotZ: number,
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(len, thick, depth);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.rotation.z = rotZ;
  return mesh;
}

/** Crisp 3D expression overlays parented to Body just in front of the face mask. */
function attachExpressionOverlays(
  bodyNode: NodeRef | undefined,
  eyesNode: NodeRef | undefined,
): ExpressionGroup | null {
  if (!bodyNode) return null;

  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#0E1118'),
    roughness: 0.55,
    metalness: 0.0,
  });

  const baseY = eyesNode ? eyesNode.pos.y : MASCOT_RIG.eyesLocalPos[1];
  const baseZ = (eyesNode ? eyesNode.pos.z : MASCOT_RIG.eyesLocalPos[2]) + 0.068;
  const ex = MASCOT_RIG.eyeOffsetX;

  const makeHappyGroup = () => {
    const g = new THREE.Group();
    g.name = 'Expr_Happy';
    for (const side of [-1, 1]) {
      const pair = new THREE.Group();
      pair.position.set(side * ex, baseY + 0.012, baseZ);
      pair.add(makeBarMesh(0.115, 0.032, 0.024, mat, -0.036, 0.010, 0, 0.62));
      pair.add(makeBarMesh(0.115, 0.032, 0.024, mat, 0.036, 0.010, 0, -0.62));
      g.add(pair);
    }
    g.visible = false;
    return g;
  };

  const makeEffortGroup = () => {
    const g = new THREE.Group();
    g.name = 'Expr_Effort';
    // Viewer-left (-X): >
    const l = new THREE.Group();
    l.position.set(-ex, baseY, baseZ);
    l.add(makeBarMesh(0.12, 0.032, 0.024, mat, 0, 0.028, 0, -0.44));
    l.add(makeBarMesh(0.12, 0.032, 0.024, mat, 0, -0.028, 0, 0.44));
    // Viewer-right (+X): <
    const r = new THREE.Group();
    r.position.set(ex, baseY, baseZ);
    r.add(makeBarMesh(0.12, 0.032, 0.024, mat, 0, 0.028, 0, 0.44));
    r.add(makeBarMesh(0.12, 0.032, 0.024, mat, 0, -0.028, 0, -0.44));
    g.add(l, r);
    g.visible = false;
    return g;
  };

  const makeDefeatedGroup = () => {
    const g = new THREE.Group();
    g.name = 'Expr_Defeated';
    const l = makeBarMesh(0.14, 0.032, 0.024, mat, -ex, baseY - 0.014, baseZ, 0.14);
    const r = makeBarMesh(0.14, 0.032, 0.024, mat, ex, baseY - 0.014, baseZ, -0.14);
    g.add(l, r);
    g.visible = false;
    return g;
  };

  const happy = makeHappyGroup();
  const effort = makeEffortGroup();
  const defeated = makeDefeatedGroup();
  bodyNode.obj.add(happy, effort, defeated);

  return {happy, effort, defeated};
}

/**
 * Clean soft radial contact shadow disc (RGBA gradient, zero hard edge or black box artifact).
 */
function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size * 0.48);
  grad.addColorStop(0.0, 'rgba(0, 0, 0, 0.56)');
  grad.addColorStop(0.42, 'rgba(0, 0, 0, 0.28)');
  grad.addColorStop(0.75, 'rgba(0, 0, 0, 0.07)');
  grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function useMascotInstance(): RigInstance | null {
  const [rig, setRig] = useState<RigInstance | null>(null);
  const [handle] = useState(() => delayRender('Loading mascot.glb instance'));

  useEffect(() => {
    let cancelled = false;
    loadMascotGltf()
      .then((template) => {
        if (cancelled) return;
        const cloned = template.clone(true);
        applyTealMaterialOverrides(cloned);
        const nodes = {
          PenguinRoot: captureNode(cloned, 'PenguinRoot'),
          Body: captureNode(cloned, 'Body'),
          FlipperL: captureNode(cloned, 'FlipperL', 'LeftFlipper'),
          FlipperR: captureNode(cloned, 'FlipperR', 'RightFlipper'),
          Eyes: captureNode(cloned, 'Eyes'),
          FootL: captureNode(cloned, 'FootL', 'LeftFoot'),
          FootR: captureNode(cloned, 'FootR', 'RightFoot'),
        };
        const overlays = attachExpressionOverlays(nodes.Body, nodes.Eyes);
        setRig({scene: cloned, nodes, overlays});
        continueRender(handle);
      })
      .catch((err) => {
        if (!cancelled) {
          console.error('Failed to load mascot.glb', err);
          continueRender(handle);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [handle]);

  return rig;
}

/**
 * Bright Low-Poly Teal-Blue Penguin mascot (purely frame-driven, MeshStandardMaterial only).
 * Y rotation is strictly clamped to ±35° so the face always stays toward camera.
 */
export const Mascot: React.FC<MascotPose> = ({
  position,
  rotation = [0, 0, 0],
  scale = 1,
  scaleX,
  squashY = 1,
  scaleZ,
  bodyTiltX = 0,
  bodyTiltZ = 0,
  bodyYaw = 0,
  bodyBobY = 0,
  flipperPose,
  leftFlipperRot = [0, 0, 0],
  rightFlipperRot = [0, 0, 0],
  leftFootRotX = 0,
  rightFootRotX = 0,
  expression = 'normal',
  blink = 0,
  shadowOpacity = 0.55,
  shadowScale = 1.0,
  shadowWorldPos = null,
  shadowRotation = [-Math.PI / 2, 0, 0],
  visible = true,
}) => {
  const rig = useMascotInstance();
  const shadowTex = useMemo(() => createContactShadowTexture(), []);

  useEffect(() => () => shadowTex.dispose(), [shadowTex]);

  const sx = scaleX ?? 1 / Math.sqrt(Math.max(0.25, squashY));
  const sz = scaleZ ?? 1 / Math.sqrt(Math.max(0.25, squashY));
  const preset = flipperPose ? getFlipperPose(flipperPose) : {left: [0, 0, 0], right: [0, 0, 0]};
  const clampedRot: [number, number, number] = [rotation[0], clampYaw(rotation[1]), rotation[2]];
  const clampedBodyYaw = clampYaw(bodyYaw);

  if (rig) {
    const {nodes, overlays} = rig;
    if (nodes.PenguinRoot) {
      nodes.PenguinRoot.obj.position.copy(nodes.PenguinRoot.pos);
      nodes.PenguinRoot.obj.rotation.copy(nodes.PenguinRoot.rot);
      nodes.PenguinRoot.obj.scale.set(
        nodes.PenguinRoot.scl.x * sx,
        nodes.PenguinRoot.scl.y * squashY,
        nodes.PenguinRoot.scl.z * sz,
      );
    }
    if (nodes.Body) {
      nodes.Body.obj.position.set(
        nodes.Body.pos.x,
        nodes.Body.pos.y + bodyBobY,
        nodes.Body.pos.z,
      );
      nodes.Body.obj.rotation.set(
        nodes.Body.rot.x + bodyTiltX,
        nodes.Body.rot.y + clampedBodyYaw,
        nodes.Body.rot.z + bodyTiltZ,
      );
    }
    if (nodes.FlipperL) {
      nodes.FlipperL.obj.rotation.set(
        nodes.FlipperL.rot.x + preset.left[0] + leftFlipperRot[0],
        nodes.FlipperL.rot.y + preset.left[1] + leftFlipperRot[1],
        nodes.FlipperL.rot.z + preset.left[2] + leftFlipperRot[2],
      );
    }
    if (nodes.FlipperR) {
      nodes.FlipperR.obj.rotation.set(
        nodes.FlipperR.rot.x + preset.right[0] + rightFlipperRot[0],
        nodes.FlipperR.rot.y + preset.right[1] + rightFlipperRot[1],
        nodes.FlipperR.rot.z + preset.right[2] + rightFlipperRot[2],
      );
    }

    const showNormalEyes = expression === 'normal';
    const eyeScaleY = Math.max(0.08, 1 - Math.max(0, Math.min(1, blink)) * 0.92);
    if (nodes.Eyes) {
      nodes.Eyes.obj.visible = showNormalEyes;
      nodes.Eyes.obj.scale.set(
        nodes.Eyes.scl.x,
        nodes.Eyes.scl.y * eyeScaleY,
        nodes.Eyes.scl.z,
      );
    }
    if (overlays) {
      overlays.happy.visible = expression === 'happy';
      overlays.effort.visible = expression === 'effort';
      overlays.defeated.visible = expression === 'defeated';
    }
    if (nodes.FootL) {
      nodes.FootL.obj.rotation.set(
        nodes.FootL.rot.x + leftFootRotX,
        nodes.FootL.rot.y,
        nodes.FootL.rot.z,
      );
    }
    if (nodes.FootR) {
      nodes.FootR.obj.rotation.set(
        nodes.FootR.rot.x + rightFootRotX,
        nodes.FootR.rot.y,
        nodes.FootR.rot.z,
      );
    }
  }

  if (!rig || !visible) return null;

  return (
    <>
      <group position={position} rotation={clampedRot} scale={[scale, scale, scale]}>
        <primitive object={rig.scene} />
      </group>
      {shadowWorldPos && shadowOpacity > 0.01 && (
        <mesh
          position={[shadowWorldPos[0], shadowWorldPos[1], shadowWorldPos[2]]}
          rotation={shadowRotation}
          scale={[shadowScale, shadowScale * 0.62, 1]}
          renderOrder={3}
        >
          <planeGeometry args={[1.05, 1.05]} />
          <meshStandardMaterial
            color="#000000"
            map={shadowTex}
            transparent
            opacity={shadowOpacity}
            roughness={1}
            metalness={0}
            depthWrite={false}
            polygonOffset
            polygonOffsetFactor={-2}
          />
        </mesh>
      )}
    </>
  );
};

export interface MascotTrioProps {
  hero: MascotPose;
  leftBuddy: MascotPose;
  rightBuddy: MascotPose;
}

export const MascotTrio: React.FC<MascotTrioProps> = ({hero, leftBuddy, rightBuddy}) => {
  return (
    <>
      <Mascot {...leftBuddy} />
      <Mascot {...rightBuddy} />
      <Mascot {...hero} />
    </>
  );
};
