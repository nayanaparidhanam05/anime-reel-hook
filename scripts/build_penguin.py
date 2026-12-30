"""
Build the original low-poly Matte Clay Penguin mascot and export to public/mascot.glb.

Run via Blender 4.5.18 LTS CLI:
  blender --background --python scripts/build_penguin.py

Coordinate convention:
  Blender uses Z-up, -Y forward.
  glTF export uses export_yup=True so Three.js receives Y-up, +Z forward (facing camera).
  Bottom of feet rests strictly at Blender Z = 0.0 (Three.js Y = 0.0).

Exported hierarchy (exact node names & pivot origins):
  PenguinRoot (Empty at origin 0,0,0)
  ├── Body (Mesh: charcoal clay egg + tail + raised cream heart face mask & belly)
  │   ├── LeftFlipper  (pivot at left shoulder socket)
  │   ├── RightFlipper (pivot at right shoulder socket)
  │   ├── LeftEye      (pivot at bead center for scaleY blink)
  │   ├── RightEye     (pivot at bead center for scaleY blink)
  │   └── Beak         (pivot at beak root)
  ├── LeftFoot  (pivot at left ankle, bottom at Z=0)
  └── RightFoot (pivot at right ankle, bottom at Z=0)
"""

import math
import os
import bpy
import bmesh
from mathutils import Vector, Matrix


def srgb_channel_to_linear(c: float) -> float:
    if c <= 0.04045:
        return c / 12.92
    return ((c + 0.055) / 1.055) ** 2.4


def hex_to_linear_rgba(hex_str: str, alpha: float = 1.0):
    h = hex_str.lstrip("#")
    r = int(h[0:2], 16) / 255.0
    g = int(h[2:4], 16) / 255.0
    b = int(h[4:6], 16) / 255.0
    return (
        srgb_channel_to_linear(r),
        srgb_channel_to_linear(g),
        srgb_channel_to_linear(b),
        alpha,
    )


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_material(name: str, hex_color: str, roughness: float, metallic: float = 0.0, coat: float = 0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf is None:
        bsdf = mat.node_tree.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = hex_to_linear_rgba(hex_color)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    # Soft matte clay feel with subtle specular control for glTF export.
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.5 if coat > 0 else 0.35
    if "Coat Weight" in bsdf.inputs and coat > 0:
        bsdf.inputs["Coat Weight"].default_value = coat
    return mat


def set_smooth(obj):
    if obj.type != "MESH" or not obj.data.polygons:
        return
    vals = [True] * len(obj.data.polygons)
    obj.data.polygons.foreach_set("use_smooth", vals)
    obj.data.update()


def set_origin_world(obj, world_point: Vector):
    """Shift mesh vertices so object origin sits at world_point without moving geometry."""
    local_shift = obj.matrix_world.inverted() @ world_point
    mesh = obj.data
    for v in mesh.vertices:
        v.co -= local_shift
    mesh.update()
    obj.location = world_point


def parent_keep_world(child, parent):
    world_mat = child.matrix_world.copy()
    child.parent = parent
    child.matrix_parent_inverse = parent.matrix_world.inverted()
    child.matrix_world = world_mat


def body_surface_point(x: float, z: float) -> float:
    """Approximate front (-Y) surface coordinate of sculpted penguin egg at (x, z)."""
    # Matches the sculpted egg profile defined in build_body_egg().
    z_center = 0.78
    half_h = 0.68
    t = max(-0.98, min(0.98, (z - z_center) / half_h))
    # Pear profile: wider near belly (t ~ -0.25), gently narrower at crown (t ~ +0.7).
    belly_bulge = 1.0 + 0.14 * math.exp(-((t + 0.25) / 0.55) ** 2) - 0.12 * max(0.0, t) ** 1.6
    r_x = 0.54 * belly_bulge
    r_y = 0.49 * belly_bulge
    rad_sq = max(0.0, 1.0 - t * t)
    ell = max(0.02, rad_sq - (x / max(0.01, r_x)) ** 2)
    y_front = -r_y * math.sqrt(ell)
    # Slight cute chest/belly forward offset.
    y_front -= 0.03 * math.exp(-((t + 0.18) / 0.58) ** 2)
    return y_front


def build_body_egg(mat_charcoal):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=28, v_segments=20, radius=1.0)

    z_center = 0.78
    half_h = 0.68
    for v in bm.verts:
        nx, ny, nz = v.co.x, v.co.y, v.co.z
        t = nz
        belly_bulge = 1.0 + 0.14 * math.exp(-((t + 0.25) / 0.55) ** 2) - 0.12 * max(0.0, t) ** 1.6
        rx = 0.54 * belly_bulge
        ry = 0.49 * belly_bulge
        x = nx * rx
        y = ny * ry
        # Gentle chest puff on front (-Y) and slightly flatter bottom so penguin feels grounded.
        y -= 0.03 * math.exp(-((t + 0.18) / 0.58) ** 2)
        if t < -0.78:
            t_flat = -0.78 + (t + 0.78) * 0.55
            z = z_center + t_flat * half_h
        else:
            z = z_center + t * half_h
        # Slight rear low tail tuft sculpting (+Y, low Z).
        if ny > 0.35 and -0.75 < t < -0.20:
            tail_w = max(0.0, (ny - 0.35) / 0.65)
            tail_h = math.exp(-((t + 0.50) / 0.16) ** 2)
            tail_x = math.exp(-(nx / 0.40) ** 2)
            y += 0.16 * (tail_w ** 1.4) * tail_h * tail_x
            z += 0.03 * tail_w * tail_h * tail_x

        v.co = Vector((x, y, z))

    mesh = bpy.data.meshes.new("Body_Mesh")
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new("Body", mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat_charcoal)
    set_smooth(obj)
    return obj


def build_cream_belly_and_heart_mask(mat_cream):
    """
    Create a single smooth sculpted cream patch hugging the front of the egg body:
    - Rounded pear belly on lower torso
    - Heart-shaped twin lobes wrapping gracefully around the eyes on upper face
    Built with clean radial thickness so it looks like sculpted clay and never z-fights.
    """
    # Belly oval (lower-mid torso).
    bm_belly = bmesh.new()
    bmesh.ops.create_uvsphere(bm_belly, u_segments=24, v_segments=16, radius=1.0)
    for v in bm_belly.verts:
        nx, ny, nz = v.co.x, v.co.y, v.co.z
        # Flatten into a cushion hugging the front curve.
        x = nx * 0.38 * (1.0 - 0.16 * max(0.0, nz))
        z = 0.61 + nz * 0.37
        base_y = body_surface_point(x, z)
        # Front half puffs slightly forward (+0.028 proud of dark body); back half tucks inside.
        offset = -0.032 if ny < 0 else 0.055
        y = base_y + (-ny) * (-offset)
        v.co = Vector((x, y, z))

    belly_mesh = bpy.data.meshes.new("BellyPatch_Mesh")
    bm_belly.to_mesh(belly_mesh)
    bm_belly.free()
    belly_obj = bpy.data.objects.new("BellyPatch", belly_mesh)
    bpy.context.collection.objects.link(belly_obj)
    belly_obj.data.materials.append(mat_cream)
    set_smooth(belly_obj)

    # Twin heart-shaped face mask lobes (left + right).
    lobe_objs = []
    for side in (-1.0, 1.0):
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=14, radius=1.0)
        for v in bm.verts:
            nx, ny, nz = v.co.x, v.co.y, v.co.z
            # Slightly tilted rounded oval cheek/brow lobe creating a cute heart dip at center top.
            lx = nx * 0.22
            lz = nz * 0.225
            ang = math.radians(-16.0 * side)
            rx = lx * math.cos(ang) - lz * math.sin(ang)
            rz = lx * math.sin(ang) + lz * math.cos(ang)
            x = side * 0.145 + rx
            z = 1.08 + rz
            base_y = body_surface_point(x, z)
            # Push front surface cleanly proud of dark clay shell.
            depth = 0.026 * (1.0 - 0.25 * (nx * nx + nz * nz))
            y = base_y + (-depth if ny < 0 else 0.06)
            if ny < 0:
                y = base_y - (0.028 * (-ny) + 0.012)
            v.co = Vector((x, y, z))
        m = bpy.data.meshes.new(f"MaskLobe_{side}_Mesh")
        bm.to_mesh(m)
        bm.free()
        o = bpy.data.objects.new(f"MaskLobe_{side}", m)
        bpy.context.collection.objects.link(o)
        o.data.materials.append(mat_cream)
        set_smooth(o)
        lobe_objs.append(o)

    # Lower cheek bridge unifying belly and heart mask cleanly.
    bm_br = bmesh.new()
    bmesh.ops.create_uvsphere(bm_br, u_segments=18, v_segments=12, radius=1.0)
    for v in bm_br.verts:
        nx, ny, nz = v.co.x, v.co.y, v.co.z
        x = nx * 0.255
        z = 0.94 + nz * 0.135
        base_y = body_surface_point(x, z)
        y = base_y - (0.026 * (-ny) + 0.010) if ny < 0 else base_y + 0.055
        v.co = Vector((x, y, z))
    br_mesh = bpy.data.meshes.new("MaskBridge_Mesh")
    bm_br.to_mesh(br_mesh)
    bm_br.free()
    br_obj = bpy.data.objects.new("MaskBridge", br_mesh)
    bpy.context.collection.objects.link(br_obj)
    br_obj.data.materials.append(mat_cream)
    set_smooth(br_obj)

    return [belly_obj, *lobe_objs, br_obj]


def build_flipper(name: str, side: float, mat_charcoal):
    """
    side = +1.0 for LeftFlipper (Blender +X, viewer's right when facing camera)
    side = -1.0 for RightFlipper (Blender -X, viewer's left when facing camera)
    Origin sits cleanly at the shoulder socket so rotations swing from the shoulder.
    """
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=12, radius=1.0)
    for v in bm.verts:
        nx, ny, nz = v.co.x, v.co.y, v.co.z
        # Elongated paddle extending along downward-outward axis from shoulder origin (0,0,0).
        t = (1.0 - nz) * 0.5  # 0 at shoulder, 1 at tip
        width = 0.145 * math.sin(max(0.08, min(0.98, t)) * math.pi) ** 0.72 + 0.02
        thick = 0.068 * (1.0 - 0.35 * t)
        x = side * (0.03 + t * 0.24) + nx * width * 0.52
        y = ny * thick - 0.025 * t
        z = -t * 0.42 + 0.025
        # Soft slight inward curve toward body like a cute flipper.
        x -= side * (t * t) * 0.045
        v.co = Vector((x, y, z))

    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat_charcoal)
    obj.location = Vector((side * 0.46, -0.02, 0.87))
    set_smooth(obj)
    return obj


def build_eye(name: str, side: float, mat_eye):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=12, radius=0.064)
    for v in bm.verts:
        v.co.y *= 0.86
        v.co.z *= 1.06
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()

    x = side * 0.175
    z = 1.11
    y = body_surface_point(x, z) - 0.040
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat_eye)
    obj.location = Vector((x, y, z))
    set_smooth(obj)
    return obj


def build_beak(mat_orange):
    """Chunky rounded warm-orange clay beak with origin at beak root."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=18, v_segments=12, radius=1.0)
    for v in bm.verts:
        nx, ny, nz = v.co.x, v.co.y, v.co.z
        # Stretch forward (-Y) starting near y=0, tapering gently to a rounded clay tip.
        fwd = (1.0 - ny) * 0.5  # 0 at root, 1 at tip
        taper = 1.0 - 0.52 * (fwd ** 1.35)
        x = nx * 0.145 * taper
        y = -fwd * 0.235 + 0.04
        z = nz * 0.072 * taper - 0.028 * (fwd ** 1.5)
        # Flatten underside slightly for adorable smiling bill silhouette.
        if nz < 0:
            z *= 0.72
        v.co = Vector((x, y, z))

    mesh = bpy.data.meshes.new("Beak_Mesh")
    bm.to_mesh(mesh)
    bm.free()

    z_root = 0.99
    y_root = body_surface_point(0.0, z_root) - 0.012
    obj = bpy.data.objects.new("Beak", mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat_orange)
    obj.location = Vector((0.0, y_root, z_root))
    set_smooth(obj)
    return obj


def build_foot(name: str, side: float, mat_orange):
    """Chunky flat-bottomed orange clay foot with 3 gentle rounded toes; bottom strictly at Z = 0."""
    # Main rounded foot pad.
    parts = []
    bm_pad = bmesh.new()
    bmesh.ops.create_uvsphere(bm_pad, u_segments=16, v_segments=10, radius=1.0)
    for v in bm_pad.verts:
        nx, ny, nz = v.co.x, v.co.y, v.co.z
        x = nx * 0.155
        y = ny * 0.22 - 0.09
        z = nz * 0.078
        if z < -0.052:
            z = -0.052 + (z + 0.052) * 0.22
        v.co = Vector((x, y, z))
    m_pad = bpy.data.meshes.new(f"{name}_PadMesh")
    bm_pad.to_mesh(m_pad)
    bm_pad.free()
    o_pad = bpy.data.objects.new(f"{name}_Pad", m_pad)
    bpy.context.collection.objects.link(o_pad)
    o_pad.data.materials.append(mat_orange)
    set_smooth(o_pad)
    parts.append(o_pad)

    # Three plump toes fanned softly forward (-Y).
    for toe_x, toe_y, toe_scale in [(-0.085, -0.26, 0.92), (0.0, -0.29, 1.05), (0.085, -0.26, 0.92)]:
        bm_t = bmesh.new()
        bmesh.ops.create_uvsphere(bm_t, u_segments=12, v_segments=8, radius=0.058 * toe_scale)
        for v in bm_t.verts:
            v.co.y *= 1.38
            v.co.z *= 0.80
            v.co += Vector((toe_x, toe_y, -0.014))
        mt = bpy.data.meshes.new(f"{name}_ToeMesh")
        bm_t.to_mesh(mt)
        bm_t.free()
        ot = bpy.data.objects.new(f"{name}_Toe", mt)
        bpy.context.collection.objects.link(ot)
        ot.data.materials.append(mat_orange)
        set_smooth(ot)
        parts.append(ot)

    bpy.ops.object.select_all(action="DESELECT")
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = o_pad
    bpy.ops.object.join()
    foot = bpy.context.view_layer.objects.active
    foot.name = name
    foot.data.name = f"{name}_Mesh"

    # Compute min Z and place foot so bottom touches Z = 0.0 exactly, origin at ankle.
    min_z = min(v.co.z for v in foot.data.vertices)
    # Shift vertices up so bottom sits at local z = -0.078 (ankle pivot height = 0.078).
    ankle_h = 0.078
    dz = -ankle_h - min_z
    for v in foot.data.vertices:
        v.co.z += dz
    foot.data.update()

    foot.location = Vector((side * 0.215, -0.04, ankle_h))
    # Slight outward duck-waddle splay.
    foot.rotation_euler = (0.0, 0.0, side * math.radians(14.0))
    return foot


def main():
    script_dir = os.path.dirname(os.path.abspath(__file__))
    project_root = os.path.dirname(script_dir)
    out_dir = os.path.join(project_root, "public")
    os.makedirs(out_dir, exist_ok=True)
    out_path = os.path.join(out_dir, "mascot.glb")

    clear_scene()

    # Palette directly from brief (matte clay look).
    mat_charcoal = make_material("Mat_ClayCharcoal", "#3A3D42", roughness=0.78, metallic=0.0)
    mat_cream = make_material("Mat_ClayCream", "#F5EFE6", roughness=0.80, metallic=0.0)
    mat_eye = make_material("Mat_GlossBlackEye", "#0B0C0E", roughness=0.08, metallic=0.05, coat=0.65)
    mat_orange = make_material("Mat_ClayOrange", "#F29F24", roughness=0.58, metallic=0.0)

    # Root empty at origin (0, 0, 0).
    root = bpy.data.objects.new("PenguinRoot", None)
    root.empty_display_type = "ARROWS"
    root.empty_display_size = 0.4
    bpy.context.collection.objects.link(root)

    # Build Body + cream patches and join into clean multi-material Body mesh.
    body = build_body_egg(mat_charcoal)
    cream_parts = build_cream_belly_and_heart_mask(mat_cream)

    bpy.ops.object.select_all(action="DESELECT")
    body.select_set(True)
    for cp in cream_parts:
        cp.select_set(True)
    bpy.context.view_layer.objects.active = body
    bpy.ops.object.join()
    body = bpy.context.view_layer.objects.active
    body.name = "Body"
    body.data.name = "Body_Mesh"

    # Place Body pivot at hip center (0, 0, 0.22) so forward slump & tilt pivot naturally.
    bpy.context.view_layer.update()
    set_origin_world(body, Vector((0.0, 0.0, 0.22)))

    # Build limbs and facial features.
    left_flipper = build_flipper("LeftFlipper", +1.0, mat_charcoal)
    right_flipper = build_flipper("RightFlipper", -1.0, mat_charcoal)
    left_eye = build_eye("LeftEye", +1.0, mat_eye)
    right_eye = build_eye("RightEye", -1.0, mat_eye)
    beak = build_beak(mat_orange)
    left_foot = build_foot("LeftFoot", +1.0, mat_orange)
    right_foot = build_foot("RightFoot", -1.0, mat_orange)

    # Wire exact hierarchy while preserving world transforms.
    bpy.context.view_layer.update()
    parent_keep_world(body, root)
    for child in (left_flipper, right_flipper, left_eye, right_eye, beak):
        parent_keep_world(child, body)
    parent_keep_world(left_foot, root)
    parent_keep_world(right_foot, root)

    bpy.context.view_layer.update()

    # Export clean GLB (Y-up for Three.js, apply modifiers, no cameras/lights).
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        use_selection=False,
        export_cameras=False,
        export_lights=False,
    )

    # Print crisp verification summary.
    file_size_kb = os.path.getsize(out_path) / 1024.0
    total_verts = sum(len(o.data.vertices) for o in bpy.data.objects if o.type == "MESH")
    total_tris = sum(
        sum(max(1, len(p.vertices) - 2) for p in o.data.polygons)
        for o in bpy.data.objects
        if o.type == "MESH"
    )

    # Verify global world bounding box min Z == 0.0.
    min_z = float("inf")
    max_z = float("-inf")
    for o in bpy.data.objects:
        if o.type == "MESH":
            for corner in o.bound_box:
                wc = o.matrix_world @ Vector(corner)
                min_z = min(min_z, wc.z)
                max_z = max(max_z, wc.z)

    print("=== PENGUIN GLB EXPORT SUMMARY ===")
    print(f"Output: {out_path}")
    print(f"File size: {file_size_kb:.1f} KB ({file_size_kb / 1024.0:.3f} MB)")
    print(f"Meshes: {sum(1 for o in bpy.data.objects if o.type == 'MESH')}")
    print(f"Total vertices: {total_verts}")
    print(f"Total triangles: {total_tris}")
    print(f"World Z bounds (Blender Z-up): min={min_z:.4f}, max={max_z:.4f}, height={max_z - min_z:.4f}")
    print("Hierarchy & pivot origins (Blender local/world):")
    for obj in bpy.data.objects:
        p_name = obj.parent.name if obj.parent else "NONE"
        w = obj.matrix_world.translation
        print(f"  - {obj.name:14s} (parent={p_name:11s}, type={obj.type:5s}) world=({w.x:+.3f}, {w.y:+.3f}, {w.z:+.3f})")
    print("==================================")


if __name__ == "__main__":
    main()
