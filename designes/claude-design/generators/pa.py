# PR-02 Allergies & Reactions (v1.2) — run: python3 -I pa.py <out.dc.html> <generators dir>
import sys
src=open(sys.argv[2]+'/pf.py').read()
g2={'__name__':'x','sys':sys}; exec(src[:src.index("def li(")],g2)
ic=g2['ic']; MESH=g2['MESH']; SBAR=g2['SBAR']; page=g2['page']; NAVP=g2['NAVP']; BACKB=g2['BACKB']; I=g2['I']; CHEVR=g2['CHEVR']
extra=g2['extra'].replace('.pf','.pa')+'''
.pa .ar{display:flex;align-items:flex-start;gap:12px;padding:12px 12px 12px 14px;position:relative}
.pa .ar+.ar{border-top:1px solid var(--hair)}
.pa .ar.sev:before{content:"";position:absolute;left:0;top:10px;bottom:10px;width:4px;border-radius:0 3px 3px 0;background:var(--amb)}
.pa .ar .tx{flex:1;min-width:0}.pa .ar .tx b{display:block;font-size:16px;line-height:21px;font-weight:600}
.pa .ar .tx small{display:block;font-size:13px;line-height:18px;color:var(--t2);margin-top:3px}
.pa .tags{display:flex;flex-wrap:wrap;gap:5px;margin-top:5px}
.pa .tg2{font-size:11.5px;font-weight:700;padding:2px 8px;border-radius:999px;background:var(--off);color:var(--t2)}
.pa .tg2.c{background:var(--btint);color:var(--act)}.pa .tg2.s{background:var(--ambb);color:var(--amb)}
.pa .src{font-size:12px;color:var(--t2);margin-top:3px}
.pa .ar .chev{margin-top:4px}
.pa .gnote{font-size:12px;line-height:17px;color:var(--t2);margin:6px 4px 0}
.pa .foot{font-size:12px;line-height:17px;color:var(--t2);margin:14px 4px 0;padding:10px 12px;border-radius:14px;background:var(--off)}
.pa .rmv{display:flex;justify-content:space-between;align-items:center;padding:12px 14px;font-size:15px;font-weight:600;color:var(--t2)}
.pa .rmv span{color:var(--act);font-size:14px;font-weight:700}
.pa .stc{border-radius:20px;padding:16px;margin-top:4px}
.pa .stc b{display:block;font-size:17px;line-height:22px}.pa .stc p{font-size:14px;line-height:20px;margin:4px 0 12px;color:var(--t2)}
.pa .stc.ok{background:var(--okb)}.pa .stc.ok b{color:var(--ok)}
.pa .stc.inf{background:var(--infob)}.pa .stc.inf b{color:var(--info)}
.pa .stc.neu{background:var(--card);border:1px solid var(--bd);box-shadow:var(--sh)}
.pa .stc .bb{display:flex;flex-direction:column;gap:6px}
.pa .stc .btn{height:44px;font-size:15px}.pa .stc .btn.alt{background:var(--card);color:var(--act);box-shadow:none}
.pa .stc.neu .btn.alt{background:var(--btint)}
.pa .dh{margin:2px 4px 0}.pa .dh h2{font-size:26px;line-height:32px;font-weight:700;letter-spacing:-.02em}
.pa .rx2{padding:12px 14px}.pa .rx2+.rx2{border-top:1px solid var(--hair)}
.pa .rx2 b{display:block;font-size:15px;font-weight:600}.pa .rx2 small{display:block;font-size:13px;line-height:18px;color:var(--t2);margin-top:2px}
.pa .addr{display:flex;align-items:center;gap:6px;padding:12px 14px;font-size:15px;font-weight:700;color:var(--act);border-top:1px solid var(--hair)}
.pa .acts2{display:flex;gap:8px;margin-top:14px}.pa .acts2 button{flex:1;height:46px;border-radius:999px;border:0;font-family:inherit;font-size:15px;font-weight:700;background:var(--btint);color:var(--act)}
.pa .acts2 button.r{background:var(--errb);color:var(--err)}
.pa .seg3{display:flex;gap:6px;flex-wrap:wrap}.pa .seg3 span{padding:9px 13px;border-radius:999px;border:1px solid var(--fbd);background:var(--field);font-size:14px;font-weight:600}
.pa .seg3 span.on{background:var(--act);border-color:var(--act);color:#fff}
.pa .ok2{color:var(--ok)}
'''
def tags(*t): return '<div class="tags">'+''.join(f'<span class="tg2 {c}">{x}</span>' for x,c in t)+'</div>'
def ar(name,tg,line,src='',sev=False):
    return f'<div class="ar{" sev" if sev else ""}"><span class="tx"><b>{name}</b>{tg}<small>{line}</small>'+(f'<span class="src" style="display: block">{src}</span>' if src else '')+f'</span>{CHEVR}</div>'
PEN=ar('Penicillin',tags(('Confirmed','c'),('Allergy','')),'Rash, swelling · Severe · 2019 · +1 more',sev=True)
AMX=ar('Ibuprofen',tags(('Suspected','s'),('Side effect','')),'Stomach upset · Mild · 2024')
MET=ar('Sulfa drugs',tags(('Suspected','s'),('Allergy','')),'Hives · Moderate · Mar 2021','Documented by Apollo Hospital · 5 Nov 2026')
PNT=ar('Peanuts',tags(('Confirmed','c'),('Allergy','')),'Itching, swelling · Moderate · 2015')
DUST=ar('Dust mites',tags(('Suspected','s'),('Not sure','')),'Sneezing · Mild · when: not sure')
FOOTN='<p class="foot">Ayoreni checks medicines you add against these exact names only. It doesn’t know which medicines are related. Ask your doctor or pharmacist.</p>'
GN='<p class="gnote">Ayoreni checks medicine names only. It doesn’t check ingredients, like lactose or gelatin, for food allergies.</p>'
def lst(removed=False):
    if removed:
        return '<p class="mon" style="margin-top: 4px">FOOD</p><div class="gc">'+PNT+'</div><p class="mon">ENVIRONMENT &amp; OTHER</p><div class="gc">'+DUST+'</div>'+GN+'<div class="gc" style="margin-top: 14px"><div class="rmv">Removed (1)<span>Hide</span></div><div class="ar" style="border-top: 1px solid var(--hair)"><span class="tx"><b style="color: var(--t2)">Aspirin</b><small>Removed 2 Dec · A doctor ruled it out</small></span><button class="edit" type="button">Restore</button></div></div>'+FOOTN
    r='<div class="gc" style="margin-top: 14px"><div class="rmv">Removed (1)<span>'+('Hide' if removed else 'Show')+'</span></div>'+(('<div class="ar" style="border-top: 1px solid var(--hair)"><span class="tx"><b style="color: var(--t2)">Aspirin</b><small>Removed 2 Dec · A doctor ruled it out</small></span><button class="edit" type="button">Restore</button></div>') if removed else '')+'</div>'
    return '<p class="mon" style="margin-top: 4px">MEDICINES</p><div class="gc">'+PEN+MET+AMX+'</div><p class="mon">FOOD</p><div class="gc">'+PNT+'</div><p class="mon">ENVIRONMENT &amp; OTHER</p><div class="gc">'+DUST+'</div>'+GN+r+FOOTN+'<div style="height: 130px"></div>'
def stc(cls,t,p,btns):
    return f'<div class="stc {cls}"><b>{t}</b><p>{p}</p><div class="bb">'+''.join(f'<button class="btn{"" if i==0 else " alt"}" type="button">{b}</button>' for i,b in enumerate(btns))+'</div></div>'+FOOTN
NOKNOWN=stc('ok','No known allergies','You told us on 16 Nov 2026.',['Add One'])
NOTSURE=stc('inf','You weren’t sure about allergies','Add any you know of, or ask your doctor at your next visit.',['Add One','I Have No Known Allergies'])
NOTANS=stc('neu','Do you have any known allergies?','Allergies to medicines, food or anything else.',['Yes, Add One','No Known Allergies','I’m Not Sure'])
DETAIL='''<div class="dh"><h2>Penicillin</h2>'''+tags(('Confirmed','c'),('Allergy',''),('Medicine',''))+'''</div>
<p class="mon">REACTIONS</p><div class="gc"><div class="rx2"><b>Swelling · Severe</b><small>Jun 2019 · Treated by a doctor</small></div><div class="rx2"><b>Rash · Moderate</b><small>2015 · Stopped it</small></div><div class="addr">+ Add Another Reaction</div></div>
<p class="mon">MEDICINES WITH THIS NAME</p><div class="gc"><div class="pr"><span class="tile a">'''+ic('<rect x="3" y="9" width="18" height="7" rx="3.5" transform="rotate(-45 12 12.5)"></rect>',18)+'''</span><span class="tx"><b>Penicillin 250 mg</b><small>⚠ Reaction on record · History</small></span>'''+CHEVR+'''</div></div>
<p class="mon">SOURCE &amp; HISTORY</p><div class="gc"><div class="rx2"><b>Added by you</b><small>Added 16 Nov 2026 · Edited 3 Dec 2026</small></div></div>
<button class="btn alt" type="button" style="margin-top: 14px; height: 46px; font-size: 15px">Edit</button><button class="so" type="button" style="color: var(--err); margin-top: 2px">Remove</button>'''
def form(dup=False):
    name='<div class="inp fill">Penicillin</div>'
    d='<div class="chk" style="background: var(--infob)"><b style="color: var(--info)">Penicillin is already in your list</b>Add this reaction to it instead.<div class="acts"><button type="button">Add Another Reaction to It</button><button type="button">View</button></div></div>' if dup else ''
    return f'''<p class="lab">What caused it *</p>{name}<p class="hint">Add the medicine name exactly as on the strip or prescription.</p>{d}
<p class="lab">Type *</p><div class="seg3"><span class="on">Medicine</span><span>Food</span><span>Environment</span><span>Other</span></div>
<p class="lab">What kind *</p><div class="seg3"><span class="on">Allergy</span><span>Side effect or intolerance</span><span>Not sure</span></div>
<p class="hint">An allergy is your body’s immune reaction, like hives or swelling. A side effect is an unwanted effect, like nausea.</p>
<p class="lab">How sure *</p><div class="seg3"><span class="on">Suspected</span><span>Confirmed by a doctor or test</span></div><p class="hint">Choose Suspected if you’re not sure.</p>
<p class="lab">What happened</p><div class="chips">'''+''.join(f'<span class="{"on" if t in ("Rash","Swelling") else ""}">{t}</span>' for t in ['Rash','Hives','Itching','Swelling','Trouble breathing','Vomiting','Diarrhoea','Dizziness','Other'])+'''</div>
<p class="lab">Severity</p><div class="chips">'''+''.join(f'<span class="{"on" if t=="Severe" else ""}">{t}</span>' for t in ['Mild','Moderate','Severe','Not sure'])+'''</div>
<p class="lab">When</p><div class="inp fill">June 2019</div>'''
SCHED='''<div class="scrim"></div><div class="sheet" role="dialog" aria-label="You're taking this medicine"><div class="grab"></div><p class="sht">You’re taking Penicillin 250 mg on a schedule</p><p class="shs">Talk to your doctor or pharmacist about it. Your schedule hasn’t changed.</p><div class="sbtns"><button class="btn" type="button">View Medicine</button><button class="btn2" type="button">OK</button></div></div>'''
REMOVE='''<div class="scrim"></div><div class="sheet" role="dialog" aria-label="Remove Penicillin"><div class="grab"></div><p class="sht">Remove Penicillin from your allergies?</p><p class="shs">Warnings for this name will stop. It stays in your history, and you can restore it.</p><p class="lab">Reason (optional)</p><div class="chips"><span>Added by mistake</span><span class="on">A doctor ruled it out</span><span>Other</span></div><div class="sbtns"><button class="btn red" type="button">Remove</button><button class="btn2" type="button">Cancel</button></div></div>'''
ADDB='<button type="button" style="height: 40px; padding: 0 16px; border-radius: 999px; border: 0; background: var(--btint); color: var(--act); font-family: inherit; font-size: 15px; font-weight: 700; flex: none">+ Add</button>'
def scr(k,title,content,nav=True,cta='',add=False,cta2=''):
    hdr=f'<div class="hdr">{BACKB}<h1>{title}</h1>{ADDB if add else ""}</div>'
    c=(f'<div class="cta"><button class="btn" type="button">{cta}</button>'+(f'<button class="btn2" type="button">{cta2}</button>' if cta2 else '')+'</div>') if cta else ''
    return f'<sc-if value="{{{{is_{k}}}}}" hint-placeholder-val="{{{{ {"true" if k=="list" else "false"} }}}}">{hdr}<div class="lst" style="top: 116px; bottom: {"130px" if c else "0"}">{content}</div>{c}{NAVP if nav else ""}</sc-if>'
T='Allergies &amp; Reactions'
S=[('list',T,lst(),True,'',True),('removed',T,lst(True),True,'',True),('noknown',T,NOKNOWN,True,'',True),('notsure',T,NOTSURE,True,'',True),('notanswered',T,NOTANS,True,'',True),
   ('detail','',DETAIL,True,'',False),('remove','',DETAIL,True,'',False),
   ('add','Add allergy or reaction',form(),False,'Save',False),('dup','Add allergy or reaction',form(True),False,'Save',False),('sched',T,lst(),True,'',True)]
body='''<div class="{{rootCls}}">
'''+MESH+'''
'''+SBAR.format(t='11:20')+''.join(scr(*x) for x in S)+f'''
<sc-if value="{{{{is_remove}}}}" hint-placeholder-val="{{{{ false }}}}">{REMOVE}</sc-if>
<sc-if value="{{{{is_sched}}}}" hint-placeholder-val="{{{{ false }}}}">{SCHED}</sc-if>
<div class="home"></div>
</div>'''
keys=[x[0] for x in S]
props='{"theme":{"editor":"enum","options":["light","dark"],"default":"light"},"state":{"editor":"enum","options":'+str(keys).replace("'",'"')+',"default":"list"},"$preview":{"width":402,"height":874}}'
logic='''    const t = this.props.theme ?? 'light';
    const s = this.props.state ?? 'list';
    return {
      rootCls: 'pa' + (t === 'dark' ? ' dark' : ''),
'''+''.join(f"      is_{k}: s === '{k}',\n" for k in keys)+'''    };'''
open(sys.argv[1],'w').write(page('PR-02 Allergies and Reactions','pa',extra,body,props,logic))
