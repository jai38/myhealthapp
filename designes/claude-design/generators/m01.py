import sys; sys.path.insert(0,'.')
from common import *
P='m01'
extra='''
.m01{--tk:#097539;--tkb:#E3F5EA;--up:#5B6B7F;--upb:#EEF2F7;--nc:#9A5B00;--ncb:#FFF1DB;--sk:#5B6B7F;--skb:#EEF2F7;--div:#E7EEF5}
.m01.dark{--tk:#5FD38D;--tkb:rgba(95,211,141,.14);--up:#B7C4D6;--upb:rgba(255,255,255,.07);--nc:#F5B84A;--ncb:rgba(245,184,74,.14);--sk:#B7C4D6;--skb:rgba(255,255,255,.07);--div:rgba(255,255,255,.06)}
.m01 .sbar:before{content:"";position:absolute;inset:0;background:linear-gradient(var(--bg) 60%,transparent);z-index:-1}
.m01 .wrap{position:relative;padding:62px 16px 48px}
.m01.phone .wrap{position:absolute;top:0;left:0;right:0;bottom:0;overflow-y:auto}
.m01 .nb{display:flex;align-items:center;justify-content:space-between;height:44px;margin-bottom:18px}
.m01 .hd{display:flex;gap:14px;align-items:center}
.m01 .hic{width:60px;height:60px;border-radius:18px;background:var(--btint);color:var(--act);display:flex;align-items:center;justify-content:center;flex:none}
.m01 .nm{font-size:28px;line-height:34px;font-weight:700;letter-spacing:-.025em}
.m01 .ds{font-size:16px;line-height:22px;color:var(--t2);margin-top:2px;font-variant-numeric:tabular-nums}
.m01 .tags{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}
.m01 .chip{font-size:12px;font-weight:600;border-radius:999px;padding:5px 10px;display:inline-flex;gap:5px;align-items:center;white-space:nowrap}
.m01 .c-tk{background:var(--tkb);color:var(--tk)}.m01 .c-up{background:var(--upb);color:var(--up)}.m01 .c-nc{background:var(--ncb);color:var(--nc)}.m01 .c-er{background:var(--errb);color:var(--err)}.m01 .c-bl{background:var(--btint);color:var(--act)}
.m01 .c-due{background:linear-gradient(180deg,#006AE6,#0058E8);color:#fff}
.m01 .sh{display:flex;justify-content:space-between;align-items:baseline;margin:26px 4px 10px}
.m01 .st{font-size:20px;line-height:25px;font-weight:700;letter-spacing:-.02em}
.m01 .sl{font-size:15px;font-weight:600;color:var(--act);text-decoration:none}
.m01 .gc{border-radius:22px;background:var(--card);border:1px solid var(--bd);box-shadow:var(--sh);backdrop-filter:blur(24px);overflow:hidden}
.m01:not(.dark) .gc{outline:1px solid var(--hair);outline-offset:-1px}
.m01 .r{display:flex;gap:12px;align-items:center;min-height:60px;padding:12px 14px}
.m01 .r+.r{border-top:1px solid var(--div)}
.m01 .rl{font-size:15px;color:var(--t2);width:104px;flex:none}
.m01 .rv{flex:1;min-width:0;font-size:16px;line-height:22px;font-weight:500;font-variant-numeric:tabular-nums}
.m01 .rv small{display:block;font-size:13px;line-height:18px;font-weight:400;color:var(--t2);margin-top:2px}
.m01 .rgt{display:flex;flex-direction:column;align-items:flex-end;gap:3px}
.m01 .sub2{font-size:12px;color:var(--t3);font-variant-numeric:tabular-nums}
.m01 .tm{width:76px;flex:none;font-size:15px;font-weight:600;font-variant-numeric:tabular-nums}
.m01 .tm small{display:block;font-size:12px;font-weight:400;color:var(--t2)}
.m01 .aw{font-style:normal;font-family:inherit;background:var(--off);border-radius:8px;padding:2px 6px;font-size:14px}
.m01 .act{display:flex;align-items:center;gap:12px;min-height:56px;padding:0 14px;font-size:17px;font-weight:500;color:var(--act);text-decoration:none;width:100%;border:0;background:none;font-family:inherit;cursor:pointer;text-align:left}
.m01 .act+.act{border-top:1px solid var(--div)}
.m01 .act.red{color:var(--err)}
.m01 .act .chev{margin-left:auto}
.m01 .pbtn{margin-top:18px}
.m01 .foot{font-size:13px;line-height:18px;color:var(--t2);margin:12px 4px 0}
'''
PILL='<svg width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="9" width="18" height="7" rx="3.5" transform="rotate(-45 12 12.5)"></rect><path d="M9.5 10l4.5 4.5"></path></svg>'
DOTS='<svg width="18" height="4" viewBox="0 0 18 4" fill="currentColor" aria-hidden="true"><circle cx="2" cy="2" r="1.8"></circle><circle cx="9" cy="2" r="1.8"></circle><circle cx="16" cy="2" r="1.8"></circle></svg>'
DOC='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h9l4 4v14H6z"></path><path d="M9 12h7M9 16h7"></path></svg>'
CLK='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path></svg>'
PAUSE='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M9 6v12M15 6v12"></path></svg>'
PLAY='<svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z"></path></svg>'
DONE='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M8 12l3 3 5-6"></path></svg>'
STOP='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M8.5 8.5l7 7M15.5 8.5l-7 7"></path></svg>'
body='''<div class="{{rootCls}}" style="height: {{rootH}}">
<div class="mesh" style="width: 300px; height: 300px; right: -110px; top: -80px; background: var(--m2)"></div>
<div class="mesh" style="width: 280px; height: 280px; left: -140px; top: 520px; background: var(--m1)"></div>
<div class="mesh" style="width: 260px; height: 260px; right: -120px; top: 1040px; background: var(--m2)"></div>
<div class="wrap">
<div class="nb"><button class="back" type="button" aria-label="Back to Medications"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"></path></svg></button>
<button class="back" type="button" aria-label="More options">'''+DOTS+'''</button></div>

<div class="hd"><div class="hic">'''+PILL.format(s=28)+'''</div>
<div><h1 class="nm">Metformin</h1><p class="ds">500 mg · Tablet · By mouth</p></div></div>
<div class="tags"><span class="{{statusCls}}">{{statusText}}</span><span class="{{srcCls}}">{{srcText}}</span></div>

<sc-if value="{{isPaused}}" hint-placeholder-val="{{ false }}"><div class="note n-amb">'''+I_INFO+'''<div><b>Paused since 17 Nov 2026</b>No reminders or doses until you resume. Past doses stay in your history.</div></div></sc-if>
<sc-if value="{{isStopped}}" hint-placeholder-val="{{ false }}"><div class="note n-err">'''+I_INFO+'''<div><b>Stopped on 15 Nov 2026</b>Reason: Doctor changed the medicine. It stays in your records.</div></div></sc-if>
<sc-if value="{{isInactive}}" hint-placeholder-val="{{ false }}"><div class="note n-info">'''+I_INFO+'''<div><b>Not in your daily list</b>This came from an older prescription, so it has no reminders. Start it only if you’re taking it now.</div></div>
<button class="btn pbtn" type="button">Start Taking</button></sc-if>

<sc-if value="{{showToday}}" hint-placeholder-val="{{ true }}">
<div class="sh"><span class="st">Today</span></div>
<div class="gc">
<div class="r"><div class="tm">8:00 AM<small>Morning</small></div><div class="rv"></div><div class="rgt"><span class="chip c-tk">✓ Taken</span><span class="sub2">at 8:12 AM</span></div></div>
<div class="r"><div class="tm">8:00 PM<small>Evening</small></div><div class="rv"></div><div class="rgt"><span class="chip c-up">Upcoming</span></div></div>
</div>
</sc-if>

<div class="sh"><span class="st">How to take</span></div>
<div class="gc">
<div class="r"><span class="rl">Instructions</span><span class="rv">After breakfast and dinner</span></div>
<div class="r"><span class="rl">Reminders</span><span class="rv">{{remText}}<small>{{remSub}}</small></span><sc-if value="{{canEdit}}" hint-placeholder-val="{{ true }}"><a class="sl" href="#edit-times">Edit</a></sc-if></div>
<div class="r"><span class="rl">Course</span><span class="rv">{{courseText}}<small>{{courseSub}}</small></span></div>
</div>

<div class="sh"><span class="st">{{srcTitle}}</span></div>
<div class="gc">
<sc-if value="{{isPrescribed}}" hint-placeholder-val="{{ true }}">
<div class="r"><div class="mi mb">'''+DOC+'''</div><span class="rv">Dr. Meera Iyer<small>Sunrise Diabetes Clinic · 12 Oct 2026</small></span></div>
<div class="r"><span class="rl">As written</span><span class="rv"><em class="aw">Tab. Metformin 500mg BD</em><small>Exactly as on the prescription</small></span></div>
<a class="act" href="#prescription">'''+DOC+'''View Prescription'''+CHEV+'''</a>
</sc-if>
<sc-if value="{{isManual}}" hint-placeholder-val="{{ false }}">
<div class="r"><div class="mi ms">'''+I_CHAT.format(s=19)+'''</div><span class="rv">Added by you<small>On 3 Nov 2026 · no prescription linked</small></span></div>
<div class="r"><span class="rl">As entered</span><span class="rv"><em class="aw">Metformin 500</em><small>Exactly as you typed it</small></span></div>
</sc-if>
</div>

<sc-if value="{{showHistory}}" hint-placeholder-val="{{ true }}">
<div class="sh"><span class="st">History</span><a class="sl" href="#history">See All</a></div>
<div class="gc">
<div class="r"><div class="tm">8:00 PM<small>Yesterday</small></div><div class="rv"></div><div class="rgt"><span class="chip c-nc">? Not confirmed</span><span class="sub2">Tap to update</span></div></div>
<div class="r"><div class="tm">8:00 AM<small>Yesterday</small></div><div class="rv"></div><div class="rgt"><span class="chip c-tk">✓ Taken</span><span class="sub2">at 8:05 AM</span></div></div>
<div class="r"><div class="tm">8:00 PM<small>17 Nov</small></div><div class="rv"></div><div class="rgt"><span class="chip c-up">Skipped</span><span class="sub2">Doctor advised</span></div></div>
<div class="r"><div class="tm">8:00 AM<small>17 Nov</small></div><div class="rv"></div><div class="rgt"><span class="chip c-tk">✓ Taken</span><span class="sub2">at 9:30 AM</span></div></div>
</div>
</sc-if>

<div class="sh"><span class="st">Notes</span></div>
<div class="gc"><div class="r"><span class="rv">Take with a full glass of water.<small>Only you can see your notes</small></span><a class="sl" href="#notes">Edit</a></div></div>

<sc-if value="{{showManage}}" hint-placeholder-val="{{ true }}">
<div class="sh"><span class="st">Manage</span></div>
<div class="gc">
<sc-if value="{{isActive}}" hint-placeholder-val="{{ true }}">
<button class="act" type="button">'''+CLK+'''Edit Reminder Times'''+CHEV+'''</button>
<button class="act" type="button">'''+PAUSE+'''Pause Medicine'''+CHEV+'''</button>
</sc-if>
<sc-if value="{{isPaused}}" hint-placeholder-val="{{ false }}">
<button class="act" type="button">'''+PLAY+'''Resume Medicine'''+CHEV+'''</button>
</sc-if>
<button class="act" type="button">'''+DONE+'''Mark as Completed'''+CHEV+'''</button>
<button class="act red" type="button">'''+STOP+'''Stop Medicine'''+CHEV.replace('class="chev"','class="chev" style="color: var(--err)"')+'''</button>
</div>
<p class="foot">Stopping or completing keeps the medicine and its history in your records.</p>
</sc-if>
</div>
'''+SBAR.format(t='1:44')+'''
<div class="home"></div>
</div>'''
props='{"theme":{"editor":"enum","options":["light","dark"],"default":"light"},"state":{"editor":"enum","options":["active","manual","paused","stopped","inactive"],"default":"active"},"viewport":{"editor":"enum","options":["full","phone"],"default":"full"},"$preview":{"width":402,"height":1640}}'
logic='''    const t = this.props.theme ?? 'light';
    const s = this.props.state ?? 'active';
    const vp = this.props.viewport ?? 'full';
    const st = {
      active: ['chip c-tk', '● Active'], manual: ['chip c-tk', '● Active'], paused: ['chip c-nc', '❚❚ Paused'],
      stopped: ['chip c-er', '✕ Stopped'], inactive: ['chip c-up', 'Not in daily list']
    }[s];
    const manual = s === 'manual';
    const running = s === 'active' || s === 'manual';
    return {
      rootCls: 'm01' + (t === 'dark' ? ' dark' : '') + (vp === 'phone' ? ' phone' : ''),
      rootH: vp === 'phone' ? '874px' : '1640px',
      statusCls: st[0], statusText: st[1],
      srcCls: manual ? 'chip c-up' : 'chip c-bl', srcText: manual ? 'Added by you' : 'Prescribed',
      srcTitle: manual ? 'Source' : 'Prescription',
      isPrescribed: !manual, isManual: manual,
      isActive: running, isPaused: s === 'paused', isStopped: s === 'stopped', isInactive: s === 'inactive',
      showToday: running,
      showHistory: s !== 'inactive',
      showManage: running || s === 'paused',
      canEdit: running || s === 'paused',
      remText: running ? '8:00 AM · 8:00 PM' : s === 'paused' ? '8:00 AM · 8:00 PM' : 'None',
      remSub: running ? 'Every day' : s === 'paused' ? 'Off while paused' : s === 'stopped' ? 'Turned off when stopped' : 'Set when you start taking it',
      courseText: s === 'stopped' ? '12 Oct – 15 Nov 2026' : 'Started 12 Oct 2026',
      courseSub: s === 'stopped' ? 'Stopped early' : 'No end date'
    };'''
html=page('M02 Medication Details','m01',extra,body,props,logic)
open(sys.argv[1],'w').write(html)
