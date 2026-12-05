import sys
src=open(sys.argv[2]+'/rd01.py').read()
ns={'__name__':'x','sys':sys}; exec(src[:src.index("body='''")],ns)
g=ns; extra=g['extra'].replace('.dl','.hm'); ic=g['ic']; NAV=g['NAV']; SEARCH=g['SEARCH']; MESH=g['MESH']; SBAR=g['SBAR']; page=g['page']
m03=open(sys.argv[2]+'/m03.py').read(); ns2={'__name__':'x','sys':sys}; exec(m03[:m03.index("def steps")],ns2)
extra+=ns2['extra'].replace('.sd','.hm')
extra+='''

.hm .rc{display:flex;align-items:center;gap:12px;padding:12px 14px;min-height:72px}.hm .rc+.rc{border-top:1px solid var(--hair)}
.hm .rc .tile{width:40px;height:40px;border-radius:12px;background:var(--btint);color:var(--act);display:flex;align-items:center;justify-content:center;flex:none}
.hm .rc .tx{flex:1;min-width:0}.hm .rc .tx b{display:block;font-size:15px;font-weight:600}.hm .rc .tx small{display:block;font-size:12px;color:var(--t2);margin-top:2px}
.hm .rc .v{text-align:right;font-variant-numeric:tabular-nums}.hm .rc .v b{display:block;font-size:17px;font-weight:700}.hm .rc .v small{font-size:12px;color:var(--t2)}
.hm .pan{display:flex;justify-content:space-between;align-items:center;padding:12px 14px;font-size:15px;font-weight:700}.hm .pan+.pan,.hm .rc+.pan,.hm .pan+.rc{border-top:1px solid var(--hair)}
.hm .pan span{font-size:12px;font-weight:600;color:var(--t2)}
.hm .lf{display:inline-block;margin-left:6px;font-size:11px;font-weight:700;color:var(--amb);background:var(--ambb);border-radius:999px;padding:1px 7px}
.hm .big{margin:2px 4px 0}.hm .big b{font-size:34px;line-height:40px;font-weight:700;letter-spacing:-.02em;font-variant-numeric:tabular-nums}.hm .big span{font-size:15px;color:var(--t2);margin-left:6px}
.hm .big small{display:block;font-size:13px;color:var(--t2)}
.hm .rng{display:flex;gap:4px;margin:12px 0 6px;padding:3px;border-radius:999px;background:var(--off)}
.hm .rng span{flex:1;text-align:center;height:30px;line-height:30px;border-radius:999px;font-size:13px;font-weight:600;color:var(--t2)}
.hm .rng span.on{background:var(--card);color:var(--t1);box-shadow:0 2px 8px rgba(20,60,120,.12)}
.hm .chart{border-radius:20px;background:var(--card);border:1px solid var(--bd);box-shadow:var(--sh);padding:12px 12px 8px}
.hm .leg{display:flex;gap:14px;font-size:12px;color:var(--t2);margin:6px 4px 0}.hm .leg i{display:inline-block;width:14px;height:3px;border-radius:2px;margin-right:5px;vertical-align:middle}
.hm .hr2{display:flex;justify-content:space-between;padding:11px 14px;font-size:14px}.hm .hr2+.hr2{border-top:1px solid var(--hair)}
.hm .hr2 b{font-variant-numeric:tabular-nums}.hm .hr2 small{display:block;font-size:12px;color:var(--t2)}
.hm .one{padding:18px 12px;text-align:center;font-size:13px;color:var(--t2)}
.hm .unitl{display:flex;align-items:center;height:50px;padding:0 14px;border-radius:16px;background:var(--off);font-size:16px;font-weight:700;color:var(--t2)}
.hm .chk{margin-top:12px;padding:12px 14px;border-radius:16px;background:var(--ambb);font-size:14px;line-height:20px}.hm .chk b{display:block;color:var(--amb)}
.hm .chk .acts{display:flex;gap:8px;margin-top:8px}.hm .chk .acts button{height:34px;padding:0 14px;border-radius:999px;border:0;background:var(--card);color:var(--act);font-family:inherit;font-size:14px;font-weight:700}
.hm .uopt{display:flex;justify-content:space-between;align-items:center;padding:14px;font-size:16px}.hm .uopt+.uopt{border-top:1px solid var(--hair)}
.hm .seg2{display:flex;padding:3px;border-radius:999px;background:var(--off)}.hm .seg2 span{width:70px;text-align:center;height:32px;line-height:32px;border-radius:999px;font-size:14px;font-weight:600;color:var(--t2)}
.hm .seg2 span.on{background:var(--card);color:var(--t1);box-shadow:0 2px 8px rgba(20,60,120,.12)}
.hm .two3{display:flex;gap:8px}.hm .two3 .inp{flex:1;font-size:20px;font-weight:700}
.hm .fab{bottom:112px}
.hm .inp .sfx{margin-left:auto;font-size:15px;font-weight:600;color:var(--t3)}
.hm .see{display:flex;align-items:center;min-height:44px;padding:0 14px;font-size:15px;font-weight:700;color:var(--act);text-decoration:none;border-top:1px solid var(--hair)}
.hm .lrow{display:flex;justify-content:space-between;align-items:center;min-height:48px;padding:0 14px;font-size:15px;font-weight:700;color:var(--act);text-decoration:none}
.hm .lrow+.lrow{border-top:1px solid var(--hair)}
.hm .cta{flex-direction:column;flex-wrap:nowrap;gap:6px}
.hm .cta .btn{flex:none;width:100%;height:52px}
.hm .cta .btn2{width:100%;height:46px}
.hm .hdr h1{font-size:24px;line-height:30px;white-space:nowrap}
.hm .hr2 span{flex:1;min-width:0;padding-right:10px}.hm .hr2 b{white-space:nowrap;flex:none}
.hm .rc .v{flex:none;white-space:nowrap}
.hm .l3{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:4px;font-size:12px;color:var(--t2)}
.hm .l3 .lf{margin-left:0}
'''
HEART=ic('<path d="M12 21s-7-4.5-7-10a4 4 0 017-2.6A4 4 0 0119 11c0 5.5-7 10-7 10z"></path>')
DROPI=ic('<path d="M12 3c4 4 6 7 6 10a6 6 0 01-12 0c0-3 2-6 6-10z"></path>')
SCALE=ic('<rect x="4" y="4" width="16" height="16" rx="4"></rect><path d="M9 9h6"></path>')
THERM=ic('<path d="M10 14V5a2 2 0 014 0v9a4 4 0 11-4 0z"></path>')
PULSE=ic('<path d="M3 12h4l2-5 4 10 2-5h6"></path>')
O2=ic('<circle cx="12" cy="12" r="8"></circle><path d="M9 12h6"></path>')
LAB=ic('<path d="M9 3h6M10 3v6l-5 9a2 2 0 002 3h10a2 2 0 002-3l-5-9V3"></path>')
def rc(icon,t,sub,v,u):
    return f'<div class="rc"><span class="tile">{icon}</span><span class="tx"><b>{t}</b><small>{sub}</small></span><span class="v"><b>{v}</b><small>{u}</small></span></div>'
BACK='<button class="back" type="button" aria-label="Back"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"></path></svg></button>'
LIST='''<p class="mon">Your readings</p><div class="gc">'''+rc(HEART,'Blood pressure','Today, 8:10 AM · Added by you · 24 readings','128/82','mmHg')+rc(DROPI,'Blood sugar','Today, 7:30 AM · Fasting · 18 readings','104','mg/dL')+rc(SCALE,'Weight','3 Dec · Added by you · 9 readings','72.4','kg')+rc(PULSE,'Pulse (heart rate)','Today · From BP reading · 24 readings','76','beats/min')+'''</div>
<p class="mon">Lab results</p><div class="gc"><div class="rc"><span class="tile">'''+LAB+'''</span><span class="tx"><b>HbA1c</b><small>20 Nov · City Diagnostics</small><span class="l3"><span class="lf">H · High, as marked by the lab</span><span>Lab range 4.0–5.6 %</span></span></span><span class="v"><b>6.4</b><small>%</small></span></div><div class="pan">Lipid profile<span>4 tests</span></div><div class="pan">Complete blood count<span>18 tests</span></div><a class="see" href="#">See all tests (31)</a></div>'''
EMPTY='''<div class="empty"><span class="tile">'''+HEART+'''</span><b>Your readings will appear here</b><p>Add one from a home device. Results from your lab reports appear here once you confirm them.</p><button class="btn" type="button">Add Reading</button></div>'''
TIP=''
def chart_bp():
    sys_=[132,128,135,130,126,129,127,124,128,126,125,128]; dia=[86,84,88,85,82,84,83,80,82,81,80,82]
    W=330;H=150; xs=[30+i*(W-40)/(len(sys_)-1) for i in range(len(sys_))]
    y=lambda v:H-10-(v-70)*(H-20)/(140-70)
    pl=lambda a:' '.join(f'{x:.1f},{y(v):.1f}' for x,v in zip(xs,a))
    dots=''.join(f'<circle cx="{x:.1f}" cy="{y(v):.1f}" r="2.6" fill="var(--act)"></circle>' for x,v in zip(xs,sys_))+''.join(f'<circle cx="{x:.1f}" cy="{y(v):.1f}" r="2.6" fill="var(--tl)"></circle>' for x,v in zip(xs,dia))
    axis=''.join(f'<text x="2" y="{y(v)+4:.1f}" font-size="9" fill="var(--t3)" font-family="Plus Jakarta Sans">{v}</text><line x1="22" x2="{W}" y1="{y(v):.1f}" y2="{y(v):.1f}" stroke="var(--hair)" stroke-width="1"></line>' for v in (80,110,140))
    tip=TIP
    return f'<svg width="100%" viewBox="0 0 {W} {H+16}" role="img" aria-label="Blood pressure, 12 readings from 3 Sep to 5 Dec; latest 128 over 82 mmHg"><polyline points="{pl(sys_)}" fill="none" stroke="var(--act)" stroke-width="2.2" stroke-linejoin="round"></polyline><polyline points="{pl(dia)}" fill="none" stroke="var(--tl)" stroke-width="2.2" stroke-linejoin="round" stroke-dasharray="5 4"></polyline>{dots}<text x="22" y="{H+12}" font-size="10" fill="var(--t2)" font-family="Plus Jakarta Sans">3 Sep</text><text x="{W-28}" y="{H+12}" font-size="10" fill="var(--t2)" font-family="Plus Jakarta Sans">5 Dec</text>{axis}{tip}</svg>'
DETAIL='''<div class="big"><b>128/82</b><span>mmHg</span><small>Today, 8:10 AM · Sitting · Added by you</small></div>
<div class="rng"><span>1M</span><span class="on">3M</span><span>1Y</span><span>All</span></div>
<div class="chart">'''+chart_bp()+'''<div class="leg"><span><i style="background: var(--act)"></i>Upper (systolic)</span><span><i style="background: var(--tl)"></i>Lower (diastolic), dashed</span></div></div>
<p class="mon">December 2026</p><div class="gc"><div class="hr2"><span>Today, 8:10 AM<small>Sitting · Added by you</small></span><b>128/82 · 76 beats/min</b></div><div class="hr2"><span>3 Dec, 9:00 PM<small>Sitting · Added by you</small></span><b>125/80</b></div><div class="hr2"><span>20 Nov, 11:30 AM<small>Recorded by Dr. Meera Iyer</small></span><b>132/84</b></div></div>'''
TIPSVG='<circle cx="320" cy="32.3" r="6" fill="none" stroke="var(--act)" stroke-width="2"></circle><rect x="196" y="40" width="118" height="40" rx="10" fill="var(--t1)"></rect><text x="206" y="57" font-size="11" font-weight="700" fill="var(--bg)" font-family="Plus Jakarta Sans">128/82 mmHg</text><text x="206" y="72" font-size="10" fill="var(--bg)" font-family="Plus Jakarta Sans">Today, 8:10 AM · by you</text>'
DETAILTAP=DETAIL.replace('</svg><div class="leg">',TIPSVG+'</svg><div class="leg">',1)
assert DETAILTAP!=DETAIL
ONE='''<div class="big"><b>72.4</b><span>kg</span><small>3 Dec · From your Health Profile · Added by you</small></div>
<div class="rng"><span>1M</span><span class="on">3M</span><span>1Y</span><span>All</span></div>
<div class="chart"><div class="one"><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="4" fill="var(--act)"></circle></svg><br>Add more readings to see a line.</div></div>
<p class="hint" style="margin-top: 8px">Shown in kg, as you entered it.</p>'''
ONE_LB=ONE.replace('<b>72.4</b><span>kg</span>','<b>72.4</b><span>lb</span>').replace('Shown in kg, as you entered it.','Shown in lb, as you entered it.')

def addform(kind):
    if kind=='bp':
        vals='''<div class="row2"><div style="flex: 1"><p class="lab">Upper (systolic) *</p><div class="inp fill" style="font-size: 20px; font-weight: 700">128<span class="sfx">mmHg</span></div></div><div style="flex: 1"><p class="lab">Lower (diastolic) *</p><div class="inp fill" style="font-size: 20px; font-weight: 700">82<span class="sfx">mmHg</span></div></div></div>
<p class="lab">Pulse (heart rate), optional</p><div class="inp fill">76<span class="sfx">beats/min</span></div>
<p class="lab">Position</p><div class="chips"><span class="on">Sitting</span><span>Standing</span><span>Lying down</span></div>'''
        chip='Blood pressure'
    elif kind=='sugar':
        vals='''<p class="lab">Timing</p><div class="chips"><span class="on">Fasting</span><span>Before a meal</span><span>After a meal (about 2 h)</span><span>Any other time</span><span>Bedtime</span></div>
<p class="lab">Blood sugar *</p><div class="inp fill" style="font-size: 20px; font-weight: 700">104<span class="sfx">mg/dL</span></div>'''
        chip='Blood sugar'
    elif kind=='unusual':
        vals='''<div class="row2"><div style="flex: 1"><p class="lab">Upper (systolic) *</p><div class="inp fill" style="font-size: 20px; font-weight: 700">1280<span class="sfx">mmHg</span></div></div><div style="flex: 1"><p class="lab">Lower (diastolic) *</p><div class="inp fill" style="font-size: 20px; font-weight: 700">82<span class="sfx">mmHg</span></div></div></div>
<div class="chk"><b>Check this number.</b>1280 mmHg looks unusual for blood pressure.<div class="acts"><button type="button">Edit</button><button type="button">Save Anyway</button></div></div>'''
        chip='Blood pressure'
    else:
        vals='''<p class="lab">Weight *</p><div class="inp fill" style="font-size: 20px; font-weight: 700">27.4<span class="sfx">kg</span></div>
<div class="chk"><b>Check this number.</b>This is very different from your last reading (72.4 kg).<div class="acts"><button type="button">Edit</button><button type="button">Save Anyway</button></div></div>'''
        chip='Weight'
    chips=''.join(f'<span class="{"on" if t==chip else ""}">{t}</span>' for t in ['Blood pressure','Blood sugar','Weight','Temperature','Pulse (heart rate)','Oxygen level (SpO2)','Other'])
    return f'''<p class="lab">Type *</p><div class="chips">{chips}</div>{vals}
<p class="lab">Date and time *</p><div class="chips"><span class="on">Now</span><span>Earlier today</span><span>Yesterday</span><span>Pick date</span></div>
<p class="lab">Notes</p><div class="tbox">Only you can see your notes</div>'''
LABD='''<div class="big"><b>6.4</b><span>%</span><small>HbA1c (as printed) · 20 Nov · City Diagnostics</small></div>
<p class="hint" style="margin: 6px 4px 0"><span class="lf" style="margin-left: 0">H · High, as marked by the lab</span> · Lab range 4.0–5.6 %</p>
<p class="mon">All results</p><div class="gc"><div class="hr2"><span>20 Nov 2026<small>City Diagnostics · lab range 4.0–5.6 %</small></span><b>6.4 %</b></div><div class="hr2"><span>12 May 2026<small>Glycated Haemoglobin (as printed) · Apollo Labs · lab range 4.0–6.0 %</small></span><b>6.6 %</b></div><div class="hr2"><span>2 Nov 2025<small>City Diagnostics · lab range 4.0–5.6 %</small></span><b>6.9 %</b></div></div>
<div class="gc" style="margin-top: 12px"><a class="lrow" href="#">Open Source Report<span>›</span></a><a class="lrow" href="#">Same test as…<span>›</span></a></div>
<p class="hint" style="margin-top: 10px">Each result shows its own lab’s range.</p>'''
LABD_PRE=LABD.replace('<div class="hr2"><span>12 May 2026<small>Glycated Haemoglobin (as printed) · Apollo Labs · lab range 4.0–6.0 %</small></span><b>6.6 %</b></div>','')
RECH='''<div class="gc" style="margin-top: 8px"><div class="rc"><span class="tile">'''+ic('<path d="M6 3h9l4 4v14H6z"></path><path d="M9 12h7M9 16h7"></path>')+'''</span><span class="tx"><b>Documents</b><small>24 documents</small></span></div><div class="rc"><span class="tile">'''+HEART+'''</span><span class="tx"><b>Health Measurements</b><small>Latest: Blood pressure · today</small></span></div></div>
<p class="mon">Recently added</p><div class="gc">'''+rc(ic('<path d="M6 3h9l4 4v14H6z"></path><path d="M9 11h2.5a1.5 1.5 0 010 3H9v-5M11 14l3 3"></path>'),'Prescription · Dr. Rao','22 Nov 2026 · ◐ 3 of 4 checked','','')+rc(LAB,'Lab Report · City Diagnostics','20 Nov 2026 · ✓ Verified','','')+rc(ic('<path d="M6 3h9l4 4v14H6z"></path><path d="M14 3v5h5"></path>'),'Medical Certificate','20 Nov 2026 · ✓ Verified','','')+'''<a class="see" href="#">See All Documents</a></div>'''
DISC='''<div class="scrim"></div><div class="dlg" role="alertdialog" aria-label="Discard this reading?"><b>Discard this reading?</b><p>What you’ve entered won’t be saved.</p><button class="btn red" type="button">Discard</button><button class="btn2" type="button" style="width: 100%; margin-top: 6px">Keep Editing</button></div>'''
DEL='''<div class="scrim"></div><div class="sheet" role="dialog" aria-label="Delete this reading?"><div class="grab"></div><p class="sht">Delete this reading?</p><p class="shs">128/82 mmHg · Today, 8:10 AM. It will be removed from your history and chart.</p><div class="sbtns"><button class="btn" type="button" style="background: #D0101F; box-shadow: none">Delete</button><button class="btn2" type="button">Cancel</button></div></div>'''
UFIX='''<div class="scrim"></div><div class="sheet" role="dialog" aria-label="Edit reading"><div class="grab"></div><p class="sht">Edit reading</p><p class="shs">Weight · 3 Dec · saved as 72.4 lb</p>
<div class="row2" style="margin-top: 12px"><div class="inp fill" style="flex: 2; font-size: 20px; font-weight: 700">72.4</div><div class="seg2" style="flex: none"><span class="on">kg</span><span>lb</span></div></div>
<p class="hint">Correct the unit only if it was entered by mistake. The number isn’t converted.</p>
<div class="chk" style="background: var(--btint)"><b style="color: var(--act)">Use kg from now on?</b>This was your first weight reading.<div class="acts"><button type="button">Yes</button><button type="button">No</button></div></div>
<div class="sbtns"><button class="btn" type="button">Save</button></div></div>'''
JOIN='''<div class="scrim"></div><div class="sheet" role="dialog" aria-label="Join tests"><div class="grab"></div><p class="sht">Which test is the same as HbA1c?</p><p class="shs">Only join if it’s the same test.</p>
<div class="gc" style="margin-top: 12px"><div class="uopt"><span>Glycated Haemoglobin<small style="display:block;font-size:12px;color:var(--t2)">Apollo Labs · %, 1 result</small></span><i class="rd" style="width:22px;height:22px;border-radius:50%;border:7px solid var(--act)"></i></div><div class="uopt"><span>Fasting glucose<small style="display:block;font-size:12px;color:var(--t2)">mg/dL, 4 results</small></span><i style="width:22px;height:22px;border-radius:50%;border:2px solid var(--fbd)"></i></div><div class="uopt"><span>Haemoglobin<small style="display:block;font-size:12px;color:var(--t2)">g/dL, 2 results</small></span><i style="width:22px;height:22px;border-radius:50%;border:2px solid var(--fbd)"></i></div></div>
<div class="sbtns"><button class="btn" type="button">Join Tests</button><button class="btn2" type="button">Cancel</button></div></div>'''
UNITS='''<p class="sub" style="margin: 0 4px 12px; font-size: 14px; color: var(--t2)">Changes apply to new readings. Past readings stay as you entered them.</p>
<div class="gc"><div class="uopt">Weight<div class="seg2"><span class="on">kg</span><span>lb</span></div></div><div class="uopt">Blood sugar<div class="seg2"><span class="on">mg/dL</span><span>mmol/L</span></div></div><div class="uopt">Temperature<div class="seg2"><span>°C</span><span class="on">°F</span></div></div></div>'''
def scr(k,title,content,nav=True,fab=False,cta='',back=True):
    hdr=f'<div class="hdr">{BACK if back else ""}<h1{" style=\"font-size: 34px; line-height: 40px\"" if k=="records" else ""}>{title}</h1>'+(f'<button class="ib" type="button" aria-label="Search">{SEARCH}</button>' if k in ('list','records') else '')+'</div>'
    f='<button class="fab" type="button">+ Add Reading</button>' if fab else ''
    c=f'<div class="cta"><button class="btn" type="button">{cta}</button>'+('<button class="btn2" type="button">Save &amp; Add Another</button>' if k.startswith('add') else '')+'</div>' if cta else ''
    return f'<sc-if value="{{{{is_{k}}}}}" hint-placeholder-val="{{{{ {"true" if k=="list" else "false"} }}}}">{hdr}<div class="lst" style="top: 116px; bottom: {"210px" if c else "0"}">{content}</div>{f}{c}{NAV if nav else ""}</sc-if>'
S=[('list','Health Measurements',LIST,True,True,'',True),
   ('lab','HbA1c',LABD,True,False,'',True),
   ('tap','Blood pressure',DETAILTAP,True,True,'',True),
   ('delete','Blood pressure',DETAIL,True,False,'',True),
   ('unitfix','Weight',ONE_LB,True,False,'',True),
   ('records','Records',RECH,True,False,'',False),
   ('empty','Health Measurements',EMPTY,True,False,'',True),
   ('bp','Blood pressure',DETAIL,True,True,'',True),
   ('one','Weight',ONE,True,True,'',True),
   ('addbp','Add Reading',addform('bp'),False,False,'Save',True),
   ('addsugar','Add Reading',addform('sugar'),False,False,'Save',True),
   ('unusual','Add Reading',addform('unusual'),False,False,'',True),
   ('weightchk','Add Reading',addform('weight'),False,False,'',True),
   ('join','HbA1c',LABD_PRE,True,False,'',True),
   ('discard','Add Reading',addform('bp'),False,False,'',True),
   ('units','Units','<div style="height: 4px"></div>'+UNITS,False,False,'',True)]
body='''<div class="{{rootCls}}">
'''+MESH+'''
'''+SBAR.format(t='11:20')+''.join(scr(*x) for x in S)+'''
<sc-if value="{{is_join}}" hint-placeholder-val="{{ false }}">'''+JOIN+'''</sc-if>
<sc-if value="{{is_delete}}" hint-placeholder-val="{{ false }}">'''+DEL+'''</sc-if>
<sc-if value="{{is_discard}}" hint-placeholder-val="{{ false }}">'''+DISC+'''</sc-if>
<sc-if value="{{is_unitfix}}" hint-placeholder-val="{{ false }}">'''+UFIX+'''</sc-if>
<div class="home"></div>
</div>'''
keys=[x[0] for x in S]
props='{"theme":{"editor":"enum","options":["light","dark"],"default":"light"},"state":{"editor":"enum","options":'+str(keys).replace("'",'"')+',"default":"list"},"$preview":{"width":402,"height":874}}'
logic='''    const t = this.props.theme ?? 'light';
    const s = this.props.state ?? 'list';
    return {
      rootCls: 'hm' + (t === 'dark' ? ' dark' : ''),
'''+''.join(f"      is_{k}: s === '{k}',\n" for k in keys)+'''    };'''
open(sys.argv[1],'w').write(page('HM-01 Health Measurements','hm',extra,body,props,logic))
