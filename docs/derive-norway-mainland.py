"""Review-only offline fixture derivation from pinned official Kartverket N5000 GML ZIP.
Run: python docs/derive-norway-mainland.py <exact-zip> <output-json>
Requires GEOS C ABI (validated 3.13.1). No network, no runtime use.
"""
import ctypes as C, collections, json, zipfile, xml.etree.ElementTree as E, hashlib, math, sys
from pathlib import Path
assert len(sys.argv)==3
source=Path(sys.argv[1]).read_bytes()
assert hashlib.sha256(source).hexdigest()=='55a7a7f7e0c8a339db6b3b6b0136374facf8eb118f951f5d3b87dd9a25afbf7f'
z=zipfile.ZipFile(sys.argv[1])
file='Basisdata_0000_Norge_4258_N5000Arealdekke_GML.gml'
raw=z.read(file)
assert hashlib.sha256(raw).hexdigest()=='e7c35ca3634e5ab143d1754592a1dd186f31a157299c7d366b103103fd948ed9'
ns='http://www.opengis.net/gml/3.2'; q=lambda x:'{'+ns+'}'+x
p=E.fromstring(raw)
cats={'ÅpentOmråde','Skog','Innsjø','SnøIsbre','Tettbebyggelse','Lufthavn'}
polys=[]; count=collections.Counter()
for i in p:
 for j in i:
  cat=j.tag.rsplit('}',1)[-1]
  if cat not in cats:continue
  for surface in j.iter(q('Surface')):
   assert surface.attrib['srsName']=='urn:ogc:def:crs:EPSG::4258' and surface.attrib['srsDimension']=='2'
   for patch in surface.iter(q('PolygonPatch')):
    rings=[]
    for side in patch:
     assert side.tag in {q('exterior'),q('interior')}
     pos=side.find(q('LinearRing')+'/'+q('posList'))
     assert pos is not None
     xy=list(map(float,pos.text.split()));assert len(xy)%2==0
     ring=[[xy[k+1],xy[k]] for k in range(0,len(xy),2)]
     assert len(ring)>=4 and ring[0]==ring[-1]
     assert all(3<x<33 and 57<y<72 and math.isfinite(x+y) for x,y in ring)
     rings.append(ring)
    polys.append(rings); count[cat]+=1
assert count=={'ÅpentOmråde':756,'Skog':429,'Innsjø':49,'SnøIsbre':25}
assert sum(len(r) for p in polys for r in p)==44336
g=C.CDLL('libgeos_c.so.1')
def bind(n,restype,argtypes):
 f=getattr(g,n);f.restype=restype;f.argtypes=argtypes;return f
V=C.c_void_p;I=C.c_int;P=C.c_char_p
bind('initGEOS',None,[V,V])(None,None)
reader=bind('GEOSGeoJSONReader_create',V,[])()
read=bind('GEOSGeoJSONReader_readGeometry',V,[V,P])
valid=bind('GEOSisValid',C.c_byte,[V])
create=bind('GEOSGeom_createCollection',V,[I,C.POINTER(V),C.c_uint])
union=bind('GEOSUnaryUnion',V,[V])
writer=bind('GEOSGeoJSONWriter_create',V,[])()
write=bind('GEOSGeoJSONWriter_writeGeometry',V,[V,V,I])
geoms=[]
for poly in polys:
 geom=read(reader,json.dumps({'type':'Polygon','coordinates':poly}).encode())
 assert geom and valid(geom)==1,'invalid source polygon'
 geoms.append(geom)
coll=create(7,(V*len(geoms))(*geoms),len(geoms));assert coll
merged=union(coll);assert merged and valid(merged)==1
ptr=write(writer,merged,-1);assert ptr
out=json.loads(C.string_at(ptr))
assert out['type']=='MultiPolygon'
coords=out['coordinates'];assert len(coords)==139 and sum(len(p) for p in coords)==139 and sum(len(r) for p in coords for r in p)==9750
assert [(min(v[k]for p in coords for r in p for v in r),max(v[k]for p in coords for r in p for v in r))for k in range(2)]==[(4.647181,31.117839),(57.98141,71.16902)]
data={'source':'N5000-20261226-Arealdekke','crs':'EPSG:4258','axisOrder':'longitude-latitude','geometry':out}
path=Path(sys.argv[2]);path.write_text(json.dumps(data,separators=(',',':'))+'\n')
print(path.stat().st_size,hashlib.sha256(path.read_bytes()).hexdigest())
