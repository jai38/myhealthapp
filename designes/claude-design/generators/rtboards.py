# R-TL-01 component, states boards and canvas entries — run: python3 -I rtboards.py <project dir> <generators dir>
import sys,json
P,G=sys.argv[1],sys.argv[2]
sys.path.insert(0,G); from states import board
sys.argv=['rt.py',P+'/RTTimeline.dc.html',G]; ns={'__name__':'x'}; exec(open(G+'/rt.py').read(),ns); st=ns['LABELS']
A,B=st[:9],st[9:]
WA,H,ha=board('R-TL-01 Medical Timeline states A','RTTimeline',A,874); open(P+'/RTStatesA.dc.html','w').write(ha)
WB,H,hb=board('R-TL-01 Medical Timeline states B','RTTimeline',B,874); open(P+'/RTStatesB.dc.html','w').write(hb)
cj=json.load(open(P+'/canvas.json'))
y=cj['boards']['RCStatesB.dc.html']['y']+2064+300
cj['notes']['t45']={'x':0,'y':y,'text':'Records · R-TL-01 Medical Timeline (v1.4) · design APPROVED 2026-12-05 · LOCKED','kind':'title1','maxW':482+max(WA,WB)}
cj['boards']['RTTimeline.dc.html']={'x':0,'y':y+260,'w':402,'h':874,'title':'R-TL-01 · Medical Timeline'}
cj['boards']['RTStatesA.dc.html']={'x':482,'y':y+260,'w':WA,'h':H,'title':'R-TL-01 · states A (light / dark)'}
cj['boards']['RTStatesB.dc.html']={'x':482,'y':y+260+H+120,'w':WB,'h':H,'title':'R-TL-01 · states B (light / dark)'}
for b in ['RTTimeline.dc.html','RTStatesA.dc.html','RTStatesB.dc.html']:
    if b not in cj['order']: cj['order'].append(b)
json.dump(cj,open(P+'/canvas.json','w'),indent=2,ensure_ascii=False); print(WA,WB,y)
