import sys,re; sys.path.insert(0, sys.argv[2])
from common import *
src=open(sys.argv[2]+'/r03h.py').read()
extra=re.search(r"extra='''(.*?)'''",src,re.S).group(1).replace('.hr','.gn')
extra+='''
.gn .top .ttl{display:flex;align-items:center;gap:6px}
.gn .rn{display:flex;gap:12px;margin-top:2px;padding:13px 14px;border-radius:18px;background:var(--btint);font-size:14px;line-height:20px}
.gn .rn b{display:block;font-size:15px;margin-bottom:2px}
.gn .rn .mi{background:var(--card);color:var(--act);flex:none}
.gn .rn p+p{margin-top:6px;font-weight:600}
.gn .mask a{font-size:13px;font-weight:700;color:var(--act);text-decoration:none;margin-left:6px}
.gn .stay{display:flex;gap:8px;align-items:center;margin:10px 4px 0;font-size:13px;color:var(--t2);font-weight:600}
.gn .help{font-size:13px;line-height:19px;color:var(--t2);margin:14px 4px 0}
.gn .crop{margin-top:12px;border-radius:12px;background:#FFFFFF;border:1px solid var(--hair);padding:10px 12px;font:500 14px/1.5 'Courier New',monospace;color:#33445E;position:relative}
.gn.dark .crop{background:#EEF2F7}
.gn .crop small{position:absolute;right:10px;top:6px;font:600 11px 'Plus Jakarta Sans',sans-serif;color:#5B6B7F}
.gn .flds{border-radius:16px;border:1px solid var(--hair);overflow:hidden;margin-top:10px}
.gn .f{display:flex;align-items:center;gap:10px;padding:8px 12px;min-height:44px}
.gn .f .k{width:96px;flex:none;font-size:13px;color:var(--t2)}.gn .f .v{flex:1;font-size:15px;font-weight:600}
.gn .f a{font-size:13px;font-weight:600;color:var(--act);text-decoration:none}
.gn .tt{display:flex;align-items:center;gap:12px;margin-top:14px;padding:14px;border-radius:16px;border:2px solid var(--act);background:var(--field)}
.gn .tt b{display:block;font-size:16px}.gn .tt small{font-size:13px;color:var(--t2)}
.gn .tt .tg{margin-left:auto;background:var(--btint);color:var(--act)}
.gn .kr{margin-top:14px;border-radius:16px;border:1px solid var(--hair);overflow:hidden}
.gn .kr div{display:flex;gap:12px;align-items:center;padding:12px 14px;font-size:15px;font-weight:500}
.gn .kr div+div{border-top:1px solid var(--hair)}
.gn .kr .mi{width:32px;height:32px;border-radius:10px;background:var(--btint);color:var(--act);flex:none}
'''
def ic(p,s=18): return f'<svg width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{p}</svg>'
EYE=ic('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"></path><circle cx="12" cy="12" r="3"></circle>',15)
LOCK=lambda s=18: ic('<rect x="5" y="11" width="14" height="10" rx="2.5"></rect><path d="M8 11V8a4 4 0 018 0v3"></path>',s)
HIDE=ic('<path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8M9.9 5.1A9.8 9.8 0 0112 5c6 0 10 7 10 7a17 17 0 01-3.2 3.9M6.1 6.1C3.5 7.9 2 12 2 12s4 7 10 7a9.6 9.6 0 004.1-.9"></path>')
FACE=ic('<path d="M4 8V6a2 2 0 012-2h2M16 4h2a2 2 0 012 2v2M20 16v2a2 2 0 01-2 2h-2M8 20H6a2 2 0 01-2-2v-2"></path><path d="M9 9v1M15 9v1M12 9v4h-1M9 16c1.7 1.2 4.3 1.2 6 0"></path>')
NOSH=ic('<path d="M4 12v7a1 1 0 001 1h14a1 1 0 001-1v-7M16 6l-4-4-4 4M12 2v13"></path><path d="M3 3l18 18"></path>')
DNA=ic('<path d="M6 3c0 6 12 6 12 12M18 3c0 3-2 4.5-4.5 5.5M6 21c0-3 2-4.5 4.5-5.5M18 21c0-6-12-6-12-12M8 6h8M8 18h8"></path>',20)
BACK='<button class="back" type="button" aria-label="Back"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"></path></svg></button>'
def kv(k,v,st):
    m={'ok':('ok','✓'),'nc':('nc','○')}[st]
    return f'<button class="it" type="button"><span class="ix"><small>{k}</small><b>{v}</b></span><span class="ri {m[0]}">{m[1]}</span></button>'
REVIEW='''<div class="prog"><p>{{progTxt}}</p><div class="pbar"><i></i></div></div>
<div class="rn" style="margin-top: 12px"><span class="mi">'''+LOCK(18)+'''</span><div><p><b>This is a genetic report.</b>It will be kept restricted: hidden from lists and search, left out of sharing, and opened only with Face ID or your passcode.</p><sc-if value="{{isPre}}" hint-placeholder-val="{{ false }}"><p>Ayoreni never shows or saves the baby’s sex.</p></sc-if></div></div>
<p class="disc">Ayoreni doesn’t read or explain the results. Only the details below are saved.</p>
<div class="gh"><span class="gt">Report details</span><button class="mini" type="button">Confirm Details</button></div>
<div class="gc">'''+kv('Name on document','{{who}}','ok')+kv('Report date','12 Oct 2026','ok')+kv('Laboratory','{{lab}}','nc')+kv('Test name, as printed','{{test}}','nc')+'''
<div class="kv"><span>Ordering doctor</span><b>{{doc}}</b></div><div class="kv"><span>Report ID</span><b class="mask">•••• 3390<a href="#">Show</a></b></div><div class="kv"><span>Report type</span><b><span class="tg" style="margin-left: 0">Final</span></b></div></div>
<p class="stay">'''+LOCK(15)+''' Results stay only in your original report.</p>
<p class="help">If you have questions about this report, ask the doctor or counsellor who ordered it.</p>'''
body='''<div class="{{rootCls}}">
'''+MESH+'''
'''+SBAR.format(t='11:20')+'''
<div class="top">'''+BACK+'''<span class="ttl">'''+LOCK(16)+''' Check your report details</span><button class="orig" type="button">'''+EYE+''' Original</button></div>
<div class="scroll">'''+REVIEW+'''</div>
<div class="cta"><button class="btn" type="button">Save Restricted Record</button></div>
<sc-if value="{{isType}}" hint-placeholder-val="{{ false }}">
<div class="scrim"></div>
<div class="sheet" role="dialog" aria-label="Document type"><div class="grab"></div>
<p class="sht">What kind of document is this?</p><p class="shs">This looks like a genetic report. It will be kept restricted.</p>
<div class="tt"><span class="mi mb">'''+DNA+'''</span><div><b>Genetic &amp; Genomic Report</b><small>Kept restricted</small></div><span class="tg">Suggested</span></div>
<div class="sbtns"><button class="btn" type="button">Continue</button><button class="btn2" type="button">Choose Another Type</button></div>
</div>
</sc-if>
<sc-if value="{{isItem}}" hint-placeholder-val="{{ false }}">
<div class="scrim"></div>
<div class="sheet" role="dialog" aria-label="Check this detail"><div class="grab"></div>
<p class="sht">Check this detail</p><p class="shs">Compare with the header of your report.</p>
<div class="crop"><small>Page 1 · header</small>TEST: PHARMACOGENOMIC PANEL</div>
<div class="flds"><div class="f"><span class="k">Test name</span><span class="v">Pharmacogenomic Panel</span><a href="#">Edit</a></div></div>
<div class="sbtns"><button class="btn" type="button">Confirm</button><button class="btn2" type="button">Unable to Verify</button></div>
</div>
</sc-if>
<sc-if value="{{isPending}}" hint-placeholder-val="{{ false }}">
<div class="scrim"></div>
<div class="sheet" role="dialog" aria-label="Some details aren’t checked yet"><div class="grab"></div>
<p class="sht">Some details aren’t checked yet</p><p class="shs">2 of 4 details checked. You can save now and finish later. The record stays restricted.</p>
<div class="plist"><div class="pl"><span class="ri ok">✓</span><span>Name and report date</span><small>Confirmed</small></div><div class="pl"><span class="ri nc">○</span><span>Laboratory and test name</span><small>Not checked</small></div></div>
<div class="sbtns"><button class="btn" type="button">Save &amp; Verify Later</button><button class="btn2" type="button">Keep Checking</button></div>
</div>
</sc-if>
<sc-if value="{{isKeep}}" hint-placeholder-val="{{ false }}">
<div class="scrim"></div>
<div class="sheet" role="dialog" aria-label="Keep this record restricted?"><div class="grab"></div>
<p class="sht">Keep this record restricted?</p><p class="shs">It looked like a genetic report. If you remove the restriction, its contents may be read like other records.</p>
<div class="sbtns"><button class="btn" type="button">Keep Restricted</button><button class="btn alt" type="button">Remove Restriction</button><button class="btn2" type="button">Cancel</button></div>
</div>
</sc-if>
<sc-if value="{{isKept}}" hint-placeholder-val="{{ false }}">
<div class="scrim"></div>
<div class="sheet" role="dialog" aria-label="Kept restricted"><div class="grab"></div>
<p class="sht">Kept restricted</p>
<div class="kr"><div><span class="mi">'''+HIDE+'''</span>Hidden from your records list and search</div><div><span class="mi">'''+FACE+'''</span>Opens only with Face ID or your passcode</div><div><span class="mi">'''+NOSH+'''</span>Left out of sharing, exports and your emergency card</div></div>
<div class="sbtns"><button class="btn" type="button">Done</button></div>
</div>
</sc-if>
<div class="home"></div>
</div>'''
props='{"theme":{"editor":"enum","options":["light","dark"],"default":"light"},"state":{"editor":"enum","options":["type","review","item","pending","keep","kept","prenatal"],"default":"review"},"$preview":{"width":402,"height":874}}'
logic='''    const t = this.props.theme ?? 'light';
    const s = this.props.state ?? 'review';
    const pre = s === 'prenatal';
    return {
      rootCls: 'gn' + (t === 'dark' ? ' dark' : ''),
      isType: s === 'type', isItem: s === 'item', isPending: s === 'pending', isKeep: s === 'keep', isKept: s === 'kept', isPre: pre,
      progTxt: s === 'kept' ? '4 of 4 details checked' : '2 of 4 details checked',
      who: 'Ananya Sharma',
      lab: pre ? 'Genome Diagnostics, Bengaluru' : 'Genome Diagnostics, Bengaluru',
      test: pre ? 'Prenatal Screening Test' : 'Pharmacogenomic Panel',
      doc: pre ? 'Dr. S. Kulkarni' : 'Dr. R. Menon'
    };'''
open(sys.argv[1],'w').write(page('S-RX-03 v1.7 Genetic restricted review','gn',extra,body,props,logic))
