import sys; sys.path.insert(0, sys.argv[2])
from common import *
extra='''
.hr{--tk:#097539;--tkb:#E3F5EA;--upb:#EEF2F7;--up:#5B6B7F}
.hr.dark{--tk:#5FD38D;--tkb:rgba(95,211,141,.14);--upb:rgba(255,255,255,.07);--up:#B7C4D6}
.hr .top .ttl{font-size:17px;font-weight:600;letter-spacing:-.015em}
.hr .orig{height:34px;padding:0 12px;border-radius:999px;border:1px solid var(--bd);background:var(--card);box-shadow:var(--sh);color:var(--act);font-family:inherit;font-size:14px;font-weight:600}
.hr .scroll{position:absolute;top:110px;left:0;right:0;bottom:0;overflow:hidden;padding:0 20px}
.hr .prog{border-radius:18px;background:var(--card);border:1px solid var(--bd);box-shadow:var(--sh);padding:12px 14px}
.hr .prog p{font-size:14px;font-weight:600}.hr .prog p span{color:var(--amb)}
.hr .pbar{height:6px;border-radius:3px;background:var(--off);margin-top:9px;overflow:hidden}.hr .pbar i{display:block;height:100%;width:44%;border-radius:3px;background:linear-gradient(90deg,#006AE6,#00B894)}
.hr .disc{font-size:12px;line-height:17px;color:var(--t2);margin:8px 4px 0}
.hr .gh{display:flex;justify-content:space-between;align-items:center;margin:14px 4px 7px}
.hr .gt{font-size:16px;font-weight:700;letter-spacing:-.015em}.hr .gt small{display:block;font-size:12px;font-weight:500;color:var(--t2);margin-top:1px}
.hr .mini{height:32px;padding:0 12px;border-radius:999px;border:0;background:var(--btint);color:var(--act);font-family:inherit;font-size:13px;font-weight:700}
.hr .gc{border-radius:18px;background:var(--card);border:1px solid var(--bd);box-shadow:var(--sh);backdrop-filter:blur(24px);overflow:hidden}
.hr:not(.dark) .gc{outline:1px solid var(--hair);outline-offset:-1px}
.hr .kv{display:flex;justify-content:space-between;gap:12px;padding:8px 14px;font-size:14px}
.hr .kv+.kv{border-top:1px solid var(--hair)}.hr .kv span{color:var(--t2)}.hr .kv b{font-weight:600;text-align:right;font-variant-numeric:tabular-nums}
.hr .it{display:flex;align-items:center;gap:10px;width:100%;padding:10px 12px 10px 14px;min-height:50px;border:0;background:none;font-family:inherit;color:var(--t1);text-align:left}
.hr .it+.it{border-top:1px solid var(--hair)}
.hr .ix{flex:1;min-width:0}.hr .ix b{display:block;font-size:15px;font-weight:600}.hr .ix small{display:block;font-size:12px;color:var(--t2);margin-top:1px}
.hr .tg{display:inline-block;font-size:11px;font-weight:700;padding:2px 7px;border-radius:999px;background:var(--upb);color:var(--up);margin-left:6px;vertical-align:1px}
.hr .ri{width:22px;height:22px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:800}
.hr .ri.ok{background:var(--tkb);color:var(--tk)}.hr .ri.nc{background:var(--upb);color:var(--up)}.hr .ri.at{background:var(--ambb);color:var(--amb)}
.hr .mi{width:34px;height:34px;border-radius:10px}
.hr .chg{display:flex;align-items:center;gap:8px;padding:9px 14px;font-size:12px;color:var(--amb);background:var(--ambb);font-weight:600}
.hr .warn{padding:12px 14px;font:400 14px/1.55 Georgia,serif}
.hr .para{padding:11px 14px;font:400 14px/1.55 Georgia,serif;border-top:1px solid var(--hair)}
.hr .para b{font:700 12px 'Plus Jakarta Sans',sans-serif;color:var(--t2);text-transform:uppercase;letter-spacing:.04em;display:block;margin-bottom:2px}
.hr .coll{display:flex;justify-content:space-between;align-items:center;padding:12px 14px;font-size:15px;font-weight:600}
.hr .coll small{display:block;font-size:12px;font-weight:500;color:var(--t2)}
.hr .cta{bottom:30px;padding-top:24px;z-index:5}
.hr .cta:before{content:"";position:absolute;left:-20px;right:-20px;top:-30px;bottom:-30px;background:linear-gradient(transparent,var(--bg) 32%);z-index:-1}
.hr .scrim{position:absolute;inset:0;background:rgba(15,23,42,.36);z-index:30}
.hr.dark .scrim{background:rgba(0,0,0,.55)}
.hr .sheet{position:absolute;left:0;right:0;bottom:0;z-index:31;border-radius:30px 30px 0 0;background:#FFFFFF;padding:10px 20px 34px;box-shadow:0 -12px 30px rgba(0,0,0,.18)}
.hr.dark .sheet{background:#0C1B2D}
.hr .grab{width:38px;height:5px;border-radius:3px;background:var(--fbd);margin:0 auto 14px}
.hr .sht{font-size:22px;line-height:28px;font-weight:700;letter-spacing:-.02em}
.hr .shs{font-size:15px;line-height:21px;color:var(--t2);margin-top:6px}
.hr .sbtns{display:flex;flex-direction:column;gap:6px;margin-top:14px}
.hr .btn.alt{background:var(--btint);color:var(--act);box-shadow:none}
.hr .lk{display:flex;gap:12px;align-items:center;margin-top:14px;padding:14px;border-radius:16px;background:var(--off)}
.hr .lk b{display:block;font-size:16px}.hr .lk small{font-size:13px;color:var(--t2)}
.hr .ck{display:flex;align-items:center;gap:12px;padding:12px 14px;border:1px solid var(--hair);border-radius:16px;margin-top:8px;font-size:15px;width:100%;background:var(--field);font-family:inherit;color:var(--t1);text-align:left}
.hr .ck small{display:block;font-size:12px;color:var(--t2)}
.hr .bx{width:22px;height:22px;border-radius:7px;border:1.5px solid var(--t3);flex:none}
.hr .plist{margin-top:14px;border-radius:16px;border:1px solid var(--hair);overflow:hidden}
.hr .pl{display:flex;align-items:center;gap:10px;padding:11px 12px;font-size:14px}.hr .pl+.pl{border-top:1px solid var(--hair)}
.hr .pl span{flex:1}.hr .pl small{color:var(--t2);font-size:12px}
'''
def ic(p,s=18): return f'<svg width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{p}</svg>'
EYE=ic('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"></path><circle cx="12" cy="12" r="3"></circle>',15)
PILL=ic('<rect x="3" y="9" width="18" height="7" rx="3.5" transform="rotate(-45 12 12.5)"></rect><path d="M9.5 10l4.5 4.5"></path>')
SHIELD=ic('<path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6z"></path><path d="M12 9v4M12 16h.01"></path>',20)
CHEVD=ic('<path d="M6 9l6 6 6-6"></path>',16)
BACK='<button class="back" type="button" aria-label="Back"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"></path></svg></button>'
def it(name,sub,st,icon='',tag=''):
    m={'ok':('ok','✓'),'nc':('nc','○'),'at':('at','!')}[st]
    i=f'<span class="mi mb">{icon}</span>' if icon else ''
    t=f'<span class="tg">{tag}</span>' if tag else ''
    return f'<button class="it" type="button">{i}<span class="ix"><b>{name}{t}</b><small>{sub}</small></span><span class="ri {m[0]}">{m[1]}</span></button>'
TOPPART='''<div class="gh"><span class="gt">Stay details</span><button class="mini" type="button">Confirm Details</button></div>
<div class="gc"><div class="kv"><span>Hospital</span><b>Apollo Hospital · Cardiology</b></div><div class="kv"><span>Admitted</span><b>3 Nov 2026</b></div><div class="kv"><span>Discharged</span><b>7 Nov 2026</b></div><div class="kv"><span>Name on document</span><b>Ananya Sharma</b></div><div class="kv"><span>IP number</span><b>IP-24-118392</b></div></div>
<div class="gh"><span class="gt">Diagnoses<small>Written by Apollo Hospital · 7 Nov 2026</small></span></div>
<div class="gc">'''+it('Unstable angina','As written','ok',tag='Final')+it('Type 2 diabetes mellitus','As written','nc',tag='Secondary')+'''</div>
<div class="gh"><span class="gt">Procedures</span></div>
<div class="gc">'''+it('Coronary angiography','4 Nov 2026 · Dr. R. Menon','ok')+it('PTCA with stent to LAD','5 Nov 2026 · Dr. R. Menon','nc')+'''</div>'''
LOWER='''<div class="gh"><span class="gt">Discharge medicines</span><span class="gc" style="font-size: 13px; color: var(--t2)">4</span></div>
<div class="gc">'''+it('Clopidogrel 75 mg','Tablet · 1 once a day','ok',icon=PILL)+it('Atorvastatin 40 mg','Tablet · 1 at night','nc',icon=PILL)+'''</div>
<div class="gh"><span class="gt">Medicine changes</span></div>
<div class="gc"><div class="chg">⚠ Changes your current medicines — you’ll decide next</div>'''+it('“Stop Aspirin”','As written','ok')+it('“Hold Metformin until review”','As written','nc')+'''</div>
<div class="gh"><span class="gt">Allergies recorded in hospital<small>Documented by Apollo Hospital</small></span></div>
<div class="gc">'''+it('“Allergic to Penicillin — rash”','As written','nc')+'''</div>
<div class="gh"><span class="gt">Follow-ups</span></div>
<div class="gc">'''+it('“Review in cardiology OPD after 1 week”','As written','nc')+'''</div>
<div class="gh"><span class="gt">Warning signs, as written by the hospital<small>Optional · no alerts from Ayoreni</small></span></div>
<div class="gc"><p class="warn">Come back immediately if chest pain, breathlessness, bleeding from the groin site or fainting.</p></div>'''
NOTES='''<div class="gh"><span class="gt">Notes</span></div>
<div class="gc"><div class="coll"><span>Notes<small>Optional to check</small></span><button class="mini" type="button">Confirm Text</button></div>
<div class="para"><b>Course in hospital</b>Admitted with chest pain. Angiography showed 90% LAD stenosis. PTCA with DES to LAD done on 5/11. Post-procedure stable.</div>
<div class="para"><b>Investigations</b>Trop I 0.8 ng/mL · HbA1c 7.4% · LDL 142 mg/dL (kept as text)</div>
<div class="para"><b>Implant</b>Drug-eluting stent · Xience Sierra · 3.0 × 23 mm · Lot 1234567</div></div>'''
body='''<div class="{{rootCls}}">
'''+MESH+'''
'''+SBAR.format(t='11:20')+'''
<div class="top">'''+BACK+'''<span class="ttl">Check your hospital summary</span><button class="orig" type="button">'''+EYE+''' Original</button></div>
<div class="scroll">
<sc-if value="{{isTop}}" hint-placeholder-val="{{ true }}">
<div class="prog"><p>4 of 9 items checked · <span>1 needs attention</span></p><div class="pbar"><i></i></div></div>
<p class="disc">This is your hospital’s summary as written. Ayoreni doesn’t interpret it.</p>
'''+TOPPART+'''</sc-if>
<sc-if value="{{isLower}}" hint-placeholder-val="{{ false }}">'''+LOWER+'''</sc-if>
<sc-if value="{{isNotes}}" hint-placeholder-val="{{ false }}">'''+NOTES+'''</sc-if>
</div>
<div class="cta"><button class="btn" type="button">Save &amp; Continue to Medicines</button><button class="btn2" type="button">Save Record Only</button></div>
<sc-if value="{{isPending}}" hint-placeholder-val="{{ false }}">
<div class="scrim"></div>
<div class="sheet" role="dialog" aria-label="Some items aren’t checked yet"><div class="grab"></div>
<p class="sht">Some items aren’t checked yet</p><p class="shs">7 of 9 items checked. You can save now and finish later.</p>
<div class="plist"><div class="pl"><span class="ri ok">✓</span><span>Stay, diagnoses, procedures</span><small>Confirmed</small></div><div class="pl"><span class="ri ok">✓</span><span>3 discharge medicines, 2 changes</span><small>Confirmed</small></div><div class="pl"><span class="ri at">!</span><span>Atorvastatin · strength</span><small>Unable to Verify</small></div><div class="pl"><span class="ri nc">○</span><span>Follow-up</span><small>Not checked</small></div></div>
<div class="sbtns"><button class="btn" type="button">Continue with Confirmed Medicines</button><button class="btn alt" type="button">Save &amp; Verify Later</button><button class="btn2" type="button">Keep Checking</button></div>
</div>
</sc-if>
<sc-if value="{{isAllergy}}" hint-placeholder-val="{{ false }}">
<div class="scrim"></div>
<div class="sheet" role="dialog" aria-label="Add to your allergies"><div class="grab"></div>
<p class="sht">{{alTitle}}</p><p class="shs">{{alSub}}</p>
<div class="lk"><span class="mi" style="background: var(--errb); color: var(--err)">'''+SHIELD+'''</span><div><b>Penicillin</b><small>{{alCard}}</small></div></div>
<div class="sbtns"><button class="btn" type="button">{{alBtn}}</button><button class="btn2" type="button">Not Now</button></div>
</div>
</sc-if>
<sc-if value="{{isStay}}" hint-placeholder-val="{{ false }}">
<div class="scrim"></div>
<div class="sheet" role="dialog" aria-label="Link to your hospital stay"><div class="grab"></div>
<p class="sht">Link these to your hospital stay?</p><p class="shs">Apollo Hospital · 3–7 Nov 2026. Each document stays separate.</p>
<button class="ck" type="button"><span class="bx"></span><span>Lab report · City Diagnostics<small>4 Nov 2026</small></span></button>
<button class="ck" type="button"><span class="bx"></span><span>Operation note · Apollo Hospital<small>5 Nov 2026</small></span></button>
<div class="sbtns"><button class="btn off" type="button" aria-disabled="true">Link Selected</button><button class="btn2" type="button">Not Now</button></div>
</div>
</sc-if>
<div class="home"></div>
</div>'''
props='{"theme":{"editor":"enum","options":["light","dark"],"default":"light"},"state":{"editor":"enum","options":["review","changes","notes","pending","allergy","allergyexists","samestay"],"default":"review"},"$preview":{"width":402,"height":874}}'
logic='''    const t = this.props.theme ?? 'light';
    const s = this.props.state ?? 'review';
    const exists = s === 'allergyexists';
    return {
      rootCls: 'hr' + (t === 'dark' ? ' dark' : ''),
      isTop: ['review', 'pending', 'allergy', 'allergyexists', 'samestay'].includes(s),
      isLower: s === 'changes', isNotes: s === 'notes',
      isPending: s === 'pending', isAllergy: s === 'allergy' || exists, isStay: s === 'samestay',
      alTitle: exists ? 'Penicillin is already in your allergies' : 'Add it to your allergies?',
      alSub: exists ? 'Link this hospital record to it, so both sources are kept. Nothing is duplicated.' : 'The hospital recorded an allergy to Penicillin (“rash”). Nothing is added unless you choose.',
      alCard: exists ? 'In your allergies since Aug 2026 · added by you' : 'Will be labelled “Documented by Apollo Hospital · 5 Nov 2026”',
      alBtn: exists ? 'Link This Record' : 'Add'
    };'''
open(sys.argv[1],'w').write(page('S-RX-03 v1.4 Hospital review','hr',extra,body,props,logic))
