# PR-04 component, states board and canvas entries — run: python3 -I pvboards.py <project dir> <generators dir>
import sys,json,subprocess
P,G=sys.argv[1],sys.argv[2]
sys.path.insert(0,G); from states import board
subprocess.run([sys.executable,'-I',G+'/pv.py',P+'/PVPrivacy.dc.html',G],check=True)
st=[('main','All good'),('nocode','No code · app lock off'),('codeusedrow','Code used up · row'),('rooted','Rooted phone card'),('profilerow','Profile row · no code'),('lock','App lock'),('lockoff','Turn off app lock'),('nolock','No screen lock on phone'),('lockgone','Screen lock removed'),('code','Recovery code'),('codenone','Not set up'),('codeused','Used up'),('codeunconf','Not confirmed as saved'),('recheck','Re-check (Face ID)'),('newcode','New code confirm'),('phones','Signed-in phones'),('phonesheet','Another phone'),('signoutconf','Sign out a phone'),('signoutall','Sign out all others'),('signedout','Signed out'),('offline','Phones offline'),('afternew','After new-phone sign-in')]
A,B=st[:11],st[11:]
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
