import sys,re; sys.path.insert(0, sys.argv[2])
from common import *
src=open(sys.argv[2]+'/r03h.py').read()
extra=re.search(r"extra='''(.*?)'''",src,re.S).group(1).replace('.hr','.ot')
extra+='''
.ot .ttlrow{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.ot .ttlrow a{font-size:12px;font-weight:700;color:var(--act);text-decoration:none}
.ot .mask a{font-size:13px;font-weight:700;color:var(--act);text-decoration:none;margin-left:6px}
.ot .foot{font-size:12px;line-height:17px;color:var(--t2);padding:0 14px 12px}
.ot .may{margin-top:12px;padding:13px 14px;border-radius:18px;background:var(--btint);font-size:14px;line-height:20px}
.ot .may b{display:block;font-size:15px;margin-bottom:2px}
.ot .may .acts{display:flex;gap:6px;margin-top:10px;flex-wrap:wrap}
.ot .may .acts button{height:36px;padding:0 14px;border-radius:999px;border:0;font-family:inherit;font-size:14px;font-weight:700}
.ot .may .p{background:linear-gradient(135deg,#006AE6,#0058E8);color:#fff}
.ot .may .s{background:var(--card);color:var(--act)}
.ot .unr{margin-top:4px;padding:14px;border-radius:18px;background:var(--ambb);font-size:14px;line-height:20px}
.ot .unr b{display:block;color:var(--amb);font-size:15px;margin-bottom:2px}
.ot .lab{font-size:13px;font-weight:600;color:var(--t2);margin:16px 4px 6px}
.ot .inp{height:52px;border-radius:16px;border:1.5px solid var(--act);background:var(--field);display:flex;align-items:center;padding:0 14px;font-size:16px;color:var(--t3)}
.ot .inp.q{border:1px solid var(--fbd)}
.ot .retake{display:block;margin:14px 4px 0;font-size:14px;font-weight:700;color:var(--act);text-decoration:none}
.ot .hint2{text-align:center;font-size:12px;color:var(--t2);margin-bottom:6px}
.ot .opt{display:flex;align-items:center;justify-content:space-between;padding:13px 4px;font-size:16px;border-bottom:1px solid var(--hair)}
.ot .opt b{color:var(--act);font-size:16px}
.ot .pair{margin-top:14px;border-radius:16px;border:1px solid var(--hair);overflow:hidden}
.ot .pr{padding:11px 14px}.ot .pr+.pr{border-top:1px solid var(--hair)}
.ot .pr span{display:block;font-size:11px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--t2)}
.ot .pr b{display:block;font-size:16px;margin-top:2px}.ot .pr small{font-size:13px;color:var(--t2)}
'''
def ic(p,s=18): return f'<svg width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{p}</svg>'
EYE=ic('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"></path><circle cx="12" cy="12" r="3"></circle>',15)
BACK='<button class="back" type="button" aria-label="Back"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"></path></svg></button>'
def row(k,v,st):
    m={'ok':('ok','✓'),'nc':('nc','○')}[st]
    return f'<button class="it" type="button"><span class="ix"><small>{k}</small><b>{v}</b></span><span class="ri {m[0]}">{m[1]}</span></button>'
CERT='<div class="kv"><span>Period</span><b>“Rest advised from 24 to 28 Nov 2026”</b></div><div class="kv"><span>Purpose</span><b>“For office”</b></div>'
CARD='<div class="kv"><span>Blood group</span><b>B+ (as printed)</b></div>'
MAYBE='''<sc-if value="{{isMay}}" hint-placeholder-val="{{ false }}"><div class="may"><b>This may be a prescription.</b>It lists medicines with doses. Checking it as a prescription lets you choose what to track.<div class="acts"><button class="p" type="button">Check as Prescription</button><button class="s" type="button">Keep as Other</button></div></div></sc-if>'''
REVIEW='''<div class="prog"><p>{{progTxt}}</p><div class="pbar"><i></i></div></div>
<p class="disc">This document is kept as written. Ayoreni doesn’t act on what it says.</p>'''+MAYBE+'''
<div class="gh"><span class="gt">Details</span><button class="mini" type="button">Confirm Details</button></div>
<div class="gc"><button class="it" type="button"><span class="ix"><small>Title</small><span class="ttlrow"><b>{{title}}</b><span class="tg" style="margin-left: 0">{{sub}}</span><a href="#">Change</a></span></span><span class="ri ok">✓</span></button>'''+row('Name on document','Ananya Sharma','ok')+row('Date','{{date}}','nc')+row('Issuer','{{issuer}}','ok')+'''</div>
<div class="gh"><span class="gt">From the document<small>As written</small></span></div>
<div class="gc"><sc-if value="{{isCert}}" hint-placeholder-val="{{ true }}">'''+CERT+'''</sc-if><sc-if value="{{isBg}}" hint-placeholder-val="{{ false }}">'''+CARD+'''</sc-if><sc-if value="{{isMay}}" hint-placeholder-val="{{ false }}"><div class="kv"><span>Note</span><b>Medicines are kept as text until you choose</b></div></sc-if></div>
<div class="gh"><span class="gt">Reference numbers</span></div>
<div class="gc"><div class="kv"><span>{{refLbl}}</span><b class="mask">•••• 2207<a href="#">Show</a></b></div></div>
<div class="gh"><span class="gt">Text from the document</span></div>
<div class="gc"><div class="coll"><span>Page text<small>Optional to check</small></span>'''+ic('<path d="M6 9l6 6 6-6"></path>',16)+'''</div><p class="foot">Kept as text. Nothing here is added to your medicines or results.</p></div>'''
UNREAD='''<div class="unr"><b>Ayoreni couldn’t read this document.</b>You can still keep it. Give it a name so you can find it later.</div>
<p class="lab">Title</p><div class="inp">e.g. Old clinic letter</div>
<p class="lab">Date (add if you know it)</p><div class="inp q">Date unknown</div>
<a class="retake" href="#">Retake Photo</a>'''
body='''<div class="{{rootCls}}">
'''+MESH+'''
'''+SBAR.format(t='11:20')+'''
<div class="top">'''+BACK+'''<span class="ttl">Check your document</span><button class="orig" type="button">'''+EYE+''' Original</button></div>
<div class="scroll">
<sc-if value="{{isRev}}" hint-placeholder-val="{{ true }}">'''+REVIEW+'''</sc-if>
<sc-if value="{{isUnr}}" hint-placeholder-val="{{ false }}">'''+UNREAD+'''</sc-if>
</div>
<div class="cta"><sc-if value="{{isUnr}}" hint-placeholder-val="{{ false }}"><p class="hint2">Add a name to save</p></sc-if><button class="{{saveCls}}" type="button" aria-disabled="{{saveDis}}">Save Record</button></div>
<sc-if value="{{isSub}}" hint-placeholder-val="{{ false }}">
<div class="scrim"></div>
<div class="sheet" role="dialog" aria-label="Kind of document"><div class="grab"></div>
<p class="sht">What kind of document?</p>
<div style="margin-top: 8px"><div class="opt">Medical certificate<b>✓</b></div><div class="opt">Insurance document</div><div class="opt">Disability certificate</div><div class="opt">ID or blood group card</div><div class="opt">Care instructions</div><div class="opt">Consent or referral</div><div class="opt" style="border-bottom: 0">Other</div></div>
</div>
</sc-if>
<sc-if value="{{isPending}}" hint-placeholder-val="{{ false }}">
<div class="scrim"></div>
<div class="sheet" role="dialog" aria-label="Some details aren’t checked yet"><div class="grab"></div>
<p class="sht">Some details aren’t checked yet</p><p class="shs">3 of 4 details checked · date not checked. You can save now and finish later.</p>
<div class="plist"><div class="pl"><span class="ri ok">✓</span><span>Title, name, issuer</span><small>Confirmed</small></div><div class="pl"><span class="ri nc">○</span><span>Date</span><small>Not checked</small></div></div>
<div class="sbtns"><button class="btn" type="button">Save &amp; Verify Later</button><button class="btn2" type="button">Keep Checking</button></div>
</div>
</sc-if>
<sc-if value="{{isLink}}" hint-placeholder-val="{{ false }}">
<div class="scrim"></div>
<div class="sheet" role="dialog" aria-label="Link to a record"><div class="grab"></div>
<p class="sht">Is this related to your visit with Dr. Meera Iyer on 20 Nov?</p>
<div class="pair"><div class="pr"><span>This document</span><b>Medical certificate</b><small>Dr. Meera Iyer · 20 Nov 2026</small></div><div class="pr"><span>Your record</span><b>Consultation</b><small>Dr. Meera Iyer · 20 Nov 2026</small></div></div>
<div class="sbtns"><button class="btn" type="button">Link</button><button class="btn alt" type="button">Not the Same</button><button class="btn2" type="button">Not Now</button></div>
</div>
</sc-if>
<sc-if value="{{isBlood}}" hint-placeholder-val="{{ false }}">
<div class="scrim"></div>
<div class="sheet" role="dialog" aria-label="Blood group"><div class="grab"></div>
<p class="sht">Your profile says O+. This card says B+.</p><p class="shs">Nothing changes unless you choose.</p>
<div class="pair"><div class="pr"><span>Health profile</span><b>O+</b><small>Added by you · Aug 2026</small></div><div class="pr"><span>Blood group card</span><b>B+</b><small>City Blood Bank · 3 Mar 2019</small></div></div>
<div class="sbtns"><button class="btn alt" type="button">Keep O+</button><button class="btn alt" type="button">Use B+</button><button class="btn2" type="button">Decide Later</button></div>
</div>
</sc-if>
<div class="home"></div>
</div>'''
props='{"theme":{"editor":"enum","options":["light","dark"],"default":"light"},"state":{"editor":"enum","options":["review","subtype","maybe","unreadable","pending","link","bloodgroup"],"default":"review"},"$preview":{"width":402,"height":874}}'
logic='''    const t = this.props.theme ?? 'light';
    const s = this.props.state ?? 'review';
    const unr = s === 'unreadable', bg = s === 'bloodgroup', may = s === 'maybe';
    return {
      rootCls: 'ot' + (t === 'dark' ? ' dark' : ''),
      isRev: !unr, isUnr: unr, isMay: may,
      isSub: s === 'subtype', isPending: s === 'pending', isLink: s === 'link', isBlood: bg,
      saveCls: unr ? 'btn off' : 'btn', saveDis: unr ? 'true' : 'false',
      progTxt: '3 of 4 details checked',
      title: bg ? 'Blood Group Card' : may ? 'Treatment Advice' : 'Medical Certificate',
      sub: bg ? 'ID or blood group card' : may ? 'Other' : 'Medical certificate',
      date: bg ? '3 Mar 2019' : '20 Nov 2026',
      issuer: bg ? 'City Blood Bank' : 'Dr. Meera Iyer, Iyer Clinic',
      refLbl: bg ? 'Card no.' : 'Certificate no.',
      isCert: !bg && !may && !unr, isBg: bg
    };'''
open(sys.argv[1],'w').write(page('S-RX-03 v1.8 Other document review','ot',extra,body,props,logic))
