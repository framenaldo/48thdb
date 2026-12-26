"""Cuts members out of their studio profiles for the cards, called by make-cuts.mjs: matte.py <jobs.json>.
BiRefNet HR-matting (huggingface.co/ZhengPeng7/BiRefNet_HR-matting, MIT, 444 MB), run on this Mac only: no picture is sent anywhere.
MATTE names a folder holding model/ (birefnet.py, BiRefNet_config.py, model.safetensors from that page).
fix, in thousandths of the picture: [x, y, r] a bit of wall the model took for her; [x, y, -r] hers, keep (a pearl on a white
wall); [[x, y], [x, y], ...] the outline of a gap of wall, strands of hair in it
kept; {gone: [[x, y], ...]} nothing in there is hers (the white dots on Ponytail's blue wall);
{keep: [[x, y], ...]} all of it is (a pale bow, a sleeve of tulle); {own: [[x, y], ...]} whatever in
there is not the wall's colour is (a silver flower, a chain); {strand: [[x, y], ...]} the thin end of a lock over a shaded wall:
each pixel is as much hair as it is darker than the wall at the outline's foot, straight below it; {spare: [[x, y], ...]}
an ornament of silver or petals that the hair's own colour (tint) must not touch; {deep: [[x, y], ...]} a lock the wall's light has gone right through: its colour comes from the rest of her hair; {mine: [[x, y], ...]} hair for certain, however pale: nothing in it is taken for skin or cloth;
{blue: [[x, y], ...]} for a blue wall (Ponytail): in there each pixel is as much wall as it is blue, so fine hair, ears and earrings come out by colour alone. Never over blue cloth or a blue bow.
plain: a dark set or a garden behind her instead of a pale wall."""
import sys, os, time, json
os.environ['PYTORCH_ENABLE_MPS_FALLBACK'] = '1'; os.environ['HF_HUB_OFFLINE'] = '1'
sys.path.insert(0, os.environ['MATTE'])
import torch, torch.nn.functional as F, numpy as np
from PIL import Image, ImageOps, ImageDraw, ImageFilter
from safetensors.torch import load_file
from model.birefnet import BiRefNet
from model.BiRefNet_config import BiRefNetConfig
dev = os.environ.get('DEV', 'mps'); t = time.time()
net = BiRefNet(bb_pretrained=False, config=BiRefNetConfig())
print('load', net.load_state_dict(load_file(os.environ['MATTE'] + '/model/model.safetensors'), strict=False), round(time.time() - t, 1), flush=True)
net = net.float().eval().to(dev)
M = torch.tensor([.485, .456, .406], device=dev).view(1, 3, 1, 1); D = torch.tensor([.229, .224, .225], device=dev).view(1, 3, 1, 1)
def blur(x, r):
    for _ in range(2): x = F.avg_pool2d(F.pad(x, (r, r, r, r), mode='replicate'), 2 * r + 1, 1)
    return x
def fuse(I, a, FG, BG, r):   # blur-fusion: her own colour under the soft edge, without the wall's
    ba = blur(a, r); f = blur(FG * a, r) / (ba + 1e-5); b = blur(BG * (1 - a), r) / (1 - ba + 1e-5)
    return (f + a * (I - a * f - (1 - a) * b)).clamp(0, 1), b
def wall(I, a, w):   # the studio wall's own colour behind her, carried in from what is surely wall
    h0, w0 = I.shape[-2:]; q = 6; k = (F.max_pool2d(a, 5, 1, 2) < .01).float(); k1 = F.avg_pool2d(k, q); I = F.avg_pool2d(I * k, q) / (k1 + 1e-6); k = (k1 > .6).float(); w = w // q; B = I * 0; n = k * 0
    for r in (2, w // 40, w // 16, w // 6, w // 3):
        c = blur(k, r); v = blur(I * k, r) / (c + 1e-6); t = ((c - .02) * 25).clamp(0, 1) * (1 - n); B = B + v * t; n = n + t
    return F.interpolate(B + (I * k).sum((2, 3), keepdim=True) / k.sum() * (1 - n), (h0, w0), mode='bicubic', align_corners=False).clamp(0, 1)
def even(f, a, B, held):   # the wall lights a thin bright line round her hair and shoulders: her edge takes the shade just inside it, strands and folds kept
    w = f.shape[-1]; m = (a > .97).float(); k = max(4, w // 80); d = m * 0; e = m; n = 0
    for _ in range(k): e = -F.max_pool2d(-e, 3, 1, 1); d = d + e; n += 1
    d = d / n; deep = (d > .8).float(); R = f * 0; got = m * 0
    for q in (k, k * 2, k * 5, k * 12):
        c = blur(deep, q); v = blur(f * deep, q) / (c + 1e-5); t = ((c - .03) * 16).clamp(0, 1) * (1 - got); R = R + v * t; got = got + t
    R = R + f * (1 - got); g = B - R; s = (((f - R) * g).sum(1, keepdim=True) / ((g * g).sum(1, keepdim=True) + .02)).clamp(0, 1)
    band = (1 - d) ** .8; white = ((blur((s > .5).float() * (a > .5).float(), max(2, w // 300)) - .25) * 4).clamp(0, 1); white = blur(F.max_pool2d(white, 9, 1, 4), 2)   # a white bow, lace or a pearl is white itself, not lit
    off = (f - R - s * g).abs().amax(1, keepdim=True); own = blur(F.max_pool2d(((blur(off, 1) - .07) * 14).clamp(0, 1) * (a > .15).float(), 5, 1, 2), 1)   # a ribbon or a jewel is another colour altogether: not her hair lit by the wall
    m = blur(s * a, max(3, w // 220)) / (blur(a, max(3, w // 220)) + 1e-4); u = ((d - .12) * 4).clamp(0, 1); s = s * (1 - u) + m * u   # past the very edge only the glow goes: the strands keep their light and dark
    on = band * (1 - white) * (1 - own) * (1 - held); o = (f - s * .88 * on * g).clamp(0, 1); y = o.mean(1, keepdim=True); hue = (R * y / (R.mean(1, keepdim=True) + .02)).clamp(0, 1)
    t = on * (s * 6).clamp(0, 1) * .85; return o * (1 - t) + hue * t   # and its hue: taking cream off brown alone leaves orange
def tint(I, f, a, B, held, spare, deep, soft=False, mine=None):   # the owner's way (26 Dec 2026): what the pale wall greyed at the rim of her hair takes the colour of the real hair behind it, and is as solid as that colour says
    w = f.shape[-1]; L = lambda x: x.mean(1, keepdim=True); cool = f[:, 2:] - f[:, :1]; lum = L(f); big = lambda x, r: F.max_pool2d(x, 2 * r + 1, 1, r); small = lambda x, r: -big(-x, r)
    H = (a > .9).float() * ((.47 - lum) * 11).clamp(0, 1) * ((.055 - cool) * 30).clamp(0, 1) * (1 - held); H = H * (((f[:, 1:2] - f[:, 2:]) + .05) * 40).clamp(0, 1) if soft else H; H = blur(H, 1) * H   # (soft: nor is a magenta ribbon) dark hair for certain; the navy of a dress is not
    R = f * 0; got = H * 0; W8 = H * (1.1 - lum) ** 6
    for r in (w // 90, w // 40, w // 16, w // 7):
        c = blur(W8, r); v = blur(f * W8, r) / (c + 1e-6); t = ((c - .012) * 60).clamp(0, 1) * (1 - got); R = R + v * t; got = got + t
    allr = (f * W8).sum((2, 3), keepdim=True) / (W8.sum() + 1e-6); R = R * got + allr * (1 - got)
    deep = blur(deep, w // 90); dark = allr * .7 + L(allr) * .3; dark = dark * (.29 / (L(dark) + .02)).clamp(max=1.5); R = R * (1 - deep) + dark * deep
    k0 = w // 55; thin = blur(((a > .06).float() - big(small((a > .35).float(), k0), k0 + 2)).clamp(0, 1), k0) * 2.8; thin = thin.clamp(0, 1) * (1 - .85 * blur(small((a > .93).float(), max(1, w // 500)), max(2, w // 400))); reach = F.interpolate(big(F.max_pool2d(H, 8), w // 60), H.shape[-2:], mode='bilinear'); reach = (blur(reach, w // 40) * 1.6).clamp(0, 1)   # a lock or a strand hanging by itself, up to an eighth of the picture from dark hair
    near = torch.maximum(((blur(big(H, w // 260), w // 45) - .03) * 14).clamp(0, 1), thin * reach)
    g = B - R; s = ((f - R) * g).sum(1, keepdim=True) / ((g * g).sum(1, keepdim=True) + .02); q = s.clamp(0, 1); warm = f[:, :1] - f[:, 2:]; line = (1 - q) * (R[:, :1] - R[:, 2:]) + q * (B[:, :1] - B[:, 2:])
    skin = ((warm - line - .035) * 18).clamp(0, 1); off = (f - R - s * g).abs().amax(1, keepdim=True); other = ((blur(off, 1) - .09) * 14).clamp(0, 1) * (a > .5).float()
    bright = small(((lum > .68) & (a > .8)).float(), max(1, w // 700)); colour = small(((cool > .10) | (off > .16)).float() * (a > .8).float() * (skin < .3).float(), max(1, w // 700)); keep = blur(big(torch.maximum(bright, colour), w // 220), max(1, w // 400)).clamp(0, 1)   # white cloth, petals, silver, a ribbon
    e = a; d = a * 0; k = max(4, w // 90)
    for _ in range(k): e = small(e, 1); d = d + e
    rim = torch.maximum(torch.maximum((1 - d / k).clamp(0, 1) ** .6, thin), deep)
    flesh = small(((warm > .05) & (lum > .5) & (a > .95)).float(), max(1, w // 400)); broad = F.max_pool2d(1 - ((warm > .04) & (lum > .4) & (a > .95)).float(), 2 * (w // 75) + 1, 1, w // 75); flesh = torch.maximum(flesh, big(1 - broad, w // 75)); skin = skin * blur(big(flesh, w // 170), max(1, w // 400)); flesh = (blur(big(flesh, w // 190), max(1, w // 400)) * 1.6).clamp(0, 1) * ((lum - .43) * 14).clamp(0, 1)   # a jaw or a shoulder keeps its own edge
    pale = small(((lum > .5) & (a > .93)).float(), max(2, w // 260)); keep = torch.maximum(keep, blur(big(pale, w // 200), max(1, w // 400)).clamp(0, 1))   # anything pale and solid through and through (an arm, a strap, a silver flower) is not hair
    mine = a * 0 if mine is None else blur(mine, w // 300); free = 1 - torch.maximum(deep, mine); flesh = flesh * free; skin = skin * free; keep = keep * free; other = other * free
    m = near * rim * (1 - flesh) * (1 - skin) * (1 - other) * (1 - keep) * (1 - held) * ((s - .03) * 12).clamp(0, 1); m = blur(m, 1) * (1 - spare)
    if os.environ.get('MASKS'):
        for nm, z in dict(m=m, near=near, rim=rim, flesh=flesh, skin=skin, other=other, keep=keep, s=s.clamp(0, 1), H=H, thin=thin, reach=reach).items(): Image.fromarray((z[0, 0].clamp(0, 1) * 255).byte().cpu().numpy()).save(os.environ['MASKS'] + '/' + nm + '.png')
    y = .98 + .5 * torch.tanh((L(I) / (L(R) + .02) - 1.35) * .5) * a ** 3; li = L(I); y = y * (1 - deep) + (1 + .55 * torch.tanh((li - blur(li, w // 110)) * 5)) * deep   # the strands' own light and dark, off the photo
    c = (R * y).clamp(0, 1); blob = small(((lum > .5) & (a > .88) & (lum - L(c) > .08)).float(), max(2, w // 650)) * free; m = m * (1 - (blur(big(blob, w // 130), max(1, w // 400)) * 1.5).clamp(0, 1))   # an earring, a dotted scarf, a zip: too thick and pale to be a rim
    if soft:   # fair hair lit warm is her own colour: beside it the change fades out over a long way, so a lock never comes out in two halves
        fair = ((warm > .035) & (lum > .42) & (a > .9)).float(); q8 = F.avg_pool2d(fair, 8); k8 = w // 8 // 45; skin8 = big(small((q8 > .8).float(), k8), k8 + 2); lock = big(small((q8 * (1 - skin8) > .45).float(), 1), 1 + w // 8 // 50) * (1 - F.max_pool2d(mine, 8)); lock = F.interpolate(blur(blur(lock, w // 8 // 40), w // 8 // 40), H.shape[-2:], mode='bilinear'); m = m * (1 - ((lock - .02) * 4).clamp(0, 1))
    f = f * (1 - m) + c * m
    p = (((B - I) * (B - c)).sum(1, keepdim=True) / (((B - c) ** 2).sum(1, keepdim=True) + 1e-3)).clamp(0, 1); a = a * (1 - m) + torch.minimum(a, (p * 1.35).clamp(0, 1)) * m
    return f, a
def bluekey(I, f, a, B, on, held):   # a blue wall is told by its blue: hair, skin and silver have none
    k = I[:, 2:] - I[:, :1]; kb = (B[:, 2:] - B[:, :1]).clamp(min=.08); c = 1 - ((k - .02) / (kb * .94 - .02)).clamp(0, 1); c = torch.maximum(c, held)
    u = ((I - (1 - c) * B) / c.clamp(min=.06)).clamp(0, 1); u = torch.cat([u[:, :2], torch.minimum(u[:, 2:], u[:, :2].amax(1, keepdim=True) + .015)], 1)   # and no blue left in her own colour
    w = I.shape[-1]; L = lambda x: x.mean(1, keepdim=True); y, yb = L(I), L(B); big = lambda x, r: F.max_pool2d(x, 2 * r + 1, 1, r)
    # a JPG keeps colour coarser than light: beside dark hair the strands are told by how much darker than the wall they are, and take the hair's colour
    dark = ((c > .9) & (y < yb * .5)).float(); R = f * 0; got = c * 0
    for r in (w // 200, w // 60, w // 20, w // 8): n = blur(dark, r); v = blur(u * dark, r) / (n + 1e-6); z = ((n - .02) * 30).clamp(0, 1) * (1 - got); R = R + v * z; got = got + z
    R = R + (u * dark).sum((2, 3), keepdim=True) / (dark.sum() + 1e-6) * (1 - got); got = got * 0 + 1; R = R * .5 + L(R) * .5
    lit = -big(-((c > .9) & (y > yb * .58)).float(), max(1, w // 380)); lit = torch.maximum(lit, (((c > .75) & (y > yb * 1.04)) | ((c > .85) & (y > yb * .55) & (k < -.09))).float()); lit = blur(big(lit, w // 330), max(1, w // 700)); lit = torch.maximum((lit * 1.4).clamp(0, 1), held); hair = got * (1 - lit)   # not a cheek, an ear, a pearl, nor thin silver and gold
    d = ((yb - y) / (yb - L(R)).clamp(min=.1) - .07).clamp(0, 1) * 1.12; d = d.clamp(0, 1); sure = ((c - .9) * 11).clamp(0, 1) * ((yb * .66 - y) * 12).clamp(0, 1); d = d + (1 - d) * sure
    e = blur(c, 1); c = torch.maximum(((torch.minimum(c, e) - .5) / .46).clamp(0, 1), held); c = c * (1 - hair) + d * hair;   # a skin edge soft by a pixel, and a hair inside the photo's own mixed rim
    t = hair * (1 - sure); u = u * (1 - t) + R * t; u = u * (1 - hair) + u * ((L(R) * 1.6 + .08) / (L(u) + 1e-3)).clamp(max=1) * hair
    m = max(2, w // 220); q = c ** 8; near = blur(u * q, m) / (blur(q, m) + 1e-5); q = (-big(-c, max(1, w // 420))) ** 8; n = blur(q, m); z = ((n - .02) * 25).clamp(0, 1); near = near * (1 - z) + blur(u * q, m) / (n + 1e-5) * z   # an edge takes the skin's colour from further in, where the wall never reached
    t = ((.98 - c) * 3.5).clamp(0, 1) * (1 - hair); u = u * (1 - t) + near * t
    return f * (1 - on) + u * on, a * (1 - on) + c * on
def looked(I, src, tag):   # CACHE=<folder>: what the network said of a photo, kept while the rest is tuned
    d = os.environ.get('CACHE'); p = d and os.path.join(d, os.path.basename(src) + tag + '.pt')
    if p and os.path.exists(p): return torch.load(p).to(dev).float()
    x = look(I)
    if p: torch.save(x.half().cpu(), p)
    return x
def look(I):
    x = F.interpolate(I, (2048, 2048), mode='bicubic', align_corners=False).clamp(0, 1)
    return F.interpolate(net((x - M) / D)[-1].sigmoid().float(), I.shape[-2:], mode='bilinear', align_corners=False, antialias=True).clamp(0, 1)
JOBS = json.load(open(sys.argv[1]))   # [{src, out, fix}]
W = int(sys.argv[2]) if len(sys.argv) > 2 else 1000
with torch.inference_mode():
    for job in JOBS:
        src, out = job['src'], job['out']
        t = time.time(); im = ImageOps.exif_transpose(Image.open(src)).convert('RGB'); w, h = im.size
        I = torch.from_numpy(np.array(im)).to(dev).float().permute(2, 0, 1)[None] / 255
        # twice: as it is, which keeps white bows and lace whole, and with the wall darkened, which finds the edges of pale petals, pendants and strands
        plain = job.get('plain')   # a dark set or a garden behind her, not a pale wall: nothing to work out from its colour
        a = looked(I, src, '-1'); g = looked(I ** (.6 if plain else 2.4), src, '-2'); s = ((a - .75) / .22).clamp(0, 1); s = s * s * (3 - 2 * s); a = a * s + g * (1 - s)
        B = wall(I, a, w)
        # what this pixel's colour alone proves: the least of her there must be for the wall to look like this
        low = ((B - I) / (B + 1e-3)).clamp(0, 1).amax(1, keepdim=True); low = ((blur(low, 1) * .35 + low * .65 - .09) / .8).clamp(0, 1) * (0 if plain else 1)
        k = w // 60; near = blur((F.max_pool2d((a > .5).float(), 2 * k + 1, 1, k)), k // 2)
        Y, X = torch.meshgrid(torch.linspace(0, 1000, h, device=dev), torch.linspace(0, 1000, w, device=dev), indexing='ij')
        held = a * 0; lock = a * 0; spare = a * 0; deep = a * 0; mine = a * 0; blue = a * 0; never = a * 0; lines = []
        for one in job.get('fix') or []:
            raw = one
            if isinstance(one, dict) and 'line' in one: lines.append(one['line']); continue
            gone = isinstance(one, dict) and 'gone' in one; keep = isinstance(one, dict) and 'keep' in one; own = isinstance(one, dict) and 'own' in one; strand = isinstance(one, dict) and 'strand' in one; one = next(iter(one.values())) if isinstance(one, dict) else one
            if isinstance(one[0], list):   # an outline
                p = Image.new('L', (w, h)); ImageDraw.Draw(p).polygon([(x * w / 1000, y * h / 1000) for x, y in one], fill=255)
                q = torch.from_numpy(np.array(p.filter(ImageFilter.GaussianBlur(w / 900)))).to(dev).float()[None, None] / 255
                if isinstance(raw, dict) and 'deep' in raw: deep = torch.maximum(deep, q); continue
                if isinstance(raw, dict) and 'blue' in raw: blue = torch.maximum(blue, q); continue
                if isinstance(raw, dict) and 'mine' in raw: mine = torch.maximum(mine, q); continue
                if isinstance(raw, dict) and 'spare' in raw: spare = torch.maximum(spare, q); continue
                if strand:
                    y0, y1 = min(y for x, y in one), max(y for x, y in one); q = q * ((Y - y0) / (.3 * (y1 - y0))).clamp(0, 1)
                    b = torch.quantile(I[:, :, int((y1 - .3 * (y1 - y0)) * h / 1000):int((y1 - .08 * (y1 - y0)) * h / 1000)], .7, dim=2, keepdim=True).expand_as(I); b = blur(b, max(1, w // 400))
                    l = ((b - I) / (b + 1e-3)).clamp(0, 1); l = l.amax(1, keepdim=True) * .5 + l.mean(1, keepdim=True) * .5; l = ((l - .03) / .4).clamp(0, 1)
                    l = l * ((blur(l, max(2, w // 220)) - .07) * 9).clamp(0, 1); a = a * (1 - q) + q * l   # not the specks and hairs that hang by themselves
                    m = ((q > .3) & (l > .9))[0, 0]; tint = torch.stack([c[m].median() for c in I[0]]).view(1, 3, 1, 1) if m.any() else b * .5
                    B = B * (1 - q) + b * q; low = low * (1 - q); held = torch.maximum(held, q); lock = torch.maximum(lock, q); continue
                if keep: a = torch.maximum(a, q); held = torch.maximum(held, q); continue
                if own:
                    m = (F.max_pool2d(q, 2 * (w // 40) + 1, 1, w // 40)[0, 0] > .5) & (a[0, 0] < .02); b = torch.stack([c[m].median() for c in I[0]]).view(1, 3, 1, 1)   # the wall round it
                    l = (((I - b).abs().amax(1, keepdim=True) - .035) / .07).clamp(0, 1); n = w // 300; l = -F.max_pool2d(-F.max_pool2d(l, 2 * n + 1, 1, n), 2 * n + 1, 1, n)
                    a = torch.maximum(a, blur(l, 1) * q); held = torch.maximum(held, q); continue
                if gone: a = a * (1 - q); low = low * (1 - q); never = torch.maximum(never, q); continue
                m = q[0, 0] > .5; b = torch.stack([torch.quantile(c[m], .85) for c in I[0]]).view(1, 3, 1, 1)   # the wall there, in her hair's shade
                l = ((b - I) / (b + 1e-3)).clamp(0, 1).amax(1, keepdim=True); a = a * (1 - q) + q * torch.minimum(a, ((l - .12) / .75).clamp(0, 1)); B = B * (1 - q) + b * q; low = low * (1 - q) + q * a; continue
            x, y, r = one; q = ((abs(r) - ((X - x) ** 2 + (Y - y) ** 2).sqrt()) / 4 + .5).clamp(0, 1)[None, None]
            a = a * (1 - q) + q * (low if r > 0 else 1); held = held if r > 0 else torch.maximum(held, q)
        a = torch.maximum(a, low * near)
        # a thin strand is dark hair with wall between: where solid dark hair is beside it, its share is what the colour proves
        solid = (a > .97).float(); r = w // 45; n = blur(solid, r); own = blur(I * solid, r) / (n + 1e-4); lum = own.mean(1, keepdim=True)
        hair = (1 - held) * ((.5 - lum) * 5).clamp(0, 1) * (n * 20).clamp(0, 1) * ((.62 - a) * 6).clamp(0, 1) * (0 if plain else .65)
        cap = low / (1 - (lum / B.mean(1, keepdim=True)).clamp(0, .45)); cap = (blur(cap, 1) * 1.08).clamp(0, 1); a = a * (1 - hair) + torch.minimum(a, cap) * hair
        f, b = fuse(I, a, I, I, 45); f, _ = fuse(I, a, f, b if plain else B, 3)
        u = ((I - (1 - a) * B) / a.clamp(min=.05)).clamp(0, 1); f = f * (1 - hair) + torch.minimum(u, f) * hair
        if lock.any():
            u = ((I - (1 - a) * B) / a.clamp(min=.05)).clamp(0, 1); y = (u.mean(1, keepdim=True) / tint.mean()).clamp(.75, 1.35); f = f * (1 - lock) + (tint * y * .8 + u * .2).clamp(0, 1) * lock   # the lock's own brown: worked out from a thin hair alone it comes out orange
        f = even(f, a, B, held) if not plain else f
        if job.get('tint'): f, a = tint(I, f, a, B, held, spare, deep, job['tint'] == 'soft', mine)
        if blue.any(): f, a = bluekey(I, f, a, B, blur(blue, max(1, w // 400)), held); a = a * (1 - never)
        for wide, *pts in lines:   # a wire of an earring too thin to be told from the wall: drawn over by hand, in the photo's own light and the metal's own colour
            z = 4; p = Image.new('L', (w * z, h * z)); ImageDraw.Draw(p).line([(x * w * z / 1000, y * h * z / 1000) for x, y in (e for e in pts if e != 'gold')], fill=255, width=round(wide * w * z / 1000), joint='curve')
            q = torch.from_numpy(np.array(p.resize((w, h), Image.BOX))).to(dev).float()[None, None] / 255; k = I[:, 2:] - I[:, :1]; own = ((k < .02) * q); y = I.mean(1, keepdim=True)
            metal = (I * own).sum((2, 3), keepdim=True) / (own.sum() + 1e-4) if own.sum() > 3 else I.new_tensor([.62, .6, .57]).view(1, 3, 1, 1); metal = metal / metal.mean()
            if 'gold' in pts: metal = I.new_tensor([1.2, 1.02, .72]).view(1, 3, 1, 1); y = y * .92 - .06
            v = (k / .1).clamp(0, 1) if 'gold' not in pts else ((k + .2) / .2).clamp(0, 1); u = (I * (1 - v) + y * metal * v).clamp(0, 1); f = f * (1 - q) + u * q; a = torch.maximum(a, q)
        a = ((a - .012) / .976).clamp(0, 1)
        o = (torch.cat([f, a], 1)[0].permute(1, 2, 0).cpu().numpy() * 255 + .5).astype('uint8'); o = Image.fromarray(o, 'RGBA') if False else Image.fromarray(o)
        s = min(w, h); o = o.crop(((w - s) // 2, 0, (w - s) // 2 + s, s)) if w != h else o
        o.resize((W, W), Image.LANCZOS).save(out); print(os.path.basename(out), w, h, round(time.time() - t, 1), flush=True)
