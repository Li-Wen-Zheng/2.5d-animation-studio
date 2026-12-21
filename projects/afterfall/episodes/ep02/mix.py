"""EP02 离线混音。用 Python、numpy、scipy、soundfile 从原始音源复建 48 kHz 主轨。
在仓库根目录先用 genny render projects/afterfall/episodes/ep02/assets/ep02_piano_spec.json 渲染钢琴。
"""
import json
import math
from pathlib import Path
import numpy as np
import soundfile as sf
from scipy import signal, ndimage
from voices import assets, voices, lines

sr, fps, length = 48000, 24, 54
frame = sr // fps
size = length * sr
shared = Path(__file__).resolve().parents[4] / 'shared/audio'
rng = np.random.default_rng(708)
dialog, room, foley, inner = [np.zeros(size) for _ in range(4)]
times = np.arange(size) / sr
jaw = {}

def load(path, speed=1):
    x,s = sf.read(path,always_2d=True)
    x = x.mean(axis=1)
    d = round(s*speed)
    return signal.resample_poly(x,sr,d) if d!=sr else x

def env(points):
    return np.interp(times,*zip(*points))

def fade(x,head=.003,tail=.012):
    l,r=min(len(x),int(sr*head)),min(len(x),int(sr*tail))
    if l: x[:l]*=np.linspace(0,1,l)
    if r: x[-r:]*=np.linspace(1,0,r)
    return x

def eq(x,lo,hi):
    return signal.sosfilt(signal.butter(2,[lo,hi],btype='bandpass',fs=sr,output='sos'),x)

def peak(x):
    return x/max(1e-6,abs(x).max())

def add(stem,f,x,level=1):
    n=round(f*frame)
    count=min(len(x),size-n)
    stem[n:n+count]+=x[:count]*level

def trim(x,threshold=.011):
    found=np.flatnonzero(abs(x)>abs(x).max()*threshold)
    return fade(x[max(0,found[0]-370):found[-1]+1000],.002,.017)

# 按实录的声母与韵母切换。标记用相对录音的帧号，空格由干声包络自动闭口。
shapes={
    'daughter01':'0A', 'stop':'0E 4U 7A', 'deny':'0A 4E 8A 12E 16E 19O 23E 27U 31O 36A 41E',
    'night':'0O 3M 4A 9A 14E 19A','mom':'0F 1A 6O 12E 16O 19M 20A',
    'door':'0E 3U 6E 9M 10E 15A 18O 21M 22E','twice':'0O 5A 8O 10E 12A 18A',
    'then':'0A 6O 11U 14E 18U 20O','away':'0E 5M 6E 27U 30A 35E 37A',
    'safeGirl':'0E 7U 10A 16A 20O','safeDad':'0E 7U 9A 16A 19O',
    'who':'0U 3E 8A 10O 13E 16M 17E 20E',
    'family':'0U 3O 6A 10M 11E 33E 37M 38U 42U 46A 51E 54E',
    'you':'0E', 'yesterday':'0U 2O 5E 7A 16O 19A 23E',
    'taught':'0E 3E 7O 10M 11E 13A 17E 21E'
}

def lips(name,actor,start,x,speed):
    # 10 毫秒一格，以低中频振幅控制颌部，擦音高频控制展唇宽度。
    y=np.pad(x,(0,(-len(x))%480)).reshape(-1,480)
    energy=np.sqrt(np.mean(y*y,axis=1))
    spec=abs(np.fft.rfft(y*np.hanning(480)))**2
    hiss=spec[:,30:95].sum(axis=1)/(spec.sum(axis=1)+1e-10)
    level=np.clip(energy/np.percentile(energy,92),0,1)**.57
    level=ndimage.gaussian_filter1d(level*(1-.48*hiss),1.55)
    knots=[(int(s[:-1]),s[-1]) for s in shapes[name].split()]
    out=jaw.setdefault(actor,{})
    for n in range(math.ceil(len(x)/frame)):
        at=min(len(level)-1,round((n+.45)*100/fps))
        vowel=next(v for t,v in reversed(knots) if n*speed>=t)
        op=level[at]
        if op<.085 or vowel=='M': continue
        if hiss[at]>.63: vowel='E'
        if name=='away': op*=.85+.10*np.sin(n*2.35)
        out[start+n]=vowel+str(max(1,min(12,round(1+11*op))))

for take,actor,a,b,_,_ in lines:
    name=take.removesuffix('Full')
    speed={'away':.92,'safeDad':.87,'taught':.97,'today':.98}.get(name,1)
    dry=trim(load(voices/(take+'.mp3'),speed))
    # 录制完整短句使「着」正确读 zháo，淡出末尾的引导字「了」。
    if take.endswith('Full'):
        end=.96 if actor=='crowd_3' else .91
        dry=fade(dry[:round(sr*end/speed)],.002,.075)
    dry=fade(eq(dry[:(b-a+1)*frame],83,10800))
    if actor!='inner': lips(name,actor,a,dry,speed)
    if actor=='infected':
        t=np.arange(len(dry))/sr
        # 压住喉音，保留辅音与两段气口。
        dry=eq(dry*(1+.13*np.sin(2*np.pi*31*t)),74,5700)
        dry+=.095*eq(rng.standard_normal(len(t)),300,3200)*ndimage.uniform_filter1d(abs(dry),900)
    x=np.tanh(peak(dry)*1.85)
    active=x[abs(x)>.033]
    target={'safeGirl':.111,'safeDad':.099,'daughter01':.121,'then':.121,'you':.161,'stop':.159}.get(name,.14)
    add(inner if actor=='inner' else dialog,a,x,target/np.sqrt(np.mean(active**2)))
    print(name,a,round(a+len(x)/frame,1))

(assets/'voice-frames.js').write_text('// 由 mix.py 从五条对白干声生成。数字表示 12 档开合。\nexport const voiceFrames = '+json.dumps(jaw,separators=(',',':'))+'\n',encoding='utf8')

def impact(f,kind,i,level,speed=1):
    x=load(shared/f'packs/impact-sounds/Audio/{kind}_{i:03}.ogg',speed)
    add(foley,f,peak(trim(x,.021)),level)

def effect(f,name,level,speed=1,duration=6):
    x=load(shared/'sfx'/(name+'.wav'),speed)
    add(foley,f,peak(fade(x[:int(duration*sr)],.002,.06)),level)

def air(f,secs,gain,lo,hi):
    x=eq(rng.standard_normal(int(sr*secs)),lo,hi)
    add(foley,f,peak(x)*np.sin(np.linspace(0,np.pi,len(x)))**2,gain)

def resonance(f,freqs,gain,decay):
    t=np.arange(int(sr*decay*5))/sr
    x=sum(np.sin(2*np.pi*freq*t)*np.exp(-t*(1+.27*i)/decay)/(1+i*.49) for i,freq in enumerate(freqs))
    add(foley,f,peak(fade(x,.0015,.02)),gain)

# 通风井、远处避难者和衣物，给暗号与反转留白。
for name,level,speed in [('bunker_vent_drone',.038,.92),('crowd_walla_bed',.017,.94)]:
    bed=peak(eq(load(shared/'sfx'/(name+'.wav'),speed),49,1550))
    for j in range(0,size,len(bed)-sr//3):
        add(room,j/frame,fade(bed.copy(),.17,.16),level)
room*=env([(0,.9),(4,.72),(16,.44),(22,.45),(25.8,.12),(26.6,1),(30,.58),(33,.2),(37,.28),(41,.73),(45,.6),(46,.08),(49,.34),(53.2,0)])
effect(0,'crowd_zh_murmur',.021,.97,3.7)
effect(0,'geiger_ambient',.018,1,2.1)
effect(17,'card_flip',.115,.88)
for f in [7,13,25]:
    impact(f,'impactPlate_medium',f%5,.095,.87)
for f in [33,85,101,142,216,353,386,435,620,650,695,769,919,950,1083,1198]:
    air(f,.19,.011,480,3800)
for i,f in enumerate([47,55,67,77,89,111,122,133,146,360,375,389,608,620,629,644,655,723,749,778,799,923,942,960,989,1004,1018,1032,1047,1062,1076,1091]):
    impact(f,'footstep_concrete',i%5,.096 if f<148 or 625<f<662 else .066,[1.03,.96,1,.91][i%4])
for i,f in enumerate([48,57,78,234,243,264,404,413]):
    child=i>=6
    impact(f,'impactWood_medium',i%3,.172 if child else .146,1.27 if child else .94)
    impact(f,'impactPlate_light',i%3,.172 if child else .147,1.22 if child else 1.05)
    resonance(f,[392,735,1829] if child else [215,432,1240],.062,.045 if child else .061)
    if i in (2,5): impact(f+1,'impactPlate_light',1,.023,.75)
effect(451,'door_creak',.042,.83,1.2)
air(483,.62,.015,225,1890)
effect(562,'heartbeat_slow',.105,.95,2.43)
air(602,.58,.039,400,1900)

# 扑网是金属冲撞，截腕是衣料、皮肉和短促的低频，二者的材质不同。
air(624,.58,.10,80,1340)
effect(630,'monster_growl',.128,.97,1.26)
effect(637,'crowd_zh_panic',.068,1,1.26)
impact(638,'impactPlate_heavy',1,.62,.77)
impact(638,'impactPlate_medium',2,.34,.79)
resonance(638,[58,103,241],.48,.235)
for j,f in enumerate([639,641,643,646,650,656,664]):
    impact(f,'impactPlate_light',j%4,.214*.74**j,1.35+j*.079)
air(666,.407,.19,134,2150)
impact(676,'impactPunch_heavy',1,.49,.88)
impact(676,'impactSoft_heavy',3,.33,1)
resonance(676,[77,131],.41,.117)
air(681,.26,.073,450,4700)
for f in [710,721,736,743,915,947]:
    impact(f,'impactPlate_light',f%5,.044,.92+f%5*.11)
air(730,.74,.036,180,1800)
air(790,.37,.029,450,1870)
impact(940,'impactGeneric_light',1,.095,1.14)
air(1200,.37,.02,560,3400)
effect(1229,'heartbeat_slow',.135,.93,1.79)

# 稀疏早期反射与阻尼尾声。07 的内心独白保持近距离干声。
t=np.arange(int(.94*sr))/sr
ir=eq(rng.normal(size=len(t)),160,4400)*np.exp(-t*7)
ir[:int(.061*sr)]=0
ir*=.078/np.linalg.norm(ir)
for dt,amp in [(.037,.094),(.064,-.052),(.091,.038)]: ir[round(dt*sr)]+=amp
acoustic=dialog+foley
close=acoustic+signal.fftconvolve(acoustic,ir)[:size]+inner+room

# 最后加入第一集的毡音钢琴。将暗号的 9 帧、21 帧间距写进旋律，门响时、合说与指认前撤掉琴声。
music=load(assets/'ep02_piano.wav')[:size]
piano=env([(0,.73),(.67,.52),(1.46,0),(3.63,0),(3.77,1),(8.62,.8),(9.52,0),
           (11.18,0),(11.43,.96),(15.48,.74),(16.32,0),(18.12,0),(18.4,1),
           (23.54,.85),(25.6,0),(26.49,0),(26.57,.85),(29.6,.89),(31.16,0),
           (36.48,0),(36.7,1),(44.51,1),(45.76,0),(47.07,0),(47.23,.82),(52.67,1),(53.48,0)])
vocal=ndimage.maximum_filter1d(abs(dialog+inner)[::480],size=34)
duck=1-.52*ndimage.gaussian_filter1d(np.clip(vocal/.215,0,1),9)
music=peak(music)*piano*np.repeat(duck,480)*.195
mix=close+music
mix*=env([(0,0),(.016,1),(53.37,1),(53.5,0)])
master=.92*np.tanh(mix*1.52)
assert len(master)==2592000 and np.isfinite(master).all()
assert not np.any(master[1284*frame:])
sf.write(assets/'ep02_master.wav',master,sr,subtype='PCM_16')
print('54s mono | peak %.2f dB | RMS %.2f dB'%(20*np.log10(abs(master).max()),10*np.log10(np.mean(master**2))))
