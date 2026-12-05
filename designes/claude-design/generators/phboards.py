# PR-03 component, states board and canvas entries — run: python3 -I phboards.py <project dir> <generators dir>
import sys,json,subprocess
P,G=sys.argv[1],sys.argv[2]
sys.path.insert(0,G); from states import board
subprocess.run([sys.executable,'-I',G+'/ph.py',P+'/PHDetails.dc.html',G],check=True)
st=[('details','Health Details'),('partial','Partly empty · old weight'),('empty','First time'),('conflict','Blood group conflict'),('profconflict','Profile row while conflict waits'),('height','Height · cm'),('heightft','Height · ft/in (also S04 v1.1)'),('heightbad','Height out of range'),('blood','Blood group'),('bloodchange','Change a card value'),('seq','From Today · 1 of 3'),('seq2','From Today · 2 of 3')]
W,H,html=board('PR-03 Health Details states','PHDetails',st,874); open(P+'/PHStates.dc.html','w').write(html)
cj=json.load(open(P+'/canvas.json'))
y=cj['boards']['PAStates.dc.html']['y']+2064+300
cj['notes']['t40']={'x':0,'y':y,'text':'Profile · PR-03 Health Details (v1.1) · spec APPROVED · design REVIEW','kind':'title1','maxW':482+W}
cj['boards']['PHDetails.dc.html']={'x':0,'y':y+260,'w':402,'h':874,'title':'PR-03 · Health Details'}
cj['boards']['PHStates.dc.html']={'x':482,'y':y+260,'w':W,'h':H,'title':'PR-03 · Health Details states (light / dark)'}
for b in ['PHDetails.dc.html','PHStates.dc.html']:
    if b not in cj['order']: cj['order'].append(b)
json.dump(cj,open(P+'/canvas.json','w'),indent=2,ensure_ascii=False); print(W,H,y)
