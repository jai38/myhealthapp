# PR-05 component, states boards and canvas entries — run: python3 -I pnboards.py <project dir> <generators dir>
import sys,json
P,G=sys.argv[1],sys.argv[2]
sys.path.insert(0,G); from states import board
sys.argv=['pn.py',P+'/PNNotifications.dc.html',G]; ns={'__name__':'x'}; exec(open(G+'/pn.py').read(),ns); st=ns['LABELS']
A,B=st[:8],st[8:]
WA,H,ha=board('PR-05 Notifications states A','PNNotifications',A,874); open(P+'/PNStatesA.dc.html','w').write(ha)
WB,H,hb=board('PR-05 Notifications states B','PNNotifications',B,874); open(P+'/PNStatesB.dc.html','w').write(hb)
cj=json.load(open(P+'/canvas.json'))
y=cj['boards']['S02v12States.dc.html']['y']+2064+300
cj['notes']['t43']={'x':0,'y':y,'text':'Profile · PR-05 Notifications (v1.3) · design APPROVED 2026-12-05 · LOCKED','kind':'title1','maxW':482+max(WA,WB)}
cj['boards']['PNNotifications.dc.html']={'x':0,'y':y+260,'w':402,'h':874,'title':'PR-05 · Notifications'}
cj['boards']['PNStatesA.dc.html']={'x':482,'y':y+260,'w':WA,'h':H,'title':'PR-05 · states A (light / dark)'}
cj['boards']['PNStatesB.dc.html']={'x':482,'y':y+260+H+120,'w':WB,'h':H,'title':'PR-05 · states B (light / dark)'}
for b in ['PNNotifications.dc.html','PNStatesA.dc.html','PNStatesB.dc.html']:
    if b not in cj['order']: cj['order'].append(b)
json.dump(cj,open(P+'/canvas.json','w'),indent=2,ensure_ascii=False); print(WA,WB,y)
