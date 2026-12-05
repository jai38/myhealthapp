# EM-01 + PR-03 v1.2 component, states boards and canvas entries — run: python3 -I emboards.py <project dir> <generators dir>
import sys,json
P,G=sys.argv[1],sys.argv[2]
sys.path.insert(0,G); from states import board
sys.argv=['em.py',P+'/EMCard.dc.html',G]; ns={'__name__':'x'}; exec(open(G+'/em.py').read(),ns); st=ns['LABELS']
A,B=st[:8],st[8:]
WA,H,ha=board('EM-01 Emergency card states A','EMCard',A,874); open(P+'/EMStatesA.dc.html','w').write(ha)
WB,H,hb=board('EM-01 Emergency card states B','EMCard',B,874); open(P+'/EMStatesB.dc.html','w').write(hb)
cj=json.load(open(P+'/canvas.json'))
y=cj['boards']['RTStatesB.dc.html']['y']+2064+300
cj['notes']['t46']={'x':0,'y':y,'text':'Profile · EM-01 Emergency card (v1.3) + PR-03 v1.2 Implants · design APPROVED 2026-12-05 · LOCKED','kind':'title1','maxW':482+max(WA,WB)}
cj['boards']['EMCard.dc.html']={'x':0,'y':y+260,'w':402,'h':874,'title':'EM-01 · Emergency card'}
cj['boards']['EMStatesA.dc.html']={'x':482,'y':y+260,'w':WA,'h':H,'title':'EM-01 · states A (light / dark)'}
cj['boards']['EMStatesB.dc.html']={'x':482,'y':y+260+H+120,'w':WB,'h':H,'title':'EM-01 · states B + Implants (light / dark)'}
for b in ['EMCard.dc.html','EMStatesA.dc.html','EMStatesB.dc.html']:
    if b not in cj['order']: cj['order'].append(b)
json.dump(cj,open(P+'/canvas.json','w'),indent=2,ensure_ascii=False); print(WA,WB,y)
