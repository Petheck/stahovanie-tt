import numpy as np, json
def smooth(c,sig,keep):
    n=len(c); r=int(3*sig)+1; k=np.exp(-0.5*(np.arange(-r,r+1)/sig)**2); k/=k.sum()
    out=np.zeros_like(c)
    for j,kk in zip(range(-r,r+1),k): out+=kk*np.roll(c,-j,0)
    out[keep]=c[keep]; return out
def dp(c,eps):
    keep=np.zeros(len(c),bool); keep[0]=keep[-1]=True; st=[(0,len(c)-1)]
    while st:
        i,j=st.pop()
        if j<=i+1: continue
        p=c[i];q=c[j];d=q-p;L=np.hypot(*d)+1e-12;seg=c[i+1:j]
        dist=np.abs((seg[:,0]-p[0])*d[1]-(seg[:,1]-p[1])*d[0])/L
        k=np.argmax(dist)
        if dist[k]>eps: m=i+1+k;keep[m]=True;st+= [(i,m),(m,j)]
    return c[keep]
res={}
for name in ['outline','handle']:
    c=np.load(('knife_' if name=='outline' else 'knife_')+name+'.npy')
    corners=list(np.load(name+'_corners.npy'))
    # keep windows around corners unsmoothed
    keep=[]
    for i in corners: keep+= [ (i+d)%len(c) for d in range(-2,3)]
    cs=smooth(c,4.0,keep)   # sigma 4 samples = 0.5px
    # rotate start to a corner so DP keeps it
    s0=corners[0]; cs=np.roll(cs,-s0,0)
    h=len(cs)//2
    p=np.vstack([dp(cs[:h+1],0.06)[:-1],dp(np.vstack([cs[h:],cs[:1]]),0.06)[:-1]])
    # ensure CCW in image coords? just store
    res[name]=[round(float(v),2) for xy in p for v in xy]
    print(name,len(p))
json.dump(res,open('knife_poly.json','w'))
