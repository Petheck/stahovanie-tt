import numpy as np, cv2
from PIL import Image
im=np.array(Image.open('refs/baterka.webp').convert('RGB')).astype(np.float32)
lum=im.mean(2)
m=(lum<238).astype(np.uint8)
m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8))
n,lab,stats,_=cv2.connectedComponentsWithStats(m)
k=1+np.argmax(stats[1:,4]); m=(lab==k).astype(np.uint8)
# fill holes
cs,_=cv2.findContours(m,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)
mf=np.zeros_like(m); cv2.drawContours(mf,cs,-1,1,-1)
ys,xs=np.where(mf>0)
pts=np.stack([xs,ys],1).astype(np.float64)
mean=pts.mean(0); u,s,vt=np.linalg.svd(pts-mean,full_matrices=False)
ax=vt[0]; 
if ax[0]>0: ax=-ax   # axis pointing from tail (upper right) to head (lower left)?
print('mean',mean,'axis',ax, 'angle deg', np.degrees(np.arctan2(ax[1],ax[0])))
perp=np.array([-ax[1],ax[0]])
t=(pts-mean)@ax; q=(pts-mean)@perp
print('t range',t.min(),t.max(),'len',t.max()-t.min())
bins=np.arange(np.floor(t.min()),np.ceil(t.max())+1,8)
for b0,b1 in zip(bins[:-1],bins[1:]):
    sel=(t>=b0)&(t<b1)
    if sel.sum()==0: continue
    print('%7.1f  qmin %7.1f qmax %7.1f  w %6.1f  c %6.1f'%((b0+b1)/2,q[sel].min(),q[sel].max(),q[sel].max()-q[sel].min(),(q[sel].max()+q[sel].min())/2))
np.save('torch_mask.npy',mf)
