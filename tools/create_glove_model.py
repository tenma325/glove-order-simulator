import bpy
import math
from mathutils import Vector
from pathlib import Path

OUT = Path(r"C:\Users\user\glove-order-simulator\assets\models\baseball_glove.glb")

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete()

# Units / render metadata
bpy.context.scene.unit_settings.system = 'METRIC'

# Materials with names matching simulator parts.
def mat(name, color, roughness=0.72, metallic=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = None
    for node in m.node_tree.nodes:
        if node.type == 'BSDF_PRINCIPLED':
            bsdf = node
            break
    if bsdf is None:
        bsdf = m.node_tree.nodes.new(type='ShaderNodeBsdfPrincipled')
    if 'Base Color' in bsdf.inputs:
        bsdf.inputs['Base Color'].default_value = color
    if 'Roughness' in bsdf.inputs:
        bsdf.inputs['Roughness'].default_value = roughness
    if 'Metallic' in bsdf.inputs:
        bsdf.inputs['Metallic'].default_value = metallic
    return m

MAT = {
    'palm': mat('part_palm', (0.72, 0.39, 0.16, 1)),
    'back': mat('part_back', (0.72, 0.39, 0.16, 1)),
    'thumb': mat('part_thumb', (0.35, 0.18, 0.08, 1)),
    'fingers': mat('part_fingers', (0.82, 0.55, 0.29, 1)),
    'web': mat('part_web', (0.72, 0.39, 0.16, 1)),
    'laces': mat('part_laces', (0.08, 0.07, 0.06, 1), 0.62),
    'binding': mat('part_binding', (0.70, 0.42, 0.18, 1)),
    'stitch': mat('part_stitch', (0.88, 0.63, 0.22, 1), 0.5),
    'shadow': mat('soft_inner_shadow', (0.12, 0.06, 0.025, 1), 0.95),
}

# Helpers
def shade_smooth(obj):
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    try:
        bpy.ops.object.shade_smooth()
    except Exception:
        pass
    obj.select_set(False)
    return obj


def add_uv_sphere(name, part, loc, scale, rot=(0,0,0), seg=64, rings=32):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=rings, location=loc, rotation=rot)
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale
    obj.data.materials.append(MAT[part])
    shade_smooth(obj)
    return obj


def add_capsule(name, part, loc, radius=0.28, depth=1.5, scale=(1,1,1), rot=(0,0,0)):
    # Capsule along Z, rotate into glove finger direction.
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=20, location=(0,0,0))
    top = bpy.context.object
    top.name = name + '_top'
    top.scale = (radius, radius, radius)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=20, location=(0,0,-depth))
    bottom = bpy.context.object
    bottom.name = name + '_bottom'
    bottom.scale = (radius, radius, radius)
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=radius, depth=depth, location=(0,0,-depth/2))
    cyl = bpy.context.object
    cyl.name = name + '_barrel'
    for o in [top, bottom, cyl]:
        o.data.materials.append(MAT[part])
        o.select_set(True)
    bpy.context.view_layer.objects.active = cyl
    bpy.ops.object.join()
    obj = bpy.context.object
    obj.name = name
    obj.location = loc
    obj.rotation_euler = rot
    obj.scale = scale
    shade_smooth(obj)
    return obj


def add_tube(name, part, points, bevel=0.035, resolution=4):
    curve = bpy.data.curves.new(name, 'CURVE')
    curve.dimensions = '3D'
    curve.resolution_u = 18
    curve.bevel_depth = bevel
    curve.bevel_resolution = resolution
    spl = curve.splines.new('BEZIER')
    spl.bezier_points.add(len(points)-1)
    for p, co in zip(spl.bezier_points, points):
        p.co = Vector(co)
        p.handle_left_type = p.handle_right_type = 'AUTO'
    obj = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(MAT[part])
    return obj

# Main sculptural glove form.
add_uv_sphere('glove_palm_part_palm', 'palm', (0, -0.15, 0.0), (1.62, 1.05, 0.34), (math.radians(10), 0, 0))
add_uv_sphere('glove_back_shell_part_back', 'back', (0, -0.12, -0.23), (1.45, 0.92, 0.20), (math.radians(9), 0, 0))
add_uv_sphere('glove_pocket_shadow', 'shadow', (0.08, -0.17, 0.28), (1.08, 0.66, 0.08), (math.radians(10), 0, 0), seg=48, rings=18)

# Fingers.
finger_specs = [
    ('index', (-0.78, 1.02, -0.02), math.radians(10), math.radians(10), 1.55, 0.28, (0.90,1.08,0.66)),
    ('middle', (-0.28, 1.22, 0.00), math.radians(4), math.radians(3), 1.82, 0.30, (0.96,1.15,0.66)),
    ('ring', (0.28, 1.22, 0.00), math.radians(-4), math.radians(-3), 1.82, 0.30, (0.96,1.15,0.66)),
    ('pinky', (0.82, 1.03, -0.02), math.radians(-10), math.radians(-10), 1.52, 0.28, (0.90,1.04,0.66)),
]
for name, loc, rz, ry, depth, radius, scale in finger_specs:
    add_capsule(f'finger_{name}_part_fingers', 'fingers', loc, radius=radius, depth=depth, scale=scale, rot=(math.radians(70), ry, rz))

# Thumb and heel/binding.
add_capsule('thumb_panel_part_thumb', 'thumb', (-1.48, -0.12, 0.08), radius=0.34, depth=1.25, scale=(1.0,1.02,0.72), rot=(math.radians(72), math.radians(-18), math.radians(58)))
add_uv_sphere('heel_pad_part_binding', 'binding', (0, -1.08, 0.08), (1.36, 0.42, 0.20), (math.radians(5), 0, 0), seg=48, rings=18)

# Web plate, slightly curved by bevel modifier.
bpy.ops.mesh.primitive_cube_add(size=1, location=(1.48, 0.44, 0.06), rotation=(math.radians(10), math.radians(-6), math.radians(-18)))
web = bpy.context.object
web.name = 'web_plate_part_web'
web.scale = (0.52, 0.78, 0.07)
web.data.materials.append(MAT['web'])
bev = web.modifiers.new('soft rounded leather edge', 'BEVEL')
bev.width = 0.12
bev.segments = 8
web.modifiers.new('weighted leather normals', 'WEIGHTED_NORMAL')
shade_smooth(web)

# Raised seam tubes.
seams = [
    [(-1.25,-0.72,0.40),(-0.50,-0.92,0.52),(0.50,-0.92,0.52),(1.23,-0.72,0.40)],
    [(-1.05,0.18,0.46),(-0.36,0.10,0.57),(0.34,0.10,0.57),(1.08,0.20,0.46)],
    [(-0.76,0.35,0.48),(-0.78,1.10,0.46),(-0.70,1.68,0.36)],
    [(-0.22,0.35,0.52),(-0.24,1.24,0.48),(-0.20,1.92,0.35)],
    [(0.36,0.35,0.52),(0.34,1.24,0.48),(0.30,1.92,0.35)],
    [(0.88,0.38,0.48),(0.90,1.10,0.45),(0.82,1.66,0.34)],
]
for i, pts in enumerate(seams): add_tube(f'raised_seam_{i}_part_binding', 'binding', pts, bevel=0.025, resolution=3)

# Laces and web pattern.
laces = [
    [(-1.25,-0.92,0.62),(-0.55,-1.15,0.70),(0.45,-1.16,0.70),(1.22,-0.92,0.62)],
    [(-1.20,-0.50,0.62),(-0.42,-0.43,0.75),(0.48,-0.45,0.75),(1.26,-0.52,0.62)],
    [(-1.55,-0.46,0.52),(-1.76,0.02,0.48),(-1.60,0.55,0.42)],
    [(1.20,0.10,0.72),(1.50,0.55,0.86),(1.78,1.02,0.70)],
    [(1.78,0.12,0.70),(1.50,0.55,0.86),(1.20,1.02,0.72)],
    [(1.28,0.48,0.78),(1.62,0.70,0.82),(1.82,0.98,0.64)],
]
for i, pts in enumerate(laces): add_tube(f'lacing_{i}_part_laces', 'laces', pts, bevel=0.035, resolution=4)

# Hand-stitch dashes as small boxes, named by part.
for row, (start_x, y, count) in enumerate([(-1.03,-0.79,17),(-0.78,0.17,12)]):
    for i in range(count):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(start_x + i*0.13, y + math.sin(i*.7)*0.025, 0.77), rotation=(0,0,math.radians(12 if i%2 else -9)))
        st = bpy.context.object
        st.name = f'stitch_{row}_{i}_part_stitch'
        st.scale = (0.045,0.012,0.008)
        st.data.materials.append(MAT['stitch'])

# Embroidery placeholder as 3D text, updated in Three.js with sprite overlay too.
bpy.ops.object.text_add(location=(-0.02,-0.36,0.84), rotation=(math.radians(76),0,0))
txt = bpy.context.object
txt.name = 'embroidery_text_part_stitch'
txt.data.body = 'KOSHIEN'
txt.data.align_x = 'CENTER'
txt.data.align_y = 'CENTER'
txt.data.size = 0.22
txt.data.extrude = 0.008
txt.data.materials.append(MAT['stitch'])

# Add subtle bevels and weighted normals to mesh objects.
for obj in bpy.context.scene.objects:
    if obj.type == 'MESH':
        if 'stitch_' not in obj.name:
            if not any(m.type == 'BEVEL' for m in obj.modifiers):
                be = obj.modifiers.new('soft leather bevel', 'BEVEL')
                be.width = 0.018
                be.segments = 3
            obj.modifiers.new('weighted normals', 'WEIGHTED_NORMAL')

# Camera/light included for model previewers (web uses its own camera).
bpy.ops.object.light_add(type='AREA', location=(-3,4,5))
light = bpy.context.object
light.name = 'preview_area_light'
light.data.energy = 400
light.data.size = 4
bpy.ops.object.camera_add(location=(0, -6, 3.5), rotation=(math.radians(60), 0, 0))
bpy.context.scene.camera = bpy.context.object

OUT.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=str(OUT),
    export_format='GLB',
    export_apply=True,
    export_materials='EXPORT',
    export_yup=True,
)
print(f'EXPORTED {OUT}')

