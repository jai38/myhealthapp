import sys; sys.path.insert(0, sys.argv[2])
from common import *
extra='''
.lr{--tk:#097539;--tkb:#E3F5EA;--upb:#EEF2F7;--up:#5B6B7F}
.lr.dark{--tk:#5FD38D;--tkb:rgba(95,211,141,.14);--upb:rgba(255,255,255,.07);--up:#B7C4D6}
.lr .top .ttl{font-size:17px;font-weight:600;letter-spacing:-.015em}
.lr .orig{height:34px;padding:0 12px;border-radius:999px;border:1px solid var(--bd);background:var(--card);box-shadow:var(--sh);color:var(--act);font-family:inherit;font-size:14px;font-weight:600;cursor:pointer}
.lr .scroll{position:absolute;top:110px;left:0;right:0;bottom:0;overflow:hidden;padding:0 20px}
.lr .prog{border-radius:18px;background:var(--card);border:1px solid var(--bd);box-shadow:var(--sh);padding:12px 14px}
.lr .prog p{font-size:14px;font-weight:600}.lr .prog p span{color:var(--amb)}
.lr .pbar{height:6px;border-radius:3px;background:var(--off);margin-top:9px;overflow:hidden}.lr .pbar i{display:block;height:100%;width:22%;border-radius:3px;background:linear-gradient(90deg,#006AE6,#00B894)}
.lr .disc{font-size:12px;line-height:17px;color:var(--t2);margin:8px 4px 0}
.lr .gh{display:flex;justify-content:space-between;align-items:center;margin:16px 4px 8px}
.lr .gt{font-size:16px;font-weight:700;letter-spacing:-.015em}.lr .gt small{font-size:13px;font-weight:500;color:var(--t2);margin-left:6px}
.lr .mini{height:34px;padding:0 13px;border-radius:999px;border:0;background:var(--btint);color:var(--act);font-family:inherit;font-size:13px;font-weight:700;cursor:pointer}
.lr .gc{border-radius:18px;background:var(--card);border:1px solid var(--bd);box-shadow:var(--sh);backdrop-filter:blur(24px);overflow:hidden}
.lr:not(.dark) .gc{outline:1px solid var(--hair);outline-offset:-1px}
.lr .kv{display:flex;justify-content:space-between;gap:12px;padding:9px 14px;font-size:14px}
.lr .kv+.kv{border-top:1px solid var(--hair)}.lr .kv span{color:var(--t2)}.lr .kv b{font-weight:600;text-align:right;font-variant-numeric:tabular-nums}
.lr .rw{display:flex;align-items:center;gap:10px;width:100%;padding:10px 12px 10px 14px;min-height:58px;border:0;background:none;font-family:inherit;color:var(--t1);text-align:left;cursor:pointer}
.lr .rw+.rw{border-top:1px solid var(--hair)}
.lr .rw.unc{background:var(--ambb)}
.lr .rn{flex:1;min-width:0}.lr .rn b{font-size:15px;font-weight:600;display:block}.lr .rn small{display:block;font-size:12px;color:var(--t2);margin-top:2px}
.lr .rn small.am{color:var(--amb);font-weight:600}
.lr .rv{text-align:right;font-variant-numeric:tabular-nums}.lr .rv b{font-size:15px;font-weight:700}.lr .rv small{display:block;font-size:12px;color:var(--t2)}
.lr .fl{display:inline-flex;align-items:center;gap:3px;font-size:11px;font-weight:700;padding:2px 7px;border-radius:999px;background:var(--upb);color:var(--up);margin-top:4px}
.lr .ri{width:22px;height:22px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:800}
.lr .ri.ok{background:var(--tkb);color:var(--tk)}.lr .ri.nc{background:var(--upb);color:var(--up)}.lr .ri.at{background:var(--ambb);color:var(--amb)}
.lr .sens{color:var(--t2);font-size:14px}.lr .sens a{color:var(--act);font-weight:600;text-decoration:none;margin-left:6px}
.lr .blk{padding:12px 14px;font-size:13px;line-height:19px;color:var(--t1)}
.lr .tbl{display:grid;grid-template-columns:1fr 60px;gap:4px 10px;margin-top:8px;font-size:13px;font-variant-numeric:tabular-nums}
.lr .tbl span:nth-child(even){font-weight:700;text-align:center}
.lr .cta{bottom:30px;padding-top:24px;z-index:5}
.lr .cta:before{content:"";position:absolute;left:-20px;right:-20px;top:-30px;bottom:-30px;background:linear-gradient(transparent,var(--bg) 32%);z-index:-1}
.lr .scrim{position:absolute;inset:0;background:rgba(15,23,42,.36);z-index:30}
.lr.dark .scrim{background:rgba(0,0,0,.55)}
.lr .sheet{position:absolute;left:0;right:0;bottom:0;z-index:31;border-radius:30px 30px 0 0;background:#FFFFFF;padding:10px 20px 34px;box-shadow:0 -12px 30px rgba(0,0,0,.18)}
.lr.dark .sheet{background:#0C1B2D}
.lr .grab{width:38px;height:5px;border-radius:3px;background:var(--fbd);margin:0 auto 14px}
.lr .sht{font-size:22px;line-height:28px;font-weight:700;letter-spacing:-.02em}
.lr .shs{font-size:15px;line-height:21px;color:var(--t2);margin-top:6px}
.lr .src{border-radius:14px;background:#FFFFFF;border:1px solid var(--hair);padding:12px 14px;font:500 15px/1.5 'Courier New',monospace;color:#33445E;position:relative;margin-top:12px}
.lr.dark .src{background:#EEF2F7}
.lr .src mark{background:rgba(245,165,36,.28);color:inherit;border-radius:4px;padding:0 3px;outline:2px solid rgba(245,165,36,.8)}
.lr .src small{position:absolute;right:10px;top:6px;font:600 11px 'Plus Jakarta Sans',sans-serif;color:#5B6B7F}
.lr .flds{border-radius:16px;border:1px solid var(--hair);overflow:hidden;margin-top:12px}
.lr .f{display:flex;align-items:center;gap:10px;padding:9px 12px;min-height:48px}
.lr .f+.f{border-top:1px solid var(--hair)}
.lr .f .k{width:110px;flex:none;font-size:13px;color:var(--t2)}.lr .f .v{flex:1;font-size:15px;font-weight:600;font-variant-numeric:tabular-nums}
.lr .f .v small{display:block;font-size:11px;font-weight:500;color:var(--t3)}
.lr .f.warn{background:var(--ambb)}.lr .f.warn .v{color:var(--amb)}
.lr .f a{font-size:13px;font-weight:600;color:var(--act);text-decoration:none}
.lr .prev{display:flex;justify-content:space-between;align-items:center;margin-top:10px;padding:10px 12px;border-radius:12px;background:var(--off);font-size:14px}
.lr .prev a{color:var(--act);font-weight:600;text-decoration:none;font-size:14px}
.lr .crit{margin-top:12px;padding:12px 14px;border-radius:14px;background:var(--ambb);font-size:14px;line-height:20px;color:var(--t1)}
.lr .crit b{display:block;color:var(--amb)}
.lr .sbtns{display:flex;flex-direction:column;gap:6px;margin-top:14px}
.lr .btn.alt{background:var(--btint);color:var(--act);box-shadow:none}
.lr .btn2.red{color:var(--err)}
.lr .fine{font-size:12px;line-height:17px;color:var(--t2);text-align:center}
.lr .plist{margin-top:14px;border-radius:16px;border:1px solid var(--hair);overflow:hidden}
.lr .pl{display:flex;align-items:center;gap:10px;padding:11px 12px;font-size:14px}.lr .pl+.pl{border-top:1px solid var(--hair)}
.lr .pl span{flex:1}.lr .pl small{color:var(--t2);font-size:12px}
.lr .lk{display:flex;gap:12px;align-items:center;margin-top:14px;padding:14px;border-radius:16px;background:var(--off)}
.lr .lk b{display:block;font-size:16px}.lr .lk small{font-size:13px;color:var(--t2)}
'''
def ic(p,s=18): return f'<svg width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{p}</svg>'
EYE=ic('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"></path><circle cx="12" cy="12" r="3"></circle>',15)
FLASK=ic('<path d="M9 3h6M10 3v6L5 19a1.5 1.5 0 001.3 2h11.4a1.5 1.5 0 001.3-2L14 9V3"></path>',20)
BACK='<button class="back" type="button" aria-label="Back"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"></path></svg></button>'
def row(name,sub,val,unit,status,flag='',cls='rw',subcls=''):
    st={'ok':('ok','✓'),'nc':('nc','○'),'at':('at','!')}[status]
    fl=f'<span class="fl">{flag}</span>' if flag else ''
    return f'<button class="{cls}" type="button"><span class="rn"><b>{name}</b><small class="{subcls}">{sub}</small></span><span class="rv"><b>{val}</b><small>{unit}</small>{fl}</span><span class="ri {st[0]}">{st[1]}</span></button>'
LIST='''<div class="top">'''+BACK+'''<span class="ttl">Check your results</span><button class="orig" type="button">'''+EYE+''' Original</button></div>
<div class="scroll">
<div class="prog"><p>4 of 18 results checked · <span>2 need attention</span></p><div class="pbar"><i></i></div></div>
<p class="disc">These are your lab’s results and ranges. Ayoreni doesn’t interpret them.</p>
<div class="gh"><span class="gt">Report details</span><button class="mini" type="button">Confirm Details</button></div>
<div class="gc"><div class="kv"><span>Lab</span><b>City Diagnostics</b></div><div class="kv"><span>Name on report</span><b>Ananya Sharma</b></div><div class="kv"><span>Collected</span><b>18 Nov 2026, 8:10 AM</b></div><div class="kv"><span>Reported</span><b>18 Nov 2026, 6:40 PM</b></div></div>
<div class="gh"><span class="gt">Lipid Profile<small>6 results</small></span><button class="mini" type="button">Confirm 5 Clear Results</button></div>
<div class="gc">
'''+row('Total Cholesterol','Range &lt; 200','212','mg/dL','nc','↑ H · from the lab')+'''
'''+row('HDL Cholesterol','Range &gt; 40','46','mg/dL','nc')+'''
'''+row('LDL Cholesterol','We couldn’t read this clearly','1?8','mg/dL','at',cls='rw unc',subcls='am')+'''
'''+row('Triglycerides','Range &lt; 150','168','mg/dL','nc','↑ H · from the lab')+'''
</div>
<div class="gh"><span class="gt">Diabetes<small>2 results</small></span></div>
<div class="gc">
'''+row('HbA1c','Range 4.0 – 5.6 · Previous (printed): 7.8 %','7.1','%','ok','↑ H · from the lab')+'''
<button class="rw" type="button"><span class="rn"><span class="sens">Sensitive result<a href="#show">Show</a></span></span><span class="ri nc">○</span></button>
</div>
</div>
<div class="cta"><button class="btn" type="button">Save Record</button><button class="btn2" type="button">Save &amp; Verify Later</button></div>'''
NARR='''<div class="top">'''+BACK+'''<span class="ttl">Check your results</span><button class="orig" type="button">'''+EYE+''' Original</button></div>
<div class="scroll">
<div class="prog"><p>12 of 14 results checked · <span>2 need attention</span></p><div class="pbar"><i style="width: 86%"></i></div></div>
<p class="disc">These are your lab’s results and ranges. Ayoreni doesn’t interpret them.</p>
<div class="gh"><span class="gt">Kidney Function<small>3 results</small></span></div>
<div class="gc">
'''+row('S. Creatinine','Marked critical by the lab','3.9','mg/dL','at','! Critical · from the lab',cls='rw unc',subcls='am')+'''
'''+row('Blood Urea','Range 15 – 40','62','mg/dL','ok','↑ H · from the lab')+'''
</div>
<div class="gh"><span class="gt">Urine Culture &amp; Sensitivity<small>1 block</small></span><button class="mini" type="button">Confirm Text</button></div>
<div class="gc"><div class="blk"><b>Organism isolated:</b> E. coli, &gt;10⁵ CFU/mL
<div class="tbl"><span>Nitrofurantoin</span><span>S</span><span>Ciprofloxacin</span><span>R</span><span>Amikacin</span><span>S</span></div>
<p class="disc" style="margin: 10px 0 0">Kept exactly as printed. Ayoreni doesn’t suggest medicines from this.</p></div></div>
</div>
<div class="cta"><button class="btn" type="button">Save Record</button><button class="btn2" type="button">Save &amp; Verify Later</button></div>'''
body='''<div class="{{rootCls}}">
'''+MESH+'''
'''+SBAR.format(t='10:30')+'''
<sc-if value="{{isList}}" hint-placeholder-val="{{ true }}">'''+LIST+'''</sc-if>
<sc-if value="{{isNarr}}" hint-placeholder-val="{{ false }}">'''+NARR+'''</sc-if>
<sc-if value="{{isUnclear}}" hint-placeholder-val="{{ false }}">
<div class="scrim"></div>
<div class="sheet" role="dialog" aria-label="Check LDL Cholesterol"><div class="grab"></div><p class="sht">LDL Cholesterol</p>
<div class="src"><small>Page 1</small>LDL CHOLESTEROL   <mark>1?8</mark>   mg/dL   &lt;100</div>
<div class="flds">
<div class="f"><span class="k">Test name</span><span class="v">LDL Cholesterol<small>Read by Ayoreni</small></span></div>
<div class="f warn"><span class="k">Result</span><span class="v">We couldn’t read this clearly<small style="color: var(--amb)">Tap to enter what the report says</small></span></div>
<div class="f"><span class="k">Unit</span><span class="v">mg/dL<small>Read by Ayoreni</small></span><a href="#na">Not on report</a></div>
<div class="f"><span class="k">Range</span><span class="v">&lt; 100<small>As printed</small></span><a href="#na">Not on report</a></div>
<div class="f"><span class="k">Flag from the lab</span><span class="v">None printed<small>No flag is added by Ayoreni</small></span></div>
</div>
<div class="sbtns"><button class="btn off" type="button" aria-disabled="true">Confirm</button><p class="fine">Enter or mark the result first.</p><button class="btn alt" type="button">Unable to Verify</button><button class="btn2 red" type="button">Remove from This Record</button></div>
</div>
</sc-if>
<sc-if value="{{isPrev}}" hint-placeholder-val="{{ false }}">
<div class="scrim"></div>
<div class="sheet" role="dialog" aria-label="Check HbA1c"><div class="grab"></div><p class="sht">HbA1c</p>
<div class="src"><small>Page 2</small>HbA1c   7.1 %   4.0-5.6   H   Prev: 7.8 % (12 Aug 26)</div>
<div class="flds">
<div class="f"><span class="k">Result</span><span class="v">7.1<small>As printed</small></span></div>
<div class="f"><span class="k">Unit</span><span class="v">%<small>As printed</small></span></div>
<div class="f"><span class="k">Range</span><span class="v">4.0 – 5.6<small>As printed</small></span></div>
<div class="f"><span class="k">Flag from the lab</span><span class="v">↑ H · High<small>Printed by the lab</small></span></div>
</div>
<div class="prev"><span>Previous (printed): <b>7.8 %</b> · 12 Aug 2026</span><a href="#add">Add as Separate Result</a></div>
<p class="disc">The previous value stays as text unless you add it.</p>
<div class="sbtns"><button class="btn" type="button">Confirm</button><button class="btn2" type="button">Unable to Verify</button></div>
</div>
</sc-if>
<sc-if value="{{isCrit}}" hint-placeholder-val="{{ false }}">
<div class="scrim"></div>
<div class="sheet" role="dialog" aria-label="Check S. Creatinine"><div class="grab"></div><p class="sht">S. Creatinine</p>
<div class="src"><small>Page 1</small>S. CREATININE   3.9   mg/dL   0.6-1.1   ** CRITICAL – informed to Dr **</div>
<div class="crit"><b>The lab marked this result as critical.</b>Contact your doctor if you haven’t already.<br><span style="color: var(--t2); font-size: 13px">Lab’s note: “CRITICAL – informed to Dr”</span></div>
<div class="flds">
<div class="f"><span class="k">Result</span><span class="v">3.9<small>As printed</small></span></div>
<div class="f"><span class="k">Unit</span><span class="v">mg/dL<small>As printed</small></span></div>
<div class="f"><span class="k">Range</span><span class="v">0.6 – 1.1<small>As printed</small></span></div>
</div>
<div class="sbtns"><button class="btn" type="button">Confirm</button><button class="btn2" type="button">Unable to Verify</button></div>
</div>
</sc-if>
<sc-if value="{{isPending}}" hint-placeholder-val="{{ false }}">
<div class="scrim"></div>
<div class="sheet" role="dialog" aria-label="Some results aren’t checked yet"><div class="grab"></div>
<p class="sht">Some results aren’t checked yet</p><p class="shs">16 of 18 results checked. Checked results go to Health Measurements now; the rest stay on the record.</p>
<div class="plist"><div class="pl"><span class="ri ok">✓</span><span>16 results</span><small>Checked</small></div><div class="pl"><span class="ri at">!</span><span>LDL Cholesterol</span><small>Unable to Verify</small></div><div class="pl"><span class="ri nc">○</span><span>1 sensitive result</span><small>Not checked</small></div></div>
<div class="sbtns"><button class="btn" type="button">Save &amp; Verify Later</button><button class="btn2" type="button">Keep Checking</button></div>
</div>
</sc-if>
<sc-if value="{{isLink}}" hint-placeholder-val="{{ false }}">
<div class="scrim"></div>
<div class="sheet" role="dialog" aria-label="Is this the result for your HbA1c test?"><div class="grab"></div>
<p class="sht">Is this the result for your HbA1c test?</p><p class="shs">Your report is saved. Linking marks the planned test as done with this result.</p>
<div class="lk"><span class="mi mb">'''+FLASK+'''</span><div><b>HbA1c test</b><small>Planned from your 12 Oct prescription · result here: 7.1 % (18 Nov)</small></div></div>
<div class="sbtns"><button class="btn" type="button">Yes, Link Result</button><button class="btn2" type="button">No</button></div>
</div>
</sc-if>
<div class="home"></div>
</div>'''
props='{"theme":{"editor":"enum","options":["light","dark"],"default":"light"},"state":{"editor":"enum","options":["review","unclear","previous","narrative","critical","pending","link"],"default":"review"},"$preview":{"width":402,"height":874}}'
logic='''    const t = this.props.theme ?? 'light';
    const s = this.props.state ?? 'review';
    return {
      rootCls: 'lr' + (t === 'dark' ? ' dark' : ''),
      isList: ['review', 'unclear', 'previous', 'pending', 'link'].includes(s),
      isNarr: s === 'narrative' || s === 'critical',
      isUnclear: s === 'unclear', isPrev: s === 'previous', isCrit: s === 'critical', isPending: s === 'pending', isLink: s === 'link'
    };'''
html=page('S-RX-03 v1.1 Lab report review','lr',extra,body,props,logic)
open(sys.argv[1],'w').write(html)
