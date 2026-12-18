#!/usr/bin/env python3
# Monteert het uitlegfilmpje: python3 montage.py <map met f_<scene>/*.jpg> <map met stem/<scene>.wav> <muziek.mp3> <savanne.mp3> <uit.mp4>
# Zonder stem: geef als stemmap "-" op.
import sys, os, glob, subprocess, json
fr, vo, music, amb, out = sys.argv[1:6]
FPS = 30
scenes = sorted(os.path.basename(d)[2:] for d in glob.glob(fr + '/f_*') if os.path.isdir(d))
def run(a): subprocess.run(a, check=True)
parts, off, t = [], {}, 0.0
for i, s in enumerate(scenes):
    n = len(glob.glob(f'{fr}/f_{s}/*.jpg')); off[s] = t; t += n / FPS
    vf = []
    if i > 0: vf.append('fade=t=in:st=0:d=0.3')
    if i < len(scenes) - 1: vf.append(f'fade=t=out:st={n / FPS - 0.3:.3f}:d=0.3')
    p = f'{fr}/v_{s}.mp4'; parts.append(p)
    run(['ffmpeg', '-v', 'error', '-y', '-framerate', str(FPS), '-i', f'{fr}/f_{s}/%05d.jpg', '-vf', ','.join(vf) or 'null',
         '-c:v', 'libx264', '-preset', 'slow', '-b:v', '5500k', '-maxrate', '9M', '-bufsize', '18M', '-pix_fmt', 'yuv420p', '-r', str(FPS), p])
open(f'{fr}/list.txt', 'w').write(''.join(f"file '{os.path.abspath(p)}'\n" for p in parts))
run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', f'{fr}/list.txt', '-c', 'copy', f'{fr}/video.mp4'])
json.dump({'offsets': off, 'total': t}, open(f'{fr}/offsets.json', 'w'), indent=1)
ins = ['-stream_loop', '-1', '-i', music, '-stream_loop', '-1', '-i', amb]
voiced = vo != '-'
mv = 0.13 if voiced else 0.5
f = [f'[0:a]atrim=0:{t:.2f},volume={mv},afade=t=in:d=2,afade=t=out:st={t - 4:.2f}:d=4[m]',
     f'[1:a]atrim=0:{t:.2f},volume=0.22,afade=t=in:d=2,afade=t=out:st={t - 3:.2f}:d=3[a]']
mix = ['[m]', '[a]']
if voiced:
    for k, s in enumerate(scenes):
        ins += ['-i', f'{vo}/{s}.wav']
        f.append(f'[{k + 2}:a]aresample=44100,adelay={int((off[s] + 0.6) * 1000)}:all=1,volume=1.5[v{k}]'); mix.append(f'[v{k}]')
f.append(''.join(mix) + f'amix=inputs={len(mix)}:normalize=0:duration=first,loudnorm=I=-16:TP=-1.5:LRA=11[o]')
run(['ffmpeg', '-v', 'error', '-y', *ins, '-filter_complex', ';'.join(f), '-map', '[o]', '-ar', '44100', '-c:a', 'aac', '-b:a', '192k', '-t', f'{t:.2f}', f'{fr}/audio.m4a'])
run(['ffmpeg', '-v', 'error', '-y', '-i', f'{fr}/video.mp4', '-i', f'{fr}/audio.m4a', '-c', 'copy', '-movflags', '+faststart', '-shortest', out])
print('klaar', out, round(t, 1), 's')
