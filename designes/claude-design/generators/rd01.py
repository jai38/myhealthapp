import sys,re; sys.path.insert(0, sys.argv[2])
from common import *
src=open(sys.argv[2]+'/r03h.py').read()
extra=re.search(r"extra='''(.*?)'''",src,re.S).group(1).replace('.hr','.dl')
extra+='''
.dl .hdr{position:absolute;top:58px;left:0;right:0;padding:0 16px;display:flex;align-items:center;gap:10px;z-index:4}
.dl .hdr h1{flex:1;font-size:28px;line-height:34px;font-weight:700;letter-spacing:-.02em}
.dl .ib{width:44px;height:44px;border-radius:50%;border:1px solid var(--bd);background:var(--card);box-shadow:var(--sh);color:var(--t1);display:flex;align-items:center;justify-content:center;position:relative}
.dl .ib i{position:absolute;top:6px;right:6px;min-width:16px;height:16px;border-radius:8px;background:var(--act);color:#fff;font:700 10px/16px 'Plus Jakarta Sans',sans-serif;font-style:normal;text-align:center;padding:0 4px}
.dl .lst{position:absolute;top:112px;left:0;right:0;bottom:0;overflow:hidden;padding:0 16px}
.dl .seg{display:flex;padding:3px;border-radius:999px;background:var(--off);gap:2px}
.dl .seg button{flex:1;height:36px;border:0;border-radius:999px;background:none;font-family:inherit;font-size:13px;font-weight:600;color:var(--t2);white-space:nowrap;padding:0 6px}
.dl .seg button.on{background:var(--card);color:var(--t1);box-shadow:0 2px 8px rgba(20,60,120,.12)}
.dl.dark .seg button.on{background:rgba(255,255,255,.12)}
.dl .seg button b{display:inline-block;min-width:18px;height:18px;border-radius:9px;background:var(--ambb);color:var(--amb);font-size:11px;line-height:18px;margin-left:4px;padding:0 5px}
.dl .chips{display:flex;gap:6px;margin-top:10px;align-items:center;flex-wrap:wrap}
.dl .chp{height:30px;padding:0 10px;border-radius:999px;background:var(--btint);color:var(--act);font-size:13px;font-weight:600;display:inline-flex;align-items:center;gap:6px}
.dl .chips a{font-size:13px;font-weight:700;color:var(--act);text-decoration:none;margin-left:4px}
.dl .ctx{font-size:13px;color:var(--t2);margin:10px 4px 0}
.dl .mon{font-size:13px;font-weight:700;color:var(--t2);letter-spacing:.02em;margin:16px 4px 7px}
.dl .rw{display:flex;align-items:center;gap:12px;width:100%;min-height:68px;padding:10px 12px 10px 12px;border:0;background:none;font-family:inherit;color:var(--t1);text-align:left}
.dl .rw+.rw{border-top:1px solid var(--hair)}
.dl .rw.new{background:var(--btint)}
.dl .tile{width:40px;height:40px;border-radius:12px;flex:none;display:flex;align-items:center;justify-content:center;background:var(--btint);color:var(--act)}
.dl .tile.lk{background:var(--off);color:var(--t2)}
.dl .rx2{flex:1;min-width:0}
.dl .rx2 b{display:block;font-size:15px;font-weight:600;line-height:20px}
.dl .rx2 small{display:block;font-size:13px;color:var(--t2);margin-top:1px;font-variant-numeric:tabular-nums}
.dl .st{display:inline-flex;align-items:center;gap:4px;margin-top:5px;font-size:12px;font-weight:700;border-radius:999px;padding:2px 8px}
.dl .st.v{background:var(--tkb);color:var(--tk)}.dl .st.p{background:var(--ambb);color:var(--amb)}.dl .st.u{background:var(--upb);color:var(--up)}
.dl .mk{font-size:11px;font-weight:700;color:var(--t2);margin-left:6px}
.dl .act{flex:none;height:32px;padding:0 11px;border-radius:999px;border:0;background:var(--btint);color:var(--act);font-family:inherit;font-size:12px;font-weight:700;max-width:118px;line-height:14px}
.dl .fab{position:absolute;right:16px;bottom:112px;height:48px;padding:0 18px;border-radius:999px;border:0;background:linear-gradient(135deg,#006AE6,#0058E8);color:#fff;font-family:inherit;font-size:15px;font-weight:700;box-shadow:0 10px 24px rgba(0,98,219,.32);z-index:19;display:flex;align-items:center;gap:6px}
.dl .nav{position:absolute;left:16px;width:370px;bottom:30px;height:68px;border-radius:34px;background:var(--nav);backdrop-filter:blur(24px);-webkit-backdrop-filter:blur(24px);border:1px solid var(--bd);box-shadow:var(--navsh);display:flex;justify-content:space-around;align-items:center;font-size:10.5px;font-weight:600;color:var(--t3);z-index:20;letter-spacing:.01em}
.dl .tab{display:flex;flex-direction:column;align-items:center;gap:3px}
.dl .tab .pl{padding:5px 16px;border-radius:999px;display:flex}
.dl .tab.a{color:var(--act)}.dl .tab.a .pl{background:var(--btint)}
.dl .empty{margin-top:24px;padding:28px 20px;border-radius:22px;background:var(--card);border:1px solid var(--bd);box-shadow:var(--sh);text-align:center}
.dl .empty .tile{margin:0 auto 12px;width:52px;height:52px;border-radius:16px}
.dl .empty b{display:block;font-size:17px;line-height:22px}
.dl .empty p{font-size:14px;line-height:20px;color:var(--t2);margin-top:6px}
.dl .empty .btn{position:static;margin-top:16px;width:100%}
.dl .ban{margin-top:10px;padding:10px 12px;border-radius:14px;background:var(--off);font-size:13px;line-height:18px;color:var(--t1)}
.dl .ban b{font-weight:700}
.dl .srch{display:flex;align-items:center;gap:8px;flex:1;height:44px;border-radius:999px;background:var(--field);border:1.5px solid var(--act);padding:0 14px;font-size:16px}
.dl .srch span{flex:1}.dl .srch a{font-size:14px;font-weight:600;color:var(--act);text-decoration:none}
.dl .cncl{font-size:15px;font-weight:600;color:var(--act)}
.dl .fsec{font-size:13px;font-weight:700;color:var(--t2);margin:14px 0 8px}
.dl .fch{display:flex;flex-wrap:wrap;gap:6px}
.dl .fch span{height:34px;padding:0 12px;border-radius:999px;border:1px solid var(--fbd);font-size:13px;font-weight:600;display:inline-flex;align-items:center}
.dl .fch span.on{background:var(--act);border-color:var(--act);color:#fff}
.dl .frow{display:flex;gap:8px;margin-top:16px}.dl .frow .btn{flex:1}.dl .frow .btn2{flex:none;width:96px}
.dl .fid{position:absolute;left:50%;top:330px;transform:translateX(-50%);width:200px;padding:22px 16px;border-radius:24px;background:rgba(250,250,252,.94);text-align:center;z-index:32;box-shadow:0 20px 40px rgba(0,0,0,.25);color:#0F172A}
.dl.dark .fid{background:rgba(40,44,52,.94);color:#F7FAFF}
.dl .fid svg{color:#0062DB}.dl .fid b{display:block;font-size:15px;margin-top:10px}.dl .fid small{font-size:12px;color:#5B6B7F}
.dl.dark .fid small{color:#B7C4D6}

.dl .seg button:nth-child(2){flex:2}
'''
def ic(p,s=20,fill=False): return f'<svg width="{s}" height="{s}" viewBox="0 0 24 24" fill="{"currentColor" if fill else "none"}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{p}</svg>'
I={'rx':ic('<path d="M6 3h9l4 4v14H6z"></path><path d="M9 11h2.5a1.5 1.5 0 010 3H9v-5M11 14l3 3"></path>'),
 'lab':ic('<path d="M9 3h6M10 3v6l-5 9a2 2 0 002 3h10a2 2 0 002-3l-5-9V3"></path><path d="M7.5 15h9"></path>'),
 'img':ic('<rect x="3" y="4" width="18" height="16" rx="3"></rect><circle cx="12" cy="12" r="4"></circle>'),
 'hos':ic('<path d="M4 21V7l8-4 8 4v14M9 21v-5h6v5M12 8v5M9.5 10.5h5"></path>'),
 'bill':ic('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"></path><path d="M9 8h6M9 12h6"></path>'),
 'vac':ic('<path d="M18 2l4 4M17 7l3-3M19 9L9 19l-4 1 1-4L16 6zM14 8l2 2"></path>'),
 'oth':ic('<path d="M6 3h9l4 4v14H6z"></path><path d="M14 3v5h5"></path>'),
 'lock':ic('<rect x="5" y="11" width="14" height="10" rx="2.5"></rect><path d="M8 11V8a4 4 0 018 0v3"></path>')}
SEARCH=ic('<circle cx="11" cy="11" r="7"></circle><path d="M20 20l-3.5-3.5"></path>')
FILT=ic('<path d="M4 6h16M7 12h10M10 18h4"></path>')
BACK='<button class="back" type="button" aria-label="Back"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"></path></svg></button>'
def row(icon,title,sub,st,act='',mk='',new=False):
    stc={'v':('v','✓ Verified'),'p':('p','◐ Partially Verified'),'u':('u','○ Unverified')}
    s=''
    if st:
        k,t=stc[st[0]]; s=f'<span class="st {k}">{t}{(" · "+st[1]) if len(st)>1 else ""}</span>'
    m=f'<span class="mk">{mk}</span>' if mk else ''
    a=f'<span class="act">{act}</span>' if act else ''
    tl='tile lk' if icon=='lock' else 'tile'
    return f'<div class="rw{" new" if new else ""}" role="button" tabindex="0"><span class="{tl}">{I[icon]}</span><span class="rx2"><b>{title}{m}</b><small>{sub}</small>{s}</span>{a}</div>'
RX=row('rx','Prescription · Dr. Rao','22 Nov 2026 · 4 medicines',('p','3 of 4 checked'),'Continue Verification')
LAB=row('lab','Lab Report · City Diagnostics','20 Nov 2026 · 12 results',('u','Not checked yet'),'Verify Record')
CERT=row('oth','Medical Certificate','20 Nov 2026 · Dr. Meera Iyer',('v',),mk='Linked')
VAC=row('vac','Vaccination · City Clinic','10 Nov 2026 · 5 doses',('v',))
BILL=row('bill','Bill · Apollo Hospital','7 Nov 2026 · ₹1,23,450',('v',),mk='Linked')
HOS=row('hos','Hospital stay · Apollo Hospital','3–7 Nov 2026 · discharge summary',('p','7 of 9 checked'),'Continue Verification')
MRI=row('img','MRI Brain · Scan Centre','28 Oct 2026',('v',))
GEN=row('lock','Restricted record','12 Oct 2026',('v',))
NOV='<p class="mon">November 2026</p>'; OCT='<p class="mon">October 2026</p>'
ALL=NOV+'<div class="gc">'+RX+LAB+CERT+VAC+BILL+HOS+'</div>'+OCT+'<div class="gc">'+MRI+GEN+'</div>'
PEND='<p class="ctx">3 records to check. You can finish them any time.</p>'+NOV+'<div class="gc">'+RX+LAB+HOS+'</div>'
PENDF='<p class="ctx">2 records match your filters.</p>'+NOV+'<div class="gc">'+RX+LAB+'</div>'
RESTR=OCT+'<div class="gc">'+MRI+GEN+'</div>'
SRES='<p class="ctx">2 results for “Apollo”</p><div class="gc" style="margin-top: 10px">'+BILL+HOS+'</div>'
def seg(on,cnt='3'):
    l=[('all','All'),('pend',f'Pending Verification<b>{cnt}</b>'),('ver','Verified')]
    return '<div class="seg" role="tablist">'+''.join(f'<button type="button" role="tab" class="{"on" if k==on else ""}">{t}</button>' for k,t in l)+'</div>'
NAV='''<nav class="nav">
<div class="tab"><div class="pl"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M3 11l9-7 9 7v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z"></path></svg></div>Today</div>
<div class="tab a"><div class="pl"><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h9l4 4v14H6z"></path></svg></div>Records</div>
<div class="tab"><div class="pl"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="9" width="18" height="7" rx="3.5" transform="rotate(-45 12 12.5)"></rect></svg></div>Medications</div>
<div class="tab"><div class="pl"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="8" r="4"></circle><path d="M4 21c1-4 4-6 8-6s7 2 8 6"></path></svg></div>Profile</div>
</nav>'''
HDR='''<div class="hdr">'''+BACK+'''<h1>Documents</h1><button class="ib" type="button" aria-label="Search">'''+SEARCH+'''</button><button class="ib" type="button" aria-label="Filter">'''+FILT+'''<sc-if value="{{hasF}}" hint-placeholder-val="{{ false }}"><i>2</i></sc-if></button></div>'''
SHDR='''<div class="hdr"><div class="srch">'''+SEARCH+'''<span>Apollo</span><a href="#">Clear</a></div><span class="cncl">Cancel</span></div>'''
body='''<div class="{{rootCls}}">
'''+MESH+'''
'''+SBAR.format(t='11:20')+'''
<sc-if value="{{isSearch}}" hint-placeholder-val="{{ false }}">'''+SHDR+'''</sc-if>
<sc-if value="{{notSearch}}" hint-placeholder-val="{{ true }}">'''+HDR+'''</sc-if>
<div class="lst">
<sc-if value="{{showSeg}}" hint-placeholder-val="{{ true }}">
<sc-if value="{{segAll}}" hint-placeholder-val="{{ true }}">'''+seg('all')+'''</sc-if>
<sc-if value="{{segPend}}" hint-placeholder-val="{{ false }}">'''+seg('pend')+'''</sc-if>
<sc-if value="{{segPend0}}" hint-placeholder-val="{{ false }}">'''+seg('pend','0')+'''</sc-if>
</sc-if>
<sc-if value="{{isOff}}" hint-placeholder-val="{{ false }}"><div class="ban"><b>You’re offline</b> · showing records saved on this phone. Pending count may not be up to date.</div></sc-if>
<sc-if value="{{hasF}}" hint-placeholder-val="{{ false }}"><div class="chips"><span class="chp">Prescription ×</span><span class="chp">Lab Report ×</span><a href="#">Reset</a></div></sc-if>
<sc-if value="{{isAll}}" hint-placeholder-val="{{ true }}">'''+ALL+'''</sc-if>
<sc-if value="{{isPend}}" hint-placeholder-val="{{ false }}">'''+PEND+'''</sc-if>
<sc-if value="{{isPendF}}" hint-placeholder-val="{{ false }}">'''+PENDF+'''</sc-if>
<sc-if value="{{isRestr}}" hint-placeholder-val="{{ false }}">'''+RESTR+'''</sc-if>
<sc-if value="{{isSearch}}" hint-placeholder-val="{{ false }}">'''+SRES+'''</sc-if>
<sc-if value="{{isPEmpty}}" hint-placeholder-val="{{ false }}"><div class="empty"><span class="tile">'''+ic('<path d="M5 12l5 5 9-10"></path>',26)+'''</span><b>Nothing to check</b><p>Your saved records are all verified.</p></div></sc-if>
<sc-if value="{{isFirst}}" hint-placeholder-val="{{ false }}"><div class="empty"><span class="tile">'''+ic('<path d="M6 3h9l4 4v14H6z"></path><path d="M12 10v6M9 13h6"></path>',26)+'''</span><b>Your documents will appear here</b><p>Add a prescription, report or any health record. You’ll check what Ayoreni reads before anything is saved as fact.</p><button class="btn" type="button">Add Health Record</button></div></sc-if>
</div>
<sc-if value="{{showFab}}" hint-placeholder-val="{{ true }}"><button class="fab" type="button">+ Add Record</button></sc-if>
'''+NAV+'''
<sc-if value="{{isFilter}}" hint-placeholder-val="{{ false }}">
<div class="scrim"></div>
<div class="sheet" role="dialog" aria-label="Filter Documents"><div class="grab"></div>
<p class="sht">Filter Documents</p>
<p class="fsec">Type</p>
<div class="fch"><span class="on">Prescription</span><span class="on">Laboratory Report</span><span>Imaging &amp; Diagnostic Report</span><span>Doctor Consultation &amp; Clinical Notes</span><span>Hospitalization &amp; Procedure Records</span><span>Vaccination &amp; Immunization Record</span><span>Medical Bills &amp; Receipts</span><span>Genetic &amp; Genomic Report</span><span>Other Medical Document</span></div>
<p class="fsec">Date</p>
<div class="fch"><span class="on">Any time</span><span>This month</span><span>Last 3 months</span><span>This year</span><span>Custom</span></div>
<p class="fsec">Sort</p>
<div class="fch"><span class="on">Document date</span><span>Recently added</span></div>
<div class="frow"><button class="btn2" type="button">Reset</button><button class="btn" type="button">Show 2 Records</button></div>
</div>
</sc-if>
<sc-if value="{{isRestr}}" hint-placeholder-val="{{ false }}">
<div class="scrim"></div>
<div class="fid" role="dialog" aria-label="Face ID">'''+ic('<path d="M4 8V6a2 2 0 012-2h2M16 4h2a2 2 0 012 2v2M20 16v2a2 2 0 01-2 2h-2M8 20H6a2 2 0 01-2-2v-2"></path><path d="M9 9v1M15 9v1M12 9v4h-1M9 16c1.7 1.2 4.3 1.2 6 0"></path>',44)+'''<b>Face ID</b><small>Open restricted record</small></div>
</sc-if>
<div class="home"></div>
</div>'''
props='{"theme":{"editor":"enum","options":["light","dark"],"default":"light"},"state":{"editor":"enum","options":["all","pending","filter","search","restricted","pendingempty","offline","first"],"default":"all"},"$preview":{"width":402,"height":874}}'
logic='''    const t = this.props.theme ?? 'light';
    const s = this.props.state ?? 'all';
    const srch = s === 'search', first = s === 'first';
    const pend = s === 'pending' || s === 'filter';
    return {
      rootCls: 'dl' + (t === 'dark' ? ' dark' : ''),
      isSearch: srch, notSearch: !srch,
      showSeg: !srch,
      segAll: ['all', 'restricted', 'offline', 'first'].includes(s), segPend: pend, segPend0: s === 'pendingempty',
      isOff: s === 'offline', hasF: s === 'filter',
      isAll: s === 'all' || s === 'offline', isPend: s === 'pending', isPendF: s === 'filter', isRestr: s === 'restricted',
      isPEmpty: s === 'pendingempty', isFirst: first, isFilter: s === 'filter',
      showFab: !first && !srch
    };'''
open(sys.argv[1],'w').write(page('R-DOC-01 Documents','dl',extra,body,props,logic))
