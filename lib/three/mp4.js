/* A small MP4 writer for one H.264 track (the clip of a card, card3d.js): the frames the browser's own encoder made, laid down as a
   plain file with its index first, which every app takes. Nothing here knows about cards. */
const u8 = (...a) => Uint8Array.from(a), u16 = n => u8(n >> 8 & 255, n & 255), u32 = n => u8(n >>> 24, n >>> 16 & 255, n >>> 8 & 255, n & 255), txt = s => Uint8Array.from(s, c => c.charCodeAt(0));
const cat = l => { const out = new Uint8Array(l.reduce((a, x) => a + x.length, 0)); let p = 0; for(const x of l){ out.set(x, p); p += x.length; } return out; };
const box = (t, ...l) => { const b = cat(l); return cat([u32(b.length + 8), txt(t), b]); }, full = (t, v, f, ...l) => box(t, u32(v << 24 | f), ...l), zero = n => new Uint8Array(n);
const MATRIX = cat([0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000].map(u32));
const PRIM = { bt709:1, bt470bg:5, smpte170m:6 }, TRC = { bt709:1, smpte170m:6, 'iec61966-2-1':13 }, MTX = { rgb:0, bt709:1, bt470bg:5, smpte170m:6 };
/* chunks: [{ data, key, ts }] as they left the encoder, ts in microseconds; avcC: the decoder's description */
export function mp4(chunks, { W, H, fps, avcC, color }){
  const TS = 90000, step = Math.round(TS / fps), n = chunks.length, long = n * step, ms = Math.round(n * 1000 / fps), off = chunks.map((c, i) => Math.round(c.ts / 1e6 * fps - i) * step);
  const lang = u16(0x55c4), c = color || {}, col = PRIM[c.primaries] && MTX[c.matrix] !== undefined ? [box('colr', txt('nclx'), u16(PRIM[c.primaries]), u16(TRC[c.transfer] || 1), u16(MTX[c.matrix]), u8(c.fullRange ? 128 : 0))] : [];
  const avc1 = box('avc1', zero(6), u16(1), zero(16), u16(W), u16(H), u32(0x480000), u32(0x480000), u32(0), u16(1), zero(32), u16(24), u16(0xffff), box('avcC', avcC), ...col, box('pasp', u32(1), u32(1)));
  const moov = at => box('moov', full('mvhd', 0, 0, u32(0), u32(0), u32(1000), u32(ms), u32(0x10000), u16(0x100), zero(10), MATRIX, zero(24), u32(2)),
    box('trak', full('tkhd', 0, 3, u32(0), u32(0), u32(1), u32(0), u32(ms), zero(8), u16(0), u16(0), u16(0), u16(0), MATRIX, u32(W * 65536), u32(H * 65536)),
      box('mdia', full('mdhd', 0, 0, u32(0), u32(0), u32(TS), u32(long), lang, u16(0)), full('hdlr', 0, 0, u32(0), txt('vide'), zero(12), txt('video\0')),
        box('minf', full('vmhd', 0, 1, zero(8)), box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))),
          box('stbl', full('stsd', 0, 0, u32(1), avc1), full('stts', 0, 0, u32(1), u32(n), u32(step)),
            ...(off.some(x => x) ? [full('ctts', 1, 0, u32(n), ...off.map(x => cat([u32(1), u32(x)])))] : []),
            full('stss', 0, 0, u32(chunks.filter(x => x.key).length), ...chunks.map((x, i) => x.key ? u32(i + 1) : zero(0))),
            full('stsc', 0, 0, u32(1), u32(1), u32(n), u32(1)), full('stsz', 0, 0, u32(0), u32(n), ...chunks.map(x => u32(x.data.length))), full('stco', 0, 0, u32(1), u32(at)))))));
  const head = box('ftyp', txt('isom'), u32(512), txt('isomiso2avc1mp41')), at = head.length + moov(0).length + 8, body = chunks.reduce((a, x) => a + x.data.length, 0);
  return new Blob([head, moov(at), u32(body + 8), txt('mdat'), ...chunks.map(x => x.data)], { type:'video/mp4' }); }
