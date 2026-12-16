import numpy as np, cv2, json
from PIL import Image, ImageDraw
outline=np.load('knife_outline.npy'); handle=np.load('knife_handle.npy')
def turning(c, w):
    n=len(c); a=np.roll(c,w,0); b=np.roll(c,-w,0)
    v1=c-a; v2=b-c
    ang=np.arctan2(v1[:,0]*v2[:,1]-v1[:,1]*v2[:,0], (v1*v2).sum(1))
    return ang
def smooth_closed(c, sigma, keep):
    n=len(c); out=c.copy()
    r=int(3*sigma)+1; k=np.exp(-0.5*(np.arange(-r,r+1)/sigma)**2); k/=k.sum()
    for i in range(n):
        # find nearest corner distance; reduce sigma near corners
        acc=np.zeros(2); wsum=0
        for j,kk in zip(range(-r,r+1),k):
            # stop at corners: do not mix across a keep index
            out_i=(i+j)%n
            acc+=kk*c[out_i]; wsum+=kk
        out[i]=acc/wsum
    for i in keep: out[i]=c[i]
    return out
def dp(c, eps):
    # Douglas-Peucker on open polyline
    c=np.asarray(c)
    if len(c)<3: return c
    st=[(0,len(c)-1)]; keep=np.zeros(len(c),bool); keep[0]=keep[-1]=True
    while st:
        i,j=st.pop()
        if j<=i+1: continue
        p=c[i]; q=c[j]; d=q-p; L=np.hypot(*d)+1e-12
        seg=c[i+1:j]
        dist=np.abs((seg[:,0]-p[0])*d[1]-(seg[:,1]-p[1])*d[0])/L
        k=np.argmax(dist)
        if dist[k]>eps:
            m=i+1+k; keep[m]=True; st.append((i,m)); st.append((m,j))
    return c[keep]
for name,c in [('outline',outline),('handle',handle)]:
    # contour pts in 1/8 px steps; corner detection with window 12 (=1.5px)
    ang=turning(c,12)
    corners=[i for i in range(len(c)) if abs(ang[i])>0.75 and abs(ang[i])>=np.abs(ang[max(0,i-6):i+7]).max()]
    print(name, len(c), 'corners', len(corners))
    np.save(name+'_corners.npy', np.array(corners))
    print([tuple(np.round(c[i],1)) for i in corners][:80])
