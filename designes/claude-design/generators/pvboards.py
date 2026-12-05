# PR-04 component, states board and canvas entries — run: python3 -I pvboards.py <project dir> <generators dir>
import sys,json,subprocess
P,G=sys.argv[1],sys.argv[2]
sys.path.insert(0,G); from states import board
sys.argv=['pv.py',P+'/PVPrivacy.dc.html',G]; ns={'__name__':'x'}; exec(open(G+'/pv.py').read(),ns); st=ns['LABELS']
A,B=st[:12],st[12:]
WA,H,ha=board('PR-04 Privacy & Security states A','PVPrivacy',A,874); open(P+'/PVStatesA.dc.html','w').write(ha)
WB,H,hb=board('PR-04 Privacy & Security states B','PVPrivacy',B,874); open(P+'/PVStatesB.dc.html','w').write(hb)
cj=json.load(open(P+'/canvas.json'))
y=cj['boards']['PHStates.dc.html']['y']+2064+300
cj['notes']['t41']={'x':0,'y':y,'text':'Profile · PR-04 Privacy & Security (v1.1) · spec APPROVED · design REVIEW','kind':'title1','maxW':482+max(WA,WB)}
cj['boards']['PVPrivacy.dc.html']={'x':0,'y':y+260,'w':402,'h':874,'title':'PR-04 · Privacy & Security'}
cj['boards']['PVStatesA.dc.html']={'x':482,'y':y+260,'w':WA,'h':H,'title':'PR-04 · states A (light / dark)'}
cj['boards']['PVStatesB.dc.html']={'x':482,'y':y+260+H+120,'w':WB,'h':H,'title':'PR-04 · states B (light / dark)'}
for b in ['PVPrivacy.dc.html','PVStatesA.dc.html','PVStatesB.dc.html']:
    if b not in cj['order']: cj['order'].append(b)
json.dump(cj,open(P+'/canvas.json','w'),indent=2,ensure_ascii=False); print(WA,WB,H,y)
