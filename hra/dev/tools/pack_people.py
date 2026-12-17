"""Pack Blender output and WebP maps into the self-contained web build."""
import json,base64,gzip,sys
from pathlib import Path
out=Path(__file__).resolve().parents[1]/'src/098zz_people_data.js'
def encode(b):return base64.b64encode(b).decode()
names=['Agent ULP','Avon Hertz','Claude','Dave Norton','Michael De Santa','8-Ball','Carl Johnson','Catalina','Lance Vance','Tommy Vercetti','Toni Cipriani','Patrick McReary','Peter Dreyfuss','Survivor']
records=[]
folders=sorted(Path(sys.argv[1]).iterdir())
assert len(folders)==len(names)
for name,d in zip(names,folders):
 n,m=json.loads((d/'info').read_text())
 for group in m:
  k=group[0]
  group[2]=encode((d/(k+'.webp')).read_bytes()) if group[2] else ''
 records.append([name,n,m,encode(gzip.compress((d/'mesh').read_bytes(),mtime=0))])
out.write_text('const PEOPLE_DATA='+json.dumps(records,separators=(',',':'))+';\n')
