# PR-06 component, states boards and canvas entries — run: python3 -I fpboards.py <project dir> <generators dir>
import sys,json
P,G=sys.argv[1],sys.argv[2]
sys.path.insert(0,G); from states import board
sys.argv=['fp.py',P+'/FPFamily.dc.html',G]; ns={'__name__':'x'}; exec(open(G+'/fp.py').read(),ns); st=ns['LABELS']
cuts=[(0,13,'A · Family, add, consent'),(13,26,'B · Who can see, switching'),(26,37,'C · Per-person settings, child, handover'),(37,len(st),'D · Handover, edge states')]
cj=json.load(open(P+'/canvas.json'))
y=cj['notes']['t48']['y'] if 't48' in cj['notes'] else max(v['y']+v['h'] for k,v in cj['boards'].items() if not k.startswith('FP'))+300
cj['notes']['t48']={'x':0,'y':y,'text':'Profile · PR-06 Family profiles (v1.3) · spec APPROVED 2026-12-20 · design REVIEW','kind':'title1','maxW':482+96+13*402+12*40}
cj['boards']['FPFamily.dc.html']={'x':0,'y':y+260,'w':402,'h':874,'title':'PR-06 · Family profiles'}
names=[]
yy=y+260
for i,(a,b,lab) in enumerate(cuts):
    n='FPStates'+'ABCD'[i]+'.dc.html'
    W,H,h=board('PR-06 Family profiles states '+lab,'FPFamily',st[a:b],874); open(P+'/'+n,'w').write(h)
    cj['boards'][n]={'x':482,'y':yy,'w':W,'h':H,'title':'PR-06 · states '+lab+' (light / dark)'}
    yy+=H+120; names.append(n)
for b in ['FPFamily.dc.html']+names:
    if b not in cj['order']: cj['order'].append(b)
json.dump(cj,open(P+'/canvas.json','w'),indent=2,ensure_ascii=False); print(y,yy,names)
