# NB-01 component, states board and canvas entries — run: python3 -I nbboards.py <project dir> <generators dir>
import sys,json
P,G=sys.argv[1],sys.argv[2]
sys.path.insert(0,G); from states import board
sys.argv=['nb.py',P+'/NBCentre.dc.html',G]; ns={'__name__':'x'}; exec(open(G+'/nb.py').read(),ns); st=ns['LABELS']
W,H,h=board('NB-01 Notification centre states','NBCentre',st,874); open(P+'/NBStates.dc.html','w').write(h)
cj=json.load(open(P+'/canvas.json'))
y=cj['boards']['EMStatesB.dc.html']['y']+2064+300
cj['notes']['t47']={'x':0,'y':y,'text':'Today · NB-01 Notification centre (v1.2) · design APPROVED 2026-12-05 · LOCKED','kind':'title1','maxW':482+W}
cj['boards']['NBCentre.dc.html']={'x':0,'y':y+260,'w':402,'h':874,'title':'NB-01 · Notification centre'}
cj['boards']['NBStates.dc.html']={'x':482,'y':y+260,'w':W,'h':H,'title':'NB-01 · states (light / dark)'}
for b in ['NBCentre.dc.html','NBStates.dc.html']:
    if b not in cj['order']: cj['order'].append(b)
json.dump(cj,open(P+'/canvas.json','w'),indent=2,ensure_ascii=False); print(W,y)
