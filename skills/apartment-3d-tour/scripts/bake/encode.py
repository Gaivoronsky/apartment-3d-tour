# Turns the baker's float maps into the WebP pictures embedded in the page: value = scale * (texel/255)^2
import numpy as np, json, sys, os
from PIL import Image
os.chdir(sys.argv[1])  # the folder light/<design>-<layout>
def load(name,kind):
    import struct
    W,H=struct.unpack('ii',open(kind+'.bin','rb').read(8)); return np.fromfile(name+'.raw',np.float32).reshape(H,W,4)
def fill(a):
    ok=a[...,3]>.5; v=np.where(ok[...,None],a[...,:3],0); w=ok.astype(np.float32); out=v.copy(); have=ok.copy()
    for it in range(4): # grow the charts into the gaps between them
        s=np.zeros_like(out); c=np.zeros_like(w)
        for dy,dx in ((0,1),(0,-1),(1,0),(-1,0),(1,1),(1,-1),(-1,1),(-1,-1)):
            m=np.roll(have,(dy,dx),(0,1)); s+=np.roll(out,(dy,dx),(0,1))*m[...,None]; c+=m
        new=(~have)&(c>0); out[new]=s[new]/c[new][:,None]; have|=new
    out[~have]=np.median(out[have],0); return out
q=int(sys.argv[2]) if len(sys.argv)>2 else 90
res=[]
for name,kind,raw in (('cut-sky','cut','cut-dusk'),('cut-lamp','cut','cut-lamp'),('full-lamp','full','full-lamp'),('full-shut','full','shut-dusk'),('full-dusk','full','full-dusk')):
    if not os.path.exists(raw+'.raw'): continue
    a=fill(load(raw,kind)); m=a.max(2); scale=min(float(np.percentile(m,99.7))*1.15,{'full-shut':.22,'full-dusk':.75,'full-lamp':1.1}.get(name,9))
    a=a*np.minimum(1,scale/np.maximum(m,1e-6))[...,None]; im=np.sqrt(np.clip(a/scale,0,1)); Image.fromarray((im*255+.5).astype(np.uint8)).save(name+'.webp',quality=q,method=6)
    res.append(dict(name=name,file=name+'.webp',scale=scale,sig=open(kind+'.sig').read())); print(name,im.shape,'scale %.3f'%scale,'median %.4f'%np.median(m),os.path.getsize(name+'.webp')//1024,'KB')
json.dump(res,open('maps.json','w'))
for old in ('cut-day','full-day'): # maps of earlier versions, with a sun baked into them
    if os.path.exists(old+'.webp'): os.remove(old+'.webp')
