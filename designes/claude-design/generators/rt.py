# R-TL-01 Medical Timeline (v1.2) — run: python3 -I rt.py <out.dc.html> <generators dir>
import sys
src=open(sys.argv[2]+'/pf.py').read()
g={'__name__':'x','sys':sys}; exec(src[:src.index("def li(")],g)
for k in ['ic','MESH','SBAR','page','BACKB','I','CHEVR','grp','pr']: globals()[k]=g[k]
NAVR=g['nav']('Records')
extra=g['extra'].replace('.pf','.rt')+'''
.rt{--pur:#6D4AD8;--purb:rgba(109,74,216,.12);--ora:#C2570C;--orab:rgba(194,87,12,.12);--ind:#3949AB;--indb:rgba(57,73,171,.12)}
.rt.dark{--pur:#B49CFF;--purb:rgba(180,156,255,.16);--ora:#FFA463;--orab:rgba(255,164,99,.16);--ind:#9AA8FF;--indb:rgba(154,168,255,.16)}
.rt .srch{display:flex;align-items:center;gap:8px;height:46px;padding:0 14px;border-radius:14px;background:var(--card);border:1px solid var(--bd);box-shadow:var(--sh);color:var(--t2);font-size:15px}
.rt .srch.on{color:var(--t1);border-color:var(--act)}
.rt .srch .x{margin-left:auto;flex:0 0 22px;width:22px;height:22px;border-radius:50%;background:var(--off);display:flex;align-items:center;justify-content:center;font-size:13px;color:var(--t2)}
.rt .fl{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
.rt .fl span{height:40px;line-height:38px;padding:0 14px;border-radius:999px;border:1px solid var(--fbd);background:var(--field);font-size:14px;font-weight:600;color:var(--t1)}
.rt .fl span.on{background:var(--act);border-color:var(--act);color:#fff}
.rt .fl span.jy{border-color:transparent;background:var(--btint);color:var(--act)}
.rt .fl span.clr{border-color:transparent;background:none;color:var(--act);font-weight:700}
.rt .shw{font-size:13px;color:var(--t2);margin:8px 4px 0}.rt .shw b{color:var(--t1)}
.rt .nod{display:flex;justify-content:space-between;align-items:center;margin-top:10px;padding:10px 14px;border-radius:14px;background:var(--off);font-size:14px;color:var(--t1)}
.rt .nod a{color:var(--act);font-weight:700;text-decoration:none}
.rt .yr{position:relative;display:flex;justify-content:space-between;align-items:baseline;margin:18px 4px 6px}
.rt .yj{width:30px;height:30px;border-radius:50%;background:var(--btint);color:var(--act);display:inline-flex;align-items:center;justify-content:center}
.rt .yr b{font-size:22px;font-weight:800;letter-spacing:-.02em}.rt .yr small{font-size:13px;color:var(--t2)}
.rt .mo{font-size:12px;font-weight:700;letter-spacing:.06em;color:var(--t2);margin:12px 4px 4px}
.rt .te{display:flex;align-items:center;gap:11px;padding:11px 10px 11px 12px;min-height:66px}
.rt .te+.te{border-top:1px solid var(--hair)}
.rt .dt{width:40px;flex:none;text-align:center;color:var(--act)}
.rt .dt b{display:block;font-size:19px;line-height:21px;font-weight:800}.rt .dt small{display:block;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.04em}
.rt .dt.y b{font-size:14px}.rt .dt.n{color:var(--t3)}
.rt .ti{width:34px;height:34px;border-radius:10px;display:flex;align-items:center;justify-content:center;flex:none}
.rt .c-v{background:var(--btint);color:var(--act)}.rt .c-h{background:var(--purb);color:var(--pur)}.rt .c-t{background:var(--ttint);color:var(--tl)}
.rt .c-m{background:var(--orab);color:var(--ora)}.rt .c-x{background:var(--okb);color:var(--ok)}.rt .c-c{background:var(--indb);color:var(--ind)}.rt .c-r{background:var(--ambb);color:var(--amb)}
.rt .tx{flex:1;min-width:0}.rt .tx .ty{font-size:11.5px;font-weight:800;letter-spacing:.05em;text-transform:uppercase}
.rt .tx b{display:block;font-size:16px;line-height:21px;font-weight:600;margin-top:1px}.rt .tx small{display:block;font-size:13px;line-height:18px;color:var(--t2);margin-top:2px}
.rt .cq{display:inline-block;font-size:11px;font-weight:700;padding:1px 7px;border-radius:999px;margin-left:4px;vertical-align:1px;background:var(--off);color:var(--t2)}
.rt .cq.b{background:var(--btint);color:var(--act)}.rt .cq.a{background:var(--ambb);color:var(--amb)}
.rt .cc{border-radius:20px;background:var(--card);border:1px solid var(--bd);box-shadow:var(--sh);padding:16px;margin-top:12px}
.rt .cc h3{font-size:22px;font-weight:800;letter-spacing:-.02em}.rt .cc p{font-size:14px;color:var(--t2);margin-top:2px}
.rt .cnt{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:12px}
.rt .cnt div{border-radius:12px;background:var(--btint);padding:9px 4px;text-align:center}.rt .cnt b{display:block;font-size:20px;font-weight:800}.rt .cnt small{font-size:11.5px;color:var(--t2);font-weight:600}
.rt .more{display:flex;justify-content:space-between;align-items:center;margin-top:10px;padding:11px 14px;border-radius:14px;background:var(--infob);font-size:14px;color:var(--t1)}
.rt .more a{color:var(--act);font-weight:700;text-decoration:none}
.rt .ask{display:none}
.rt .btop{position:absolute;left:50%;transform:translateX(-50%);bottom:112px;z-index:12;height:40px;padding:0 14px;border-radius:999px;background:var(--card);border:1px solid var(--bd);box-shadow:var(--sh);color:var(--act);font-size:14px;font-weight:700;display:flex;align-items:center;gap:6px;backdrop-filter:blur(20px)}
.rt .pvh{display:flex;gap:10px;align-items:center;margin-bottom:4px}
.rt .kv2{padding:9px 0;border-top:1px solid var(--hair)}.rt .kv2 small{display:block;font-size:12px;font-weight:700;color:var(--t2);letter-spacing:.03em}.rt .kv2 b{display:block;font-size:15px;font-weight:600;margin-top:2px}
.rt .sheet.tall{top:300px}
.rt .yl{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:12px}
.rt .yl span{height:46px;border-radius:14px;background:var(--field);border:1px solid var(--fbd);display:flex;align-items:center;justify-content:center;font-size:17px;font-weight:700}
.rt .yl span.on{background:var(--act);border-color:var(--act);color:#fff}
.rt .cl{padding:12px 2px;border-top:1px solid var(--hair);font-size:16px;display:flex;justify-content:space-between}.rt .cl small{color:var(--t2);font-size:13px}
.rt mark{background:rgba(255,200,0,.35);color:inherit;border-radius:3px;padding:0 1px}
.rt.dark mark{background:rgba(255,200,0,.3)}
.rt .te.unv{outline:1.5px dashed var(--fbd);outline-offset:-5px;border-radius:16px}
.rt .te.unv .ti{opacity:.55}
.rt .st{display:inline-block;font-size:11px;font-weight:700;padding:1px 7px;border-radius:999px;margin-top:4px}
.rt .st.n{background:var(--infob);color:var(--info)}.rt .st.p{background:var(--ambb);color:var(--amb)}
.rt .nck{display:flex;justify-content:space-between;align-items:center;margin-top:8px;padding:10px 14px;border-radius:14px;background:var(--infob);font-size:14px;color:var(--t1)}
.rt .nck a{color:var(--act);font-weight:700;text-decoration:none}
.rt .dban{display:flex;gap:8px;align-items:flex-start;padding:10px 12px;border-radius:12px;background:var(--infob);color:var(--info);font-size:13px;line-height:18px;font-weight:600;margin:6px 0 4px}
.rt .nct{display:inline-block;font-size:10.5px;font-weight:700;padding:1px 6px;border-radius:999px;background:var(--infob);color:var(--info);margin-left:6px;vertical-align:1px}
.rt .dsub{font-size:14px;color:var(--t2);margin:0 4px 6px}
'''
def ico(p): return ic(p,18)
IC={'v':ico('<path d="M8 3v5a4 4 0 008 0V3"></path><path d="M12 12v3a5 5 0 0010 0v-2"></path><circle cx="22" cy="11" r="0.5"></circle>'),
    'h':ico('<path d="M4 21V8l8-5 8 5v13"></path><path d="M9 21v-6h6v6M12 8v4M10 10h4"></path>'),
    't':ico('<path d="M9 3h6M10 3v6l-5 9a2 2 0 002 3h10a2 2 0 002-3l-5-9V3"></path><path d="M7 15h10"></path>'),
    'm':ico('<rect x="3" y="9" width="18" height="7" rx="3.5" transform="rotate(-45 12 12.5)"></rect><path d="M9.5 10l5 5"></path>'),
    'x':ico('<path d="M18 2l4 4M15 5l4 4M7 13l4 4M3 21l3-3M14 6l-8 8 4 4 8-8z"></path>'),
    'c':ico('<rect x="6" y="4" width="12" height="17" rx="2.5"></rect><path d="M9.5 4V3h5v1"></path><path d="M8.5 13h2l1.2-2.5 1.6 5 1.2-2.5h1"></path>'),
    'r':ico('<path d="M12 3l8 4v5c0 4.4-3.4 8.2-8 9-4.6-.8-8-4.6-8-9V7z"></path><path d="M12 8v5M12 16h.01"></path>'),
    'd':ico('<path d="M6 3h9l4 4v14H6z"></path><path d="M9 12h7M9 16h5"></path>')}
TYW={'v':'Visit','h':'Hospital','t':'Test','m':'Medicine','x':'Vaccination','c':'Condition','r':'Reaction','d':'Document'}
TYC={'v':'act','h':'pur','t':'tl','m':'ora','x':'ok','c':'ind','r':'amb','d':'t2'}
def te(day,mon,k,title,det,chip='',kind='',yr=False,nodt=False,unv=''):
    cls='c-'+(k if k!='d' else 'v')
    dt=f'<span class="dt{" y" if yr else ""}{" n" if day=="—" else ""}"><b>{day}</b><small>{mon}</small></span>'
    ch={'b':f'<span class="cq b">{chip}</span>','a':f'<span class="cq a">{chip}</span>','':f'<span class="cq">{chip}</span>'}[kind] if chip else ''
    if nodt: dt=''
    stc=('<span class="st n">○ Not checked yet</span>' if unv=='n' else (f'<span class="st p">◐ {unv} checked</span>' if unv else ''))
    return f'<div class="te{" unv" if unv else ""}">{dt}<span class="ti {cls}">{IC[k]}</span><span class="tx"><span class="ty" style="color: var(--{TYC[k]})">{TYW[k]}</span><b>{title}{ch}</b><small>{det}</small>{stc}</span>{CHEVR}</div>'
def card(*r): return '<div class="gc">'+''.join(r)+'</div>'
CAL=ic('<rect x="3" y="5" width="18" height="16" rx="3"></rect><path d="M3 10h18M8 3v4M16 3v4"></path>',16)
def yr(y,n): return f'<div class="yr"><b style="display: flex; align-items: center; gap: 8px">{y}<span class="yj" aria-label="Jump to year">{CAL}</span></b><small>{n} event{"" if n=="1" else "s"}</small></div>'
SRCH=lambda q='': f'<div class="srch{" on" if q else ""}">'+ico('<circle cx="11" cy="11" r="7"></circle><path d="M20 20l-3.5-3.5"></path>')+(f'<span>{q}</span><span class="x">×</span>' if q else '<span>Search your timeline</span>')+'</div>'
def fl(on=(),cond=''):
    ch=['Visits','Hospital','Tests','Medicines','Vaccinations','Conditions','Reactions']
    s=''.join(f'<span class="{"on" if c in on else ""}">{c}</span>' for c in ch)
    s+=f'<span class="{"on" if "Needs checking" in on else ""}">Needs checking (2)</span><span class="{"on" if cond else ""}">{"Condition: "+cond if cond else "Condition ▾"}</span>'
    if on or cond: s+='<span class="clr">Clear</span>'
    return f'<div class="fl">{s}</div>'
INTRO='<p class="dsub">Your health events in date order.</p>'
NOD='<div class="nck"><span><a href="#">2 need checking</a> · <a href="#">3 have no date</a></span></div>'
E26=[te('7','Dec','v','Visit · Dr. Rao','General medicine · visit note, prescription, lab report',unv='n'),
     te('1','Dec','m','Stopped Testmed B 10 mg','Reason: side effects'),
     te('3','Nov','h','Hospital stay · Apollo Hospital','3–7 Nov · 1 procedure'),
     te('12','Oct','v','Visit · Dr. Meera Iyer','Endocrinology · visit note, prescription'),
     te('12','Oct','m','Started Testmed A 500 mg','Prescribed by Dr. Meera Iyer'),
     te('2','Feb','t','Lab report · Lipid profile','6 results · City Lab',unv='2 of 6')]
E25=[te('14','Jun','x','Vaccination · Influenza','Dose 1 · City Clinic'),
     te('3','Mar','v','Visit · Dr. Shah','Pulmonology · visit note')]
MAIN=INTRO+SRCH()+fl()+NOD+yr('2026','6')+'<p class="mo">DECEMBER</p>'+card(*E26[:2])+'<p class="mo">NOVEMBER</p>'+card(E26[2])+'<p class="mo">OCTOBER</p>'+card(*E26[3:5])+'<p class="mo">FEBRUARY</p>'+card(E26[5])+yr('2025','2')+card(*E25)+'<div style="height: 130px"></div>'
FILT=SRCH()+fl(on=('Tests',))+'<p class="shw">Showing <b>Tests</b>: lab and scan reports</p>'+yr('2026','2')+card(E26[5],te('9','Jan','t','Scan · Chest X-ray','City Imaging'))+yr('2024','1')+card(te('20','May','t','Lab report · Thyroid profile','3 results · City Lab'))+'<div style="height: 130px"></div>'
COND=(SRCH()+fl(cond='Asthma')+'<p class="shw">Showing everything linked to <b>Asthma</b></p>'
 +'<div class="cc"><h3>Asthma</h3><p style="display: flex; align-items: center; gap: 6px">Since 2010 · <span class="cq b" style="margin-left: 0; vertical-align: 0">Doctor confirmed</span></p><div class="cnt"><div><b>6</b><small>Visits</small></div><div><b>2</b><small>Hospital</small></div><div><b>4</b><small>Medicines</small></div><div><b>3</b><small>Tests</small></div></div><p style="font-size: 12px; margin-top: 8px">Tap a number to show only those.</p></div>'
 +'<p class="shw" style="margin: 8px 4px 0">Includes <b>2 records not checked yet</b>.</p><div class="more"><span><b>2 more records</b> mention asthma</span><a href="#">Review</a></div>'
 +yr('2025','3')+card(te('3','Mar','v','Visit · Dr. Shah','Pulmonology · visit note',unv='n'),te('3','Mar','m','Started Testmed E inhaler','Prescribed by Dr. Shah'),te('10','Jan','h','Hospital stay · City Hospital','10–12 Jan · asthma attack (as written)'))
 +yr('2010','1')+card(te('2010','','c','Started: Asthma','From your visit note · Dr. Kumar','Doctor confirmed','b',yr=True))+'<div style="height: 130px"></div>')
def sheet(t,body,b1='',b2='Close',cls=''):
    b=f'<button class="btn" type="button">{b1}</button>' if b1 else ''
    return f'<div class="scrim"></div><div class="sheet {cls}" role="dialog" aria-label="{t}"><div class="grab"></div><p class="sht">{t}</p>{body}<div class="sbtns">{b}<button class="btn2" type="button">{b2}</button></div></div>'
def kv(k,v): return f'<div class="kv2"><small>{k}</small><b>{v}</b></div>'
PVV=sheet('Visit · Dr. Meera Iyer','<p class="shs" style="margin-top: 0">Monday 12 October 2026 · Endocrinology · City Hospital</p>'+kv('YOUR DOCTOR’S WORDS','k/c/o HTN, T2DM')+kv('MEDICINES PRESCRIBED','Testmed A 500 mg · Testmed D 5 mg')+kv('RECORDS FROM THIS VISIT','Visit note · Prescription'),'Open Full Record',cls='tall')
PVH=sheet('Hospital stay · Apollo Hospital','<p class="shs" style="margin-top: 0">3–7 November 2026 · 5 days</p>'+kv('PROCEDURE','Appendix removal · 4 Nov')+kv('MEDICINES AT DISCHARGE','Testmed F 500 mg · 5 days')+kv('RECORDS FROM THIS STAY','Discharge summary · Procedure note'),'Open Full Record',cls='tall')
DAY=('<p class="dsub">Everything from this day in your records.</p>'
 +card(te('12','Oct','v','Visit · Dr. Meera Iyer','Endocrinology · City Hospital',nodt=True),te('12','Oct','t','Lab report · HbA1c','1 result · City Lab',nodt=True,unv='n'),te('12','Oct','m','Prescription · Dr. Meera Iyer','2 medicines',nodt=True),te('12','Oct','m','Started Testmed A 500 mg','Prescribed by Dr. Meera Iyer',nodt=True))+'<div style="height: 130px"></div>')
SRES=(SRCH('thyroid')+'<p class="shw"><b>3 results</b> for “thyroid”</p>'+yr('2026','1')
 +card(te('12','Oct','v','Visit · Dr. Meera Iyer','Doctor’s words: <mark>Hypothyroid</mark>'))+yr('2024','2')
 +card(te('20','May','t','Lab report · <mark>Thyroid</mark> profile','3 results · City Lab'),te('20','May','m','Started Testmed G 50 mcg','For <mark>thyroid</mark> · Prescribed by Dr. Rao'))+'<div style="height: 130px"></div>')
JUMP=sheet('Jump to year','<div class="yl">'+''.join(f'<span class="{"on" if y=="2026" else ""}">{y}</span>' for y in ['2026','2025','2024','2022','2019','2015','2012','2010'])+'</div><p class="shs" style="margin-top: 10px">Only years with events are shown.</p>','','Close')
CPICK=sheet('Show one condition','<p class="shs" style="margin-top: 0">See everything linked to a condition.</p><p class="lab">CURRENT</p>'+''.join(f'<div class="cl"><span>{a}</span><small>{b}</small></div>' for a,b in [('Asthma','since 2010'),('High blood pressure','since 2019'),('Type 2 diabetes','since 2021')])+'<p class="lab">PAST</p><div class="cl"><span>TB</span><small>2015 – 2016</small></div>','','Cancel',cls='tall')
NEEDS=(SRCH()+fl(on=('Needs checking',))+'<p class="shw">Showing <b>records not fully checked</b>. Check them to make your history reliable.</p>'+yr('2026','2')+card(te('7','Dec','v','Visit · Dr. Rao','General medicine · visit note, prescription, lab report',unv='n'),te('2','Feb','t','Lab report · Lipid profile','6 results · City Lab',unv='2 of 6'))+'<div style="height: 130px"></div>')
PVU=sheet('Visit · Dr. Rao','<div class="dban">○ Read from your document. Not checked by you yet.</div><p class="shs" style="margin-top: 2px">Monday 7 December 2026<span class="nct">Not checked</span></p><p class="shs" style="margin-top: 0">General medicine</p>'+kv('YOUR DOCTOR’S WORDS','Viral fever<span class="nct">Not checked</span>')+kv('MEDICINES ON THE PRESCRIPTION','Testmed F 500 mg<span class="nct">Not checked</span>')+kv('RECORDS FROM THIS VISIT','Visit note · Prescription · Lab report'),'Check Now','Open Full Record',cls='tall')
NODATE=('<p class="dsub" style="font-weight: 600; color: var(--t1)">Dates not known</p><p class="dsub">These have no date in your records.</p>'
 +card(te('—','','d','Medical certificate · Dr. Rao','No date written'),te('—','','t','Lab report · Blood group','No date written'),te('—','','x','Vaccination · Hepatitis B · Dose 1','On your vaccination card · no date written'))+'<div style="height: 130px"></div>')
OLD=(SRCH()+fl()+yr('2019','3')+card(te('2019','','r','Reaction · Penicillin','Rash · Severe','','',yr=True),te('2019','','c','Started: High blood pressure','Added by you','Not confirmed','',yr=True),te('8','Aug','v','Visit · Dr. Kumar','General medicine · visit note'))+yr('2015','1')+card(te('2015','','c','Started: TB','From your hospital record','Doctor confirmed','b',yr=True))+'<div style="height: 130px"></div><div class="btop">↑ Back to top</div>')
EMPTY='<div class="stc neu" style="border-radius: 20px; background: var(--card); border: 1px solid var(--bd); box-shadow: var(--sh); padding: 16px"><b style="display: block; font-size: 17px">Your timeline fills in as you add records</b><p style="font-size: 14px; line-height: 20px; color: var(--t2); margin: 4px 0 12px">Visits, tests, hospital stays and vaccinations from your records appear here in date order.</p><button class="btn" type="button" style="height: 46px; font-size: 15px">Add Record</button></div>'
FEMPTY=SRCH()+fl(on=('Vaccinations',))+'<div class="gc" style="padding: 24px 16px; text-align: center; margin-top: 14px"><p style="font-size: 16px; font-weight: 600">Nothing in Vaccinations.</p><span style="display: inline-block; margin-top: 10px; height: 36px; line-height: 36px; padding: 0 16px; border-radius: 999px; background: var(--btint); color: var(--act); font-size: 14px; font-weight: 700">Clear Filters</span></div>'
I['cond']=IC['c']
RECH=grp('',[pr('cal','Medical Timeline','Latest: Hospital stay · 3–7 Nov'),pr('doc','Documents','24 records'),pr('cond','Medical Conditions','3 current'),pr('body','Health Measurements','Weight, blood pressure')])
CDET=('<div class="dh" style="margin: 2px 4px 0"><h2 style="font-size: 26px; font-weight: 700">Asthma</h2><p style="margin-top: 4px"><span class="cq" style="margin-left: 0">Current</span><span class="cq b">Doctor confirmed</span></p></div>'
 +'<button class="btn" type="button" style="margin-top: 14px; height: 48px; font-size: 16px">See on Timeline</button><p class="mon">DETAILS</p><p class="dsub" style="margin-top: -2px">When it started and where it came from.</p>'
 +card(f'<div class="te"><span class="tx"><b>Since</b><small>2010</small></span></div>',f'<div class="te"><span class="tx"><b>Source</b><small>From your visit note · Dr. Kumar · 2010</small></span></div>')+'<div style="height: 130px"></div>')
def scr(k,title,content,nav=True,over='',big=False,back=True):
    hdr=f'<div class="hdr">{BACKB if back else ""}<h1{" class=\"ttl\"" if big else ""}>{title}</h1></div>' if title else f'<div class="hdr">{BACKB}</div>'
    return f'<sc-if value="{{{{is_{k}}}}}" hint-placeholder-val="{{{{ {"true" if k=="main" else "false"} }}}}">{hdr}<div class="lst" style="top: 116px; bottom: 0">{content}</div>{NAVR if nav else ""}{over}</sc-if>'
T='Medical Timeline'
S=[
 ('main','Timeline · search, filters, no-date line, months',scr('main',T,MAIN)),
 ('filtered','Filtered · Tests',scr('filtered',T,FILT)),
 ('condpick','Condition filter · choose',scr('condpick',T,MAIN,over=CPICK)),
 ('condition','Filtered by condition · Asthma',scr('condition',T,COND)),
 ('previewv','Tap an entry · visit preview',scr('previewv',T,MAIN,over=PVV)),
 ('previewh','Tap an entry · stay preview',scr('previewh',T,MAIN,over=PVH)),
 ('previewu','Not checked yet · preview with Check Now',scr('previewu',T,MAIN,over=PVU)),
 ('needs','Filter · Needs checking',scr('needs',T,NEEDS)),
 ('day','Tap a date · day view',scr('day','Monday 12 October 2026',DAY)),
 ('search','Search · “thyroid”',scr('search',T,SRES)),
 ('jump','Jump to year (calendar icon on the year heading)',scr('jump',T,MAIN,over=JUMP)),
 ('older','Older years · partial dates · Back to top',scr('older',T,OLD)),
 ('nodate','Dates not known',scr('nodate',T,NODATE)),
 ('fempty','Filter with nothing',scr('fempty',T,FEMPTY)),
 ('empty','Empty',scr('empty',T,EMPTY)),
 ('records','Records home row',scr('records','Records',RECH,big=True,back=False)),
 ('seeon','Condition detail · See on Timeline (R-CON-01 v1.5)',scr('seeon','',CDET)),
]
keys=[x[0] for x in S]
body='<div class="{{rootCls}}">\n'+MESH+'\n'+SBAR.format(t='11:20')+''.join(x[2] for x in S)+'\n<div class="home"></div>\n</div>'
props='{"theme":{"editor":"enum","options":["light","dark"],"default":"light"},"state":{"editor":"enum","options":'+str(keys).replace("'",'"')+',"default":"main"},"$preview":{"width":402,"height":874}}'
logic='''    const t = this.props.theme ?? 'light';
    const s = this.props.state ?? 'main';
    return {
      rootCls: 'rt' + (t === 'dark' ? ' dark' : ''),
'''+''.join(f"      is_{k}: s === '{k}',\n" for k in keys)+'''    };'''
open(sys.argv[1],'w').write(page('R-TL-01 Medical Timeline','rt',extra,body,props,logic))
LABELS=[(x[0],x[1]) for x in S]
