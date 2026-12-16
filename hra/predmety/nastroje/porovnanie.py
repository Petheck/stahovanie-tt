import sys
from PIL import Image
S='/tmp/claude-0/s/236179943752/scratchpad'
pairs={'knife':('noz.png',2),'vodka':('vodka.png',2),'torch':('baterka.webp',1)}
suf=sys.argv[1] if len(sys.argv)>1 else ''
for k,(ref,sc) in pairs.items():
    try: r=Image.open(f'{S}/out/item_{k}{suf}.png').convert('RGB')
    except Exception: continue
    a=Image.open(f'{S}/refs/{ref}').convert('RGBA')
    bg=Image.new('RGBA',a.size,(255,255,255,255)); bg.alpha_composite(a); a=bg.convert('RGB').resize(r.size,Image.LANCZOS)
    out=Image.new('RGB',(r.width*2+10,r.height),(255,0,0)); out.paste(a,(0,0)); out.paste(r,(r.width+10,0))
    mx=1600
    if out.width>mx: out=out.resize((mx,int(out.height*mx/out.width)),Image.LANCZOS)
    out.save(f'{S}/out/cmp_{k}{suf}.png')
