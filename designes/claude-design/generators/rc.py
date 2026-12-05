# R-CON-01 Medical Conditions (v1.2) — run: python3 -I rc.py <out.dc.html> <generators dir>
import sys
src=open(sys.argv[2]+'/pa.py').read()
g={'__name__':'x','sys':sys}; exec(src[:src.index("T='Allergies")],g)
for k in ['ic','MESH','SBAR','page','NAVP','BACKB','I','CHEVR','tags','ADDB']: globals()[k]=g[k]
pf=open(sys.argv[2]+'/pf.py').read(); pg={'__name__':'x','sys':sys}; exec(pf[:pf.index("def li(")],pg); pr=pg['pr']; grp=pg['grp']; NAVR=pg['nav']('Records')
extra=g['extra'].replace('.pa','.rc')+'''
.rc .found{border-radius:20px;background:var(--infob);padding:14px;margin-bottom:12px}
.rc .found b{display:block;font-size:16px;color:var(--t1)}.rc .found p{font-size:14px;line-height:20px;color:var(--t2);margin-top:3px}
.rc .found .bt{display:inline-block;margin-top:10px;height:34px;line-height:34px;padding:0 15px;border-radius:999px;background:var(--card);color:var(--act);font-size:14px;font-weight:700}
.rc .cr{display:flex;align-items:flex-start;gap:12px;padding:12px 12px 12px 14px}
.rc .cr+.cr{border-top:1px solid var(--hair)}
.rc .cr .tx{flex:1;min-width:0}.rc .cr .tx b{display:block;font-size:16px;line-height:21px;font-weight:600}
.rc .cr .tx small{display:block;font-size:13px;line-height:18px;color:var(--t2);margin-top:4px}
.rc .cr .chev{margin-top:4px}
.rc .pv2{display:inline-flex;align-items:center;gap:3px;font-size:11.5px;font-weight:700;color:var(--t2)}
.rc .sg{border-radius:18px;background:var(--card);border:1px solid var(--bd);box-shadow:var(--sh);padding:14px;margin-top:8px}
.rc .sg .w{font-size:20px;font-weight:700;letter-spacing:-.01em}
.rc .sg .om{font-size:14px;color:var(--t2);margin-top:2px}.rc .sg .om b{color:var(--t1)}
.rc .sg .ba{display:flex;flex-direction:column;gap:6px;margin-top:12px}
.rc .sg .ba button{height:42px;border-radius:999px;border:0;font-family:inherit;font-size:15px;font-weight:700;background:var(--btint);color:var(--act)}
.rc .sg .ba button.p{background:linear-gradient(180deg,#006AE6,#0058E8);color:#fff}
.rc .sg .ba button.q{background:none;color:var(--t2);height:34px}
.rc .gh{display:flex;justify-content:space-between;align-items:baseline;margin:16px 4px 0;gap:10px}
.rc .gh b{font-size:13px;font-weight:700;color:var(--t2)}.rc .gh a{font-size:13px;font-weight:700;color:var(--act);text-decoration:none;text-align:right;max-width:120px;flex:none}
.rc .aw{padding:11px 14px}.rc .aw+.aw{border-top:1px solid var(--hair)}
.rc .aw b{display:block;font-size:15px}.rc .aw small{display:block;font-size:13px;color:var(--t2);margin-top:2px}
.rc .cfl2{border-radius:18px;background:var(--infob);padding:14px;margin-top:12px}
.rc .cfl2 b{display:block;font-size:15px;color:var(--t1)}.rc .cfl2 ul{margin:6px 0 0 18px;padding:0;font-size:14px;line-height:21px;color:var(--t1)}
.rc .cfl2 p{font-size:13px;line-height:18px;color:var(--t2);margin-top:8px}
.rc .wr{font-size:13px;color:var(--t2);margin:6px 4px 0}.rc .wr b{color:var(--t1)}
.rc .sw{width:46px;height:28px;border-radius:999px;background:var(--off);position:relative;flex:none;border:1.5px solid var(--t3)}
.rc .sw:after{content:"";position:absolute;left:2px;top:2px;width:22px;height:22px;border-radius:50%;background:#fff;box-shadow:0 2px 6px rgba(0,0,0,.2)}
.rc .sw.on{background:var(--act);border-color:var(--act)}.rc .sw.on:after{left:20px}
.rc .ssub{font-size:13px;line-height:18px;color:var(--t2);margin:-2px 4px 6px}
.rc .rdr{display:flex;align-items:center;gap:12px;padding:12px 2px;font-size:16px}
.rc .rd{width:22px;height:22px;border-radius:50%;border:2px solid var(--fbd);flex:none}.rc .rd.on{border:7px solid var(--act)}
'''
I['cond']=ic('<rect x="6" y="4" width="12" height="17" rx="2.5"></rect><path d="M9.5 4V3h5v1"></path><path d="M8.5 13h2l1.2-2.5 1.6 5 1.2-2.5h1"></path>',18)
pg['I']['cond']=I['cond']
LOCK=ic('<rect x="5" y="10.5" width="14" height="10" rx="3"></rect><path d="M8 10.5V7.5a4 4 0 018 0v3"></path>',12)
def cr(name,tg,line,priv=False,dim=False):
    p=f'<span class="pv2" style="margin-left: 6px">{LOCK}Private</span>' if priv else ''
    st=' style="color: var(--t2)"' if dim else ''
    return f'<div class="cr"><span class="tx"><b{st}>{name}</b>{tg.replace("</div>",p+"</div>",1) if priv else tg}<small>{line}</small></span>{CHEVR}</div>'
HBP=cr('High blood pressure',tags(('Doctor confirmed','c')),'Since 2019 · 3 records')
T2D=cr('Type 2 diabetes',tags(('Doctor confirmed','c')),'Since 2021 · 2 records')
MIG=cr('Migraine',tags(('Not confirmed','s')),'Not sure if current · Added by you')
ANX=cr('Anxiety',tags(('Doctor confirmed','c')),'Since 2023 · 1 record',priv=True)
INTRO='<p class="ssub" style="margin: 0 4px 12px; font-size: 14px">Long-term or past health problems, like diabetes, asthma or thyroid.</p>'
FOUND='<div class="found"><b>Check what your doctors wrote</b><p>Your records mention 3 things. Choose what to keep.</p><span class="bt">Review</span></div>'
FOOT='<p class="foot">Ayoreni keeps what you and your records say. It doesn’t diagnose or explain conditions.</p>'
def lst():
    return INTRO+FOUND+'<p class="mon" style="margin-top: 4px">CURRENT</p><p class="ssub">Conditions you have now, even if they started long ago.</p><div class="gc">'+HBP+T2D+ANX+MIG+'</div><p class="mon">PAST</p><p class="ssub">Conditions you had before that are now over: cured or resolved.</p><div class="gc"><div class="rmv">Past (4)<span>Show</span></div></div><div class="gc" style="margin-top: 10px"><div class="rmv">Removed (1)<span>Show</span></div></div>'+FOOT+'<div style="height: 130px"></div>'
EMPTY='<div class="stc neu"><b>No conditions added</b><p>Add any long-term or past health conditions, or add records from your doctor and we’ll show any conditions your doctors wrote down.</p><div class="bb"><button class="btn" type="button">Add Condition</button><button class="btn alt" type="button">Add Record</button></div></div>'
RECH=grp('',[pr('doc','Documents','24 records'),pr('cond','Medical Conditions','3 current · <b style="display: inline; color: var(--act); font-size: 13px">3 to review</b>'),pr('body','Health Measurements','Weight, blood pressure')])
def sgc(w,om,acts):
    o=f'<p class="om">Often means: <b>{om}</b></p>' if om else ''
    b=f'<button class="p" type="button">{acts[0][0]}</button><div style="display: flex; gap: 6px">'+''.join(f'<button class="{c}" type="button" style="flex: 1; height: 38px; font-size: 14px">{t}</button>' for t,c in acts[1:])+'</div>'
    return f'<div class="sg"><p class="w">{w}</p>{o}<div class="ba">{b}</div></div>'
SUGG=('<p class="hint" style="margin: 0 4px 4px">Nothing is added until you choose. <i>Often means</i> shows a common meaning of short forms. Ask your doctor if unsure.</p>'
 +'<div class="gh"><b>Visit note · Dr. Rao · 2 Dec 2026</b><a href="#">None of These Are Conditions</a></div>'
 +sgc('HTN','High blood pressure',[('Link to High blood pressure','p'),('Add as Condition',''),('This Isn’t a Condition','')])
 +sgc('T2DM','Type 2 diabetes',[('Link to Type 2 diabetes','p'),('Add as Condition',''),('This Isn’t a Condition','')])
 +'<div class="gh"><b>Hospital record · City Hospital · 3 Mar 2025</b><a href="#">None of These Are Conditions</a></div>'
 +sgc('? Dengue','',[('Add as Condition','p'),('Link to a Condition',''),('This Isn’t a Condition','')])
 +'<div class="gc" style="margin-top: 16px"><div class="rmv">Dismissed (2)<span>Show</span></div></div><div style="height: 130px"></div>')
def aw(w,s): return f'<div class="aw"><b>{w}</b><small>{s}</small></div>'
def detail(name,tg,since,src,wr,links,meds=True,conflict='',hist=(('Added from a visit note','3 Dec 2026'),('Linked 2 records','5 Dec 2026')),priv=False):
    m=('<p class="mon">MEDICINES YOU TAKE FOR IT</p><p class="ssub">Only ones you choose to link.</p><div class="gc">'+pr('phone','Testmed A 500 mg','8:00 AM · 8:00 PM')+'<div class="addr">+ Link a Medicine</div></div>') if meds else ''
    w=('<p class="mon">YOUR DOCTORS’ WORDS</p><p class="ssub">The exact words used in your records.</p><div class="gc">'+''.join(aw(a,b) for a,b in wr)+'</div>') if wr else ''
    l=('<p class="mon">RECORDS THAT MENTION IT</p><p class="ssub">Tap one to open it.</p><div class="gc">'+''.join(pr('doc',a,b) for a,b in links)+'<div class="addr">+ Link a Record</div></div>') if links else '<p class="mon">RECORDS THAT MENTION IT</p><div class="gc"><div class="aw"><small>No records linked yet.</small></div><div class="addr">+ Link a Record</div></div>'
    return (f'<div class="dh"><h2>{name}</h2>{tg}</div>'+conflict
      +f'<p class="mon">DETAILS</p><p class="ssub">When it started and where it came from.</p><div class="gc">'+aw('Since',since)+aw('Source',src)+'<div class="pr" style="border-top: 1px solid var(--hair)"><span class="tile">'+I['lock']+'</span><span class="tx"><b>Keep private</b><small>'+('On' if priv else 'Off')+'</small></span><span class="sw'+(' on' if priv else '')+'"></span></div></div>'+w+l+m
      +'<p class="mon">CHANGES</p><p class="ssub">Everything added or changed, with dates.</p><div class="gc">'+''.join(aw(a,b) for a,b in hist)+'</div>'
      +'<button class="btn alt" type="button" style="margin-top: 14px; height: 46px; font-size: 15px">Edit</button><button class="so" type="button" style="margin-top: 4px">It’s Over Now</button><button class="so" type="button" style="color: var(--err); margin-top: 2px">Remove</button><div style="height: 130px"></div>')
DET=detail('High blood pressure',tags(('Current',''),('Doctor confirmed','c')),'2019','From your visit note · Dr. Meera Iyer · 12 Oct 2026',[('HTN','Visit note · Dr. Meera Iyer · 12 Oct 2026'),('Hypertension stage 1','Hospital record · City Hospital · 3 Mar 2025')],[('Visit note','Dr. Meera Iyer · 12 Oct 2026'),('Hospital record','City Hospital · 3 Mar 2025'),('Lab report','Lipid profile · 2 Feb 2026')])
CONF='<div class="cfl2"><b style="display: flex; gap: 7px; align-items: center">'+ic('<circle cx="12" cy="12" r="9"></circle><path d="M12 11v6M12 7.5h.01"></path>',17)+'Different records say different things</b><ul><li>Prediabetes · Visit note · Dr. Rao · 4 Jan 2021</li><li>T2DM · Visit note · Dr. Meera Iyer · 12 Oct 2026</li></ul><p>Ayoreni doesn’t decide which is right. Ask your doctor if you’re unsure.</p></div>'
DETC=detail('Type 2 diabetes',tags(('Current',''),('Doctor confirmed','c')),'2021','Added by you',[('Prediabetes','Visit note · Dr. Rao · 4 Jan 2021'),('T2DM','Visit note · Dr. Meera Iyer · 12 Oct 2026')],[('Visit note','Dr. Rao · 4 Jan 2021'),('Visit note','Dr. Meera Iyer · 12 Oct 2026')],meds=False,conflict=CONF,hist=(('Added by you','4 Feb 2021'),('Linked 2 records','5 Dec 2026')))
DETL=detail('Migraine',tags(('Not sure if current',''),('Not confirmed','s')),'Not sure','Added by you',[],[],meds=False,hist=(('Added by you','3 Dec 2026'),))
def seg(opts,on=None): return '<div class="seg3">'+''.join(f'<span class="{"on" if o==on else ""}">{o}</span>' for o in opts)+'</div>'
def form(dup=False):
    d=('<div class="cfl2" style="margin-top: 10px"><b>High blood pressure is already in your list</b><div style="display: flex; gap: 8px; margin-top: 10px"><span class="bt" style="height: 34px; line-height: 34px; padding: 0 15px; border-radius: 999px; background: var(--card); color: var(--act); font-size: 14px; font-weight: 700">View</span><span style="height: 34px; line-height: 34px; padding: 0 15px; border-radius: 999px; background: var(--card); color: var(--act); font-size: 14px; font-weight: 700">Add Anyway</span></div></div>') if dup else '<p class="wr">As written: <b>Hypothyroid</b> · Visit note · 2 Dec 2026</p>'
    nm='High blood pressure' if dup else 'Hypothyroidism'
    return (f'<p class="lab">What is the condition? *</p><div class="inp fill">{nm}</div>{d}'
      +'<p class="lab">Do you have it now? *</p>'+seg(['Yes, I still have it','No, it’s over now','Not sure'])
      +'<p class="lab">Did a doctor confirm it? *</p>'+seg(['Yes, a doctor confirmed it','Not confirmed yet'],'Yes, a doctor confirmed it')
      +'<p class="lab">Since when? (optional)</p><div class="inp">Month and year, or Not sure</div><p class="hint">First mentioned in your records: 2 Dec 2026</p>'
      +'<p class="lab">Notes</p><div class="inp" style="height: 70px"></div>'
      +'<div class="gc" style="margin-top: 16px"><div class="pr"><span class="tile">'+I['lock']+'</span><span class="tx"><b>Keep private</b><small>Hide it from your Emergency card and anything you share. Records that mention it follow their own privacy settings.</small></span><span class="sw"></span></div></div><p class="hint">Fields marked * are required.</p><div style="height: 20px"></div>')
def sheet(t,sub,body,b1,b2,red=False):
    return f'<div class="scrim"></div><div class="sheet" role="dialog" aria-label="{t}"><div class="grab"></div><p class="sht">{t}</p><p class="shs">{sub}</p>{body}<div class="sbtns"><button class="btn{" red" if red else ""}" type="button">{b1}</button><button class="btn2" type="button">{b2}</button></div></div>'
MERGE=sheet('Merge ‘Hypertension’ into ‘High blood pressure’?','All wordings, records and history come together. You can undo this from History.','<p class="lab">One says Doctor confirmed, the other Not confirmed. Which should we keep?</p><div class="rdr"><span class="rd on"></span>Doctor confirmed</div><div class="rdr"><span class="rd"></span>Not confirmed</div>','Merge','Cancel')
DETA=detail('Anxiety',tags(('Current',''),('Doctor confirmed','c'))[:-6]+'<span class="pv2" style="margin-left: 6px">'+LOCK+'Private</span></div>','2023','From your visit note · Dr. Shah · 9 Aug 2023',[('Generalised anxiety disorder','Visit note · Dr. Shah · 9 Aug 2023')],[('Visit note','Dr. Shah · 9 Aug 2023')],meds=False,hist=(('Added from a visit note','10 Aug 2023'),('Made private','10 Aug 2023')),priv=True)
PRIV=sheet('Keep High blood pressure private?','Emergency staff won’t see this on your Emergency card. It also won’t appear in anything you share.','','Keep Private','Cancel')
REMOVE=sheet('Remove High blood pressure from your conditions?','It stays in your history, and you can restore it. Linked records stay.','<p class="lab">Reason (optional)</p><div class="chips"><span>Added by mistake</span><span class="on">A doctor ruled it out</span><span>Other</span></div>','Remove','Cancel',red=True)
def scr(k,title,content,nav=True,cta='',add=False,over='',big=False,back=True,off=False):
    hdr=f'<div class="hdr">{BACKB if back else ""}<h1{" class=\"ttl\"" if big else ""}>{title}</h1>{ADDB if add else ""}</div>' if title else f'<div class="hdr">{BACKB}</div>'
    c=(f'<div class="cta"><button class="btn" type="button"'+(' style="background: var(--off); color: var(--offt); box-shadow: none" aria-disabled="true"' if off else '')+f'>{cta}</button></div>') if cta else ''
    return f'<sc-if value="{{{{is_{k}}}}}" hint-placeholder-val="{{{{ {"true" if k=="list" else "false"} }}}}">{hdr}<div class="lst" style="top: 116px; bottom: {"130px" if c else "0"}">{content}</div>{c}{NAVR if nav else ""}{over}</sc-if>'
T='Medical Conditions'
S=[
 ('list','Conditions list',scr('list',T,lst(),add=True)),
 ('empty','Empty',scr('empty',T,EMPTY,add=True)),
 ('records','Records home · 3 to review',scr('records','Records',RECH,big=True,back=False)),
 ('sugg','Check what your doctors wrote',scr('sugg','Check what your doctors wrote',SUGG)),
 ('detail','Condition detail',scr('detail','',DET)),
 ('conflict','Different records say different things',scr('conflict','',DETC)),
 ('little','Little data · added by you',scr('little','',DETL)),
 ('add','Add from a suggestion · Save off until required filled',scr('add','Add Condition',form(),nav=False,cta='Save',off=True)),
 ('dup','Already in your list',scr('dup','Add Condition',form(True),nav=False,cta='Save')),
 ('merge','Merge · how sure differs',scr('merge','',DET,over=MERGE)),
 ('private','Keep private · confirm (from Details)',scr('private','',DET,over=PRIV)),
 ('privdetail','Private condition',scr('privdetail','',DETA)),
 ('remove','Remove',scr('remove','',DET,over=REMOVE)),
]
keys=[x[0] for x in S]
body='<div class="{{rootCls}}">\n'+MESH+'\n'+SBAR.format(t='11:20')+''.join(x[2] for x in S)+'\n<div class="home"></div>\n</div>'
props='{"theme":{"editor":"enum","options":["light","dark"],"default":"light"},"state":{"editor":"enum","options":'+str(keys).replace("'",'"')+',"default":"list"},"$preview":{"width":402,"height":874}}'
logic='''    const t = this.props.theme ?? 'light';
    const s = this.props.state ?? 'list';
    return {
      rootCls: 'rc' + (t === 'dark' ? ' dark' : ''),
'''+''.join(f"      is_{k}: s === '{k}',\n" for k in keys)+'''    };'''
open(sys.argv[1],'w').write(page('R-CON-01 Medical Conditions','rc',extra,body,props,logic))
LABELS=[(x[0],x[1]) for x in S]
