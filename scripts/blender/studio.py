"""The room a card pack mirrors: a small photo studio, rendered all the way round (Cycles).
  Blender -b --factory-startup --python scripts/blender/studio.py -- <out.png>      SAMPLES="""
import bpy, sys, os, math
out = sys.argv[sys.argv.index('--') + 1]; bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete()
def mat(c, e=0, rough=.8):
    m = bpy.data.materials.new('m'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = rough
    if e: b.inputs['Emission Color'].default_value = (*c, 1); b.inputs['Emission Strength'].default_value = e
    return m
def panel(at, w, h, c, e, look=(0, 0, 0), fall=0):   # a softbox: brighter in the middle than at its rim, in a black frame
    from mathutils import Vector
    bpy.ops.mesh.primitive_plane_add(size=1, location=at); o = bpy.context.object; o.scale = (w, h, 1); o.rotation_euler = (Vector(look) - Vector(at)).to_track_quat('Z', 'Y').to_euler()
    m = mat(c, e); t = m.node_tree; n = t.nodes; g = n.new('ShaderNodeTexGradient'); g.gradient_type = 'SPHERICAL'; mp = n.new('ShaderNodeMapping'); tc = n.new('ShaderNodeTexCoord'); r = n.new('ShaderNodeMapRange')
    mp.inputs['Location'].default_value = (0, 0, 0); mp.inputs['Scale'].default_value = (1.25, 1.25, 1); t.links.new(tc.outputs['Object'], mp.inputs[0]); t.links.new(mp.outputs[0], g.inputs[0]); t.links.new(g.outputs[0], r.inputs[0])
    r.inputs[1].default_value = 0; r.inputs[2].default_value = 1; r.inputs[3].default_value = e * (1 - fall); r.inputs[4].default_value = e; t.links.new(r.outputs[0], n['Principled BSDF'].inputs['Emission Strength']); o.data.materials.append(m)
    bpy.ops.mesh.primitive_plane_add(size=1, location=[a * 1.01 for a in at]); f = bpy.context.object; f.scale = (w * 1.06, h * 1.06, 1); f.rotation_euler = o.rotation_euler; f.data.materials.append(mat((.01, .01, .01)))
# Blender: x right, z up, the reader at -y
bpy.ops.mesh.primitive_cube_add(size=1); room = bpy.context.object; room.scale = (7, 8, 5); room.location = (0, 0, .7); room.data.materials.append(mat((.16, .14, .19), 0, .9))
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, -1.6)); fl = bpy.context.object; fl.scale = (7, 8, 1); fl.data.materials.append(mat((.42, .38, .46), 0, .35))
panel((-2.1, -2.6, 1.0), 1.15, 3.0, (1, .97, .93), 9, fall=.45)                      # the key: a tall window to the left
panel((2.7, -2.3, .5), .42, 3.1, (.9, .95, 1), 9, fall=.3)                          # a strip to the right
panel((.2, -1.3, 3.0), 3.2, 1.1, (1, 1, 1), 5, fall=.4)                              # a bank overhead
panel((-.7, -3.2, -1.3), 2.4, .35, (1, .86, .95), 2.2, fall=.4)                      # a low bounce
panel((3.2, 1.2, 1.1), .5, 2.2, (.8, .85, 1), 6); panel((-3.2, 1.4, 1.1), .5, 2.2, (1, .9, .85), 6)        # behind, for the edges
for x, z, s in ((-1.05, -.2, .5), (1.5, -.5, .75), (.35, -.1, .32)):                    # things standing about: a stand, a flag, the camera
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, -3.3, z)); c = bpy.context.object; c.scale = (s * .34, .1, s * 1.6); c.data.materials.append(mat((.015, .015, .02), 0, .5))
for i in range(4):                                                                          # the window's bars
    bpy.ops.mesh.primitive_cube_add(size=1, location=(-2.05, -2.54, -.05 + i * .68)); c = bpy.context.object; c.scale = (1.0, .015, .028); c.rotation_euler = (0, 0, math.atan2(2.1, -2.6) + math.pi / 2 + math.pi / 2); c.data.materials.append(mat((.02, .02, .02)))
cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); bpy.context.collection.objects.link(co); co.rotation_euler = (math.pi / 2, 0, 0); cam.type = 'PANO'; cam.panorama_type = 'EQUIRECTANGULAR'
sc = bpy.context.scene; sc.camera = co; sc.render.engine = 'CYCLES'; sc.cycles.samples = int(os.environ.get('SAMPLES', 96)); sc.cycles.use_denoising = True; sc.world = bpy.data.worlds.new('w')
sc.render.resolution_x = 512; sc.render.resolution_y = 256; sc.view_settings.view_transform = 'Raw'; sc.render.image_settings.file_format = 'OPEN_EXR' if out.endswith('.exr') else 'PNG'; sc.render.filepath = out; bpy.ops.render.render(write_still=True)
import numpy as np
im = bpy.data.images.load(out); a = np.array(im.pixels[:]).reshape(256, 512, 4)[::-1, :, :3]; np.save(out + '.npy', a); print('light', a.max().round(2), a.mean().round(3))
