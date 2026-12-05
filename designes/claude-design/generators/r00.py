import sys
src=open(sys.argv[2]+'/rd01.py').read()
ns={'__name__':'x'}; exec(src[:src.index("body='''")],ns)
g=ns; extra=g['extra'].replace('.dl','.rh'); I=g['I']; ic=g['ic']; row=g['row']; NAV=g['NAV']; SEARCH=g['SEARCH']; MESH=g['MESH']; SBAR=g['SBAR']; page=g['page']
extra+='''
.rh .hdr h1{font-size:34px;line-height:40px}
.rh .sec{display:flex;align-items:center;gap:12px;width:100%;min-height:68px;padding:12px 12px 12px 14px;border:0;background:none;font-family:inherit;color:var(--t1);text-align:left}
.rh .sec+.sec{border-top:1px solid var(--hair)}
.rh .sec.soon{cursor:default}.rh .sec.soon .tile{background:var(--off);color:var(--t3)}.rh .sec.soon b{color:var(--t2)}
.rh .sk{display:block;height:10px;border-radius:5px;background:var(--off);width:120px;margin-top:6px}
.rh .see{display:block;padding:12px 4px;font-size:15px;font-weight:700;color:var(--act);text-decoration:none}
'''
CH='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="color: var(--t3)"><path d="M9 6l6 6-6 6"></path></svg>'
TL=ic('<path d="M12 3v18M7 7h10M7 12h7M7 17h9"></path>')
CND=ic('<path d="M12 21s-7-4.5-7-10a4 4 0 017-2.6A4 4 0 0119 11c0 5.5-7 10-7 10z"></path>')
MEAS=ic('<path d="M3 12h4l2-5 4 10 2-5h6"></path>')
DOC=ic('<path d="M6 3h9l4 4v14H6z"></path><path d="M9 12h7M9 16h7"></path>')
def sec(icon,title,sub,live):
    if live: return f'<button class="sec" type="button"><span class="tile">{icon}</span><span class="rx2"><b>{title}</b><small>{sub}</small></span>{CH}</button>'
    return f'<div class="sec soon" aria-disabled="true"><span class="tile">{icon}</span><span class="rx2"><b>{title}</b><small>{sub}</small></span></div>'
SECS='<div class="gc" style="margin-top: 8px">'+sec(TL,'Medical Timeline','Coming soon',False)+sec(DOC,'Documents','{{docSub}}',True)+sec(CND,'Medical Conditions','Coming soon',False)+sec(MEAS,'Health Measurements','Coming soon',False)+'</div>'
SKSECS='<div class="gc" style="margin-top: 8px">'+''.join(f'<div class="sec soon"><span class="tile">{i}</span><span class="rx2"><b>{t}</b><span class="sk"></span></span></div>' for i,t in [(TL,'Medical Timeline'),(DOC,'Documents'),(CND,'Medical Conditions'),(MEAS,'Health Measurements')])+'</div>'
R=g['row']
RECENT='<p class="mon">Recently added</p><div class="gc">'+R('rx','Prescription · Dr. Rao','22 Nov 2026 · 4 medicines',('p','3 of 4 checked'),'Continue Verification')+R('lab','Lab Report · City Diagnostics','20 Nov 2026 · 12 results',('u','Not checked yet'),'Verify Record')+R('oth','Medical Certificate','20 Nov 2026 · Dr. Meera Iyer',('v',))+'</div><a class="see" href="#">See All Documents</a>'
RECENT_R='<p class="mon">Recently added</p><div class="gc">'+R('lock','Restricted record','24 Nov 2026',('u','Not checked yet'))+R('rx','Prescription · Dr. Rao','22 Nov 2026 · 4 medicines',('p','3 of 4 checked'),'Continue Verification')+R('lab','Lab Report · City Diagnostics','20 Nov 2026 · 12 results',('u','Not checked yet'),'Verify Record')+'</div><a class="see" href="#">See All Documents</a>'
RECENT_1='<p class="mon">Recently added</p><div class="gc">'+R('rx','Prescription · Dr. Rao','22 Nov 2026 · 4 medicines',('v',))+'</div><a class="see" href="#">See All Documents</a>'
SKREC='<p class="mon">Recently added</p><div class="gc">'+''.join('<div class="rw"><span class="tile lk"></span><span class="rx2"><span class="sk" style="width: 180px"></span><span class="sk"></span></span></div>' for _ in range(3))+'</div>'
FIRST='<div class="empty"><span class="tile">'+ic('<path d="M6 3h9l4 4v14H6z"></path><path d="M12 10v6M9 13h6"></path>',26)+'</span><b>Your records will appear here</b><p>Add a prescription, report or any health record to get started.</p><button class="btn" type="button">Add Health Record</button></div>'
HDR='<div class="hdr"><h1>Records</h1><button class="ib" type="button" aria-label="Search">'+SEARCH+'</button></div>'
body='''<div class="{{rootCls}}">
'''+MESH+'''
'''+SBAR.format(t='11:20')+HDR+'''
<div class="lst" style="top: 116px">
<sc-if value="{{isOff}}" hint-placeholder-val="{{ false }}"><div class="ban" style="margin: 0 0 8px"><b>You’re offline</b> · showing records saved on this phone.</div></sc-if>
<sc-if value="{{isLoad}}" hint-placeholder-val="{{ false }}">'''+SKSECS+SKREC+'''</sc-if>
<sc-if value="{{notLoad}}" hint-placeholder-val="{{ true }}">'''+SECS+'''</sc-if>
<sc-if value="{{isDef}}" hint-placeholder-val="{{ true }}">'''+RECENT+'''</sc-if>
<sc-if value="{{isRestr}}" hint-placeholder-val="{{ false }}">'''+RECENT_R+'''</sc-if>
<sc-if value="{{isFew}}" hint-placeholder-val="{{ false }}">'''+RECENT_1+'''</sc-if>
<sc-if value="{{isFirst}}" hint-placeholder-val="{{ false }}">'''+FIRST+'''</sc-if>
</div>
<sc-if value="{{showFab}}" hint-placeholder-val="{{ true }}"><button class="fab" type="button">+ Add Record</button></sc-if>
'''+NAV+'''
<div class="home"></div>
</div>'''
props='{"theme":{"editor":"enum","options":["light","dark"],"default":"light"},"state":{"editor":"enum","options":["default","restricted","few","first","offline","loading"],"default":"default"},"$preview":{"width":402,"height":874}}'
logic='''    const t = this.props.theme ?? 'light';
    const s = this.props.state ?? 'default';
    return {
      rootCls: 'rh' + (t === 'dark' ? ' dark' : ''),
      isOff: s === 'offline', isLoad: s === 'loading', notLoad: s !== 'loading',
      isDef: s === 'default' || s === 'offline', isRestr: s === 'restricted', isFew: s === 'few', isFirst: s === 'first',
      showFab: s !== 'first' && s !== 'loading',
      docSub: s === 'first' ? 'Nothing yet' : s === 'few' ? '1 document' : s === 'restricted' ? '25 documents' : '24 documents'
    };'''
open(sys.argv[1],'w').write(page('R-00 Records home','rh',extra,body,props,logic))
