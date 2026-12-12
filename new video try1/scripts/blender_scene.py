#!/usr/bin/env python3
"""
Multi-Zone Outline-FREE PBR 3D World Builder & Animator for Munnar Kundala Valley Railway Short.
Auto-loaded by scripts/blender_render.py.

Coordinate contract (Three.js/plan [x, y_up, z_to_cam] -> Blender [x, -z, y_up]):
  Zone k (k = 0..13) at Three.js z = -150 * k sits at Blender bl_y = +150 * k.
  Only the active zone for the current frame is visible (hide_render culling) for fast EEVEE renders.
"""
import math
import random
import bpy
import bmesh
from mathutils import Euler, Matrix, Vector


def srgb_hex(hex_str: str) -> tuple[float, float, float, float]:
    h = hex_str.lstrip("#")
    vals = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255.0
        lin = c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
        vals.append(lin)
    return (vals[0], vals[1], vals[2], 1.0)


def make_mat(name: str, hex_col: str, roughness=0.68, metallic=0.0, bump_scale=0.0, bump_strength=0.22):
    m = bpy.data.materials.new(name=name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = srgb_hex(hex_col)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if bump_scale > 0.0:
        tex = nt.nodes.new("ShaderNodeTexNoise")
        tex.inputs["Scale"].default_value = bump_scale
        tex.inputs["Detail"].default_value = 4.0
        bump = nt.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = bump_strength
        nt.links.new(tex.outputs["Fac"], bump.inputs["Height"])
        nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return m


def make_emit_mat(name: str, hex_col: str, strength=4.5):
    m = bpy.data.materials.new(name=name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    col = srgb_hex(hex_col)
    bsdf.inputs["Base Color"].default_value = col
    bsdf.inputs["Emission Color"].default_value = col
    bsdf.inputs["Emission Strength"].default_value = strength
    return m


def link_obj(col, obj, zone_list):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)
    zone_list.append(obj)
    return obj


def add_bevel_box(col, zone_list, name: str, center, size, mat, bevel=0.025, rot=(0.0, 0.0, 0.0)):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=center)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    obj.rotation_euler = rot
    obj.data.materials.append(mat)
    if bevel > 0.0:
        bev = obj.modifiers.new("Bevel", "BEVEL")
        bev.width = bevel
        bev.segments = 2
    return link_obj(col, obj, zone_list)


def add_cyl(col, zone_list, name: str, center, radius, depth, mat, rot=(0.0, 0.0, 0.0), verts=20):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=center)
    obj = bpy.context.active_object
    obj.name = name
    obj.rotation_euler = rot
    obj.data.materials.append(mat)
    bpy.ops.object.shade_smooth()
    return link_obj(col, obj, zone_list)


def add_sphere(col, zone_list, name: str, center, radius, scale, mat, segs=16):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=10, radius=radius, location=center)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    obj.data.materials.append(mat)
    bpy.ops.object.shade_smooth()
    return link_obj(col, obj, zone_list)


def add_bmesh_prism(col, zone_list, name: str, profile_xz, x0, x1, mat, location=(0.0, 0.0, 0.0)):
    """Extrude a 2D (y_off, z_off) profile along X from x0 to x1 via bmesh."""
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    v_start = [bm.verts.new((x0, y, z)) for (y, z) in profile_xz]
    v_end = [bm.verts.new((x1, y, z)) for (y, z) in profile_xz]
    bm.faces.new(v_start[::-1])
    bm.faces.new(v_end)
    n = len(profile_xz)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new([v_start[i], v_start[j], v_end[j], v_end[i]])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = location
    obj.data.materials.append(mat)
    return link_obj(col, obj, zone_list)


def build_ibeam_rail(col, zone_list, name: str, x0: float, x1: float, y_center: float, z_base: float, mat, scale=1.0):
    """True beveled I-beam steel rail profile extruded along X."""
    prof = [
        (-0.045 * scale, 0.0),
        (0.045 * scale, 0.0),
        (0.045 * scale, 0.016 * scale),
        (0.013 * scale, 0.024 * scale),
        (0.013 * scale, 0.088 * scale),
        (0.030 * scale, 0.098 * scale),
        (0.028 * scale, 0.122 * scale),
        (-0.028 * scale, 0.122 * scale),
        (-0.030 * scale, 0.098 * scale),
        (-0.013 * scale, 0.088 * scale),
        (-0.013 * scale, 0.024 * scale),
        (-0.045 * scale, 0.016 * scale),
    ]
    return add_bmesh_prism(col, zone_list, name, prof, x0, x1, mat, location=(0.0, y_center, z_base))


def build_ballast_and_track(
    col, zone_list, prefix: str, x0: float, x1: float, y_center: float, z_ground: float,
    mats: dict, gauge=0.62, single_rail=False, sleeper_step=0.62, broken_prob=0.0, seed=7
):
    """Lay trapezoidal crushed-stone ballast + timber sleepers + I-beam steel rail(s)."""
    rng = random.Random(seed)
    bw_bot = 0.55 if single_rail else gauge * 0.95
    bw_top = 0.34 if single_rail else gauge * 0.68
    bh = 0.08
    ballast_prof = [
        (-bw_bot, 0.0),
        (bw_bot, 0.0),
        (bw_top, bh),
        (-bw_top, bh),
    ]
    add_bmesh_prism(col, zone_list, f"{prefix}_Ballast", ballast_prof, x0, x1, mats["ballast"], location=(0.0, y_center, z_ground))

    sleeper_len = 0.65 if single_rail else gauge + 0.44
    x = x0 + 0.3
    idx = 0
    while x < x1 - 0.2:
        if broken_prob > 0.0 and rng.random() < broken_prob:
            x += sleeper_step
            idx += 1
            continue
        yaw = rng.uniform(-0.08, 0.08) if broken_prob > 0 else 0.0
        add_bevel_box(
            col, zone_list, f"{prefix}_Slp_{idx}",
            (x, y_center, z_ground + bh + 0.022),
            (0.14, sleeper_len, 0.055),
            mats["wood_dark"], bevel=0.008, rot=(0.0, 0.0, yaw),
        )
        x += sleeper_step
        idx += 1

    z_rail = z_ground + bh + 0.048
    if single_rail:
        build_ibeam_rail(col, zone_list, f"{prefix}_MonoRail", x0, x1, y_center, z_rail, mats["rail"], scale=1.15)
    else:
        for side, sname in ((-0.5, "L"), (0.5, "R")):
            build_ibeam_rail(col, zone_list, f"{prefix}_Rail_{sname}", x0, x1, y_center + side * gauge, z_rail, mats["rail"])


def build_spoked_wheel(
    col, zone_list, name: str, pivot_loc, radius: float, width: float,
    tire_thick: float, n_spokes: int, mat_tire, mat_rim, mat_hub,
    flange=False, crank_r=0.0, parent=None
):
    """
    Construct an annular open-spoked wheel parented to an unrotated XZ Empty pivot.
    Rotating pivot.rotation_euler.y spins spokes vertically along X!
    """
    bpy.ops.object.empty_add(type="PLAIN_AXES", location=pivot_loc)
    pivot = bpy.context.active_object
    pivot.name = f"{name}_Pivot"
    pivot.rotation_euler = (0.0, 0.0, 0.0)
    link_obj(col, pivot, zone_list)
    if parent is not None:
        pivot.parent = parent
        pivot.matrix_parent_inverse = parent.matrix_world.inverted()

    bm = bmesh.new()
    segs = max(24, n_spokes * 4)
    r_out = radius
    r_in = max(0.06, radius - tire_thick)
    hy = width * 0.5

    # Annular steel tire + inner rim ring in XZ plane
    def add_annulus(r0, r1, y0, y1, mat_idx):
        rings = []
        for ry, yy in ((r1, y0), (r1, y1), (r0, y1), (r0, y0)):
            ring = [bm.verts.new((ry * math.cos(2 * math.pi * i / segs), yy, ry * math.sin(2 * math.pi * i / segs))) for i in range(segs)]
            rings.append(ring)
        for i in range(segs):
            j = (i + 1) % segs
            for k in range(4):
                nk = (k + 1) % 4
                f = bm.faces.new([rings[k][i], rings[k][j], rings[nk][j], rings[nk][i]])
                f.material_index = mat_idx

    add_annulus(r_in, r_out, -hy, hy, 0)
    if flange:
        add_annulus(r_out - 0.015, r_out + 0.025, hy * 0.55, hy * 1.15, 0)

    # Radial open spokes
    spoke_w = max(0.018, radius * 0.065)
    spoke_d = width * 0.58
    r_hub = max(0.05, radius * 0.22)
    for s in range(n_spokes):
        ang = 2.0 * math.pi * s / n_spokes
        mid_r = (r_hub + r_in) * 0.5
        len_r = max(0.04, r_in - r_hub + 0.02)
        ret = bmesh.ops.create_cube(bm, size=1.0)
        verts = ret["verts"]
        for v in verts:
            lx = v.co.x * len_r + mid_r
            ly = v.co.y * spoke_d
            lz = v.co.z * spoke_w
            v.co.x = lx * math.cos(ang) - lz * math.sin(ang)
            v.co.y = ly
            v.co.z = lx * math.sin(ang) + lz * math.cos(ang)
        for v in verts:
            for f in v.link_faces:
                f.material_index = 1

    # Central hub cylinder along Y
    bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=16,
        radius1=r_hub, radius2=r_hub, depth=width * 1.32,
        matrix=Matrix.Rotation(math.radians(90.0), 4, "X"),
    )
    # Counterweight & crankpin if driving wheel
    if crank_r > 0.0:
        bmesh.ops.create_cone(
            bm, cap_ends=True, cap_tris=False, segments=12,
            radius1=0.032, radius2=0.032, depth=width * 0.65,
            matrix=Matrix.Translation((crank_r, -hy - width * 0.25, 0.0)) @ Matrix.Rotation(math.radians(90.0), 4, "X"),
        )

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mat_tire)
    mesh.materials.append(mat_rim)
    mesh.materials.append(mat_hub)

    w_obj = bpy.data.objects.new(name, mesh)
    w_obj.location = pivot_loc
    link_obj(col, w_obj, zone_list)
    w_obj.parent = pivot
    w_obj.matrix_parent_inverse = pivot.matrix_world.inverted()
    return pivot


def add_rotary_phone(col, zone_list, loc, yaw_deg: float, mats: dict):
    """Multi-part bmesh vintage desk rotary telephone: bevel base, angled dial, brass cradle, sculpted handset."""
    px, py, pz = loc
    bpy.ops.object.empty_add(type="PLAIN_AXES", location=(px, py, pz))
    root = bpy.context.active_object
    root.name = "RotaryPhone_Root"
    root.rotation_euler = (0.0, 0.0, math.radians(yaw_deg))
    link_obj(col, root, zone_list)

    def attach(obj):
        obj.parent = root
        obj.matrix_parent_inverse = root.matrix_world.inverted()
        return obj

    body = add_bevel_box(col, zone_list, "Phone_Body", (px, py, pz + 0.055), (0.20, 0.18, 0.11), mats["bakelite"], bevel=0.018)
    attach(body)
    top_cap = add_bevel_box(col, zone_list, "Phone_Top", (px, py + 0.02, pz + 0.12), (0.14, 0.11, 0.05), mats["bakelite"], bevel=0.012)
    attach(top_cap)
    dial_ring = add_cyl(col, zone_list, "Phone_DialRing", (px, py - 0.075, pz + 0.088), 0.052, 0.018, mats["brass"], rot=(math.radians(58.0), 0.0, 0.0))
    attach(dial_ring)
    dial_face = add_cyl(col, zone_list, "Phone_DialFace", (px, py - 0.082, pz + 0.094), 0.042, 0.008, mats["cream"], rot=(math.radians(58.0), 0.0, 0.0))
    attach(dial_face)
    for sx in (-0.045, 0.045):
        fork = add_cyl(col, zone_list, f"Phone_Fork_{sx:.2f}", (px + sx, py + 0.02, pz + 0.155), 0.009, 0.045, mats["brass"])
        attach(fork)
    handset_bar = add_cyl(col, zone_list, "Phone_HandsetBar", (px, py + 0.02, pz + 0.185), 0.016, 0.22, mats["bakelite"], rot=(0.0, math.radians(90.0), 0.0))
    attach(handset_bar)
    for sx in (-0.105, 0.105):
        cup = add_cyl(col, zone_list, f"Phone_Cup_{sx:.2f}", (px + sx, py + 0.02, pz + 0.168), 0.032, 0.035, mats["bakelite"])
        attach(cup)


def add_tea_hill_backdrop(col, zone_list, bl_y: float, mats: dict, seed=10, sunset=False):
    """Build layered Munnar terraced tea hill slopes + lush rounded tea bushes behind a zone."""
    rng = random.Random(seed)
    add_bevel_box(col, zone_list, f"Ground_{seed}", (0.0, bl_y + 4.0, -0.15), (42.0, 48.0, 0.30), mats["earth"], bevel=0.0)
    # 3 terraced tea ridges rising behind bl_y
    for tier, (dy, tz, sx, sy, sz, mat_k) in enumerate([
        (5.5, 0.6, 26.0, 5.5, 1.8, "tea_green"),
        (11.0, 1.8, 34.0, 7.0, 3.6, "tea_dark"),
        (19.5, 3.8, 48.0, 9.5, 6.8, "hill_mist" if not sunset else "tea_dark"),
    ]):
        add_sphere(col, zone_list, f"Hill_{seed}_{tier}", (rng.uniform(-1.5, 1.5), bl_y + dy, tz - sz * 0.4), 1.0, (sx * 0.5, sy * 0.5, sz * 0.5), mats[mat_k], segs=22)

    # Tea bush clusters framing left & right (kept out of center camera cone)
    for b_i in range(28):
        bx = rng.choice([-1, 1]) * rng.uniform(1.8, 7.5)
        by = bl_y + rng.uniform(0.5, 7.5)
        bz = max(0.0, (by - bl_y - 2.2) * 0.22)
        br = rng.uniform(0.35, 0.65)
        add_sphere(col, zone_list, f"TeaBush_{seed}_{b_i}", (bx, by, bz + br * 0.5), br, (1.2, 1.0, 0.85), mats["tea_green" if b_i % 2 == 0 else "tea_bright"], segs=12)


def add_tea_crate(col, zone_list, name: str, loc, size, mats: dict, rot_z=0.0):
    x, y, z = loc
    sx, sy, sz = size
    box = add_bevel_box(col, zone_list, name, (x, y, z + sz * 0.5), (sx, sy, sz), mats["wood_light"], bevel=0.012, rot=(0.0, 0.0, rot_z))
    trim = add_bevel_box(col, zone_list, f"{name}_Trim", (x, y, z + sz * 0.5), (sx * 1.03, sy * 0.25, sz * 1.03), mats["wood_dark"], bevel=0.006, rot=(0.0, 0.0, rot_z))
    trim.parent = box
    trim.matrix_parent_inverse = box.matrix_world.inverted()
    return box


def build_ox(col, zone_list, name: str, loc, mats: dict, parent=None):
    """Multi-part sculpted bullock/ox facing +X."""
    ox, oy, oz = loc
    bpy.ops.object.empty_add(type="PLAIN_AXES", location=(ox, oy, oz))
    root = bpy.context.active_object
    root.name = name
    link_obj(col, root, zone_list)
    if parent:
        root.parent = parent
        root.matrix_parent_inverse = parent.matrix_world.inverted()

    def att(o):
        o.parent = root
        o.matrix_parent_inverse = root.matrix_world.inverted()
        return o

    att(add_sphere(col, zone_list, f"{name}_Body", (ox, oy, oz + 0.72), 0.34, (1.55, 0.72, 0.85), mats["ox_coat"], segs=14))
    att(add_sphere(col, zone_list, f"{name}_Hump", (ox + 0.28, oy, oz + 0.98), 0.18, (0.9, 0.75, 1.0), mats["ox_coat"], segs=12))
    att(add_sphere(col, zone_list, f"{name}_Head", (ox + 0.58, oy, oz + 0.84), 0.17, (1.15, 0.78, 0.82), mats["ox_coat"], segs=12))
    for s in (-1, 1):
        att(add_cyl(col, zone_list, f"{name}_Horn_{s}", (ox + 0.58, oy + s * 0.14, oz + 1.02), 0.025, 0.22, mats["cream"], rot=(s * 0.45, 0.3, 0.0), verts=10))
    legs = []
    for lx, ly, tag in ((0.28, -0.14, "FL"), (0.28, 0.14, "FR"), (-0.30, -0.14, "BL"), (-0.30, 0.14, "BR")):
        leg = att(add_cyl(col, zone_list, f"{name}_Leg_{tag}", (ox + lx, oy + ly, oz + 0.32), 0.055, 0.62, mats["ox_dark"], verts=10))
        legs.append((leg, ox + lx, oy + ly, oz + 0.32))
    return root, legs


def build_scene(plan: dict, cards_dir: str, cam, target, rig: dict):
    scene = bpy.context.scene
    col = bpy.data.collections.new("MunnarWorld")
    scene.collection.children.link(col)

    mats = {
        "earth": make_mat("EarthSoil", "#7a5236", roughness=0.92, bump_scale=24.0),
        "terracotta": make_mat("Terracotta", "#b05838", roughness=0.88, bump_scale=18.0),
        "tea_green": make_mat("TeaGreen", "#2e7a3c", roughness=0.72, bump_scale=16.0),
        "tea_bright": make_mat("TeaBright", "#469e4a", roughness=0.68, bump_scale=14.0),
        "tea_dark": make_mat("TeaDark", "#1d4f2c", roughness=0.78, bump_scale=12.0),
        "hill_mist": make_mat("HillMist", "#3c6e68", roughness=0.85),
        "ballast": make_mat("BallastStone", "#5f5c58", roughness=0.90, bump_scale=30.0),
        "rail": make_mat("SteelRail", "#525864", roughness=0.35, metallic=0.85),
        "rust": make_mat("RustIron", "#7c3f28", roughness=0.82, metallic=0.45, bump_scale=22.0),
        "brass": make_mat("BrassMetal", "#d4a442", roughness=0.28, metallic=0.92),
        "wood_dark": make_mat("WoodDark", "#4a2e1d", roughness=0.78, bump_scale=14.0),
        "wood_light": make_mat("WoodLight", "#a87446", roughness=0.72, bump_scale=12.0),
        "plaster": make_mat("CreamPlaster", "#e6d8be", roughness=0.80, bump_scale=6.0),
        "roof_tile": make_mat("RedTileRoof", "#b54832", roughness=0.74, bump_scale=16.0),
        "blueprint": make_mat("BlueprintPaper", "#1e4d88", roughness=0.62),
        "bakelite": make_mat("BakeliteBlack", "#1c1a22", roughness=0.25),
        "cream": make_mat("CreamDial", "#f5eedc", roughness=0.45),
        "loco_black": make_mat("LocoIron", "#20242c", roughness=0.42, metallic=0.65),
        "loco_green": make_mat("LocoGreen", "#225238", roughness=0.38, metallic=0.35),
        "loco_red": make_mat("LocoRed", "#b83028", roughness=0.42, metallic=0.2),
        "firebox": make_emit_mat("FireboxGlow", "#ff6818", strength=8.5),
        "warm_lamp": make_emit_mat("WarmLamp", "#ffcf78", strength=6.0),
        "steam": make_mat("SteamPuff", "#f4f6fa", roughness=0.95),
        "ox_coat": make_mat("OxCoat", "#9c623c", roughness=0.80, bump_scale=12.0),
        "ox_dark": make_mat("OxHoof", "#4d3020", roughness=0.84),
        "flood_water": make_mat("FloodWater", "#2b525c", roughness=0.18, metallic=0.1, bump_scale=10.0),
        "river_clear": make_mat("RiverClear", "#388894", roughness=0.15, metallic=0.1, bump_scale=8.0),
        "aluminium": make_mat("AluminiumTruss", "#b8c2cc", roughness=0.32, metallic=0.88),
        "stone_ruin": make_mat("StoneRuin", "#6b665e", roughness=0.88, bump_scale=20.0),
        "asphalt": make_mat("AsphaltDeck", "#383e48", roughness=0.75, bump_scale=18.0),
    }

    zone_objs: dict[int, list] = {k: [] for k in range(14)}
    state: dict = {"zone_objs": zone_objs, "last_zone": -1}

    # =====================================================================
    # ZONE 0 (bl_y = 0): Munnar Terraced Tea Hills + Buried 1902? Rail
    # =====================================================================
    z0 = zone_objs[0]
    add_tea_hill_backdrop(col, z0, 0.0, mats, seed=100)
    # Dirt trail & half-buried rusted rail + sleeper emerging from terracotta earth
    add_bevel_box(col, z0, "Z0_Path", (0.0, 0.5, 0.005), (4.5, 2.2, 0.02), mats["terracotta"], bevel=0.0)
    add_bevel_box(col, z0, "Z0_BuriedSlp", (0.85, 1.55, 0.02), (0.16, 0.72, 0.06), mats["wood_dark"], bevel=0.01, rot=(0.05, 0.08, 0.25))
    build_ibeam_rail(col, z0, "Z0_BuriedRail", 0.35, 1.35, 1.55, 0.01, mats["rust"], scale=1.05)

    # =====================================================================
    # ZONE 1 (bl_y = 150): Buried Kerala Railway Cutaway
    # =====================================================================
    z1 = zone_objs[1]
    by = 150.0
    add_tea_hill_backdrop(col, z1, by, mats, seed=101)
    # Soil strata cutaway trench
    add_bevel_box(col, z1, "Z1_StrataLower", (0.0, by + 0.5, -0.05), (4.2, 2.6, 0.12), mats["terracotta"], bevel=0.02)
    add_bevel_box(col, z1, "Z1_UnearthedSlp", (0.15, by + 0.35, 0.04), (0.24, 1.15, 0.10), mats["wood_dark"], bevel=0.015, rot=(0.0, 0.0, 0.12))
    build_ibeam_rail(col, z1, "Z1_RelicRail", -0.65, 0.75, by + 0.35, 0.08, mats["rust"], scale=1.2)
    add_cyl(col, z1, "Z1_BrassSpike", (0.22, by + 0.22, 0.13), 0.028, 0.14, mats["brass"], rot=(0.0, 0.15, 0.0))

    # =====================================================================
    # ZONE 2 (bl_y = 300): 1902 British Survey Office Interior
    # =====================================================================
    z2 = zone_objs[2]
    by = 300.0
    add_bevel_box(col, z2, "Z2_Floor", (0.0, by + 1.0, -0.04), (10.0, 9.0, 0.08), mats["wood_dark"], bevel=0.0)
    add_bevel_box(col, z2, "Z2_BackWall", (0.0, by + 2.8, 2.0), (10.0, 0.25, 4.2), mats["plaster"], bevel=0.0)
    add_bevel_box(col, z2, "Z2_Wainscot", (0.0, by + 2.66, 0.55), (10.0, 0.06, 1.1), mats["wood_dark"], bevel=0.01)
    for wx in (-3.6, 3.6):
        add_bevel_box(col, z2, f"Z2_SideWall_{wx:.1f}", (wx, by, 2.0), (0.25, 8.5, 4.2), mats["plaster"], bevel=0.0)
    # Colonial back window + glowing daylight pane
    add_bevel_box(col, z2, "Z2_WinFrame", (0.0, by + 2.65, 2.05), (1.8, 0.12, 1.35), mats["wood_dark"], bevel=0.015)
    add_bevel_box(col, z2, "Z2_WinGlow", (0.0, by + 2.62, 2.05), (1.55, 0.04, 1.1), mats["warm_lamp"], bevel=0.0)
    # Survey Drafting Table (matches plan AABB [-0.55..0.55, 0..0.85, -300.35..-299.75])
    add_bevel_box(col, z2, "Z2_DeskTop", (0.0, by + 0.05, 0.81), (1.06, 0.58, 0.07), mats["wood_light"], bevel=0.015)
    for lx in (-0.45, 0.45):
        for ly in (-0.22, 0.22):
            add_bevel_box(col, z2, f"Z2_Leg_{lx}_{ly}", (lx, by + 0.05 + ly, 0.39), (0.07, 0.07, 0.78), mats["wood_dark"], bevel=0.008)
    # Blueprint sheet on desk + rolled tubes + rotary phone + KDH tea crates
    add_bevel_box(col, z2, "Z2_Blueprint", (0.08, by + 0.05, 0.852), (0.62, 0.40, 0.012), mats["blueprint"], bevel=0.002)
    add_rotary_phone(col, z2, (-0.36, by + 0.05, 0.845), -18.0, mats)
    add_tea_crate(col, z2, "Z2_Crate1", (1.95, by + 0.85, 0.0), (0.55, 0.55, 0.50), mats, rot_z=0.15)
    add_tea_crate(col, z2, "Z2_Crate2", (2.02, by + 0.82, 0.50), (0.45, 0.45, 0.42), mats, rot_z=-0.22)

    # Interior tungsten point lamp for warm rich shadows
    bpy.ops.object.light_add(type="POINT", location=(0.0, by - 0.8, 2.7))
    z2_lamp = bpy.context.active_object
    z2_lamp.name = "Z2_TungstenKey"
    z2_lamp.data.energy = 140.0
    z2_lamp.data.color = srgb_hex("#ffd494")[:3]
    z2_lamp.data.shadow_soft_size = 0.8
    link_obj(col, z2_lamp, z2)

    # =====================================================================
    # ZONE 3 (bl_y = 450): 35 KM Mountain Survey Ridge
    # =====================================================================
    z3 = zone_objs[3]
    by = 450.0
    add_tea_hill_backdrop(col, z3, by, mats, seed=103)
    build_ballast_and_track(col, z3, "Z3", -6.0, 6.0, by + 1.35, 0.0, mats, gauge=0.62, sleeper_step=0.58)
    add_tea_crate(col, z3, "Z3_Crate", (-2.1, by + 0.85, 0.0), (0.55, 0.55, 0.48), mats, rot_z=0.1)

    # =====================================================================
    # ZONE 4 (bl_y = 600): 1902 Bullock-Drawn Ewing Monorail
    # =====================================================================
    z4 = zone_objs[4]
    by = 600.0
    add_tea_hill_backdrop(col, z4, by, mats, seed=104)
    add_bevel_box(col, z4, "Z4_DirtRoad", (0.0, by - 0.2, 0.005), (16.0, 2.4, 0.02), mats["terracotta"], bevel=0.0)
    build_ballast_and_track(col, z4, "Z4", -7.0, 8.0, by + 0.45, 0.0, mats, single_rail=True, sleeper_step=0.65)

    # Moving Monorail Train Group (cart + bullocks) driven in update_frame
    bpy.ops.object.empty_add(type="PLAIN_AXES", location=(0.0, by + 0.2, 0.0))
    z4_mover = bpy.context.active_object
    z4_mover.name = "Z4_MonorailMover"
    link_obj(col, z4_mover, z4)

    def att4(o):
        o.parent = z4_mover
        o.matrix_parent_inverse = z4_mover.matrix_world.inverted()
        return o

    # Timber Monorail Cart straddling the rail at by+0.45 and dirt balance wheel at by-0.25
    att4(add_bevel_box(col, z4, "Z4_CartBed", (-0.55, by + 0.15, 0.62), (1.55, 1.05, 0.12), mats["wood_light"], bevel=0.018))
    att4(add_bevel_box(col, z4, "Z4_CartSideF", (-0.55, by - 0.34, 0.88), (1.55, 0.07, 0.42), mats["wood_dark"], bevel=0.01))
    att4(add_bevel_box(col, z4, "Z4_CartSideB", (-0.55, by + 0.64, 0.88), (1.55, 0.07, 0.42), mats["wood_dark"], bevel=0.01))
    att4(add_tea_crate(col, z4, "Z4_Cargo1", (-0.85, by + 0.15, 0.68), (0.48, 0.48, 0.44), mats, rot_z=0.08))
    att4(add_tea_crate(col, z4, "Z4_Cargo2", (-0.25, by + 0.18, 0.68), (0.48, 0.48, 0.44), mats, rot_z=-0.06))
    # Hitch beam & yoke + pair of bullocks
    att4(add_cyl(col, z4, "Z4_Hitch", (0.58, by + 0.05, 0.65), 0.032, 1.1, mats["wood_dark"], rot=(0.0, math.radians(82.0), 0.0)))
    att4(add_bevel_box(col, z4, "Z4_Yoke", (1.28, by + 0.05, 0.94), (0.08, 0.82, 0.07), mats["wood_light"], bevel=0.01))
    z4_ox_legs = []
    _, legs_a = build_ox(col, z4, "Z4_OxA", (1.05, by - 0.25, 0.0), mats, parent=z4_mover)
    _, legs_b = build_ox(col, z4, "Z4_OxB", (1.05, by + 0.35, 0.0), mats, parent=z4_mover)
    z4_ox_legs.extend(legs_a + legs_b)
    z4_w_rail = build_spoked_wheel(col, z4, "Z4_RailWheel", (-0.55, by + 0.45, 0.45), 0.20, 0.09, 0.04, 8, mats["rail"], mats["loco_black"], mats["brass"], flange=True, parent=z4_mover)
    z4_w_bal = build_spoked_wheel(col, z4, "Z4_BalWheel", (-0.55, by - 0.32, 0.62), 0.62, 0.11, 0.055, 12, mats["rail"], mats["wood_light"], mats["brass"], parent=z4_mover)
    state["z4"] = {"mover": z4_mover, "w_rail": z4_w_rail, "w_bal": z4_w_bal, "legs": z4_ox_legs, "by": by}

    # =====================================================================
    # ZONE 5 (bl_y = 750): Ewing System Balance Physics Close-up
    # =====================================================================
    z5 = zone_objs[5]
    by = 750.0
    add_tea_hill_backdrop(col, z5, by, mats, seed=105)
    add_bevel_box(col, z5, "Z5_DirtPath", (0.0, by - 0.55, 0.005), (16.0, 1.8, 0.02), mats["terracotta"], bevel=0.0)
    build_ballast_and_track(col, z5, "Z5", -7.0, 7.0, by + 0.38, 0.0, mats, single_rail=True, sleeper_step=0.60)

    bpy.ops.object.empty_add(type="PLAIN_AXES", location=(0.0, by, 0.0))
    z5_mover = bpy.context.active_object
    z5_mover.name = "Z5_EwingRig"
    link_obj(col, z5_mover, z5)

    def att5(o):
        o.parent = z5_mover
        o.matrix_parent_inverse = z5_mover.matrix_world.inverted()
        return o

    # Outrigger timber axle & chassis frame clearly displaying both wheels!
    att5(add_bevel_box(col, z5, "Z5_CrossAxle", (0.0, by - 0.08, 0.72), (0.14, 1.15, 0.12), mats["wood_dark"], bevel=0.015))
    att5(add_bevel_box(col, z5, "Z5_Deck", (0.0, by + 0.12, 0.84), (1.75, 0.78, 0.10), mats["wood_light"], bevel=0.016))
    att5(add_tea_crate(col, z5, "Z5_Crate", (-0.35, by + 0.14, 0.89), (0.48, 0.48, 0.42), mats))
    # Small flanged steel wheel on single I-beam rail (r=0.22m, rail top at 0.25m -> pivot z = 0.47m)
    z5_w_small = build_spoked_wheel(col, z5, "Z5_SmallRailWheel", (0.0, by + 0.38, 0.47), 0.22, 0.09, 0.042, 8, mats["rail"], mats["loco_red"], mats["brass"], flange=True, parent=z5_mover)
    # Giant 1.4m open-spoked balance wheel on dirt road (r=0.70m -> pivot z = 0.70m)
    z5_w_big = build_spoked_wheel(col, z5, "Z5_GiantBalWheel", (0.0, by - 0.56, 0.70), 0.70, 0.12, 0.06, 14, mats["rail"], mats["wood_light"], mats["brass"], parent=z5_mover)
    state["z5"] = {"mover": z5_mover, "w_small": z5_w_small, "w_big": z5_w_big, "by": by}

    # =====================================================================
    # ZONE 6 (bl_y = 900): Townsfolk Laughing by Roadside
    # =====================================================================
    z6 = zone_objs[6]
    by = 900.0
    add_tea_hill_backdrop(col, z6, by, mats, seed=106)
    add_bevel_box(col, z6, "Z6_Road", (0.0, by - 0.2, 0.005), (14.0, 3.2, 0.02), mats["terracotta"], bevel=0.0)
    add_bevel_box(col, z6, "Z6_StoneWall", (0.0, by + 1.35, 0.42), (6.5, 0.35, 0.84), mats["stone_ruin"], bevel=0.03)
    build_ballast_and_track(col, z6, "Z6", -7.0, 7.0, by + 2.25, 0.0, mats, single_rail=True, sleeper_step=0.65)
    bpy.ops.object.empty_add(type="PLAIN_AXES", location=(0.0, by + 2.25, 0.0))
    z6_mover = bpy.context.active_object
    z6_mover.name = "Z6_PassingCart"
    link_obj(col, z6_mover, z6)
    cart_b = add_bevel_box(col, z6, "Z6_Cart", (0.0, by + 2.25, 0.65), (1.4, 0.85, 0.45), mats["wood_light"], bevel=0.015)
    cart_b.parent = z6_mover
    cart_b.matrix_parent_inverse = z6_mover.matrix_world.inverted()
    z6_w = build_spoked_wheel(col, z6, "Z6_Wheel", (0.0, by + 1.82, 0.60), 0.58, 0.10, 0.05, 10, mats["rail"], mats["wood_light"], mats["brass"], parent=z6_mover)
    state["z6"] = {"mover": z6_mover, "wheel": z6_w}

    # =====================================================================
    # ZONE 7 (bl_y = 1050): 1908 Steam Narrow-Gauge Locomotive + Station
    # =====================================================================
    z7 = zone_objs[7]
    by = 1050.0
    add_tea_hill_backdrop(col, z7, by, mats, seed=107, sunset=True)
    # Station platform (z=0..0.10) in front of track
    add_bevel_box(col, z7, "Z7_Platform", (0.0, by - 1.25, 0.05), (9.0, 1.35, 0.10), mats["stone_ruin"], bevel=0.015)
    build_ballast_and_track(col, z7, "Z7", -12.0, 14.0, by + 0.45, 0.0, mats, gauge=0.62, sleeper_step=0.55)

    # Multi-part Steam Locomotive + Tender + KDH Tea Boxcar
    bpy.ops.object.empty_add(type="PLAIN_AXES", location=(0.0, by + 0.45, 0.0))
    z7_loco = bpy.context.active_object
    z7_loco.name = "Z7_SteamTrain"
    link_obj(col, z7_loco, z7)

    def att7(o):
        o.parent = z7_loco
        o.matrix_parent_inverse = z7_loco.matrix_world.inverted()
        return o

    # Main chassis frame (z_rail_top ~ 0.25m)
    att7(add_bevel_box(col, z7, "Z7_Chassis", (-0.15, by + 0.45, 0.62), (2.75, 0.88, 0.16), mats["loco_red"], bevel=0.015))
    # Slatted cowcatcher at +X front
    for slat in range(-2, 3):
        att7(add_bevel_box(col, z7, f"Z7_Cow_{slat}", (1.35, by + 0.45 + slat * 0.14, 0.42), (0.36, 0.04, 0.05), mats["loco_black"], bevel=0.005, rot=(0.0, 0.45, 0.0)))
    # Boiler + Smokebox + Brass Dome + Smokestack
    att7(add_cyl(col, z7, "Z7_Boiler", (0.25, by + 0.45, 1.18), 0.42, 1.55, mats["loco_green"], rot=(0.0, math.radians(90.0), 0.0), verts=24))
    att7(add_cyl(col, z7, "Z7_Smokebox", (1.08, by + 0.45, 1.18), 0.43, 0.35, mats["loco_black"], rot=(0.0, math.radians(90.0), 0.0), verts=24))
    att7(add_cyl(col, z7, "Z7_Funnel", (1.06, by + 0.45, 1.78), 0.13, 0.56, mats["loco_black"], verts=16))
    att7(add_cyl(col, z7, "Z7_FunnelLip", (1.06, by + 0.45, 2.04), 0.17, 0.08, mats["brass"], verts=16))
    att7(add_sphere(col, z7, "Z7_SteamDome", (0.32, by + 0.45, 1.62), 0.19, (1.0, 1.0, 1.25), mats["brass"], segs=16))
    att7(add_cyl(col, z7, "Z7_Headlamp", (1.28, by + 0.45, 1.48), 0.11, 0.14, mats["warm_lamp"], rot=(0.0, math.radians(90.0), 0.0)))
    # Cab + Roof + Glowing Firebox
    att7(add_bevel_box(col, z7, "Z7_Cab", (-0.98, by + 0.45, 1.32), (0.95, 0.96, 1.15), mats["loco_green"], bevel=0.02))
    att7(add_bevel_box(col, z7, "Z7_CabRoof", (-0.98, by + 0.45, 1.94), (1.12, 1.08, 0.09), mats["loco_black"], bevel=0.015))
    att7(add_bevel_box(col, z7, "Z7_FireboxGlow", (-0.65, by + 0.12, 1.05), (0.28, 0.32, 0.32), mats["firebox"], bevel=0.0))
    # Steam Cylinder on side
    att7(add_cyl(col, z7, "Z7_Cylinder", (0.88, by + 0.02, 0.58), 0.13, 0.42, mats["loco_black"], rot=(0.0, math.radians(90.0), 0.0)))
    # Coal Tender + Tea Wagon behind (-X)
    att7(add_bevel_box(col, z7, "Z7_Tender", (-2.25, by + 0.45, 0.98), (1.15, 0.88, 0.72), mats["loco_black"], bevel=0.02))
    att7(add_bevel_box(col, z7, "Z7_TeaWagon", (-3.75, by + 0.45, 1.15), (1.45, 0.94, 1.05), mats["wood_light"], bevel=0.02))
    att7(add_bevel_box(col, z7, "Z7_WagonRoof", (-3.75, by + 0.45, 1.71), (1.55, 1.02, 0.08), mats["loco_black"], bevel=0.015))

    # Open-Spoked Driving Wheels on unrotated XZ Empty pivots synced to coupling rod!
    drv_r = 0.33
    crank_r = 0.18
    wheel_z = 0.25 + drv_r
    drv_x0, drv_x1 = -0.35, 0.42
    z7_pivots = [
        build_spoked_wheel(col, z7, "Z7_DrvRear", (drv_x0, by + 0.14, wheel_z), drv_r, 0.08, 0.045, 10, mats["rail"], mats["loco_red"], mats["brass"], flange=True, crank_r=crank_r, parent=z7_loco),
        build_spoked_wheel(col, z7, "Z7_DrvFront", (drv_x1, by + 0.14, wheel_z), drv_r, 0.08, 0.045, 10, mats["rail"], mats["loco_red"], mats["brass"], flange=True, crank_r=crank_r, parent=z7_loco),
        build_spoked_wheel(col, z7, "Z7_Pilot", (1.02, by + 0.14, 0.45), 0.20, 0.07, 0.035, 8, mats["rail"], mats["loco_black"], mats["brass"], flange=True, parent=z7_loco),
        build_spoked_wheel(col, z7, "Z7_TenderW1", (-2.55, by + 0.14, 0.47), 0.22, 0.07, 0.035, 8, mats["rail"], mats["loco_black"], mats["brass"], flange=True, parent=z7_loco),
        build_spoked_wheel(col, z7, "Z7_TenderW2", (-1.95, by + 0.14, 0.47), 0.22, 0.07, 0.035, 8, mats["rail"], mats["loco_black"], mats["brass"], flange=True, parent=z7_loco),
    ]
    # Coupling rod connecting rear & front driving crankpins
    coup_rod = att7(add_bevel_box(col, z7, "Z7_CouplingRod", ((drv_x0 + drv_x1) * 0.5 + crank_r, by + 0.06, wheel_z), (drv_x1 - drv_x0 + 0.12, 0.04, 0.055), mats["brass"], bevel=0.008))
    piston_rod = att7(add_bevel_box(col, z7, "Z7_PistonRod", (0.72, by + 0.04, wheel_z), (0.62, 0.035, 0.04), mats["rail"], bevel=0.006))

    # Steam puffs + rushing trackside tea bushes
    z7_puffs = [att7(add_sphere(col, z7, f"Z7_Steam_{i}", (1.06, by + 0.45, 2.2 + i * 0.35), 0.18 + i * 0.05, (1.1, 0.9, 0.8), mats["steam"], segs=10)) for i in range(5)]
    z7_rush = [add_sphere(col, z7, f"Z7_RushBush_{i}", (-6.0 + i * 2.4, by + 2.6, 0.45), 0.55, (1.2, 1.0, 0.9), mats["tea_bright"], segs=10) for i in range(6)]
    state["z7"] = {
        "loco": z7_loco, "pivots": z7_pivots, "coup_rod": coup_rod, "piston_rod": piston_rod,
        "puffs": z7_puffs, "rush": z7_rush, "by": by,
        "rod_cx": (drv_x0 + drv_x1) * 0.5, "rod_cz": wheel_z, "crank_r": crank_r, "drv_r": drv_r,
    }

    # =====================================================================
    # ZONE 8 (bl_y = 1200): Top Station -> Kottagudi Aerial Ropeway
    # =====================================================================
    z8 = zone_objs[8]
    by = 1200.0
    add_tea_hill_backdrop(col, z8, by, mats, seed=108)
    # Cliff-edge timber & masonry pulley tower
    add_bevel_box(col, z8, "Z8_CliffDeck", (-1.5, by, -0.05), (5.5, 4.5, 0.12), mats["stone_ruin"], bevel=0.02)
    for tx in (-0.35, 0.35):
        for ty in (-0.35, 0.35):
            add_bevel_box(col, z8, f"Z8_TowerLeg_{tx}_{ty}", (tx, by + 0.8 + ty, 1.55), (0.14, 0.14, 3.1), mats["wood_dark"], bevel=0.015)
    add_bevel_box(col, z8, "Z8_TowerBeam", (0.0, by + 0.8, 3.12), (1.15, 0.95, 0.18), mats["wood_light"], bevel=0.02)
    z8_bullwheel = build_spoked_wheel(col, z8, "Z8_Bullwheel", (0.0, by + 0.45, 2.75), 0.58, 0.12, 0.05, 10, mats["rail"], mats["loco_red"], mats["brass"])
    # Tensioned steel cables descending diagonally toward +X / -Z gorge
    add_cyl(col, z8, "Z8_CableTop", (3.2, by + 0.45, 1.85), 0.022, 8.2, mats["rail"], rot=(0.0, math.radians(108.0), 0.0), verts=8)
    add_cyl(col, z8, "Z8_CableLow", (3.2, by + 0.65, 1.72), 0.018, 8.2, mats["rail"], rot=(0.0, math.radians(108.0), 0.0), verts=8)
    # 3 Animated Aerial Ropeway Tea-Crate Buckets (pivots at x=0, z=0 so bk.location places hanger top cleanly on cable)
    z8_buckets = []
    for bi in range(3):
        bpy.ops.object.empty_add(type="PLAIN_AXES", location=(0.0, by + 0.45, 0.0))
        bk = bpy.context.active_object
        bk.name = f"Z8_Bucket_{bi}"
        link_obj(col, bk, z8)
        arm = add_cyl(col, z8, f"Z8_Hanger_{bi}", (0.0, by + 0.45, -0.35), 0.02, 0.70, mats["rail"], verts=8)
        arm.parent = bk
        arm.matrix_parent_inverse = bk.matrix_world.inverted()
        crate = add_tea_crate(col, z8, f"Z8_BucketCrate_{bi}", (0.0, by + 0.45, -0.95), (0.45, 0.45, 0.42), mats)
        crate.parent = bk
        crate.matrix_parent_inverse = bk.matrix_world.inverted()
        z8_buckets.append(bk)
    state["z8"] = {"bullwheel": z8_bullwheel, "buckets": z8_buckets, "by": by}

    # =====================================================================
    # ZONE 9 (bl_y = 1350): 1924 Great Flood & Landslide
    # =====================================================================
    z9 = zone_objs[9]
    by = 1350.0
    add_tea_hill_backdrop(col, z9, by, mats, seed=109)
    # Surging flood river + broken tilted steel truss bridge + twisted rails + boulders
    z9_water = add_bevel_box(col, z9, "Z9_FloodRiver", (0.5, by + 0.8, 0.12), (14.0, 5.5, 0.22), mats["flood_water"], bevel=0.0)
    # Broken tilted truss span
    add_bevel_box(col, z9, "Z9_BrokenDeck", (1.1, by + 0.8, 0.75), (2.8, 1.35, 0.14), mats["rust"], bevel=0.02, rot=(0.18, 0.34, -0.12))
    for st_i in range(4):
        sx = 0.0 + st_i * 0.72
        add_bevel_box(col, z9, f"Z9_TrussPost_{st_i}", (sx, by + 0.25, 1.25 - st_i * 0.22), (0.09, 0.09, 1.1), mats["rust"], bevel=0.01, rot=(0.15, 0.34, 0.0))
    build_ibeam_rail(col, z9, "Z9_TwistedRail", -0.6, 1.9, by + 0.65, 0.88, mats["rust"], scale=1.1)
    # Falling landslide boulders
    z9_boulders = []
    for ri, (rx, ry, rz, rr) in enumerate([(0.3, by + 1.5, 1.8, 0.34), (1.3, by + 1.2, 2.1, 0.42), (1.9, by + 1.7, 1.5, 0.28), (-0.1, by + 1.9, 1.2, 0.36)]):
        b = add_sphere(col, z9, f"Z9_Boulder_{ri}", (rx, ry, rz), rr, (1.2, 0.9, 1.0), mats["stone_ruin"], segs=10)
        z9_boulders.append((b, rx, ry, rz))
    bpy.ops.object.light_add(type="POINT", location=(0.5, by - 1.5, 3.8))
    z9_flash_light = bpy.context.active_object
    z9_flash_light.name = "Z9_Lightning"
    z9_flash_light.data.energy = 80.0
    z9_flash_light.data.color = srgb_hex("#b8d4ff")[:3]
    link_obj(col, z9_flash_light, z9)
    state["z9"] = {"water": z9_water, "boulders": z9_boulders, "lightning": z9_flash_light, "by": by}

    # =====================================================================
    # ZONE 10 (bl_y = 1500): Overgrown Abandoned Track
    # =====================================================================
    z10 = zone_objs[10]
    by = 1500.0
    add_tea_hill_backdrop(col, z10, by, mats, seed=110, sunset=True)
    build_ballast_and_track(col, z10, "Z10", -5.5, 5.5, by + 0.65, 0.0, mats, gauge=0.62, broken_prob=0.45, seed=110)
    # Rusted broken rail stubs + overgrown weeds/ferns
    build_ibeam_rail(col, z10, "Z10_RustStubL", -4.0, -0.4, by + 0.34, 0.13, mats["rust"])
    build_ibeam_rail(col, z10, "Z10_RustStubR", 0.5, 4.2, by + 0.96, 0.13, mats["rust"])
    for wi in range(10):
        add_sphere(col, z10, f"Z10_Weed_{wi}", (-2.2 + wi * 0.52, by + 0.65 + (wi % 3 - 1) * 0.25, 0.22), 0.24, (1.1, 1.0, 0.9), mats["tea_green"], segs=10)

    # =====================================================================
    # ZONE 11 (bl_y = 1650): Tata Tea Office (Old Munnar Station)
    # =====================================================================
    z11 = zone_objs[11]
    by = 1650.0
    add_tea_hill_backdrop(col, z11, by, mats, seed=111)
    add_bevel_box(col, z11, "Z11_Courtyard", (0.0, by, 0.005), (14.0, 6.0, 0.02), mats["asphalt"], bevel=0.0)
    # Colonial Heritage Station Building (x = 0.0..2.6, y = by+1.4..by+3.4)
    add_bevel_box(col, z11, "Z11_MainWall", (1.2, by + 2.2, 1.35), (2.9, 2.2, 2.7), mats["plaster"], bevel=0.02)
    add_bevel_box(col, z11, "Z11_RoofBase", (1.2, by + 2.2, 2.95), (3.4, 2.7, 0.52), mats["roof_tile"], bevel=0.02)
    add_bevel_box(col, z11, "Z11_RoofRidge", (1.2, by + 2.2, 3.35), (2.4, 1.4, 0.35), mats["roof_tile"], bevel=0.02)
    add_bevel_box(col, z11, "Z11_VerandaDeck", (1.2, by + 0.75, 0.06), (3.1, 0.9, 0.12), mats["stone_ruin"], bevel=0.015)
    for vx in (-0.1, 0.75, 1.65, 2.45):
        add_cyl(col, z11, f"Z11_Col_{vx:.2f}", (vx, by + 0.45, 1.35), 0.075, 2.55, mats["tea_dark"], verts=12)
    for wx in (0.35, 1.2, 2.05):
        add_bevel_box(col, z11, f"Z11_Win_{wx:.2f}", (wx, by + 1.08, 1.45), (0.48, 0.06, 0.85), mats["warm_lamp"], bevel=0.01)

    # =====================================================================
    # ZONE 12 (bl_y = 1800): Aluminium Bridge
    # =====================================================================
    z12 = zone_objs[12]
    by = 1800.0
    add_tea_hill_backdrop(col, z12, by, mats, seed=112, sunset=True)
    # River + concrete piers + riveted aluminium truss bridge
    add_bevel_box(col, z12, "Z12_River", (1.0, by + 1.0, 0.02), (16.0, 6.5, 0.04), mats["river_clear"], bevel=0.0)
    for px in (-0.55, 2.65):
        add_bevel_box(col, z12, f"Z12_Pier_{px:.2f}", (px, by + 1.0, 0.48), (0.48, 1.65, 0.96), mats["stone_ruin"], bevel=0.02)
    add_bevel_box(col, z12, "Z12_RoadDeck", (1.05, by + 1.0, 0.98), (3.6, 1.55, 0.16), mats["asphalt"], bevel=0.015)
    # Top chords & vertical/diagonal Pratt truss members
    for side, sy in (("F", by + 0.28), ("B", by + 1.72)):
        add_bevel_box(col, z12, f"Z12_TopChord_{side}", (1.05, sy, 2.38), (3.4, 0.10, 0.10), mats["aluminium"], bevel=0.01)
        for ti in range(5):
            tx = -0.5 + ti * 0.78
            add_bevel_box(col, z12, f"Z12_VPost_{side}_{ti}", (tx, sy, 1.68), (0.09, 0.09, 1.38), mats["aluminium"], bevel=0.01)
            if ti < 4:
                add_bevel_box(col, z12, f"Z12_Diag_{side}_{ti}", (tx + 0.39, sy, 1.68), (0.07, 0.07, 1.55), mats["aluminium"], bevel=0.008, rot=(0.0, 0.48 if ti % 2 == 0 else -0.48, 0.0))

    # =====================================================================
    # ZONE 13 (bl_y = 1950): Top Station Ruins & Golden Sunset Finale
    # =====================================================================
    z13 = zone_objs[13]
    by = 1950.0
    add_tea_hill_backdrop(col, z13, by, mats, seed=113, sunset=True)
    add_bevel_box(col, z13, "Z13_Terrace", (0.0, by, 0.005), (16.0, 6.0, 0.02), mats["earth"], bevel=0.0)
    # Weathered stone ruin pillars + broken arch + rusted ropeway wheel tower
    add_bevel_box(col, z13, "Z13_RuinWall", (1.35, by + 1.2, 0.85), (1.8, 0.45, 1.7), mats["stone_ruin"], bevel=0.03)
    add_bevel_box(col, z13, "Z13_RuinPillar", (0.55, by + 0.9, 1.15), (0.38, 0.38, 2.3), mats["stone_ruin"], bevel=0.025)
    add_bevel_box(col, z13, "Z13_RuinLintel", (1.25, by + 1.0, 1.95), (1.5, 0.42, 0.28), mats["stone_ruin"], bevel=0.02)
    z13_wheel = build_spoked_wheel(col, z13, "Z13_RustedWheel", (1.95, by + 1.0, 2.35), 0.52, 0.10, 0.045, 10, mats["rust"], mats["rust"], mats["loco_black"])
    z13_wheel.rotation_euler.y = 0.4

    return state


def zone_for_frame(frame: int) -> int:
    if frame < 165:
        return 0
    if frame < 310:
        return 1
    if frame < 482:
        return 2
    if frame < 615:
        return 3
    if frame < 858:
        return 4
    if frame < 1088:
        return 5
    if frame < 1153:
        return 6
    if frame < 1425:
        return 7
    if frame < 1612:
        return 8
    if frame < 1761:
        return 9
    if frame < 1885:
        return 10
    if frame < 1977:
        return 11
    if frame < 2082:
        return 12
    return 13


def update_frame(frame: int, scene, cam, target, state: dict):
    if not state:
        return
    active_z = zone_for_frame(frame)
    if active_z != state["last_zone"]:
        for z_idx, objs in state["zone_objs"].items():
            hide = (z_idx != active_z)
            for o in objs:
                o.hide_render = hide
        state["last_zone"] = active_z

    # Zone 4: Bullock-drawn Ewing Monorail rolling forward along +X
    if active_z == 4:
        z4 = state["z4"]
        u = max(0.0, min(1.0, (frame - 693) / 165.0))
        dx = -0.9 + 2.6 * (u * u * (3.0 - 2.0 * u))
        z4["mover"].location.x = dx
        z4["w_rail"].rotation_euler.y = dx / 0.20
        z4["w_bal"].rotation_euler.y = dx / 0.62
        for i, (leg, lx, ly, lz) in enumerate(z4["legs"]):
            leg.rotation_euler.y = 0.22 * math.sin(frame * 0.25 + i * 1.57)

    # Zone 5: Close-up Ewing Balance Physics (small rail wheel + giant 1.4m balance wheel)
    elif active_z == 5:
        z5 = state["z5"]
        dx = -0.6 + 2.2 * max(0.0, min(1.0, (frame - 858) / 225.0))
        z5["mover"].location.x = dx
        z5["w_small"].rotation_euler.y = dx / 0.22
        z5["w_big"].rotation_euler.y = dx / 0.70

    # Zone 6: Passing monorail cart behind laughing townsfolk
    elif active_z == 6:
        z6 = state["z6"]
        dx = -1.8 + 3.6 * max(0.0, min(1.0, (frame - 1088) / 65.0))
        z6["mover"].location.x = dx
        z6["wheel"].rotation_euler.y = dx / 0.58

    # Zone 7: 1908 Steam Narrow-Gauge Locomotive (synced driving wheels, coupling/piston rods, steam puffs, rushing bushes)
    elif active_z == 7:
        z7 = state["z7"]
        u = max(0.0, min(1.0, (frame - 1153) / 270.0))
        dx = -0.9 + 2.2 * u
        z7["loco"].location.x = dx
        phi = dx / z7["drv_r"] + (frame - 1153) * 0.14
        for idx, pv in enumerate(z7["pivots"]):
            r_cur = z7["drv_r"] if idx < 2 else 0.21
            pv.rotation_euler.y = phi * (z7["drv_r"] / r_cur)
        cr = z7["crank_r"]
        ox = cr * math.cos(phi)
        oz = -cr * math.sin(phi)
        z7["coup_rod"].location.x = z7["rod_cx"] + ox
        z7["coup_rod"].location.z = z7["rod_cz"] + oz
        z7["piston_rod"].location.x = 0.72 + ox * 0.85
        z7["piston_rod"].location.z = z7["rod_cz"] + oz * 0.45
        for pi, pf in enumerate(z7["puffs"]):
            age = ((frame * 0.06 + pi * 0.2) % 1.0)
            pf.location.x = 1.06 - age * 2.4
            pf.location.z = 2.15 + age * 1.35
            s = 0.7 + age * 1.4
            pf.scale = (s * 1.1, s * 0.9, s * 0.8)
        for bi, bush in enumerate(z7["rush"]):
            bx = -6.0 + ((bi * 2.4 - (frame - 1153) * 0.18) % 14.4)
            bush.location.x = bx

    # Zone 8: Top Station -> Kottagudi Aerial Ropeway (rotating bullwheel + descending tea buckets)
    elif active_z == 8:
        z8 = state["z8"]
        z8["bullwheel"].rotation_euler.y = (frame - 1425) * 0.08
        for bi, bk in enumerate(z8["buckets"]):
            t = ((frame - 1425) * 0.0055 + bi * 0.33) % 1.0
            bk.location.x = 0.4 + t * 5.6
            bk.location.z = 2.65 - t * 1.78
            bk.rotation_euler.y = 0.03 * math.sin(frame * 0.12 + bi)

    # Zone 9: 1924 Great Flood (surging river wave, tumbling boulders, lightning flash)
    elif active_z == 9:
        z9 = state["z9"]
        z9["water"].location.z = 0.14 + 0.06 * math.sin(frame * 0.35)
        z9["water"].location.x = 0.5 + 0.25 * math.sin(frame * 0.22)
        for ri, (b, rx, ry, rz) in enumerate(z9["boulders"]):
            t = max(0.0, (frame - 1630) / 120.0)
            b.location.x = rx + t * (0.4 + ri * 0.15)
            b.location.z = max(0.28, rz - t * t * 1.4)
            b.rotation_euler.y = t * 4.5
        is_bolt = (1634 <= frame < 1637) or (1700 <= frame < 1703)
        z9["lightning"].data.energy = 680.0 if is_bolt else 75.0
