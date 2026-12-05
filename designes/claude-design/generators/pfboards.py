# Builds PR-01/PR-02 components, states boards and canvas entries — run: python3 -I pfboards.py <project dir> <generators dir>
import sys,json,subprocess
P,G=sys.argv[1],sys.argv[2]
sys.path.insert(0,G); from states import board
subprocess.run([sys.executable,'-I',G+'/pf.py',P+'/PFProfile.dc.html',G],check=True)
subprocess.run([sys.executable,'-I',G+'/pa.py',P+'/PAAllergies.dc.html',G],check=True)
A=[('profile','Profile tab'),('missing','Missing details (plain subtitles)'),('signout','Sign out confirm'),('personal','Personal details'),('under18','Personal details · under 18'),('emcontact','Emergency contact'),('privacy','Privacy & Security'),('settings','Settings'),('help','Help & support'),('legal','Legal & privacy')]
B=[('download','Download my data'),('dlready','Download ready'),('consent','Consent & permissions'),('withdraw','Withdraw health data consent'),('deactivate','Deactivate account'),('delete','Delete account'),('deldl','Delete · download first?'),('delfinal','Delete · final confirm'),('delwait','Deletion waiting for file'),('reactivate','Sign-in · reactivate'),('restore','Sign-in · restore (30 days)'),('notmine','Restore · this isn’t my account'),('back','Today · schedule is back (card only)')]
C=[('list','List (three groups)'),('removed','Removed section (scrolled)'),('noknown','No known allergies'),('notsure','Not sure'),('notanswered','Not answered'),('detail','Entry detail'),('remove','Remove confirm'),('add','Add allergy or reaction'),('dup','Same name already listed'),('sched','Taking it on a schedule')]
out={}
for name,comp,st,title in [('PFStatesA','PFProfile',A,'PR-01 Profile states A'),('PFStatesB','PFProfile',B,'PR-01 Your data and sign-in states'),('PAStates','PAAllergies',C,'PR-02 Allergies states')]:
    W,H,html=board(title,comp,st,874); open(f'{P}/{name}.dc.html','w').write(html); out[name]=(W,H)
cj=json.load(open(P+'/canvas.json'))
y0=93364+2064+300
cj['notes']['t38']={'x':0,'y':y0,'text':'Profile · PR-01 Profile tab (v1.3) · spec APPROVED · design REVIEW','kind':'title1','maxW':6284}
y=y0+260
cj['boards']['PFProfile.dc.html']={'x':0,'y':y,'w':402,'h':874,'title':'PR-01 · Profile tab'}
cj['boards']['PFStatesA.dc.html']={'x':482,'y':y,'w':out['PFStatesA'][0],'h':out['PFStatesA'][1],'title':'PR-01 · Profile, Settings, Help, Legal (light / dark)'}
y2=y+2064+120
cj['boards']['PFStatesB.dc.html']={'x':482,'y':y2,'w':out['PFStatesB'][0],'h':out['PFStatesB'][1],'title':'PR-01 · Your data, close account, sign-in prompts (light / dark)'}
y3=y2+2064+300
cj['notes']['t39']={'x':0,'y':y3,'text':'Profile · PR-02 Allergies & Reactions (v1.2) · spec APPROVED · design REVIEW','kind':'title1','maxW':4958}
y4=y3+260
cj['boards']['PAAllergies.dc.html']={'x':0,'y':y4,'w':402,'h':874,'title':'PR-02 · Allergies & Reactions'}
cj['boards']['PAStates.dc.html']={'x':482,'y':y4,'w':out['PAStates'][0],'h':out['PAStates'][1],'title':'PR-02 · Allergies & Reactions states (light / dark)'}
for b in ['PFProfile.dc.html','PFStatesA.dc.html','PFStatesB.dc.html','PAAllergies.dc.html','PAStates.dc.html']:
    if b not in cj['order']: cj['order'].append(b)
json.dump(cj,open(P+'/canvas.json','w'),indent=2,ensure_ascii=False)
print(out)
