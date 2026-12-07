#!/usr/bin/env node
/* Pictures or clips side by side, at the first one's height, with a white gap between: before | after, or A | B | C.
 *   node .claude/tools/side-by-side.mjs <out.jpg|out.mp4> <first> <second> [more …]
 * Clips play together; one that ends first holds its last frame. Pictures into a picture, clips into a clip.
 */
import { execFileSync } from 'node:child_process';
const [out, ...ins] = process.argv.slice(2);
if(!out || ins.length < 2){ console.error('usage: side-by-side.mjs <out.jpg|out.mp4> <a> <b> [more]'); process.exit(2); }
const GAP = 24;
const h = +execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=height', '-of', 'csv=p=0', ins[0]]).toString().trim() & ~1;
const video = /\.(mp4|mov|m4v|webm)$/i.test(out);
const parts = ins.map((_, i) => `[${i}:v]${video ? 'fps=30,' : ''}scale=-2:${h},setsar=1${i < ins.length - 1 ? `,pad=iw+${GAP}:ih:0:0:white` : ''}[v${i}]`);
const filter = parts.join(';') + ';' + ins.map((_, i) => `[v${i}]`).join('') + `hstack=inputs=${ins.length}${video ? ',format=yuv420p' : ''}[out]`;
const args = ['-y', '-loglevel', 'error', ...ins.flatMap(f => ['-i', f]), '-filter_complex', filter, '-map', '[out]'];
if(video) args.push('-c:v', 'libx264', '-crf', '21', '-preset', 'slow', '-movflags', '+faststart', '-an');
else args.push('-frames:v', '1', '-q:v', '3');
execFileSync('ffmpeg', [...args, out]);
console.log(out);
