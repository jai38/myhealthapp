import sys; sys.path.insert(0, sys.argv[2])
from common import *
extra='''
.r04{--tk:#097539;--tkb:#E3F5EA;--upb:#EEF2F7;--up:#5B6B7F}
.r04.dark{--tk:#5FD38D;--tkb:rgba(95,211,141,.14);--upb:rgba(255,255,255,.07);--up:#B7C4D6}
.r04 .top .ttl{font-size:17px;font-weight:600;letter-spacing:-.015em}
.r04 .saved{height:30px;padding:0 10px;border-radius:999px;background:var(--tkb);color:var(--tk);font-size:12px;font-weight:700;display:flex;align-items:center;gap:4px}
.r04 .scroll{position:absolute;top:112px;left:0;right:0;bottom:0;overflow:hidden;padding:0 20px}
.r04 .lead{font-size:15px;line-height:21px;color:var(--t2)}
.r04 .lead b{color:var(--t1)}
.r04 .gh{display:flex;justify-content:space-between;align-items:baseline;margin:18px 4px 8px}
.r04 .gt{font-size:17px;font-weight:700;letter-spacing:-.015em}.r04 .gc{font-size:13px;color:var(--t2)}
.r04 .mc{border-radius:20px;background:var(--card);border:1px solid var(--bd);box-shadow:var(--sh);backdrop-filter:blur(24px);padding:14px;margin-bottom:10px}
.r04:not(.dark) .mc{outline:1px solid var(--hair);outline-offset:-1px}
.r04 .mh{display:flex;gap:12px;align-items:flex-start}
.r04 .mx{flex:1;min-width:0}.r04 .mn{font-size:17px;font-weight:600;letter-spacing:-.015em}.r04 .md{font-size:14px;color:var(--t2);margin-top:2px;font-variant-numeric:tabular-nums}
.r04 .st{display:inline-flex;align-items:center;gap:5px;margin-top:8px;font-size:12px;font-weight:700;padding:4px 9px;border-radius:999px}
.r04 .st.am{background:var(--ambb);color:var(--amb)}.r04 .st.gr{background:var(--tkb);color:var(--tk)}.r04 .st.bl{background:var(--btint);color:var(--act)}.r04 .st.rd{background:var(--errb);color:var(--err)}.r04 .st.gy{background:var(--upb);color:var(--up)}
.r04 .now{font-size:13px;line-height:18px;color:var(--t2);margin-top:8px;padding:8px 10px;border-radius:12px;background:var(--off);font-variant-numeric:tabular-nums}
.r04 .now b{color:var(--t1);font-weight:600}
.r04 .acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
.r04 .ab{height:38px;padding:0 14px;border-radius:999px;border:1.5px solid var(--fbd);background:var(--field);color:var(--t1);font-family:inherit;font-size:14px;font-weight:600;cursor:pointer}
.r04 .ab.p{border-color:var(--act);color:var(--act)}
.r04 .dec{display:flex;align-items:center;justify-content:space-between;margin-top:12px;padding:9px 12px;border-radius:12px;background:var(--btint);font-size:14px;font-weight:600;color:var(--act)}
.r04 .dec a{font-size:14px;text-decoration:none;color:var(--act)}
.r04 .nr{display:flex;gap:12px;align-items:center}
.r04 .foot{font-size:13px;line-height:18px;color:var(--t2);margin:6px 4px 0}
.r04 .cta{bottom:30px;padding-top:24px;z-index:5}
.r04 .cta:before{content:"";position:absolute;left:-20px;right:-20px;top:-30px;bottom:-30px;background:linear-gradient(transparent,var(--bg) 32%);z-index:-1}
.r04 .scrim{position:absolute;inset:0;background:rgba(15,23,42,.36);z-index:30}
.r04.dark .scrim{background:rgba(0,0,0,.55)}
.r04 .sheet{position:absolute;left:0;right:0;bottom:0;z-index:31;border-radius:30px 30px 0 0;background:#FFFFFF;padding:10px 20px 34px;box-shadow:0 -12px 30px rgba(0,0,0,.18)}
.r04.dark .sheet{background:#0C1B2D}
.r04 .grab{width:38px;height:5px;border-radius:3px;background:var(--fbd);margin:0 auto 14px}
.r04 .sht{font-size:22px;line-height:28px;font-weight:700;letter-spacing:-.02em}
.r04 .shs{font-size:15px;line-height:21px;color:var(--t2);margin-top:6px}
.r04 .sbtns{display:flex;flex-direction:column;gap:6px;margin-top:16px}
.r04 .btn.alt{background:var(--btint);color:var(--act);box-shadow:none}
.r04 .cmp{margin-top:14px;border-radius:16px;border:1px solid var(--hair);overflow:hidden;font-size:13px;font-variant-numeric:tabular-nums}
.r04 .cr{display:grid;grid-template-columns:96px minmax(0,1fr) minmax(0,1fr);gap:8px;padding:9px 12px;align-items:center}
.r04 .cr+.cr{border-top:1px solid var(--hair)}
.r04 .cr.h{background:var(--off);font-size:12px;font-weight:700;color:var(--t2);text-transform:uppercase;letter-spacing:.04em}
.r04 .cr span:first-child{color:var(--t2)}
.r04 .cr b{font-weight:600;font-size:14px}
.r04 .cr.diff{background:var(--ambb)}
.r04 .cr.diff b:last-child{color:var(--amb)}
.r04 .rx{border-radius:16px;background:var(--errb);padding:14px;margin-top:14px}
.r04 .rx .rh{display:flex;gap:10px;align-items:center;color:var(--err);font-weight:700;font-size:15px}
.r04 .rx dl{display:grid;grid-template-columns:90px 1fr;gap:6px 10px;margin-top:10px;font-size:14px}
.r04 .rx dt{color:var(--t2)}.r04 .rx dd{margin:0;font-weight:600;color:var(--t1)}
.r04 .sus{display:inline-block;font-size:11px;font-weight:700;padding:2px 7px;border-radius:999px;background:var(--ambb);color:var(--amb)}
.r04 .sec{border-radius:20px;background:var(--card);border:1px solid var(--bd);box-shadow:var(--sh);overflow:hidden;margin-top:8px}
.r04:not(.dark) .sec{outline:1px solid var(--hair);outline-offset:-1px}
.r04 .kv{display:flex;justify-content:space-between;gap:12px;padding:10px 14px;font-size:14px;line-height:20px}
.r04 .kv+.kv{border-top:1px solid var(--hair)}
.r04 .kv span{color:var(--t2)}.r04 .kv b{font-weight:600;text-align:right}
.r04 .kv b.un{color:var(--t3);font-weight:500}
.r04 .slot{display:flex;align-items:center;gap:12px;padding:10px 14px;min-height:58px}
.r04 .slot+.slot{border-top:1px solid var(--hair)}
.r04 .slot .sx{flex:1}.r04 .slot .sl{font-size:15px;font-weight:600}.r04 .slot .sh2{font-size:12px;color:var(--t2);margin-top:1px}
.r04 .tbtn{height:38px;min-width:98px;padding:0 12px;border-radius:12px;border:1.5px dashed var(--fbd);background:var(--field);color:var(--act);font-family:inherit;font-size:14px;font-weight:600}
.r04 .tbtn.set{border-style:solid;color:var(--t1);font-variant-numeric:tabular-nums}
.r04 .tog.off{background:var(--off)}
.r04 .tog.off:after{right:auto;left:2px}
.r04 .strip{display:flex;align-items:center;gap:8px;padding:10px 12px;border-radius:14px;background:var(--btint);font-size:14px;font-weight:600;color:var(--t1);margin-top:12px}
.r04 .strip s{color:var(--t2);font-weight:500}
.r04 .hint{font-size:13px;line-height:18px;color:var(--t2);margin:8px 4px 0}
.r04 .cg{margin-top:14px}
.r04 .cgt{font-size:13px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--t2);margin:0 4px 6px}
.r04 .cl{display:flex;gap:10px;align-items:flex-start;padding:11px 14px;font-size:14px;line-height:20px}
.r04 .cl+.cl{border-top:1px solid var(--hair)}
.r04 .cl .ci{width:24px;height:24px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;margin-top:-1px}
.r04 .cl b{font-weight:600;display:block}
.r04 .cl small{color:var(--t2);font-size:13px;font-variant-numeric:tabular-nums}
'''
def ic(p,s=20): return f'<svg width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{p}</svg>'
PILL=ic('<rect x="3" y="9" width="18" height="7" rx="3.5" transform="rotate(-45 12 12.5)"></rect><path d="M9.5 10l4.5 4.5"></path>')
FLASK=ic('<path d="M9 3h6M10 3v6L5 19a1.5 1.5 0 001.3 2h11.4a1.5 1.5 0 001.3-2L14 9V3"></path>')
CAL=ic('<rect x="3" y="5" width="18" height="16" rx="3"></rect><path d="M3 10h18M8 3v4M16 3v4"></path>')
BACKB='<button class="back" type="button" aria-label="Back"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"></path></svg></button>'
SAVED='<span class="saved">✓ Saved</span>'
LIST='''<div class="top">'''+BACKB+'''<span class="ttl">Review Medicines</span>'''+SAVED+'''</div>
<div class="scroll">
<p class="lead">Choose what to do with each medicine. <b>Nothing changes until you confirm.</b> · 1 of 2 decided</p>
<div class="gh"><span class="gt">On this prescription</span><span class="gc">2 medicines</span></div>
<div class="mc"><div class="mh"><span class="mi mb">'''+PILL+'''</span><div class="mx"><p class="mn">Metformin 500 mg</p><p class="md">Tablet · 1 twice a day · page 1</p><span class="st am">'''+ic('<path d="M12 7v5l3 2"></path><circle cx="12" cy="12" r="9"></circle>',13)+'''Timing is different</span></div></div>
<p class="now">Now: <b>500 mg, 1 once a day at 8:00 AM</b> · active since 12 Aug</p>
<div class="acts"><button class="ab p" type="button">Compare</button><button class="ab" type="button">Keep Existing</button><button class="ab" type="button">Review Change</button><button class="ab" type="button">More</button></div></div>
<div class="mc"><div class="mh"><span class="mi mb">'''+PILL+'''</span><div class="mx"><p class="mn">Telmisartan 40 mg</p><p class="md">Tablet · 1 once a day · page 1</p><span class="st gr">✓ Already tracked</span></div></div>
<p class="now">Now: <b>40 mg, 1 once a day at 8:00 AM</b> · same as this prescription</p>
<div class="dec"><span>Will link · no new reminders</span><a href="#change">Change</a></div></div>
<div class="gh"><span class="gt">Not ready to track</span><span class="gc">1</span></div>
<div class="mc"><div class="nr"><span class="mi ms">'''+PILL+'''</span><div class="mx"><p class="mn">Vitamin D3</p><p class="md">Strength not verified</p></div></div>
<div class="acts"><button class="ab p" type="button">Finish Checking</button><button class="ab" type="button">Record Only</button></div></div>
<p class="foot">Medicines that aren’t on this prescription stay as they are.</p>
</div>
<div class="cta"><button class="btn" type="button">Review Changes</button><button class="btn2" type="button">Next: Tests &amp; Follow-ups</button></div>'''
body='''<div class="{{rootCls}}">
'''+MESH+'''
'''+SBAR.format(t='10:18')+'''
<sc-if value="{{isList}}" hint-placeholder-val="{{ true }}">'''+LIST+'''</sc-if>
<sc-if value="{{isSetup}}" hint-placeholder-val="{{ false }}">
<div class="top">'''+BACKB+'''<span class="ttl">{{setupTitle}}</span>'''+SAVED+'''</div>
<div class="scroll">
<p class="mn" style="font-size: 22px; line-height: 28px; font-weight: 700">{{medName}}</p>
<sc-if value="{{isChange}}" hint-placeholder-val="{{ false }}"><div class="strip"><s>Once a day</s> → Twice a day from 22 Nov</div></sc-if>
<div class="gh"><span class="gt">From the prescription</span><a class="gc" href="#source" style="color: var(--act); font-weight: 600; text-decoration: none">View source</a></div>
<div class="sec">
<sc-for list="{{rx}}" as="r" hint-placeholder-count="5"><div class="kv"><span>{{r.k}}</span><b class="{{r.cls}}">{{r.v}}</b></div></sc-for>
</div>
<div class="gh"><span class="gt">Your tracking</span></div>
<div class="sec">
<div class="kv"><span>{{startLabel}}</span><b style="color: var(--act)">22 Nov 2026</b></div>
<sc-for list="{{slots}}" as="d" hint-placeholder-count="1"><div class="slot"><div class="sx"><p class="sl">{{d.label}}</p><p class="sh2">{{d.hint}}</p></div><button class="{{d.cls}}" type="button">{{d.time}}</button></div></sc-for>
<div class="kv"><span>Ends</span><b>{{endText}}</b></div>
<div class="slot"><div class="sx"><p class="sl">Reminders</p><p class="sh2">{{remHint}}</p></div><span class="{{togCls}}" role="switch" aria-checked="{{remOn}}" aria-label="Reminders"></span></div>
</div>
<sc-if value="{{isChange}}" hint-placeholder-val="{{ false }}"><p class="hint">Your earlier history stays as it is.</p></sc-if>
</div>
<div class="cta"><button class="{{addCls}}" type="button">Add to Plan</button><sc-if value="{{isChange}}" hint-placeholder-val="{{ false }}"><p class="hint" style="text-align: center">Choose a time for dose 2 first.</p></sc-if></div>
</sc-if>
<sc-if value="{{isTests}}" hint-placeholder-val="{{ false }}">
<div class="top">'''+BACKB+'''<span class="ttl">Tests &amp; Follow-ups</span>'''+SAVED+'''</div>
<div class="scroll">
<p class="lead">From this prescription. Nothing is booked for you; add what you want to keep track of.</p>
<div class="mc" style="margin-top: 16px"><div class="mh"><span class="mi mb">'''+FLASK+'''</span><div class="mx"><p class="mn">HbA1c test</p><p class="md">“Repeat HbA1c after 3 months”</p><span class="st gy">Recommended · not booked</span></div></div>
<div class="acts"><button class="ab p" type="button">Add to My Plan</button><button class="ab" type="button">Record Only</button></div></div>
<div class="mc"><div class="mh"><span class="mi mb">'''+CAL+'''</span><div class="mx"><p class="mn">Follow-up visit</p><p class="md">“Review in 3 months”</p><span class="st bl">Already planned</span></div></div>
<p class="now">In your plan: <b>Dr. Meera Iyer · 20 Feb 2027</b></p>
<div class="acts"><button class="ab p" type="button">Link to This Visit</button><button class="ab" type="button">Record Only</button></div></div>
</div>
<div class="cta"><button class="btn" type="button">Review Changes</button></div>
</sc-if>
<sc-if value="{{isConfirm}}" hint-placeholder-val="{{ false }}">
<div class="top">'''+BACKB+'''<span class="ttl">Confirm</span>'''+SAVED+'''</div>
<div class="scroll">
<p class="mn" style="font-size: 26px; line-height: 32px; font-weight: 700">Confirm your changes</p>
<p class="lead" style="margin-top: 4px">Check each change. Nothing else is changed.</p>
<div class="cg"><p class="cgt">Will change</p><div class="sec" style="margin-top: 0"><div class="cl"><span class="ci" style="background: var(--btint); color: var(--act)">↻</span><div><b>Metformin 500 mg</b><small>Twice a day from 22 Nov (was once a day) · reminders 8:00 AM, 9:00 PM · earlier history kept</small></div></div></div></div>
<div class="cg"><p class="cgt">Will link</p><div class="sec" style="margin-top: 0"><div class="cl"><span class="ci" style="background: var(--tkb); color: var(--tk)">✓</span><div><b>Telmisartan 40 mg</b><small>Linked to your current medicine · no new reminders</small></div></div></div></div>
<div class="cg"><p class="cgt">Will add to your plan</p><div class="sec" style="margin-top: 0"><div class="cl"><span class="ci" style="background: var(--btint); color: var(--act)">+</span><div><b>HbA1c test</b><small>Around 22 Feb 2027 · reminder on</small></div></div></div></div>
<div class="cg"><p class="cgt">Not ready</p><div class="sec" style="margin-top: 0"><div class="cl"><span class="ci" style="background: var(--upb); color: var(--up)">○</span><div><b>Vitamin D3</b><small>Strength not verified · stays in the record</small></div></div></div></div>
</div>
<div class="cta"><button class="btn" type="button">Confirm 3 Changes</button><button class="btn2" type="button">Back to Medicines</button></div>
</sc-if>
<sc-if value="{{isCompare}}" hint-placeholder-val="{{ false }}">
<div class="scrim"></div>
<div class="sheet" role="dialog" aria-label="Compare Metformin"><div class="grab"></div>
<p class="sht">Compare Metformin</p><p class="shs">Your current medicine and this prescription, side by side.</p>
<div class="cmp">
<div class="cr h"><span></span><span>Now</span><span>This prescription</span></div>
<div class="cr"><span>Strength</span><b>500 mg</b><b>500 mg</b></div>
<div class="cr"><span>Amount</span><b>1 tablet</b><b>1 tablet</b></div>
<div class="cr diff"><span>How often</span><b>Once a day</b><b>Twice a day</b></div>
<div class="cr"><span>Written timing</span><b>—</b><b>After breakfast and dinner</b></div>
<div class="cr"><span>Your reminders</span><b>8:00 AM</b><b>Not on prescription</b></div>
<div class="cr"><span>Status</span><b>Active since 12 Aug</b><b>Dated 12 Oct 2026</b></div>
<div class="cr"><span>Doctor</span><b>Dr. Meera Iyer</b><b>Dr. Meera Iyer</b></div>
</div>
<div class="sbtns"><button class="btn" type="button">Review Change</button><button class="btn alt" type="button">Keep Existing</button><button class="btn2" type="button">Record Only</button></div>
</div>
</sc-if>
<sc-if value="{{isTaking}}" hint-placeholder-val="{{ false }}">
<div class="scrim"></div>
<div class="sheet" role="dialog" aria-label="Are you taking Atorvastatin now?"><div class="grab"></div>
<p class="sht">Are you taking Atorvastatin 10 mg now?</p><p class="shs">This prescription is from March 2025. Your answer is saved, and it doesn’t change any tracking by itself.</p>
<div class="sbtns"><button class="btn" type="button">Yes, I’m Taking It</button><button class="btn alt" type="button">No, I’m Not</button><button class="btn2" type="button">Not Sure</button></div>
</div>
</sc-if>
<sc-if value="{{isReaction}}" hint-placeholder-val="{{ false }}">
<div class="scrim"></div>
<div class="sheet" role="alertdialog" aria-label="A reaction is recorded for this medicine"><div class="grab"></div>
<p class="sht">A reaction is recorded for this medicine</p>
<div class="rx"><p class="rh">'''+I_WARN+'''Amoxicillin 500 mg</p>
<dl><dt>Recorded as</dt><dd><span class="sus">Suspected</span> · not confirmed by a doctor</dd><dt>What happened</dt><dd>Rash</dd><dt>Severity</dt><dd>Moderate</dd><dt>When</dt><dd>2 Sep 2026 · you stopped it</dd></dl></div>
<p class="shs">Talk to your doctor or pharmacist before you start tracking it. You can keep it in your record now.</p>
<div class="sbtns"><button class="btn" type="button">Keep in Record Only</button><button class="btn alt" type="button">Decide Later</button><button class="btn2" type="button">View Reaction</button></div>
</div>
</sc-if>
<sc-if value="{{isFinish}}" hint-placeholder-val="{{ false }}">
<div class="scrim"></div>
<div class="sheet" role="dialog" aria-label="Finish later?"><div class="grab"></div>
<p class="sht">Finish later?</p><p class="shs">Your prescription is saved. Anything you haven’t decided stays in the record, and you can come back to it.</p>
<div class="sbtns"><button class="btn" type="button">Finish Later</button><button class="btn2" type="button">Keep Reviewing</button></div>
</div>
</sc-if>
<div class="home"></div>
</div>'''
props='{"theme":{"editor":"enum","options":["light","dark"],"default":"light"},"state":{"editor":"enum","options":["list","compare","taking","reaction","finish","setup","change","tests","confirm"],"default":"list"},"$preview":{"width":402,"height":874}}'
logic='''    const t = this.props.theme ?? 'light';
    const s = this.props.state ?? 'list';
    const change = s === 'change';
    const rx = change
      ? [{ k: 'Strength', v: '500 mg', cls: '' }, { k: 'Form', v: 'Tablet', cls: '' }, { k: 'Amount each time', v: '1 tablet', cls: '' }, { k: 'How often', v: 'Twice a day', cls: '' }, { k: 'When', v: 'After breakfast and dinner', cls: '' }, { k: 'For how long', v: 'Not on the prescription', cls: 'un' }]
      : [{ k: 'Strength', v: '10 mg', cls: '' }, { k: 'Form', v: 'Tablet', cls: '' }, { k: 'Amount each time', v: '1 tablet', cls: '' }, { k: 'How often', v: 'Once a day', cls: '' }, { k: 'When', v: 'At night', cls: '' }, { k: 'For how long', v: 'Not on the prescription', cls: 'un' }];
    const slots = change
      ? [{ label: 'Dose 1', hint: 'Prescription says: after breakfast', time: '8:00 AM', cls: 'tbtn set' }, { label: 'Dose 2', hint: 'Prescription says: after dinner', time: 'Choose Time', cls: 'tbtn' }]
      : [{ label: 'Dose 1', hint: 'Prescription says: at night', time: 'Choose Time', cls: 'tbtn' }];
    return {
      rootCls: 'r04' + (t === 'dark' ? ' dark' : ''),
      isList: ['list', 'compare', 'taking', 'reaction', 'finish'].includes(s),
      isCompare: s === 'compare', isTaking: s === 'taking', isReaction: s === 'reaction', isFinish: s === 'finish',
      isSetup: s === 'setup' || change, isChange: change, isTests: s === 'tests', isConfirm: s === 'confirm',
      setupTitle: change ? 'Review Change' : 'Set Up Tracking',
      medName: change ? 'Metformin 500 mg' : 'Atorvastatin 10 mg',
      rx, slots,
      startLabel: change ? 'Changes from' : 'Start',
      endText: 'No end date',
      remOn: change ? 'true' : 'false',
      togCls: 'tog' + (change ? '' : ' off'),
      remHint: change ? 'On · uses the times above' : 'Off · you can still track without alerts',
      addCls: 'btn' + (change ? ' off' : '')
    };'''
open(sys.argv[1],'w').write(page('S-RX-04 Reconcile and schedule','r04',extra,body,props,logic))
