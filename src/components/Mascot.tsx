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

/**
 * Articulated flipper pose presets matching our Blender->Three.js Y-up rig.
 * - LeftFlipper sits at +X (viewer's right): +rz lifts up/outward, -rx reaches forward (+Z).
 * - RightFlipper sits at -X (viewer's left): -rz lifts up/outward, -rx reaches forward (+Z).
 */
export function getFlipperPose(pose: FlipperPoseName, amt = 1): FlipperPosePair {
  const s = amt;
  switch (pose) {
    case 'brace':
      return {
        left: [-0.28 * s, 0, 0.72 * s],
        right: [-0.28 * s, 0, -0.72 * s],
      };
    case 'toss':
      return {
        left: [-0.55 * s, 0, 1.85 * s],
        right: [-0.55 * s, 0, -1.85 * s],
      };
    case 'cheer':
      return {
        left: [-0.22 * s, 0, 2.25 * s],
        right: [-0.22 * s, 0, -2.25 * s],
      };
    case 'droop':
      return {
        left: [-0.52 * s, 0, -0.26 * s],
        right: [-0.52 * s, 0, 0.26 * s],
      };
    case 'push':
      // Reaches viewer-right flipper forward-upward to tap/push card corner.
      return {
        left: [-0.88 * s, 0.12 * s, 1.48 * s],
        right: [-0.15 * s, 0, -0.42 * s],
      };
    case 'splay':
      // Flat horizontal grip against the bar lip when pancake-squashed.
      return {
        left: [-0.36 * s, 0, 1.25 * s],
        right: [-0.36 * s, 0, -1.25 * s],
      };
    case 'drape':
      // Draped relaxed forward & down over the top-left & top-right corners of the mystery slot.
      return {
        left: [-0.95 * s, 0.26 * s, 0.62 * s],
        right: [-0.95 * s, -0.26 * s, -0.62 * s],
      };
    case 'rest':
    default:
      return {
        left: [0, 0, 0.16 * s],
        right: [0, 0, -0.16 * s],
      };
  }
}

export interface MascotPose {
  /** World position of PenguinRoot (feet bottom sits at y=0 in local space). */
  position: [number, number, number];
  /** Whole-penguin world rotation in radians. */
  rotation?: [number, number, number];
  /** Uniform base scale multiplier. */
  scale?: number;
  /** Volume-preserving squash & stretch applied from PenguinRoot (y=0) so feet stay planted. */
  scaleX?: number;
  squashY?: number;
  scaleZ?: number;
  /** Body local tilt around X (positive = slump forward toward camera). */
  bodyTiltX?: number;
  /** Body local tilt around Z (side lean/waddle). */
  bodyTiltZ?: number;
  /** Body local yaw around Y (look left/right). */
  bodyYaw?: number;
  /** Body local vertical bounce offset. */
  bodyBobY?: number;
  /** Optional named flipper pose preset (combined additively with left/rightFlipperRot). */
  flipperPose?: FlipperPoseName;
  /** Flipper rotations [x, y, z] added on top of preset & bind pose. */
  leftFlipperRot?: [number, number, number];
  rightFlipperRot?: [number, number, number];
  /** Foot pitch rotations added to bind pose. */
  leftFootRotX?: number;
  rightFootRotX?: number;
  /** Beak pitch angle in radians. */
  beakTiltX?: number;
  /** Face expression overlay state. */
  expression?: ExpressionState;
  /** Blink amount for `normal` mode: 0 = wide open, 1 = closed. */
  blink?: number;
  /** Soft contact shadow disc under feet (zero shadow-map cost). */
  shadowOpacity?: number;
  shadowScale?: number;
  shadowWorldPos?: [number, number, number] | null;
  visible?: boolean;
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
    LeftFlipper?: NodeRef;
    RightFlipper?: NodeRef;
    LeftEye?: NodeRef;
    RightEye?: NodeRef;
    Beak?: NodeRef;
    LeftFoot?: NodeRef;
    RightFoot?: NodeRef;
  };
  overlays: ExpressionGroup | null;
}

// Module-level cached GLB load promise so hero + 2 buddy clones fetch mascot.glb ONCE.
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

function captureNode(root: THREE.Object3D, name: string): NodeRef | undefined {
  const obj = root.getObjectByName(name);
  if (!obj) return undefined;
  return {
    obj,
    pos: obj.position.clone(),
    rot: obj.rotation.clone(),
    scl: obj.scale.clone(),
  };
}

/** Lighten & normalize clay material palette on a cloned mascot instance (zero harsh outline). */
function applyClayMaterialOverrides(root: THREE.Group) {
  root.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    child.castShadow = false;
    child.receiveShadow = false;
    const srcMats = Array.isArray(child.material) ? child.material : [child.material];
    const nextMats = srcMats.map((raw) => {
      const name = (raw?.name || '').toLowerCase();
      // Always replace with a pure MeshStandardMaterial matching the matte slate-clay spec.
      if (name.includes('cream')) {
        return new THREE.MeshStandardMaterial({
          name: raw.name,
          color: new THREE.Color(HOOK_COLORS.penguinBelly),
          roughness: 0.82,
          metalness: 0.0,
        });
      }
      if (name.includes('orange') || name.includes('beak') || name.includes('foot')) {
        return new THREE.MeshStandardMaterial({
          name: raw.name,
          color: new THREE.Color(HOOK_COLORS.penguinAmber),
          roughness: 0.56,
          metalness: 0.0,
        });
      }
      if (name.includes('eye')) {
        return new THREE.MeshStandardMaterial({
          name: raw.name,
          color: new THREE.Color(HOOK_COLORS.penguinEye),
          roughness: 0.16,
          metalness: 0.06,
        });
      }
      // Body & flippers: matte slate-clay (#545D6E, roughness 0.78).
      return new THREE.MeshStandardMaterial({
        name: raw?.name || 'Mat_SlateClay',
        color: new THREE.Color(HOOK_COLORS.penguinBody),
        roughness: 0.78,
        metalness: 0.0,
      });
    });
    child.material = Array.isArray(child.material) ? nextMats : nextMats[0];
  });

  // Add a smooth plump soft-cream belly cushion flush on the Body front so the inverted
  // GLB BellyPatch never shows as a thin white crescent outline.
  const bodyObj = root.getObjectByName('Body');
  if (bodyObj && !bodyObj.getObjectByName('PlumpCreamBelly')) {
    const bellyGeo = new THREE.SphereGeometry(1, 24, 18);
    const bellyMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(HOOK_COLORS.penguinBelly),
      roughness: 0.82,
      metalness: 0.0,
    });
    const belly = new THREE.Mesh(bellyGeo, bellyMat);
    belly.name = 'PlumpCreamBelly';
    belly.position.set(0, 0.36, 0.44);
    belly.scale.set(0.36, 0.35, 0.18);
    bodyObj.add(belly);
  }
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

/**
 * Attach crisp 3D expression overlays parented directly to Body, placed just in front
 * of each bead eye so they never clip or Z-fight.
 */
function attachExpressionOverlays(
  bodyNode: NodeRef | undefined,
  leftEye: NodeRef | undefined,
  rightEye: NodeRef | undefined,
): ExpressionGroup | null {
  if (!bodyNode || !leftEye || !rightEye) return null;

  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#0E1016'),
    roughness: 0.62,
    metalness: 0.0,
  });

  // Read exact eye coordinates in Body local space.
  const lPos = leftEye.pos; // viewer-right (+X)
  const rPos = rightEye.pos; // viewer-left (-X)
  const zOff = 0.068; // safely proud of bead surface

  const makeHappyGroup = () => {
    const g = new THREE.Group();
    g.name = 'Expr_Happy';
    for (const p of [lPos, rPos]) {
      const pair = new THREE.Group();
      pair.position.set(p.x, p.y + 0.008, p.z + zOff);
      // Upward curved chevron ^
      pair.add(makeBarMesh(0.088, 0.026, 0.022, mat, -0.028, 0.008, 0, 0.62));
      pair.add(makeBarMesh(0.088, 0.026, 0.022, mat, 0.028, 0.008, 0, -0.62));
      g.add(pair);
    }
    g.visible = false;
    return g;
  };

  const makeEffortGroup = () => {
    const g = new THREE.Group();
    g.name = 'Expr_Effort';
    // Viewer-left eye (rPos): > pointing right toward beak
    const leftScreen = new THREE.Group();
    leftScreen.position.set(rPos.x, rPos.y, rPos.z + zOff);
    leftScreen.add(makeBarMesh(0.095, 0.026, 0.022, mat, 0, 0.024, 0, -0.44));
    leftScreen.add(makeBarMesh(0.095, 0.026, 0.022, mat, 0, -0.024, 0, 0.44));
    g.add(leftScreen);
    // Viewer-right eye (lPos): < pointing left toward beak
    const rightScreen = new THREE.Group();
    rightScreen.position.set(lPos.x, lPos.y, lPos.z + zOff);
    rightScreen.add(makeBarMesh(0.095, 0.026, 0.022, mat, 0, 0.024, 0, 0.44));
    rightScreen.add(makeBarMesh(0.095, 0.026, 0.022, mat, 0, -0.024, 0, -0.44));
    g.add(rightScreen);
    g.visible = false;
    return g;
  };

  const makeDefeatedGroup = () => {
    const g = new THREE.Group();
    g.name = 'Expr_Defeated';
    // Viewer-left eye: flat slightly drooped bar
    const l = makeBarMesh(0.115, 0.026, 0.022, mat, rPos.x, rPos.y - 0.012, rPos.z + zOff, 0.14);
    // Viewer-right eye: flat slightly drooped bar
    const r = makeBarMesh(0.115, 0.026, 0.022, mat, lPos.x, lPos.y - 0.012, lPos.z + zOff, -0.14);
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

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  // alphaMap reads luminance (white = opaque shadow, black = transparent).
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, size, size);
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, '#FFFFFF');
  grad.addColorStop(0.42, '#999999');
  grad.addColorStop(0.78, '#262626');
  grad.addColorStop(1, '#000000');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Shared loader hook so Mascot clones share one GLB fetch deterministically.
 */
function useMascotInstance(): RigInstance | null {
  const [rig, setRig] = useState<RigInstance | null>(null);
  const [handle] = useState(() => delayRender('Loading mascot.glb instance'));

  useEffect(() => {
    let cancelled = false;
    loadMascotGltf()
      .then((template) => {
        if (cancelled) return;
        const cloned = template.clone(true);
        applyClayMaterialOverrides(cloned);
        const nodes = {
          PenguinRoot: captureNode(cloned, 'PenguinRoot'),
          Body: captureNode(cloned, 'Body'),
          LeftFlipper: captureNode(cloned, 'LeftFlipper'),
          RightFlipper: captureNode(cloned, 'RightFlipper'),
          LeftEye: captureNode(cloned, 'LeftEye'),
          RightEye: captureNode(cloned, 'RightEye'),
          Beak: captureNode(cloned, 'Beak'),
          LeftFoot: captureNode(cloned, 'LeftFoot'),
          RightFoot: captureNode(cloned, 'RightFoot'),
        };
        const overlays = attachExpressionOverlays(nodes.Body, nodes.LeftEye, nodes.RightEye);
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
 * Matte Slate-Clay Penguin mascot instance (purely frame-driven from props).
 * MeshStandardMaterial only — zero useFrame / Math.random / THREE.Clock.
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
  beakTiltX = 0,
  expression = 'normal',
  blink = 0,
  shadowOpacity = 0.55,
  shadowScale = 1.0,
  shadowWorldPos = null,
  visible = true,
}) => {
  const rig = useMascotInstance();
  const shadowTex = useMemo(() => createContactShadowTexture(), []);

  useEffect(() => () => shadowTex.dispose(), [shadowTex]);

  // Compute volume-preserving defaults when only squashY is supplied.
  const sx = scaleX ?? 1 / Math.sqrt(Math.max(0.25, squashY));
  const sz = scaleZ ?? 1 / Math.sqrt(Math.max(0.25, squashY));
  const preset = flipperPose ? getFlipperPose(flipperPose) : {left: [0, 0, 0], right: [0, 0, 0]};

  // Apply deterministic pose synchronously during render.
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
        nodes.Body.rot.y + bodyYaw,
        nodes.Body.rot.z + bodyTiltZ,
      );
    }
    if (nodes.LeftFlipper) {
      nodes.LeftFlipper.obj.rotation.set(
        nodes.LeftFlipper.rot.x + preset.left[0] + leftFlipperRot[0],
        nodes.LeftFlipper.rot.y + preset.left[1] + leftFlipperRot[1],
        nodes.LeftFlipper.rot.z + preset.left[2] + leftFlipperRot[2],
      );
    }
    if (nodes.RightFlipper) {
      nodes.RightFlipper.obj.rotation.set(
        nodes.RightFlipper.rot.x + preset.right[0] + rightFlipperRot[0],
        nodes.RightFlipper.rot.y + preset.right[1] + rightFlipperRot[1],
        nodes.RightFlipper.rot.z + preset.right[2] + rightFlipperRot[2],
      );
    }

    const showNormalBeads = expression === 'normal';
    const eyeScaleY = Math.max(0.08, 1 - Math.max(0, Math.min(1, blink)) * 0.92);
    if (nodes.LeftEye) {
      nodes.LeftEye.obj.visible = showNormalBeads;
      nodes.LeftEye.obj.scale.set(
        nodes.LeftEye.scl.x,
        nodes.LeftEye.scl.y * eyeScaleY,
        nodes.LeftEye.scl.z,
      );
    }
    if (nodes.RightEye) {
      nodes.RightEye.obj.visible = showNormalBeads;
      nodes.RightEye.obj.scale.set(
        nodes.RightEye.scl.x,
        nodes.RightEye.scl.y * eyeScaleY,
        nodes.RightEye.scl.z,
      );
    }
    if (overlays) {
      overlays.happy.visible = expression === 'happy';
      overlays.effort.visible = expression === 'effort';
      overlays.defeated.visible = expression === 'defeated';
    }
    if (nodes.Beak) {
      nodes.Beak.obj.rotation.set(
        nodes.Beak.rot.x + beakTiltX,
        nodes.Beak.rot.y,
        nodes.Beak.rot.z,
      );
    }
    if (nodes.LeftFoot) {
      nodes.LeftFoot.obj.rotation.set(
        nodes.LeftFoot.rot.x + leftFootRotX,
        nodes.LeftFoot.rot.y,
        nodes.LeftFoot.rot.z,
      );
    }
    if (nodes.RightFoot) {
      nodes.RightFoot.obj.rotation.set(
        nodes.RightFoot.rot.x + rightFootRotX,
        nodes.RightFoot.rot.y,
        nodes.RightFoot.rot.z,
      );
    }
  }

  if (!rig || !visible) return null;

  return (
    <>
      <group position={position} rotation={rotation} scale={[scale, scale, scale]}>
        <primitive object={rig.scene} />
      </group>
      {shadowWorldPos && shadowOpacity > 0.01 && (
        <mesh
          position={[shadowWorldPos[0], shadowWorldPos[1], shadowWorldPos[2]]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[shadowScale, shadowScale * 0.72, 1]}
        >
          <planeGeometry args={[1.05, 1.05]} />
          <meshStandardMaterial
            color="#000000"
            alphaMap={shadowTex}
            transparent
            opacity={shadowOpacity}
            roughness={1}
            metalness={0}
            depthWrite={false}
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

/**
 * Helper mounting up to 3 independent Matte Clay Penguin instances
 * (1 hero + 2 buddy clones typically at ~0.82x scale) for Beats 1 & 2 team choreography.
 */
export const MascotTrio: React.FC<MascotTrioProps> = ({hero, leftBuddy, rightBuddy}) => {
  return (
    <>
      <Mascot {...leftBuddy} />
      <Mascot {...rightBuddy} />
      <Mascot {...hero} />
    </>
  );
};
