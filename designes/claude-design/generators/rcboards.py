# R-CON-01 component, states boards and canvas entries — run: python3 -I rcboards.py <project dir> <generators dir>
import sys,json
P,G=sys.argv[1],sys.argv[2]
sys.path.insert(0,G); from states import board
sys.argv=['rc.py',P+'/RCConditions.dc.html',G]; ns={'__name__':'x'}; exec(open(G+'/rc.py').read(),ns); st=ns['LABELS']
A,B=st[:6],st[6:]
WA,H,ha=board('R-CON-01 Medical Conditions states A','RCConditions',A,874); open(P+'/RCStatesA.dc.html','w').write(ha)
WB,H,hb=board('R-CON-01 Medical Conditions states B','RCConditions',B,874); open(P+'/RCStatesB.dc.html','w').write(hb)
cj=json.load(open(P+'/canvas.json'))
y=cj['boards']['PNStatesB.dc.html']['y']+2064+300
cj['notes']['t44']={'x':0,'y':y,'text':'Records · R-CON-01 Medical Conditions (v1.4) · design APPROVED 2026-12-05 · LOCKED','kind':'title1','maxW':482+max(WA,WB)}
cj['boards']['RCConditions.dc.html']={'x':0,'y':y+260,'w':402,'h':874,'title':'R-CON-01 · Medical Conditions'}
cj['boards']['RCStatesA.dc.html']={'x':482,'y':y+260,'w':WA,'h':H,'title':'R-CON-01 · states A (light / dark)'}
cj['boards']['RCStatesB.dc.html']={'x':482,'y':y+260+H+120,'w':WB,'h':H,'title':'R-CON-01 · states B (light / dark)'}
for b in ['RCConditions.dc.html','RCStatesA.dc.html','RCStatesB.dc.html']:
    if b not in cj['order']: cj['order'].append(b)
json.dump(cj,open(P+'/canvas.json','w'),indent=2,ensure_ascii=False); print(WA,WB,y)
