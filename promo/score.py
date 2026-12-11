import numpy as np, wave
SR=44100; D=59.0; N=int(SR*D); t=np.arange(N)/SR
rng=np.random.default_rng(7)
L=np.zeros(N); R=np.zeros(N)
def add(sig,start,pan=0.0,g=1.0):
    i=int(start*SR); j=min(N,i+len(sig)); s=sig[:j-i]*g
    L[i:j]+=s*np.sqrt((1-pan)/2); R[i:j]+=s*np.sqrt((1+pan)/2)
def env(n,a,d):
    e=np.ones(n); na=int(a*SR); e[:na]=np.linspace(0,1,na)
    e*=np.exp(-np.arange(n)/SR/d); return e
def lp(x,fc):
    X=np.fft.rfft(x); f=np.fft.rfftfreq(len(x),1/SR); X*=1/(1+(f/fc)**4); return np.fft.irfft(X,len(x))
cuts=[0,5.5,11.67,19.17,28.67,34.17,40.33,47.5,53.0]
# intensity curve
I=np.interp(t,[0,5,11,19,28,34,40,46,50,53,55,59],[.15,.25,.35,.55,.45,.6,.85,1,.7,.9,.5,0])
# drone: D2 + A2 + D3 with slow beating
f0=73.42
dr=sum(np.sin(2*np.pi*f*t+ph)*a for f,a,ph in [(f0,1,0),(f0*1.003,.6,1),(f0*1.5,.5,2),(f0*2,.35,.5),(f0*3,.12,1.3)])
dr*=0.16*(0.6+0.4*I)*np.clip(t/3,0,1)*np.clip((D-t)/3,0,1)
L+=dr; R+=dr*0.97
# wind
w=rng.standard_normal(N); w=np.convolve(w,np.ones(40)/40,'same'); w=w-np.convolve(w,np.ones(800)/800,'same')
wm=0.5+0.5*np.sin(2*np.pi*t/7.3)
L+=w*0.5*wm*(1.2-I); R+=np.roll(w,3000)*0.5*(1-wm*0.5)*(1.2-I)
# kalimba: D minor pentatonic plucks
scale=[293.66,349.23,392.0,440.0,523.25,587.33,698.46]
def pluck(f,dur=1.6):
    n=int(dur*SR); tt=np.arange(n)/SR
    s=np.sin(2*np.pi*f*tt)+0.35*np.sin(2*np.pi*f*2.01*tt)*np.exp(-tt*6)+0.15*np.sin(2*np.pi*f*5.4*tt)*np.exp(-tt*20)
    return s*env(n,0.003,0.45)
pat=[0,2,4,3,5,4,2,1]
beat=60/96
k=0; x=0.6
while x<34:
    if not (28.6<x<29.2):
        f=scale[pat[k%8]]*(0.5 if k%16>=8 else 1)
        add(pluck(f),x,pan=np.sin(k*1.7)*0.6,g=0.11 if x<19 else 0.07)
    k+=1; x+=beat*(1 if x<11 else 0.5)
# taiko
def taiko(g=1.0,f=58):
    n=int(1.4*SR); tt=np.arange(n)/SR
    ff=f*(1+1.2*np.exp(-tt*30)); ph=2*np.pi*np.cumsum(ff)/SR
    s=np.sin(ph)*np.exp(-tt*4.5)+0.5*rng.standard_normal(n)*np.exp(-tt*40)
    return s*g
def hat(g=.2):
    n=int(.12*SR); s=rng.standard_normal(n); s=s-np.convolve(s,np.ones(6)/6,'same'); return s*np.exp(-np.arange(n)/SR*45)*g
x=11.67; k=0
while x<53:
    inten=np.interp(x,t,I)
    if k%4==0: add(taiko(0.55*inten+0.1),x,pan=-0.1)
    if x>19 and k%4==2: add(taiko(0.35*inten,72),x,pan=0.2)
    if x>34 and k%2==1: add(taiko(0.22*inten,95),x,pan=-0.3)
    if x>28 and k%1==0: add(hat(0.05+0.09*inten),x+beat/4,pan=0.4)
    k+=1; x+=beat
# big hits on key cuts
for c,g in [(5.5,.5),(19.17,.7),(34.17,.8),(40.33,1),(47.5,.8),(53.0,1.2)]:
    add(taiko(g,48),c); add(taiko(g*.6,36),c+0.02,pan=0.3)
# string-like swell pad (saws through lowpass), chords Dm - Bb - F - C
chords=[(0,[146.83,174.61,220.0]),(19.17,[116.54,146.83,174.61]),(28.67,[174.61,220.0,261.63]),(34.17,[130.81,164.81,196.0]),(40.33,[146.83,174.61,220.0]),(47.5,[116.54,146.83,174.61]),(53.0,[146.83,220.0,293.66])]
pad=np.zeros(N)
for idx,(st,fs) in enumerate(chords):
    en=chords[idx+1][0] if idx+1<len(chords) else D
    i,j=int(st*SR),int(en*SR); tt=np.arange(j-i)/SR
    s=np.zeros(j-i)
    for f in fs:
        for det in (0.997,1.0,1.004):
            s+=2*((tt*f*det)%1)-1
    fade=np.minimum(1,np.minimum(tt/0.8,(en-st-tt)/0.6+0.2))
    pad[i:j]+=s*np.clip(fade,0,1)
pad=lp(pad,900)
pad*=0.045*np.clip((t-9)/8,0,1)*(0.3+I)*np.clip((D-t)/2.5,0,1)
L+=pad; R+=np.roll(pad,400)
# riser before 40.33 and 53
for c in (40.33,53.0):
    n=int(3*SR); tt=np.arange(n)/SR; s=rng.standard_normal(n); s=lp(s,2500)
    add(s*(tt/3)**2*0.5,c-3)
# master
m=np.max(np.abs(np.concatenate([L,R]))); L/=m*1.12; R/=m*1.12
fo=np.clip((D-t)/2.0,0,1); L*=fo; R*=fo
out=(np.stack([L,R],1)*32767).astype(np.int16)
with wave.open('/tmp/score.wav','wb') as wv:
    wv.setnchannels(2); wv.setsampwidth(2); wv.setframerate(SR); wv.writeframes(out.tobytes())
print('ok')
