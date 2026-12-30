import React, {useEffect, useMemo, useState} from 'react';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {continueRender, delayRender, staticFile} from 'remotion';

export interface MascotPose {
  /** World position of PenguinRoot (feet bottom sits at y=0 in local space). */
  position: [number, number, number];
  /** Whole-penguin world rotation in radians. */
  rotation?: [number, number, number];
  /** Uniform scale multiplier. */
  scale?: number;
  /** Squash & stretch applied from PenguinRoot (y=0) so feet stay planted. */
  squashY?: number;
  stretchXZ?: number;
  /** Body local tilt around X (positive = slump forward toward camera). */
  bodyTiltX?: number;
  /** Body local tilt around Z (playful side waddle). */
  bodyTiltZ?: number;
  /** Body local yaw around Y (looking left/right). */
  bodyYaw?: number;
  /** Body local vertical bounce offset. */
  bodyBobY?: number;
  /** Flipper rotations [x, y, z] added to bind pose. */
  leftFlipperRot?: [number, number, number];
  rightFlipperRot?: [number, number, number];
  /** Foot pitch rotations added to bind pose. */
  leftFootRotX?: number;
  rightFootRotX?: number;
  /** Beak open/tilt angle in radians. */
  beakTiltX?: number;
  /** Blink amount: 0 = wide open, 1 = closed (scales eye Y). */
  blink?: number;
  /** Contact shadow disc opacity & scale under feet. */
  shadowOpacity?: number;
  shadowScale?: number;
  /** Local Y position of contact shadow relative to world origin (null hides it). */
  shadowWorldPos?: [number, number, number] | null;
  visible?: boolean;
}

interface NodeRef {
  obj: THREE.Object3D;
  pos: THREE.Vector3;
  rot: THREE.Euler;
  scl: THREE.Vector3;
}

interface RigBundle {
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

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.45, 'rgba(0, 0, 0, 0.34)');
  grad.addColorStop(0.8, 'rgba(0, 0, 0, 0.08)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Original low-poly Matte Clay Penguin loaded deterministically from public/mascot.glb.
 * Animated strictly from props driven by useCurrentFrame() — zero useFrame/Clock/Math.random().
 */
export const Mascot: React.FC<MascotPose> = ({
  position,
  rotation = [0, 0, 0],
  scale = 1,
  squashY = 1,
  stretchXZ = 1,
  bodyTiltX = 0,
  bodyTiltZ = 0,
  bodyYaw = 0,
  bodyBobY = 0,
  leftFlipperRot = [0, 0, 0],
  rightFlipperRot = [0, 0, 0],
  leftFootRotX = 0,
  rightFootRotX = 0,
  beakTiltX = 0,
  blink = 0,
  shadowOpacity = 0.55,
  shadowScale = 1.0,
  shadowWorldPos = null,
  visible = true,
}) => {
  const [rig, setRig] = useState<RigBundle | null>(null);
  const [handle] = useState(() => delayRender('Loading mascot.glb'));

  const shadowTex = useMemo(() => createContactShadowTexture(), []);

  useEffect(() => {
    let cancelled = false;
    const loader = new GLTFLoader();
    const url = staticFile('mascot.glb');

    loader.load(
      url,
      (gltf) => {
        if (cancelled) return;
        const root = gltf.scene;
        root.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            child.castShadow = true;
            child.receiveShadow = false;
            const mats = Array.isArray(child.material) ? child.material : [child.material];
            for (const m of mats) {
              if (m instanceof THREE.MeshStandardMaterial) {
                m.envMapIntensity = 0.9;
                m.needsUpdate = true;
              }
            }
          }
        });

        setRig({
          scene: root,
          nodes: {
            PenguinRoot: captureNode(root, 'PenguinRoot'),
            Body: captureNode(root, 'Body'),
            LeftFlipper: captureNode(root, 'LeftFlipper'),
            RightFlipper: captureNode(root, 'RightFlipper'),
            LeftEye: captureNode(root, 'LeftEye'),
            RightEye: captureNode(root, 'RightEye'),
            Beak: captureNode(root, 'Beak'),
            LeftFoot: captureNode(root, 'LeftFoot'),
            RightFoot: captureNode(root, 'RightFoot'),
          },
        });
        continueRender(handle);
      },
      undefined,
      (err) => {
        if (!cancelled) {
          console.error('Failed to load mascot.glb', err);
          continueRender(handle);
        }
      },
    );

    return () => {
      cancelled = true;
    };
  }, [handle]);

  // Apply deterministic pose synchronously during render whenever props change.
  if (rig) {
    const {nodes} = rig;
    if (nodes.PenguinRoot) {
      nodes.PenguinRoot.obj.position.copy(nodes.PenguinRoot.pos);
      nodes.PenguinRoot.obj.rotation.copy(nodes.PenguinRoot.rot);
      nodes.PenguinRoot.obj.scale.set(
        nodes.PenguinRoot.scl.x * stretchXZ,
        nodes.PenguinRoot.scl.y * squashY,
        nodes.PenguinRoot.scl.z * stretchXZ,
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
        nodes.LeftFlipper.rot.x + leftFlipperRot[0],
        nodes.LeftFlipper.rot.y + leftFlipperRot[1],
        nodes.LeftFlipper.rot.z + leftFlipperRot[2],
      );
    }
    if (nodes.RightFlipper) {
      nodes.RightFlipper.obj.rotation.set(
        nodes.RightFlipper.rot.x + rightFlipperRot[0],
        nodes.RightFlipper.rot.y + rightFlipperRot[1],
        nodes.RightFlipper.rot.z + rightFlipperRot[2],
      );
    }
    const eyeScaleY = Math.max(0.08, 1 - Math.max(0, Math.min(1, blink)) * 0.92);
    if (nodes.LeftEye) {
      nodes.LeftEye.obj.scale.set(
        nodes.LeftEye.scl.x,
        nodes.LeftEye.scl.y * eyeScaleY,
        nodes.LeftEye.scl.z,
      );
    }
    if (nodes.RightEye) {
      nodes.RightEye.obj.scale.set(
        nodes.RightEye.scl.x,
        nodes.RightEye.scl.y * eyeScaleY,
        nodes.RightEye.scl.z,
      );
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

  useEffect(() => {
    return () => {
      shadowTex.dispose();
    };
  }, [shadowTex]);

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
          <meshBasicMaterial
            map={shadowTex}
            transparent
            opacity={shadowOpacity}
            depthWrite={false}
          />
        </mesh>
      )}
    </>
  );
};
