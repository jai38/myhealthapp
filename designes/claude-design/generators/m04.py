import sys
src=open(sys.argv[2]+'/m03.py').read()
ns={'__name__':'x','sys':sys}; exec(src[:src.index("def steps")],ns)
g=ns; extra=g['extra']; ic=g['ic']; MESH=g['MESH']; SBAR=g['SBAR']; page=g['page']; PILL=g['PILL']; LEAF=g['LEAF']; SRCH=g['SRCH']; CHD=g['CHD']; CAL=g['CAL']; CLK=g['CLK']
extra+='''
.sd .three{display:flex;gap:6px}.sd .three button{flex:1;height:44px;border-radius:14px;border:1.5px solid var(--fbd);background:var(--field);font-family:inherit;font-size:14px;font-weight:600;color:var(--t1)}
.sd .three button.on{border-color:var(--act);background:var(--btint);color:var(--act)}
.sd .ckl{display:flex;align-items:center;gap:10px;margin-top:8px;font-size:14px;color:var(--t1)}
.sd .ckl i{width:20px;height:20px;border-radius:6px;border:1.5px solid var(--t3)}
.sd .ckl i.on{background:var(--act);border-color:var(--act)}
.sd .info{display:flex;gap:10px;margin-top:8px;padding:10px 12px;border-radius:14px;background:var(--off);font-size:13px;line-height:18px}
.sd .info .lk2{display:flex;align-items:center;gap:8px;margin-top:8px;font-weight:600;color:var(--t1)}
.sd .info .lk2 i{width:18px;height:18px;border-radius:5px;border:1.5px solid var(--t3)}
.sd .toast2{position:absolute;left:16px;right:16px;bottom:110px;z-index:22;display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:18px;background:rgba(15,23,42,.92);color:#fff;font-size:15px}
.sd .toast2 span{flex:1}.sd .toast2 b{color:#7CB8FF;font-weight:700}
.sd .feel{margin-top:8px}
'''
I_INFO=ic('<circle cx="12" cy="12" r="9"></circle><path d="M12 8v4M12 16h.01"></path>',18)
def how(on): return '<div class="three">'+''.join(f'<button type="button" class="{"on" if k==on else ""}">{t}</button>' for k,t in [('once','Once'),('few','A few days'),('long','A longer period')])+'</div>'
TOP='''<div class="for"><span>For</span><b>You · Ananya</b></div><p class="req">Fields marked * are required.</p>
<p class="lab">What is it? *</p><div class="two"><button type="button" class="{{medCls}}">'''+PILL+'''Medicine</button><button type="button">'''+LEAF+'''Supplement</button></div>
<p class="lab">Name *</p><div class="{{nmCls}}"><span class="ic2">'''+SRCH+'''</span>{{nmTxt}}</div>'''
SAME='''<sc-if value="{{isSame}}" hint-placeholder-val="{{ false }}"><div class="info">'''+I_INFO+'''<div>You also have Augmentin from Dr. Rao’s prescription, 12 Sep 2026 (course 12–17 Sep). Your date is within it.<div class="lk2"><i></i>Taken for this prescription</div></div></div></sc-if>
<sc-if value="{{isRx}}" hint-placeholder-val="{{ false }}"><div class="rxc">⚠<div><b>A reaction is recorded for this medicine</b>Suspected · rash and itching · Sep 2026. You can still record it. <a href="#">View Reaction</a></div></div></sc-if>'''
WHEN_ONCE='''<p class="lab">When? *</p><div class="row2"><div class="inp fill">'''+CAL+'''&nbsp; {{dTxt}}</div><div class="inp fill">'''+CLK+'''&nbsp; {{tTxt}}</div></div><div class="ckl"><i></i>Not sure of exact date</div>'''
WHEN_FEW='''<p class="lab">From – to *</p><div class="row2"><div class="inp fill">'''+CAL+'''&nbsp; 8 Nov</div><div class="inp fill">'''+CAL+'''&nbsp; 10 Nov</div></div>
<p class="lab">Times a day *</p><div class="chips"><span class="on">1</span><span>2</span><span>3</span><span>4</span></div><p class="hint">Saves 3 doses</p>'''
WHEN_LONG='''<p class="lab">From – to *</p><div class="row2"><div class="inp fill">'''+CAL+'''&nbsp; Jan 2025</div><div class="inp fill">'''+CAL+'''&nbsp; Jun 2025</div></div><div class="ckl"><i class="on"></i>Not sure of exact dates</div>
<p class="hint">Still taking it? <a href="#" style="color: var(--act); font-weight: 700; text-decoration: none">Schedule it instead</a></p>'''
REST='''<div class="row2"><div style="flex: 1"><p class="lab">Strength</p><div class="{{fillCls}}">{{strTxt}}</div></div><div style="flex: 1"><p class="lab">Amount each time</p><div class="{{fillCls}}">{{amtTxt}}</div></div></div>
<p class="lab">Taken for</p><div class="{{fillCls}}">{{forTxt}}</div>
<sc-if value="{{isRx}}" hint-placeholder-val="{{ false }}"><p class="lab">How you felt (optional)</p><div class="tbox">e.g. “mild itching, went away by morning”</div></sc-if>
<button class="more" type="button"><span>More details (optional)<small>Suggested by, form, route, system, notes</small></span>'''+CHD+'''</button>'''
NOTSURE='''<div class="scrim"></div><div class="sheet" role="dialog" aria-label="About when?"><div class="grab"></div><p class="sht">About when?</p>
'''+''.join(f'<div class="opt2"{" style=\"border-bottom: 0\"" if i==5 else ""}><i class="rd{" on" if i==3 else ""}"></i><div><b>{t}</b><small>{d}</small></div></div>' for i,(t,d) in enumerate([('Today',''),('Yesterday',''),('This week',''),('About 2 weeks ago','Saved as approx.'),('This month',''),('Earlier','Pick a month and year')]))+'''
<div class="sbtns"><button class="btn" type="button">Apply</button></div></div>'''
body='''<div class="{{rootCls}}">
'''+MESH+'''
'''+SBAR.format(t='11:20')+'''
<div class="top"><button class="back" type="button" aria-label="Close"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"></path></svg></button><span class="ttl">Record a Medicine Taken</span><span style="width: 44px"></span></div>
<div class="scroll" style="top: 104px">'''+TOP+SAME+'''
<p class="lab">How long? *</p>
<sc-if value="{{isOnceH}}" hint-placeholder-val="{{ true }}">'''+how('once')+'''</sc-if>
<sc-if value="{{isFewH}}" hint-placeholder-val="{{ false }}">'''+how('few')+'''</sc-if>
<sc-if value="{{isLongH}}" hint-placeholder-val="{{ false }}">'''+how('long')+'''</sc-if>
<sc-if value="{{showOnce}}" hint-placeholder-val="{{ true }}">'''+WHEN_ONCE+'''</sc-if>
<sc-if value="{{isFewH}}" hint-placeholder-val="{{ false }}">'''+WHEN_FEW+'''</sc-if>
<sc-if value="{{isLongH}}" hint-placeholder-val="{{ false }}">'''+WHEN_LONG+'''</sc-if>
'''+REST+'''
</div>
<div class="cta"><sc-if value="{{hasMiss}}" hint-placeholder-val="{{ false }}"><p class="miss">Add the name and when you took it</p></sc-if><button class="{{btnCls}}" type="button">Save</button></div>
<sc-if value="{{isNot}}" hint-placeholder-val="{{ false }}">'''+NOTSURE+'''</sc-if>
<sc-if value="{{isSaved}}" hint-placeholder-val="{{ false }}"><div class="toast2" role="status"><span><b>✓</b> Cetirizine recorded · last night, 10:30 PM</span><b>Undo</b></div></sc-if>
<div class="home"></div>
</div>'''
props='{"theme":{"editor":"enum","options":["light","dark"],"default":"light"},"state":{"editor":"enum","options":["empty","once","notsure","fewdays","longer","samename","reaction","saved"],"default":"empty"},"$preview":{"width":402,"height":874}}'
logic='''    const t = this.props.theme ?? 'light';
    const s = this.props.state ?? 'empty';
    const empty = s === 'empty';
    const nm = s === 'samename' ? 'Augmentin 625' : s === 'longer' ? 'Clopidogrel' : s === 'reaction' ? 'Amoxicillin' : s === 'fewdays' ? 'Cetirizine' : 'Cetirizine';
    return {
      rootCls: 'sd' + (t === 'dark' ? ' dark' : ''),
      medCls: empty ? '' : 'on', nmCls: empty ? 'inp ph' : 'inp fill', nmTxt: empty ? 'Search or enter medicine name' : nm,
      isSame: s === 'samename', isRx: s === 'reaction',
      isOnceH: !['fewdays', 'longer'].includes(s), isFewH: s === 'fewdays', isLongH: s === 'longer',
      showOnce: !['fewdays', 'longer'].includes(s),
      dTxt: empty ? 'Date' : s === 'samename' ? '13 Sep 2026' : s === 'reaction' ? '2 Dec' : 'Yesterday', tTxt: empty ? 'Time' : s === 'samename' ? '9:00 PM' : '10:30 PM',
      fillCls: empty ? 'inp ph' : 'inp fill',
      strTxt: empty ? 'e.g. 10 mg' : s === 'longer' ? '75 mg' : s === 'samename' ? '625 mg' : s === 'reaction' ? '500 mg' : '10 mg',
      amtTxt: empty ? 'e.g. 1 tablet' : '1 tablet',
      forTxt: empty ? 'e.g. Headache' : s === 'longer' ? 'After stent' : s === 'samename' ? 'Throat infection' : s === 'reaction' ? 'Tooth pain' : 'Sneezing',
      hasMiss: empty, btnCls: empty ? 'btn off' : 'btn',
      isNot: s === 'notsure', isSaved: s === 'saved'
    };'''
open(sys.argv[1],'w').write(page('M04 Record a Medicine Taken','sd',extra,body,props,logic))
