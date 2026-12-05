import sys; sys.path.insert(0, sys.argv[2])
from common import *
extra='''
.cr{--tk:#097539;--tkb:#E3F5EA;--upb:#EEF2F7;--up:#5B6B7F}
.cr.dark{--tk:#5FD38D;--tkb:rgba(95,211,141,.14);--upb:rgba(255,255,255,.07);--up:#B7C4D6}
.cr .top .ttl{font-size:17px;font-weight:600;letter-spacing:-.015em}
.cr .orig{height:34px;padding:0 12px;border-radius:999px;border:1px solid var(--bd);background:var(--card);box-shadow:var(--sh);color:var(--act);font-family:inherit;font-size:14px;font-weight:600}
.cr .scroll{position:absolute;top:110px;left:0;right:0;bottom:0;overflow:hidden;padding:0 20px}
.cr .prog{border-radius:18px;background:var(--card);border:1px solid var(--bd);box-shadow:var(--sh);padding:12px 14px}
.cr .prog p{font-size:14px;font-weight:600}.cr .prog p span{color:var(--amb)}
.cr .pbar{height:6px;border-radius:3px;background:var(--off);margin-top:9px;overflow:hidden}.cr .pbar i{display:block;height:100%;width:43%;border-radius:3px;background:linear-gradient(90deg,#006AE6,#00B894)}
.cr .disc{font-size:12px;line-height:17px;color:var(--t2);margin:8px 4px 0}
.cr .gh{display:flex;justify-content:space-between;align-items:center;margin:14px 4px 7px}
.cr .gt{font-size:16px;font-weight:700;letter-spacing:-.015em}.cr .gt small{display:block;font-size:12px;font-weight:500;color:var(--t2);margin-top:1px}
.cr .mini{height:32px;padding:0 12px;border-radius:999px;border:0;background:var(--btint);color:var(--act);font-family:inherit;font-size:13px;font-weight:700}
.cr .gc{border-radius:18px;background:var(--card);border:1px solid var(--bd);box-shadow:var(--sh);backdrop-filter:blur(24px);overflow:hidden}
.cr:not(.dark) .gc{outline:1px solid var(--hair);outline-offset:-1px}
.cr .kv{display:flex;justify-content:space-between;gap:12px;padding:8px 14px;font-size:14px}
.cr .kv+.kv{border-top:1px solid var(--hair)}.cr .kv span{color:var(--t2)}.cr .kv b{font-weight:600;text-align:right;font-variant-numeric:tabular-nums}
.cr .it{display:flex;align-items:center;gap:10px;width:100%;padding:10px 12px 10px 14px;min-height:52px;border:0;background:none;font-family:inherit;color:var(--t1);text-align:left}
.cr .it+.it{border-top:1px solid var(--hair)}
.cr .it.unc{background:var(--ambb)}
.cr .ix{flex:1;min-width:0}.cr .ix b{display:block;font-size:15px;font-weight:600}.cr .ix small{display:block;font-size:12px;color:var(--t2);margin-top:1px}
.cr .ix small.am{color:var(--amb);font-weight:600}
.cr .ix .bd{display:inline-block;font-size:11px;font-weight:600;padding:2px 7px;border-radius:999px;background:var(--btint);color:var(--act);margin-top:4px}
.cr .ri{width:22px;height:22px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:800}
.cr .ri.ok{background:var(--tkb);color:var(--tk)}.cr .ri.nc{background:var(--upb);color:var(--up)}.cr .ri.at{background:var(--ambb);color:var(--amb)}
.cr .mi{width:34px;height:34px;border-radius:10px}
.cr .vit{display:flex;gap:8px;flex-wrap:wrap;padding:12px 14px}
.cr .vc{height:36px;padding:0 12px;border-radius:12px;border:1px solid var(--hair);display:flex;align-items:center;gap:6px;font-size:14px;font-weight:600;font-variant-numeric:tabular-nums;background:var(--field)}
.cr .vc small{font-size:12px;color:var(--t2);font-weight:500}
.cr .coll{display:flex;justify-content:space-between;align-items:center;padding:12px 14px;font-size:15px;font-weight:600}
.cr .coll small{display:block;font-size:12px;font-weight:500;color:var(--t2)}
.cr .para{padding:11px 14px;font:400 14px/1.55 Georgia,serif;border-top:1px solid var(--hair)}
.cr .para b{font:700 12px 'Plus Jakarta Sans',sans-serif;color:var(--t2);text-transform:uppercase;letter-spacing:.04em;display:block;margin-bottom:2px}
.cr .crop{margin:0 14px 10px;border-radius:10px;background:#FFFFFF;border:1px solid var(--hair);padding:8px 10px;font:italic 500 15px/1.4 Georgia,serif;color:#33445E}
.cr.dark .crop{background:#EEF2F7}
.cr .crop mark{background:rgba(245,165,36,.28);color:inherit;border-radius:3px;padding:0 2px;outline:2px solid rgba(245,165,36,.8)}
.cr .cta{bottom:30px;padding-top:24px;z-index:5}
.cr .cta:before{content:"";position:absolute;left:-20px;right:-20px;top:-30px;bottom:-30px;background:linear-gradient(transparent,var(--bg) 32%);z-index:-1}
.cr .scrim{position:absolute;inset:0;background:rgba(15,23,42,.36);z-index:30}
.cr.dark .scrim{background:rgba(0,0,0,.55)}
.cr .sheet{position:absolute;left:0;right:0;bottom:0;z-index:31;border-radius:30px 30px 0 0;background:#FFFFFF;padding:10px 20px 34px;box-shadow:0 -12px 30px rgba(0,0,0,.18)}
.cr.dark .sheet{background:#0C1B2D}
.cr .grab{width:38px;height:5px;border-radius:3px;background:var(--fbd);margin:0 auto 14px}
.cr .sht{font-size:22px;line-height:28px;font-weight:700;letter-spacing:-.02em}
.cr .shs{font-size:15px;line-height:21px;color:var(--t2);margin-top:6px}
.cr .sbtns{display:flex;flex-direction:column;gap:6px;margin-top:14px}
.cr .btn.alt{background:var(--btint);color:var(--act);box-shadow:none}
.cr .vr{display:flex;align-items:center;gap:10px;padding:12px 14px;border:1px solid var(--hair);border-radius:16px;margin-top:10px}
.cr .vr .vx{flex:1}.cr .vr b{display:block;font-size:16px;font-variant-numeric:tabular-nums}.cr .vr small{font-size:12px;color:var(--t2)}
.cr .seg{display:flex;background:var(--off);border-radius:10px;padding:3px}
.cr .seg button{height:32px;padding:0 12px;border:0;border-radius:8px;background:none;font-family:inherit;font-size:13px;font-weight:600;color:var(--t2)}
.cr .plist{margin-top:14px;border-radius:16px;border:1px solid var(--hair);overflow:hidden}
.cr .pl{display:flex;align-items:center;gap:10px;padding:11px 12px;font-size:14px}.cr .pl+.pl{border-top:1px solid var(--hair)}
.cr .pl span{flex:1}.cr .pl small{color:var(--t2);font-size:12px}
.cr .lk{display:flex;gap:12px;align-items:center;margin-top:12px;padding:14px;border-radius:16px;background:var(--off)}
.cr .lk b{display:block;font-size:16px}.cr .lk small{font-size:13px;color:var(--t2)}
.cr .two{display:flex;gap:10px;margin-top:14px}
.cr .two>div{flex:1;border-radius:14px;background:var(--off);padding:12px;font-size:13px;color:var(--t2)}
.cr .two b{display:block;font-size:14px;color:var(--t1)}
'''
def ic(p,s=18): return f'<svg width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{p}</svg>'
EYE=ic('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"></path><circle cx="12" cy="12" r="3"></circle>',15)
PILL=ic('<rect x="3" y="9" width="18" height="7" rx="3.5" transform="rotate(-45 12 12.5)"></rect><path d="M9.5 10l4.5 4.5"></path>')
HEART=ic('<path d="M12 21s-7-4.4-7-11a4 4 0 017-2.6A4 4 0 0119 10c0 6.6-7 11-7 11z"></path>',20)
DOC=ic('<path d="M6 3h9l4 4v14H6z"></path><path d="M9 12h7M9 16h5"></path>',20)
CHEVD=ic('<path d="M6 9l6 6 6-6"></path>',16)
BACK='<button class="back" type="button" aria-label="Back"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"></path></svg></button>'
def it(name,sub,st,cls='it',subcls='',icon='',badge=''):
    m={'ok':('ok','✓'),'nc':('nc','○'),'at':('at','!')}[st]
    ic_=f'<span class="mi mb">{icon}</span>' if icon else ''
    bd=f'<span class="bd">{badge}</span>' if badge else ''
    return f'<button class="{cls}" type="button">{ic_}<span class="ix"><b>{name}</b><small class="{subcls}">{sub}</small>{bd}</span><span class="ri {m[0]}">{m[1]}</span></button>'
NOTES_CLOSED='<div class="coll"><span>Notes<small>Complaints, history, examination, advice · optional</small></span>'+CHEVD+'</div>'
NOTES_OPEN='''<div class="coll"><span>Notes<small>Optional to check</small></span><button class="mini" type="button">Confirm Text</button></div>
<div class="para"><b>Complaints</b>c/o increased thirst and tiredness × 2 wks. Occasional chest discomfort on climbing stairs.</div>
<div class="para"><b>Examination</b>Alert, comfortable. CVS: S1 S2 normal. RS: clear.</div>
<div class="para"><b>Advice</b>Low-salt diet. Walk 30 min daily. Monitor sugar fasting and post-meal.</div>'''
body='''<div class="{{rootCls}}">
'''+MESH+'''
'''+SBAR.format(t='10:50')+'''
<div class="top">'''+BACK+'''<span class="ttl">Check your visit notes</span><button class="orig" type="button">'''+EYE+''' Original</button></div>
<div class="scroll">
<div class="prog"><p>3 of 7 items checked · <span>1 needs attention</span></p><div class="pbar"><i></i></div></div>
<p class="disc">These are your doctor’s notes as written. Ayoreni doesn’t interpret them.</p>
<sc-if value="{{notNotes}}" hint-placeholder-val="{{ true }}">
<div class="gh"><span class="gt">Visit details</span><button class="mini" type="button">Confirm Details</button></div>
<div class="gc"><div class="kv"><span>Doctor</span><b>Dr. Meera Iyer · Endocrinology</b></div><div class="kv"><span>Visit date</span><b>12 Oct 2026</b></div><div class="kv"><span>Name on document</span><b>Ananya Sharma</b></div></div>
<div class="gh"><span class="gt">Diagnosis<small>Written by Dr. Meera Iyer · 12 Oct 2026</small></span></div>
<div class="gc">'''+it('k/c/o HTN','As written','ok')+it('T2DM','As written','nc')+'''</div>
<div class="gh"><span class="gt">Medicines</span></div>
<div class="gc">
<sc-if value="{{isUnc}}" hint-placeholder-val="{{ false }}">'''+it('Glimepiride','Strength unclear · 1 before breakfast','at',cls='it unc',subcls='am',icon=PILL)+'''<div class="crop">Tab Glimepiride <mark>1 / 2?</mark> mg — 1 OD before bkfst</div></sc-if>
<sc-if value="{{notUnc}}" hint-placeholder-val="{{ true }}">'''+it('Glimepiride 1 mg','Tablet · 1 before breakfast','nc',icon=PILL)+'''</sc-if>
'''+it('Telmisartan 40 mg','Tablet · 1 once a day','ok',icon=PILL,badge='Already in your medicines')+'''
</div>
<div class="gh"><span class="gt">Tests, follow-up &amp; referral</span></div>
<div class="gc">'''+it('“HbA1c after 3 months”','Test · as written','nc')+it('“Refer to cardiology for chest pain evaluation”','Referral · as written','nc')+'''</div>
<div class="gh"><span class="gt">Vitals written by the doctor<small>Optional · shown as written</small></span></div>
<div class="gc"><div class="vit"><span class="vc">BP 150/90 <small>mmHg</small></span><span class="vc">Wt 72 <small>kg</small></span><span class="vc">Pulse 84 <small>/min</small></span></div></div>
<div class="gh"><span class="gt">Notes</span></div>
<div class="gc">'''+NOTES_CLOSED+'''</div>
</sc-if>
<sc-if value="{{isNotes}}" hint-placeholder-val="{{ false }}">
<div class="gh"><span class="gt">Notes</span></div>
<div class="gc">'''+NOTES_OPEN+'''</div>
</sc-if>
</div>
<div class="cta"><button class="btn" type="button">Save &amp; Continue to Medicines</button><button class="btn2" type="button">Save Record Only</button></div>
<sc-if value="{{isPending}}" hint-placeholder-val="{{ false }}">
<div class="scrim"></div>
<div class="sheet" role="dialog" aria-label="Some items aren’t checked yet"><div class="grab"></div>
<p class="sht">Some items aren’t checked yet</p><p class="shs">5 of 7 items checked. You can save now and finish later.</p>
<div class="plist"><div class="pl"><span class="ri ok">✓</span><span>Visit details, diagnosis</span><small>Confirmed</small></div><div class="pl"><span class="ri ok">✓</span><span>Telmisartan 40 mg</span><small>Confirmed</small></div><div class="pl"><span class="ri at">!</span><span>Glimepiride · strength</span><small>Unable to Verify</small></div><div class="pl"><span class="ri nc">○</span><span>Referral</span><small>Not checked</small></div></div>
<div class="sbtns"><button class="btn" type="button">Continue with Confirmed Medicines</button><button class="btn alt" type="button">Save &amp; Verify Later</button><button class="btn2" type="button">Keep Checking</button></div>
</div>
</sc-if>
<sc-if value="{{isVitals}}" hint-placeholder-val="{{ false }}">
<div class="scrim"></div>
<div class="sheet" role="dialog" aria-label="Add readings to Health Measurements"><div class="grab"></div>
<p class="sht">Add these readings to Health Measurements?</p><p class="shs">They’ll be labelled “Recorded by Dr. Meera Iyer · 12 Oct 2026”. Nothing is added unless you choose.</p>
<div class="vr"><div class="vx"><b>BP 150/90 mmHg</b><small>As written</small></div><div class="seg"><button type="button">Add</button><button type="button">Skip</button></div></div>
<div class="vr"><div class="vx"><b>Weight 72 kg</b><small>As written</small></div><div class="seg"><button type="button">Add</button><button type="button">Skip</button></div></div>
<div class="vr"><div class="vx"><b>Pulse 84 /min</b><small>As written</small></div><div class="seg"><button type="button">Add</button><button type="button">Skip</button></div></div>
<div class="sbtns"><button class="btn" type="button">Continue</button></div>
</div>
</sc-if>
<sc-if value="{{isCond}}" hint-placeholder-val="{{ false }}">
<div class="scrim"></div>
<div class="sheet" role="dialog" aria-label="Link to your condition"><div class="grab"></div>
<p class="sht">Link “HTN” to your condition?</p><p class="shs">The doctor wrote “k/c/o HTN”. You decide whether it’s the same as your condition; Ayoreni doesn’t expand abbreviations.</p>
<div class="lk"><span class="mi mb">'''+HEART+'''</span><div><b>High blood pressure</b><small>Your condition · since Mar 2024</small></div></div>
<div class="sbtns"><button class="btn" type="button">Link</button><button class="btn2" type="button">Not Now</button></div>
</div>
</sc-if>
<sc-if value="{{isSame}}" hint-placeholder-val="{{ false }}">
<div class="scrim"></div>
<div class="sheet" role="dialog" aria-label="Show as one visit"><div class="grab"></div>
<p class="sht">Show them together as one visit?</p><p class="shs">You saved a prescription from Dr. Meera Iyer on 12 Oct. Both documents stay separate; your medicines aren’t doubled.</p>
<div class="two"><div><b>Visit note</b>Saved now · 2 pages</div><div><b>Prescription</b>Saved 14 Oct · 1 page</div></div>
<div class="sbtns"><button class="btn" type="button">Link as Same Visit</button><button class="btn2" type="button">Not Now</button></div>
</div>
</sc-if>
<div class="home"></div>
</div>'''
props='{"theme":{"editor":"enum","options":["light","dark"],"default":"light"},"state":{"editor":"enum","options":["review","unclear","notes","pending","vitals","condition","samevisit"],"default":"review"},"$preview":{"width":402,"height":874}}'
logic='''    const t = this.props.theme ?? 'light';
    const s = this.props.state ?? 'review';
    return {
      rootCls: 'cr' + (t === 'dark' ? ' dark' : ''),
      isNotes: s === 'notes', notNotes: s !== 'notes',
      isUnc: s === 'unclear' || s === 'pending', notUnc: !(s === 'unclear' || s === 'pending'),
      isPending: s === 'pending', isVitals: s === 'vitals', isCond: s === 'condition', isSame: s === 'samevisit'
    };'''
open(sys.argv[1],'w').write(page('S-RX-03 v1.3 Consultation review','cr',extra,body,props,logic))
