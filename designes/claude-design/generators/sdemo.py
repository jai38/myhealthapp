import sys,re; sys.path.insert(0, sys.argv[2])
from common import *
src=open(sys.argv[2]+'/msys.py').read()
extra=re.search(r"extra='''(.*?)'''\nextra\+='''(.*?)'''",src,re.S)
base=open(sys.argv[2]+'/r03h.py').read()
extra=re.search(r"extra='''(.*?)'''",base,re.S).group(1).replace('.hr','.sd')+re.search(r"extra\+='''(.*?)'''",src,re.S).group(1).replace('.fm','.sd')
extra+='''
.sd .scroll{top:104px;bottom:120px}
.sd .stp{display:flex;align-items:center;justify-content:center;gap:6px;margin:0 0 6px}
.sd .stp div{display:flex;flex-direction:column;align-items:center;gap:4px;width:84px;font-size:12px;font-weight:600;color:var(--t3)}
.sd .stp i{width:24px;height:24px;border-radius:50%;border:1.5px solid var(--fbd);display:flex;align-items:center;justify-content:center;font-style:normal;font-size:12px;font-weight:700;background:var(--card)}
.sd .stp div.on{color:var(--act)}.sd .stp div.on i{background:var(--act);border-color:var(--act);color:#fff}
.sd .stp div.dn{color:var(--t2)}.sd .stp div.dn i{background:var(--btint);border-color:var(--btint);color:var(--act)}
.sd .stp b{flex:1;height:2px;max-width:40px;background:var(--hair);margin-top:-18px}
.sd .for{display:flex;justify-content:space-between;align-items:center;padding:10px 14px;border-radius:14px;background:var(--off);font-size:14px;color:var(--t2)}.sd .for b{color:var(--t1)}
.sd .two button{display:flex;align-items:center;justify-content:center;gap:8px}
.sd .inp .ic2{color:var(--t3);margin-right:8px;display:flex}
.sd .sel{justify-content:space-between}
.sd .tslot{display:flex;align-items:center;gap:8px;margin-bottom:6px}
.sd .tslot .slot{flex:1}
.sd .tslot .del{width:40px;height:40px;border-radius:12px;display:flex;align-items:center;justify-content:center;color:var(--t3);background:var(--off)}
.sd .addt{display:inline-flex;align-items:center;gap:6px;margin-top:4px;font-size:15px;font-weight:700;color:var(--act)}
.sd .tog{width:51px;height:31px;border-radius:999px;background:var(--fbd);position:relative;flex:none}
.sd .tog:after{content:"";position:absolute;left:2px;top:2px;width:27px;height:27px;border-radius:50%;background:#fff;box-shadow:0 3px 8px rgba(0,0,0,.18)}
.sd .remrow{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:16px;border:1px solid var(--fbd);background:var(--field)}
.sd .remrow div{flex:1}.sd .remrow b{display:block;font-size:15px}.sd .remrow small{font-size:12px;color:var(--t2)}
.sd .cta{display:flex;gap:8px}.sd .cta .btn2{flex:none;width:110px}.sd .cta .btn{flex:1}
.sd .opt2{display:flex;gap:12px;padding:11px 2px;border-bottom:1px solid var(--hair);align-items:flex-start}
.sd .opt2 .rd{width:22px;height:22px;border-radius:50%;border:2px solid var(--fbd);flex:none;margin-top:1px}
.sd .opt2 .rd.on{border:7px solid var(--act)}
.sd .opt2 b{display:block;font-size:15px}.sd .opt2 small{display:block;font-size:12px;color:var(--t2);margin-top:1px}
.sd .stepper{display:flex;align-items:center;gap:10px;margin:6px 0 0 34px}
.sd .stepper span{width:36px;height:36px;border-radius:50%;border:1px solid var(--fbd);display:flex;align-items:center;justify-content:center;font-size:18px;font-weight:700;color:var(--act)}
.sd .stepper b{font-size:18px;min-width:22px;text-align:center}
.sd .exm{margin:6px 0 0 34px;padding:8px 10px;border-radius:10px;background:var(--btint);font-size:12px;color:var(--t1)}
.sd .rv{border-radius:20px;background:var(--card);border:1px solid var(--bd);box-shadow:var(--sh);overflow:hidden}
.sd .rvh{display:flex;gap:12px;align-items:center;padding:14px;border-bottom:1px solid var(--hair)}
.sd .rvh b{display:block;font-size:18px}.sd .rvh small{font-size:13px;color:var(--t2)}
.sd .rvr{display:flex;justify-content:space-between;gap:10px;padding:10px 14px;font-size:14px}.sd .rvr+.rvr{border-top:1px solid var(--hair)}
.sd .rvr span{color:var(--t2)}.sd .rvr b{text-align:right;font-weight:600}
.sd .dup{display:flex;gap:10px;margin-top:12px;padding:12px 14px;border-radius:16px;background:var(--tkb);font-size:13px;line-height:18px}.sd .dup b{display:block;color:var(--tk);font-size:14px}
.sd .adr{display:flex;align-items:center;gap:12px;padding:11px 12px}.sd .adr+.adr{border-top:1px solid var(--hair)}
.sd .adr .mi{width:34px;height:34px;border-radius:10px;flex:none}
.sd .adr div{flex:1}.sd .adr b{display:block;font-size:15px}.sd .adr small{font-size:12px;color:var(--t2)}
.sd .demo{position:absolute;left:12px;right:12px;bottom:96px;z-index:6;padding:7px 10px;border-radius:10px;background:#F5A524;color:#0F172A;font-size:11px;font-weight:700;text-align:center}
'''
def ic(p,s=18): return f'<svg width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{p}</svg>'
PILL=ic('<rect x="3" y="9" width="18" height="7" rx="3.5" transform="rotate(-45 12 12.5)"></rect><path d="M9.5 10l4.5 4.5"></path>')
LEAF=ic('<path d="M5 19c0-8 6-14 14-14 0 8-6 14-14 14z"></path><path d="M5 19l7-7"></path>')
SRCH=ic('<circle cx="11" cy="11" r="7"></circle><path d="M20 20l-3.5-3.5"></path>')
CHD=ic('<path d="M6 9l6 6 6-6"></path>',16); CHR=ic('<path d="M9 6l6 6-6 6"></path>',16)
CLK=ic('<circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path>',16)
TRASH=ic('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"></path>',16)
CAL=ic('<rect x="3" y="5" width="18" height="16" rx="3"></rect><path d="M3 10h18M8 3v4M16 3v4"></path>',16)
CHECK=ic('<path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6z"></path><path d="M9 12l2 2 4-4"></path>',20)
BACK='<button class="back" type="button" aria-label="Back"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"></path></svg></button>'
def steps(n):
    labs=['Medicine','Schedule','Review']; out=[]
    for i,l in enumerate(labs,1):
        cls='on' if i==n else ('dn' if i<n else '')
        mark='✓' if i<n else str(i)
        out.append(f'<div class="{cls}"><i>{mark}</i>{l}</div>')
    return '<div class="stp">'+'<b></b>'.join(out)+'</div>'
S1=steps(1)+'''<div class="for"><span>For</span><b>You · Ananya</b></div>
<p class="lab">What is it? *</p><div class="two"><button type="button">'''+PILL+'''Medicine</button><button type="button">'''+LEAF+'''Supplement</button></div>
<p class="lab">Name *</p><div class="inp ph"><span class="ic2">'''+SRCH+'''</span>Search or enter medicine name</div>
<div class="row2"><div style="flex: 1"><p class="lab">Strength</p><div class="inp ph">e.g. 500 mg, 30C</div></div><div style="flex: 1"><p class="lab">Form</p><div class="inp ph sel">Select form'''+CHD+'''</div></div></div>
<p class="lab">Amount each time *</p><div class="inp ph">e.g. 1 tablet, 5 mL</div>'''
S2=steps(2)+'''<p class="lab">How often? *</p><div class="inp sel">Every day'''+CHD+'''</div>
<p class="lab">Times *</p>
<div class="tslot"><div class="slot">'''+CLK+'''&nbsp; Pick a time</div><span class="del">'''+TRASH+'''</span></div>
<span class="addt">+ Add another time</span>
<p class="lab">Food timing</p><div class="chips"><span>Before food</span><span class="on">After food</span><span>With food</span><span>Any time</span></div>
<div class="row2"><div style="flex: 1"><p class="lab">Start date *</p><div class="inp">'''+CAL+'''&nbsp; Today</div></div><div style="flex: 1"><p class="lab">End date *</p><div class="inp sel">Until stopped'''+CHD+'''</div></div></div>
<p class="lab">Reminders</p><div class="remrow"><div><b>Remind me at these times</b><small>Off · turn on if you want alerts</small></div><i class="tog" role="switch" aria-checked="false" aria-label="Reminders"></i></div>'''
S3=steps(3)+'''<div class="rv"><div class="rvh"><span class="mi mb">'''+PILL+'''</span><div><b>Metformin</b><small>Tablet · 500 mg · Medicine</small></div></div>
<div class="rvr"><span>Each time</span><b>1 tablet</b></div><div class="rvr"><span>How often</span><b>Every day</b></div><div class="rvr"><span>Times</span><b>9:00 AM · 9:00 PM</b></div><div class="rvr"><span>Food</span><b>After food</b></div><div class="rvr"><span>Start · End</span><b>Today · Until stopped</b></div><div class="rvr"><span>Reminders</span><b>On</b></div></div>
<div class="dup">'''+CHECK+'''<div><b>No similar medicine found</b>Nothing else in your medicines has this name.</div></div>
<sc-if value="{{closedAdd}}" hint-placeholder-val="{{ true }}"><button class="more" type="button"><span>Additional details (optional)<small>Prescribing details, purpose, instructions, route, system, notes</small></span>'''+CHD+'''</button></sc-if>
<sc-if value="{{openAdd}}" hint-placeholder-val="{{ false }}"><div class="gc" style="margin-top: 12px">'''+''.join(f'<div class="adr"><span class="mi {c}">{ic(p,17)}</span><div><b>{t}</b><small>{d}</small></div>{CHR}</div>' for c,p,t,d in [
('mb','<path d="M6 3h9l4 4v14H6z"></path><path d="M9 12h7M9 16h7"></path>','Prescribing details','Who suggested it, doctor, prescription'),
('ms','<circle cx="12" cy="12" r="9"></circle><path d="M12 8v4M12 16h.01"></path>','Purpose','Why you take it'),
('mb','<path d="M4 6h16M4 12h10M4 18h7"></path>','Special instructions','e.g. “Do not crush”, “under the tongue”'),
('ms','<path d="M12 3v18M5 10l7-7 7 7"></path>','Route','By mouth, on skin, in eye…'),
('mb','<path d="M12 3v18M3 12h18"></path>','System of medicine','Not specified'),
('ms','<path d="M4 20h4l11-11-4-4L4 16z"></path>','Personal notes','Only you can see them')])+'''</div></sc-if>'''
FREQ='''<div class="scrim"></div><div class="sheet" role="dialog" aria-label="How often"><div class="grab"></div><p class="sht">How often?</p>
<div class="opt2"><i class="rd"></i><div><b>Every day</b><small>At the times you pick</small></div></div>
<div class="opt2"><i class="rd"></i><div><b>Specific weekdays</b><small>e.g. Mon, Wed, Fri</small></div></div>
<div class="opt2"><i class="rd"></i><div><b>Every few days</b><small>e.g. every 2 days</small></div></div>
<div class="opt2" style="border-bottom: 0"><i class="rd on"></i><div><b>Every few hours</b><small>e.g. every 6 hours, from 6:00 AM to 12:00 AM</small></div></div>
<div class="stepper"><span>−</span><b>6</b><span>+</span><small style="font-size: 14px; color: var(--t2)">hours · 6:00 AM to 12:00 AM</small></div>
<div class="exm">6:00 AM · 12:00 PM · 6:00 PM · 12:00 AM</div>
<div class="sbtns"><button class="btn" type="button">Apply</button></div></div>'''
END='''<div class="scrim"></div><div class="sheet" role="dialog" aria-label="End date"><div class="grab"></div><p class="sht">End date</p>
<div class="opt2"><i class="rd on"></i><div><b>Until stopped</b><small>Continues until you stop it</small></div></div>
<div class="opt2"><i class="rd"></i><div><b>On a specific date</b><small>Pick the last day</small></div></div>
<div class="opt2" style="border-bottom: 0"><i class="rd"></i><div><b>For a duration</b><small>e.g. 5 days, 2 weeks, 3 months</small></div></div>
<div class="sbtns"><button class="btn" type="button">Apply</button></div></div>'''
body='''<div class="{{rootCls}}">
'''+MESH+'''
'''+SBAR.format(t='11:20')+'''
<div class="top">'''+BACK+'''<span class="ttl">{{ttl}}</span><span style="width: 44px"></span></div>
<div class="scroll">
<sc-if value="{{is1}}" hint-placeholder-val="{{ true }}">'''+S1+'''</sc-if>
<sc-if value="{{is2}}" hint-placeholder-val="{{ false }}">'''+S2+'''</sc-if>
<sc-if value="{{is3}}" hint-placeholder-val="{{ false }}">'''+S3+'''</sc-if>
</div>
<div class="demo">DEMO for review · will be removed after approval</div>
<div class="cta"><sc-if value="{{hasBack}}" hint-placeholder-val="{{ false }}"><button class="btn2" type="button">Back</button></sc-if><button class="{{btnCls}}" type="button">{{btn}}</button></div>
<sc-if value="{{isFreq}}" hint-placeholder-val="{{ false }}">'''+FREQ+'''</sc-if>
<sc-if value="{{isEnd}}" hint-placeholder-val="{{ false }}">'''+END+'''</sc-if>
<div class="home"></div>
</div>'''
props='{"theme":{"editor":"enum","options":["light","dark"],"default":"light"},"state":{"editor":"enum","options":["medicine","schedule","howoften","enddate","review","details"],"default":"medicine"},"$preview":{"width":402,"height":874}}'
logic='''    const t = this.props.theme ?? 'light';
    const s = this.props.state ?? 'medicine';
    const two = s === 'schedule' || s === 'howoften' || s === 'enddate';
    const three = s === 'review' || s === 'details';
    return {
      rootCls: 'sd' + (t === 'dark' ? ' dark' : ''),
      ttl: three ? 'Review' : 'Schedule a Medicine',
      is1: s === 'medicine', is2: two, is3: three,
      isFreq: s === 'howoften', isEnd: s === 'enddate',
      closedAdd: s === 'review', openAdd: s === 'details',
      hasBack: s !== 'medicine',
      btn: three ? 'Confirm & Add' : two ? 'Next: Review' : 'Next: Schedule',
      btnCls: s === 'medicine' ? 'btn off' : 'btn'
    };'''
open(sys.argv[1],'w').write(page('Schedule form demo','sd',extra,body,props,logic))
