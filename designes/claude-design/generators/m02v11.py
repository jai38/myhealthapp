import sys
src=open(sys.argv[2]+'/m01.py').read()
def R(a,b,n=1):
    global src
    assert src.count(a)>=1,a; src=src.replace(a,b,n)
R("sys.path.insert(0,'.')","sys.path.insert(0,sys.argv[2])")
R("open(sys.argv[1],'w').write(html)","")
R(".m01 .foot{","""
.m01 .n-rx{display:flex;gap:12px;margin-top:16px;padding:14px;border-radius:18px;background:var(--ncb);font-size:14px;line-height:20px}
.m01 .n-rx b{display:block;color:var(--nc);font-size:15px;margin-bottom:2px}
.m01 .n-rx a,.m01 .note a{display:inline-block;margin-top:6px;font-weight:700;color:var(--act);text-decoration:none}
.m01 .n-rx button{margin-top:10px;height:36px;padding:0 14px;border-radius:999px;border:0;background:var(--card);color:var(--act);font-family:inherit;font-size:14px;font-weight:700}
.m01 .talk{margin-top:16px;padding:14px;border-radius:18px;background:var(--off);font-size:15px;line-height:21px;color:var(--t1)}
.m01 .chk{margin-top:16px;padding:14px;border-radius:18px;background:var(--btint);font-size:14px;line-height:20px}.m01 .chk b{display:block;font-size:15px}
.m01 .chk .btn{margin-top:12px}
.m01 .scrim{position:absolute;inset:0;background:rgba(15,23,42,.36);z-index:30}
.m01.dark .scrim{background:rgba(0,0,0,.55)}
.m01 .sheet{position:absolute;left:0;right:0;bottom:0;z-index:31;border-radius:30px 30px 0 0;background:#FFFFFF;padding:10px 20px 34px;box-shadow:0 -12px 30px rgba(0,0,0,.18)}
.m01.dark .sheet{background:#0C1B2D}
.m01 .sheet.tall{top:58px;overflow:hidden}
.m01 .grab{width:38px;height:5px;border-radius:3px;background:var(--fbd);margin:0 auto 14px}
.m01 .sht{font-size:22px;line-height:28px;font-weight:700;letter-spacing:-.02em}
.m01 .shs{font-size:15px;line-height:21px;color:var(--t2);margin-top:6px}
.m01 .sbtns{display:flex;flex-direction:column;gap:6px;margin-top:16px}
.m01 .btn.alt{background:var(--btint);color:var(--act);box-shadow:none}
.m01 .btn.red{background:#D0101F;box-shadow:none}.m01.dark .btn.red{background:#FF6B76;color:#07111F}
.m01 .sl2{font-size:13px;font-weight:700;color:var(--t2);margin:16px 2px 6px;text-transform:uppercase;letter-spacing:.04em}
.m01 .box{border-radius:16px;border:1px solid var(--hair);overflow:hidden}
.m01 .bx{display:flex;align-items:center;gap:10px;min-height:48px;padding:10px 14px;font-size:15px}.m01 .bx+.bx{border-top:1px solid var(--hair)}
.m01 .bx span{color:var(--t2);width:110px;flex:none;font-size:14px}.m01 .bx b{flex:1;font-weight:600}.m01 .bx a{color:var(--act);font-weight:700;text-decoration:none;font-size:14px}
.m01 .slot{flex:1;height:40px;border-radius:12px;border:1.5px dashed var(--fbd);display:flex;align-items:center;padding:0 12px;color:var(--t3);font-size:15px}
.m01 .hint{font-size:12px;color:var(--t2)}
.m01 .tog{width:51px;height:31px;border-radius:999px;background:var(--fbd);position:relative;flex:none}
.m01 .tog:after{content:"";position:absolute;left:2px;top:2px;width:27px;height:27px;border-radius:50%;background:#fff;box-shadow:0 3px 8px rgba(0,0,0,.18)}
.m01 .wl{margin-top:14px;border-radius:16px;background:var(--off);padding:6px 0}
.m01 .wl p{padding:7px 14px;font-size:15px;line-height:21px;display:flex;gap:10px}
.m01 .wl p:before{content:"•";color:var(--t3)}
.m01 .foot{""")
# header name dynamic
R('<h1 class="nm">Metformin</h1><p class="ds">500 mg · Tablet · By mouth</p>','<h1 class="nm">{{nmText}}</h1><p class="ds">{{dsText}}</p>')
R('<span class="{{srcCls}}">{{srcText}}</span></div>','<span class="{{srcCls}}">{{srcText}}</span><sc-if value="{{isPrn}}" hint-placeholder-val="{{ false }}"><span class="chip c-up">As needed</span></sc-if></div>')
# notes
R('<b>Paused since 17 Nov 2026</b>No reminders or doses until you resume. Past doses stay in your history.','<b>Paused since 23 Nov 2026</b>No reminders or doses until you resume. It won’t restart by itself. Past doses stay in your history.<br>Reason: As per Apollo Hospital discharge summary <a href="#record">View Record</a>')
R('<button class="btn pbtn" type="button">Start Taking</button></sc-if>','''<sc-if value="{{canStart}}" hint-placeholder-val="{{ true }}"><button class="btn pbtn" type="button">Start Taking</button></sc-if></sc-if>
<sc-if value="{{isReaction}}" hint-placeholder-val="{{ false }}"><div class="n-rx">'''+"'''+I_INFO+'''"+'''<div><b>A reaction is recorded for this medicine</b>Suspected · rash and itching · 4 Sep 2026<br><a href="#reaction">View Reaction</a></div></div>
<div class="talk">Talk to your doctor or pharmacist before you start tracking it.</div></sc-if>
<sc-if value="{{isCorr}}" hint-placeholder-val="{{ false }}"><div class="n-rx">'''+"'''+I_INFO+'''"+'''<div><b>The prescription for this medicine was corrected.</b>Your tracking hasn’t changed. Review it to decide.<br><button type="button">Review Change</button></div></div></sc-if>
<sc-if value="{{isPrnTop}}" hint-placeholder-val="{{ false }}"><button class="btn pbtn" type="button">Log a Dose</button></sc-if>''')
# inactive should show note but reaction state is inactive look without Start Taking: handled by isInactive true + canStart false and reaction card
# how to take instructions dynamic
R('<span class="rv">After breakfast and dinner</span>','<span class="rv">{{instrText}}</span>')
# Sources card
R('<div class="sh"><span class="st">{{srcTitle}}</span></div>','<div class="sh"><span class="st">Sources</span></div>')
R('''<div class="r"><div class="mi mb">'''+"'''+DOC+'''"+'''</div><span class="rv">Dr. Meera Iyer<small>Sunrise Diabetes Clinic · 12 Oct 2026</small></span></div>''','''<sc-if value="{{hasSummary}}" hint-placeholder-val="{{ false }}"><a class="act" href="#record" style="color: var(--t1)"><div class="mi mb">'''+"'''+DOC+'''"+'''</div><span class="rv">Discharge summary · Apollo Hospital<small>7 Nov 2026 · said “Hold Metformin until review”</small></span>'''+"'''+CHEV+'''"+'''</a></sc-if>
<a class="act" href="#record" style="color: var(--t1)"><div class="mi mb">'''+"'''+DOC+'''"+'''</div><span class="rv">{{srcRow}}<small>{{srcRowSub}}</small></span>'''+"'''+CHEV+'''"+'''</a>''')
R('''<div class="r"><span class="rl">As written</span><span class="rv"><em class="aw">Tab. Metformin 500mg BD</em><small>Exactly as on the prescription</small></span></div>
<a class="act" href="#prescription">'''+"'''+DOC+'''"+'''View Prescription'''+"'''+CHEV+'''"+'''</a>''','''<div class="r"><span class="rl">As written</span><span class="rv"><em class="aw">{{asWritten}}</em><small>Exactly as on the prescription</small></span></div>''')
# history: prn variant
R('<sc-if value="{{showHistory}}" hint-placeholder-val="{{ true }}">','''<sc-if value="{{isPrn}}" hint-placeholder-val="{{ false }}">
<div class="sh"><span class="st">Logged doses</span><a class="sl" href="#history">See All</a></div>
<div class="gc">
<div class="r"><div class="tm">2:10 PM<small>Today</small></div><div class="rv"></div><div class="rgt"><span class="chip c-tk">✓ Taken</span><span class="sub2">logged by you</span></div></div>
<div class="r"><div class="tm">9:40 PM<small>22 Nov</small></div><div class="rv"></div><div class="rgt"><span class="chip c-tk">✓ Taken</span><span class="sub2">logged by you</span></div></div>
</div>
</sc-if>
<sc-if value="{{showHistory}}" hint-placeholder-val="{{ true }}">''')
# manage
R('<sc-if value="{{showManage}}" hint-placeholder-val="{{ true }}">\n<div class="sh"><span class="st">Manage</span></div>\n<div class="gc">\n<sc-if value="{{isActive}}" hint-placeholder-val="{{ true }}">\n<button class="act" type="button">\'\'\'+CLK+\'\'\'Edit Reminder Times\'\'\'+CHEV+\'\'\'</button>\n<button class="act" type="button">\'\'\'+PAUSE+\'\'\'Pause Medicine\'\'\'+CHEV+\'\'\'</button>\n</sc-if>\n<sc-if value="{{isPaused}}" hint-placeholder-val="{{ false }}">\n<button class="act" type="button">\'\'\'+PLAY+\'\'\'Resume Medicine\'\'\'+CHEV+\'\'\'</button>\n</sc-if>\n<button class="act" type="button">\'\'\'+DONE+\'\'\'Mark as Completed\'\'\'+CHEV+\'\'\'</button>\n<button class="act red" type="button">\'\'\'+STOP+\'\'\'Stop Medicine\'\'\'+CHEV.replace(\'class="chev"\',\'class="chev" style="color: var(--err)"\')+\'\'\'</button>\n</div>\n<p class="foot">Stopping or completing keeps the medicine and its history in your records.</p>\n</sc-if>\n','<sc-if value="{{showManage}}" hint-placeholder-val="{{ true }}">\n<div class="sh"><span class="st">Manage</span></div>\n<div class="gc">\n<sc-if value="{{isStopped}}" hint-placeholder-val="{{ false }}"><button class="act" type="button">\'\'\'+PLAY+\'\'\'Start a New Course\'\'\'+CHEV+\'\'\'</button></sc-if>\n<sc-if value="{{notStopped}}" hint-placeholder-val="{{ true }}">\n<sc-if value="{{canEdit}}" hint-placeholder-val="{{ true }}"><button class="act" type="button">\'\'\'+CLK+\'\'\'Edit Reminder Times\'\'\'+CHEV+\'\'\'</button></sc-if>\n<sc-if value="{{isActive}}" hint-placeholder-val="{{ true }}"><button class="act" type="button">\'\'\'+PAUSE+\'\'\'Pause Medicine\'\'\'+CHEV+\'\'\'</button></sc-if>\n<sc-if value="{{isPaused}}" hint-placeholder-val="{{ false }}"><button class="act" type="button">\'\'\'+PLAY+\'\'\'Resume Medicine\'\'\'+CHEV+\'\'\'</button></sc-if>\n<button class="act" type="button">\'\'\'+DONE+\'\'\'Mark as Completed\'\'\'+CHEV+\'\'\'</button>\n<button class="act red" type="button">\'\'\'+STOP+\'\'\'Stop Medicine\'\'\'+CHEV.replace(\'class="chev"\',\'class="chev" style="color: var(--err)"\')+\'\'\'</button>\n</sc-if>\n</div>\n<p class="foot">{{footText}}</p>\n</sc-if>\n')
# sheets
R("'''+SBAR.format(t='1:44')+'''","""'''+SBAR.format(t='1:44')+'''
<sc-if value="{{isU}}" hint-placeholder-val="{{ false }}"><div class="scrim"></div>
<div class="sheet" role="dialog" aria-label="Are you taking Metformin now?"><div class="grab"></div>
<p class="sht">Are you taking Metformin now?</p><p class="shs">Your answer is saved. It doesn’t change anything by itself.</p>
<div class="sbtns"><button class="btn" type="button">Yes, I’m Taking It</button><button class="btn alt" type="button">No, I’m Not</button><button class="btn2" type="button">Not Sure</button></div></div></sc-if>
<sc-if value="{{isSetup}}" hint-placeholder-val="{{ false }}"><div class="scrim"></div>
<div class="sheet tall" role="dialog" aria-label="Set up tracking"><div class="grab"></div>
<p class="sht">Set up tracking</p>
<p class="sl2">From the prescription</p>
<div class="box"><div class="bx"><span>Medicine</span><b>Metformin 500 mg · Tablet</b></div><div class="bx"><span>How often</span><b>1 twice a day</b></div><div class="bx"><span>When</span><b>After breakfast and dinner</b></div><div class="bx"><span>Source</span><b>Dr. Meera Iyer · 12 Oct</b><a href="#record">View</a></div></div>
<p class="sl2">Your tracking</p>
<div class="box"><div class="bx"><span>Start</span><b>Today, 24 Nov</b><a href="#">Change</a></div>
<div class="bx"><span>Dose 1</span><div class="slot">Pick a time</div></div><div class="bx" style="min-height: 0; padding-top: 0"><span></span><em class="hint">Prescription says “after breakfast”</em></div>
<div class="bx"><span>Dose 2</span><div class="slot">Pick a time</div></div><div class="bx" style="min-height: 0; padding-top: 0"><span></span><em class="hint">Prescription says “after dinner”</em></div>
<div class="bx"><span>End</span><b>No end date</b><a href="#">Change</a></div>
<div class="bx"><span>Reminders</span><b>Off</b><i class="tog" role="switch" aria-checked="false" aria-label="Reminders"></i></div></div>
<div class="sbtns"><button class="btn" type="button">Continue</button><button class="btn2" type="button">Cancel</button></div></div></sc-if>
<sc-if value="{{isStop}}" hint-placeholder-val="{{ false }}"><div class="scrim"></div>
<div class="sheet" role="dialog" aria-label="Stop tracking Metformin?"><div class="grab"></div>
<p class="sht">Stop tracking Metformin?</p>
<div class="wl"><p>Reminders for Metformin stop</p><p>Future doses are removed from Today</p><p>Your history stays, including doses you logged</p><p>You can start it again later as a new course</p></div>
<div class="box" style="margin-top: 12px"><div class="bx"><span>From</span><b>Today, 24 Nov</b><a href="#">Change</a></div><div class="bx"><span>Reason</span><b style="color: var(--t3); font-weight: 500">Optional</b><a href="#">Add</a></div></div>
<div class="sbtns"><button class="btn red" type="button">Stop Medicine</button><button class="btn2" type="button">Cancel</button></div></div></sc-if>""")
R('"options":["active","manual","paused","stopped","inactive"]','"options":["active","manual","paused","stopped","inactive","asneeded","reaction","corrected","starttaking","setup","stopsheet"]')
R("""    const st = {
      active: ['chip c-tk', '● Active'], manual: ['chip c-tk', '● Active'], paused: ['chip c-nc', '❚❚ Paused'],
      stopped: ['chip c-er', '✕ Stopped'], inactive: ['chip c-up', 'Not in daily list']
    }[s];""","""    const base = { asneeded: 'active', reaction: 'inactive', corrected: 'active', starttaking: 'inactive', setup: 'inactive', stopsheet: 'active' }[s] ?? s;
    const st = {
      active: ['chip c-tk', '● Active'], manual: ['chip c-tk', '● Active'], paused: ['chip c-nc', '❚❚ Paused'],
      stopped: ['chip c-er', '✕ Stopped'], inactive: ['chip c-up', 'Not in daily list']
    }[base];
    const prn = s === 'asneeded';
    const sheet = ['starttaking', 'setup', 'stopsheet'].includes(s);""")
R("const manual = s === 'manual';","const manual = base === 'manual';")
R("const running = s === 'active' || s === 'manual';","const running = base === 'active' || base === 'manual';")
R("rootH: vp === 'phone' ? '874px' : '1640px',","rootH: (vp === 'phone' || sheet) ? '874px' : '1640px',")
R("rootCls: 'm01' + (t === 'dark' ? ' dark' : '') + (vp === 'phone' ? ' phone' : ''),","rootCls: 'm01' + (t === 'dark' ? ' dark' : '') + ((vp === 'phone' || sheet) ? ' phone' : ''),")
R("      srcTitle: manual ? 'Source' : 'Prescription',\n","")
R("isActive: running, isPaused: s === 'paused', isStopped: s === 'stopped', isInactive: s === 'inactive',",
  "isActive: running, isPaused: base === 'paused', isStopped: base === 'stopped', notStopped: base !== 'stopped', isInactive: base === 'inactive',\n      canStart: s === 'inactive' || s === 'starttaking' || s === 'setup', isReaction: s === 'reaction', isCorr: s === 'corrected',\n      isPrn: prn, notPrn: !prn, isPrnTop: prn, isU: s === 'starttaking', isSetup: s === 'setup', isStop: s === 'stopsheet',\n      hasSummary: base === 'paused',\n      nmText: prn ? 'Paracetamol' : 'Metformin', dsText: prn ? '650 mg · Tablet · By mouth' : '500 mg · Tablet · By mouth',\n      instrText: prn ? 'As needed · as written: “1 tablet if fever, max 3 a day”' : 'After breakfast and dinner',\n      srcRow: manual ? 'Added by you' : prn ? 'Prescription · Dr. Rao' : 'Prescription · Dr. Meera Iyer',\n      srcRowSub: manual ? 'On 3 Nov 2026 · no prescription linked' : prn ? '22 Nov 2026' : 'Sunrise Diabetes Clinic · 12 Oct 2026',\n      asWritten: prn ? 'Tab. Dolo 650 SOS' : 'Tab. Metformin 500mg BD',\n      footText: base === 'stopped' ? 'A new course starts fresh. This course and its history stay in your records.' : 'Stopping or completing keeps the medicine and its history in your records.',")
R("      showToday: running,","      showToday: running && !prn,")
R("      showHistory: s !== 'inactive',","      showHistory: base !== 'inactive' && !prn,")
R("      showManage: running || s === 'paused',","      showManage: running || base === 'paused' || base === 'stopped',")
R("      canEdit: running || s === 'paused',","      canEdit: (running || base === 'paused') && !prn,")
R("remText: running ? '8:00 AM · 8:00 PM' : s === 'paused' ? '8:00 AM · 8:00 PM' : 'None',","remText: prn ? 'None' : running ? '8:00 AM · 8:00 PM' : base === 'paused' ? '8:00 AM · 8:00 PM' : 'None',")
R("remSub: running ? 'Every day' : s === 'paused' ? 'Off while paused' : s === 'stopped' ? 'Turned off when stopped' : 'Set when you start taking it',","remSub: prn ? 'None for as-needed medicines' : running ? 'Every day' : base === 'paused' ? 'Off while paused' : base === 'stopped' ? 'Turned off when stopped' : 'Set when you start taking it',")
R("courseText: s === 'stopped'","courseText: base === 'stopped'")
R("courseSub: s === 'stopped'","courseSub: base === 'stopped'")
R("html=page('M02 Medication Details'","html=page('M02 v1.1 Medication Details'")
src+="\nopen(sys.argv[1],'w').write(html)\n"
open(sys.argv[3],'w').write(src)
