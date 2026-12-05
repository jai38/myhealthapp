import sys
src=open(sys.argv[2]+'/m01list.py').read()
ns={'__name__':'x','sys':sys}
exec(src[:src.index("TAKING=")],ns)
g=ns; extra=g['extra']; ic=g['ic']; row=g['row']; NAV=g['NAV']; SEARCH=g['SEARCH']; MESH=g['MESH']; SBAR=g['SBAR']; page=g['page']; PILL=g['PILL']; DROP=g['DROP']
extra+='''
.ml .seg{margin-top:2px}
.ml .seg button{flex:1 !important}
.ml .seg button b{background:var(--ambb);color:var(--amb)}
.ml .flt{display:flex;gap:6px;margin-top:10px}
.ml .flt span{height:32px;padding:0 12px;border-radius:999px;border:1px solid var(--fbd);font-size:13px;font-weight:600;display:inline-flex;align-items:center;color:var(--t1)}
.ml .flt span.on{background:var(--act);border-color:var(--act);color:#fff}
.ml .tsub{font-size:13px;line-height:18px;color:var(--t2);margin:10px 4px 0}
.ml .gh3{margin:16px 4px 2px}.ml .gh3 b{display:block;font-size:18px;line-height:23px;font-weight:700;letter-spacing:-.015em}
.ml .gh3 small{display:block;font-size:12px;line-height:17px;color:var(--t2);margin-top:1px}
.ml .dgrp{font-size:12px;font-weight:700;color:var(--t2);letter-spacing:.03em;text-transform:uppercase;margin:10px 4px 6px}
.ml .rbt{display:flex;gap:6px;flex:none;flex-direction:column}
.ml .rbt span{height:28px;padding:0 10px;border-radius:999px;background:var(--btint);color:var(--act);font-size:12px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;white-space:nowrap}
.ml .seeall{display:block;width:100%;padding:12px 14px;border:0;border-top:1px solid var(--hair);background:none;font-family:inherit;font-size:14px;font-weight:700;color:var(--act);text-align:left}
.ml .opt small{max-width:240px}
'''
def seg(on,paused=True):
    tabs=[('sch','Scheduled')]+([('pau','Paused<b>1</b>')] if paused else [])+[('his','History')]
    return '<div class="seg" role="tablist">'+''.join(f'<button type="button" role="tab" class="{"on" if k==on else ""}">{t}</button>' for k,t in tabs)+'</div>'
def flt(on='All'): return '<div class="flt">'+''.join(f'<span class="{"on" if x==on else ""}">{x}</span>' for x in ['All','Medicines','Supplements'])+'</div>'
SUB={'sch':'Medicines and supplements with set times. They show on Today.','pau':'On hold. No reminders until you resume. They won’t restart by themselves.','his':'Medicines you took, and ones prescribed but not started.'}
def head(tab,paused=True,f='All'): return seg(tab,paused)+flt(f)+f'<p class="tsub">{SUB[tab]}</p>'
def prow(name,l2,who):
    return f'<div class="rw" role="button" tabindex="0"><span class="tile">{PILL}</span><span class="rx2"><b>{name}</b><small>{l2}</small></span><span class="rbt"><span>I Took This</span></span></div>'
SCHED=head('sch')+'<div class="gc" style="margin-top: 10px">'+row('Amlodipine','5 mg · Tablet · Next: 1:00 PM')+row('Metformin','500 mg · Tablet · Next: 8:00 PM',flag='Prescription corrected')+row('Azithromycin','500 mg · Tablet · Next: 9:00 PM · Ends 8 Dec')+row('Whey protein','1 scoop · Next: tomorrow, 7:00 AM',sup=True,src='Supplement · Added by you')+row('Telmisartan','40 mg · Tablet · Next: tomorrow, 8:00 AM')+row('Omega-3','1 capsule · Next: tomorrow, 9:00 AM',sup=True,src='Supplement')+'</div>'
SUPP=head('sch',True,'Supplements')+'<div class="gc" style="margin-top: 10px">'+row('Whey protein','1 scoop · Next: tomorrow, 7:00 AM',sup=True,src='Supplement · Added by you')+row('Omega-3','1 capsule · Next: tomorrow, 9:00 AM',sup=True,src='Supplement')+row('Vitamin D3','60,000 IU · Next: Sun, 9:00 AM',sup=True,src='Supplement')+'</div>'
PAUSE=head('pau')+'<div class="gc" style="margin-top: 10px">'+row('Atorvastatin','10 mg · Tablet · Paused since 23 Nov · “Hold until review”')+'</div>'
HIST=head('his')+'''<div class="gh3"><b>Medicines taken</b><small>Medicines you took, recently or in the past.</small></div>
<p class="dgrp">This week</p><div class="gc">'''+row('Cetirizine','10 mg · Taken 3 times · last night',src='Added by you')+row('Paracetamol','650 mg · When needed · last taken Tue')+row('Antacid gel','10 mL · Taken Sat, 9:00 PM',src='Added by you')+'''</div>
<p class="dgrp">Earlier</p><div class="gc">'''+row('Aspirin','75 mg · Stopped 23 Nov')+row('Amoxicillin','500 mg · Completed · 3–8 Mar 2025')+row('Clopidogrel','75 mg · Jan–Jun 2025 · approx.',src='Added by you')+'''<button class="seeall" type="button">See All</button></div>
<div class="gh3"><b>Prescribed, not started</b><small>From your prescriptions. Not taken or not recorded yet.</small></div>
<div class="gc" style="margin-top: 8px">'''+prow('Augmentin','625 mg · Dr. Rao · 12 Sep 2026','')+prow('Pantoprazole','40 mg · Dr. Rao · 12 Oct 2024','')+prow('Montelukast','10 mg · City Clinic · 3 Mar 2023','')+'''<button class="seeall" type="button">See All (9)</button></div>'''
FIRST='<div class="empty"><span class="tile">'+PILL+'</span><b>Your medicines will appear here</b><p>Scan a prescription or add a medicine — nothing is tracked until you say so.</p><button class="btn" type="button">Scan a Prescription</button><button class="btn2" type="button" style="width: 100%; margin-top: 6px">Schedule a Medicine</button></div>'
HDR='<div class="hdr"><h1>Medications</h1><button class="ib" type="button" aria-label="Search">'+SEARCH+'</button></div>'
SCAN=ic('<path d="M4 8V6a2 2 0 012-2h2M16 4h2a2 2 0 012 2v2M20 16v2a2 2 0 01-2 2h-2M8 20H6a2 2 0 01-2-2v-2"></path><path d="M8 12h8"></path>')
CAL=ic('<rect x="3" y="5" width="18" height="16" rx="3"></rect><path d="M3 10h18M8 3v4M16 3v4"></path>')
CHK=ic('<path d="M5 12l5 5 9-10"></path>')
body='''<div class="{{rootCls}}">
'''+MESH+'''
'''+SBAR.format(t='11:20')+HDR+'''
<div class="lst" style="top: 110px">
<sc-if value="{{isOff}}" hint-placeholder-val="{{ false }}"><div class="ban" style="margin: 0 0 10px"><b>You’re offline</b> · showing medicines saved on this phone.</div>'''+head('sch',False)+'<div class="gc" style="margin-top: 10px">'+row('Amlodipine','5 mg · Tablet · Next: 1:00 PM')+row('Metformin','500 mg · Tablet · Next: 8:00 PM')+row('Telmisartan','40 mg · Tablet · Next: tomorrow, 8:00 AM')+'''</div></sc-if>
<sc-if value="{{isSch}}" hint-placeholder-val="{{ true }}">'''+SCHED+'''</sc-if>
<sc-if value="{{isSupp}}" hint-placeholder-val="{{ false }}">'''+SUPP+'''</sc-if>
<sc-if value="{{isPau}}" hint-placeholder-val="{{ false }}">'''+PAUSE+'''</sc-if>
<sc-if value="{{isHis}}" hint-placeholder-val="{{ false }}">'''+HIST+'''</sc-if>
<sc-if value="{{isFirst}}" hint-placeholder-val="{{ false }}">'''+FIRST+'''</sc-if>
</div>
<sc-if value="{{showFab}}" hint-placeholder-val="{{ true }}"><button class="fab" type="button">+ Add</button></sc-if>
'''+NAV+'''
<sc-if value="{{isAdd}}" hint-placeholder-val="{{ false }}"><div class="scrim"></div>
<div class="sheet" role="dialog" aria-label="Add"><div class="grab"></div>
<p class="sht">Add</p>
<div style="margin-top: 8px">
<button class="opt" type="button"><span class="tile">'''+SCAN+'''</span><span>Scan a Prescription<small>Ayoreni reads it. You check it and choose what to track.</small></span></button>
<button class="opt" type="button"><span class="tile">'''+CAL+'''</span><span>Schedule a Medicine or Supplement<small>Something you take regularly, like a tablet, vitamin or protein. Set the times.</small></span></button>
<button class="opt" type="button" style="border-bottom: 0"><span class="tile">'''+CHK+'''</span><span>Record a Medicine Taken<small>A medicine or supplement you took: last night, last month or years ago.</small></span></button>
</div>
<div class="sbtns"><button class="btn2" type="button">Cancel</button></div></div></sc-if>
<div class="home"></div>
</div>'''
props='{"theme":{"editor":"enum","options":["light","dark"],"default":"light"},"state":{"editor":"enum","options":["scheduled","supplements","paused","history","add","nopaused","first"],"default":"scheduled"},"$preview":{"width":402,"height":874}}'
logic='''    const t = this.props.theme ?? 'light';
    const s = this.props.state ?? 'scheduled';
    return {
      rootCls: 'ml' + (t === 'dark' ? ' dark' : ''),
      isSch: s === 'scheduled' || s === 'add', isSupp: s === 'supplements', isPau: s === 'paused', isHis: s === 'history',
      isOff: s === 'nopaused', isFirst: s === 'first', isAdd: s === 'add',
      showFab: s !== 'first'
    };'''
open(sys.argv[1],'w').write(page('M01 v1.1 Medications','ml',extra,body,props,logic))
