# S01/S02 v1.2 boards and canvas entries — run: python3 -I s12boards.py <project dir> <generators dir> <dir with locked S01/S02>
import sys,json,subprocess
P,G,L=sys.argv[1],sys.argv[2],sys.argv[3]
sys.path.insert(0,G); from states import board
subprocess.run([sys.executable,'-I',G+'/s12.py',L,P],check=True)
a=[('picker','Country code picker'),('intl','Another country (+44)'),('intlerror','Invalid · after Continue'),('nowasms','No WhatsApp · Send Code by SMS'),('smssending','Sending code by SMS')]
b=[('intlnum','Code sent · UK number'),('resendchoice','Code not arrived · WhatsApp or SMS'),('smssent','Code sent by SMS · From Messages'),('smsresend','After SMS · resend or WhatsApp'),('cooldown','Cool-down · Contact Support'),('nowasms','WhatsApp couldn’t deliver · SMS')]
WA,H,ha=board('S01 v1.2 states','S01v12',a,874); open(P+'/S01v12States.dc.html','w').write(ha)
WB,H,hb=board('S02 v1.2 states','S02v12',b,874); open(P+'/S02v12States.dc.html','w').write(hb)
cj=json.load(open(P+'/canvas.json'))
y=cj['boards']['PVStatesB.dc.html']['y']+2064+300
cj['notes']['t42']={'x':0,'y':y,'text':'Sign in · S01/S02 v1.2 country code + SMS backup (SMS switched off on the server until ready) · design REVIEW','kind':'title1','maxW':482+max(WA,WB)}
cj['boards']['S01v12.dc.html']={'x':0,'y':y+260,'w':402,'h':874,'title':'S01 v1.2 · Mobile Number'}
cj['boards']['S01v12States.dc.html']={'x':482,'y':y+260,'w':WA,'h':H,'title':'S01 v1.2 · states (light / dark)'}
cj['boards']['S02v12.dc.html']={'x':0,'y':y+260+H+120,'w':402,'h':874,'title':'S02 v1.2 · OTP Verification'}
cj['boards']['S02v12States.dc.html']={'x':482,'y':y+260+H+120,'w':WB,'h':H,'title':'S02 v1.2 · states (light / dark)'}
for k in ['S01v12.dc.html','S01v12States.dc.html','S02v12.dc.html','S02v12States.dc.html']:
    if k not in cj['order']: cj['order'].append(k)
json.dump(cj,open(P+'/canvas.json','w'),indent=2,ensure_ascii=False); print(WA,WB,y)
