"""Garden scene: the north-west corner of the west walkway, seen as in art/Battlemaps/raw images/garden.jpg.

Run inside Blender:
    ns = {}; exec(open(r".../tools/blender-garden-map.py", encoding="utf-8").read(), ns)
    ns["build"]()            # makes the Garden collection, camera and render scene
    ns["render_map"](path)   # renders through the camera

Nothing is copied. The scene is the house itself: the `Garden` collection links the existing
objects (stump wall, lattice, gate, walkway, stones, post, ground, fence, pergola) at real size
and place, so editing any of them in the house edits the scene. Only the camera is new: a
perspective camera standing where the photo was taken, with the photo behind it for checking.
The pose is a fit by eye (the photo gives no scale), so nudge the camera until the photo lines up.
Safe to re-run: the collection, camera and render scene are rebuilt, the house objects are not
touched. Does not save the .blend.

House-side changes made from the same photo are in
K:/Projects/LaurelGrove/scripts/blender/build_garden_corner.py.
"""
import os

import bpy
from mathutils import Matrix, Vector

ROOT = r"K:\UnityProjects\Underfoot"
RAW = os.path.join(ROOT, "art", "Battlemaps", "raw images")
BASE = "UF_Garden_"

# the corner frame of build_garden_corner.py: origin at the 3D cursor, U along the stump wall
# (south-east), V away from the walkway (north-east)
ORIGIN = Vector((-3.6615, 12.8861, 0.0))
U = Vector((0.823, -0.568, 0.0))
V = Vector((0.568, 0.823, 0.0))

# camera: where it stands and what it looks at, as (u, v, z); lens in mm on a 36 mm sensor
EYE = (0.15, -0.40, 2.40)
LOOK = (0.0, 0.10, 1.90)
LENS = 20.0
SIZE = (1600, 1200)             # the photo's 4:3

# existing house objects the photo shows
OBJECTS = [
    "ground", "LG_Wall_Side_Stumps", "LG_UD_Screen_Lattice_West.001", "LG_Gate_Side_Walkway",
    "LG_Path_Side_Walkway", "LG_Path_Side_Stone_1", "LG_Path_Side_Stone_2", "LG_Path_Side_Stone_3",
    "LG_Post_Side_Stumps", "LG_Post_Side_Stumps_Plate", "LG_Fence_West_Front", "LG_Pergola_Side_Walkway",
]


def at(u, v, z):
    return ORIGIN + U * u + V * v + Vector((0, 0, z))


def look_matrix(eye, target):
    """Camera looking from eye to target with the photo's up (V) up the picture."""
    z = (eye - target).normalized()
    x = V.cross(z).normalized()
    y = z.cross(x).normalized()
    return Matrix((x, y, z)).transposed()


def purge():
    """Removes what this script made. House objects are only unlinked from Garden, never deleted."""
    sc = bpy.data.scenes.get(BASE + "Render")
    if sc:
        bpy.data.scenes.remove(sc)
    for o in [o for o in bpy.data.objects if o.name.startswith(BASE)]:
        data = o.data
        bpy.data.objects.remove(o)
        if data is not None and data.users == 0 and isinstance(data, (bpy.types.Camera, bpy.types.Mesh)):
            (bpy.data.cameras if isinstance(data, bpy.types.Camera) else bpy.data.meshes).remove(data)
    top = bpy.data.collections.get("Garden")
    if top:
        for c in list(top.children_recursive)[::-1] + [top]:
            bpy.data.collections.remove(c)
    for group in (bpy.data.meshes, bpy.data.materials, bpy.data.worlds, bpy.data.images, bpy.data.cameras):
        for item in list(group):
            if item.name.startswith(BASE) and item.users == 0:
                group.remove(item)


def build():
    parent = bpy.data.collections["Underfoot"]
    existing = bpy.data.collections.get("Garden")
    if existing and existing.name not in parent.children:
        raise RuntimeError("A 'Garden' collection exists outside Underfoot; not touching it")
    purge()
    top = bpy.data.collections.new("Garden")
    parent.children.link(top)

    missing = []
    for name in OBJECTS:
        ob = bpy.data.objects.get(name)
        if ob is None:
            missing.append(name)
        elif ob.name not in top.objects:
            top.objects.link(ob)                     # a second home for the same object

    photo = bpy.data.images.load(os.path.join(RAW, "garden.jpg"), check_existing=True)
    photo.name = BASE + "garden"
    photo.filepath = bpy.path.relpath(os.path.join(RAW, "garden.jpg"))

    cam = bpy.data.cameras.new(BASE + "Camera")
    cam.sensor_width = 36
    cam.sensor_fit = "HORIZONTAL"
    cam.lens = LENS
    cam.clip_start = 0.02
    bg = cam.background_images.new()
    bg.image = photo
    bg.alpha = 0.5
    bg.display_depth = "FRONT"
    cam.show_background_images = True
    co = bpy.data.objects.new(BASE + "Camera", cam)
    co.location = at(*EYE)
    co.rotation_euler = look_matrix(co.location, at(*LOOK)).to_euler()
    top.objects.link(co)

    render_scene()
    return {"linked": [o.name for o in top.objects if not o.name.startswith(BASE)], "missing": missing}


def render_scene(ambient=1.0, size=SIZE):
    """The Garden through its camera, evenly lit on a transparent film. F12 in it gives the picture."""
    top = bpy.data.collections["Garden"]
    sc = bpy.data.scenes.get(BASE + "Render")
    if not sc:
        sc = bpy.data.scenes.new(BASE + "Render")
        world = bpy.data.worlds.new(BASE + "RenderWorld")
        world.use_nodes = True
        bg = world.node_tree.nodes["Background"]
        bg.inputs["Color"].default_value = (1, 1, 1, 1)
        bg.inputs["Strength"].default_value = ambient
        sc.world = world
        r = sc.render
        r.engine = "BLENDER_EEVEE"
        r.film_transparent = True
        r.resolution_x, r.resolution_y = size
        r.image_settings.file_format = "WEBP"
        r.image_settings.color_mode = "RGBA"
        r.image_settings.quality = 92
        r.filepath = "//"
        sc.eevee.taa_render_samples = 64
        sc.eevee.use_raytracing = True
        sc.eevee.use_fast_gi = True
        sc.eevee.fast_gi_method = "AMBIENT_OCCLUSION_ONLY"
        sc.view_settings.view_transform = "Standard"
    if top.name not in sc.collection.children:
        sc.collection.children.link(top)
    sc.camera = bpy.data.objects[BASE + "Camera"]
    return sc


def render_map(path, fmt="WEBP"):
    """Renders the Garden as it stands, hand edits included, to `path`."""
    sc = render_scene()
    keep = sc.render.filepath, sc.render.image_settings.file_format
    sc.render.filepath = path
    sc.render.image_settings.file_format = fmt
    try:
        bpy.ops.render.render(write_still=True, scene=sc.name)
    finally:
        sc.render.filepath, sc.render.image_settings.file_format = keep
