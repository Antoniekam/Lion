import subprocess,os
sc="ABCDEFGHI"; n={s:len(os.listdir(f'/tmp/f{s}')) for s in sc}
fd=0.5; args=['ffmpeg','-loglevel','error','-y']
for s in sc: args+=['-framerate','30','-i',f'/tmp/f{s}/%05d.jpg']
f=[];prev='[0:v]';off=0
for i in range(1,len(sc)):
    off+=n[sc[i-1]]/30-fd; t='fadeblack' if sc[i] in 'FI' else 'fade'
    f.append(f'{prev}[{i}:v]xfade=transition={t}:duration={fd}:offset={off:.3f}[v{i}]'); prev=f'[v{i}]'
f.append(f'{prev}fade=t=in:st=0:d=0.8,format=yuv420p[vo]')
args+=['-filter_complex',';'.join(f),'-map','[vo]','-c:v','libx264','-crf','19','-preset','medium','-r','30','/tmp/trailer_silent.mp4']
subprocess.run(args,check=True)
subprocess.run(['ffmpeg','-loglevel','error','-y','-i','/tmp/trailer_silent.mp4','-i','/tmp/score.wav','-filter_complex','[1:a]acompressor=threshold=-24dB:ratio=4:attack=5:release=200,loudnorm=I=-15:TP=-1.5:LRA=9[a]','-map','0:v','-map','[a]','-c:v','copy','-c:a','aac','-b:a','192k','-shortest','-movflags','+faststart','/tmp/trailer_v1.mp4'],check=True)
print('ok')
