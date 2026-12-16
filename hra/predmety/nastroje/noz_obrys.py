import numpy as np, cv2, json
from PIL import Image, ImageDraw
im=np.array(Image.open('refs/noz.png').convert('RGBA')).astype(np.float32)
rgb=im[...,:3]; a=im[...,3]/255.0
lum=0.299*rgb[...,0]+0.587*rgb[...,1]+0.114*rgb[...,2]
UP=8
def contours(mask_f, thr=0.5):
    # subpixel-ish: upsample the soft mask, then contour
    m=cv2.resize(mask_f.astype(np.float32),None,fx=UP,fy=UP,interpolation=cv2.INTER_CUBIC)
    b=(m>thr).astype(np.uint8)
    cs,_=cv2.findContours(b,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE)
    out=[]
    for c in cs:
        c=c[:,0,:].astype(np.float64)
        c=(c+0.5)/UP-0.5
        out.append(c)
    return out
cs=contours(a)
cs.sort(key=lambda c:-len(c))
print('alpha contours', [len(c) for c in cs[:5]])
outline=cs[0]
# handle: dark & opaque, smooth the luminance a bit
lumb=cv2.GaussianBlur(lum,(0,0),0.8)
hm=((lumb<62)&(a>0.6)).astype(np.float32)
hm=cv2.GaussianBlur(hm,(0,0),0.6)
hc=contours(hm)
hc.sort(key=lambda c:-len(c))
print('handle contours', [len(c) for c in hc[:6]])
np.save('knife_outline.npy',outline); np.save('knife_handle.npy',hc[0])
bg=Image.new('RGBA',(512,384),(120,140,160,255)); bg.alpha_composite(Image.open('refs/noz.png').convert('RGBA'))
S2=3
big=bg.resize((512*S2,384*S2),Image.LANCZOS); d=ImageDraw.Draw(big)
def poly(c,col):
    pts=[((x+0.5)*S2,(y+0.5)*S2) for x,y in c]
    d.line(pts+[pts[0]],fill=col,width=1)
poly(outline,(255,0,0,255))
for c in hc[:3]: poly(c,(0,255,0,255))
big.convert('RGB').save('z/knife_contours.png')
