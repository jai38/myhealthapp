import sys,re; sys.path.insert(0, sys.argv[2])
from common import *
src=open(sys.argv[2]+'/r03h.py').read()
extra=re.search(r"extra='''(.*?)'''",src,re.S).group(1).replace('.hr','.vr')
extra+='''
.vr .dz{display:flex;align-items:flex-start;gap:10px;width:100%;padding:10px 12px 10px 14px;min-height:56px;border:0;background:none;font-family:inherit;color:var(--t1);text-align:left}
.vr .dz+.dz{border-top:1px solid var(--hair)}
.vr .dz .ix small.l2{color:var(--t3)}
.vr .dz .ri{margin-top:6px}
.vr .fl{display:inline-flex;align-items:center;gap:4px;margin-top:5px;font-size:12px;font-weight:700;color:var(--amb);background:var(--ambb);border-radius:999px;padding:2px 8px}
.vr .dz.old{opacity:1}.vr .have{display:inline-block;margin-top:5px;font-size:12px;font-weight:600;color:var(--tk)}
.vr .hint{font-size:12px;line-height:17px;color:var(--t2);margin:0 4px 7px}
.vr .mask{display:flex;align-items:center;gap:8px}.vr .mask a{font-size:13px;font-weight:700;color:var(--act);text-decoration:none}
.vr .ban{margin-top:12px;padding:12px 14px;border-radius:16px;background:var(--tkb);font-size:14px;line-height:20px}.vr .ban b{display:block;color:var(--tk)}
.vr .crop{margin-top:12px;border-radius:12px;background:#FFFFFF;border:1px solid var(--hair);padding:10px 12px;font:italic 500 15px/1.45 Georgia,serif;color:#33445E;position:relative}
.vr.dark .crop{background:#EEF2F7}
.vr .crop small{position:absolute;right:10px;top:6px;font:600 11px 'Plus Jakarta Sans',sans-serif;font-style:normal;color:#5B6B7F}
.vr .flds{border-radius:16px;border:1px solid var(--hair);overflow:hidden;margin-top:10px}
.vr .f{display:flex;align-items:center;gap:10px;padding:8px 12px;min-height:44px}.vr .f+.f{border-top:1px solid var(--hair)}
.vr .f .k{width:96px;flex:none;font-size:13px;color:var(--t2)}.vr .f .v{flex:1;font-size:15px;font-weight:600;font-variant-numeric:tabular-nums}
.vr .f a{font-size:13px;font-weight:600;color:var(--act);text-decoration:none}
.vr .pair{margin-top:14px;border-radius:16px;border:1px solid var(--hair);overflow:hidden}
.vr .pr{padding:11px 14px}.vr .pr+.pr{border-top:1px solid var(--hair)}
.vr .pr span{display:block;font-size:11px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--t2)}
.vr .pr b{display:block;font-size:16px;margin-top:2px}.vr .pr small{font-size:13px;color:var(--t2)}
.vr .rem{display:flex;align-items:center;gap:12px;margin-top:14px;padding:12px 14px;border-radius:16px;background:var(--off)}
.vr .rem div{flex:1}.vr .rem b{display:block;font-size:15px}.vr .rem small{font-size:13px;color:var(--act);font-weight:600}
.vr .tog.offt{background:var(--fbd)}.vr .tog.offt:after{right:auto;left:2px}
.vr .foot{font-size:12px;line-height:17px;color:var(--t2);margin-top:10px}
'''
def ic(p,s=18): return f'<svg width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{p}</svg>'
EYE=ic('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"></path><circle cx="12" cy="12" r="3"></circle>',15)
SYR=ic('<path d="M18 2l4 4M17 7l3-3M19 9L9 19l-4 1 1-4L16 6zM14 8l2 2M11 11l2 2"></path>')
BACK='<button class="back" type="button" aria-label="Back"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"></path></svg></button>'
def dose(name,tag,date,l2,st,flag='',have=False):
    m={'ok':('ok','✓'),'nc':('nc','○'),'at':('at','!')}[st]
    t=f'<span class="tg">{tag}</span>' if tag else ''
    l=f'<small class="l2">{l2}</small>' if l2 else ''
    f=f'<span class="fl">⚠ {flag}</span>' if flag else ''
    h='<span class="have">✓ Already in your record</span>' if have else ''
    return f'<button class="dz" type="button"><span class="mi mb">{SYR}</span><span class="ix"><b>{name}{t}</b><small>{date}</small>{l}{f}{h}</span><span class="ri {m[0]}">{m[1]}</span></button>'
def it(name,sub,st):
    m={'ok':('ok','✓'),'nc':('nc','○'),'at':('at','!')}[st]
    return f'<button class="it" type="button"><span class="ix"><b>{name}</b><small>{sub}</small></span><span class="ri {m[0]}">{m[1]}</span></button>'
HEAD='''<div class="prog"><p>{{progTxt}} · <span>1 needs attention</span></p><div class="pbar"><i></i></div></div>
<p class="disc">This is your vaccination record as written. Ayoreni doesn’t check it against any schedule.</p>'''
DET='''<div class="gh"><span class="gt">Document details</span><button class="mini" type="button">Confirm Details</button></div>
<div class="gc"><div class="kv"><span>Name on document</span><b>{{docName}}</b></div><div class="kv"><span>Issued by</span><b>{{issuer}}</b></div><div class="kv"><span>Certificate ID</span><b class="mask">•••• 4821 <a href="#">Show</a></b></div></div>'''
ADULT=dose('Covishield','Dose 1','14 Apr 2021','Serum Institute · UPHC Indiranagar','ok')+dose('Covishield','Dose 2','14 Jun 2021','Batch 4121Z0[unclear] · UPHC Indiranagar','at',flag='Unclear')+dose('Typhoid conjugate','','12 Aug 2022','Typbar-TCV · City Clinic','ok')+dose('Tdap','Booster','4 Mar 2024','Boostrix · City Clinic','ok')+dose('Hep B','Dose 1','10 Nov 2026','Engerix-B · City Clinic','nc')
REVIEW=HEAD+DET+'<div class="gh"><span class="gt">Doses given<small>Oldest first</small></span></div><div class="gc">'+ADULT+'</div>'
LOWER='''<div class="gh"><span class="gt">Doses given</span></div><div class="gc">'''+dose('Tdap','Booster','4 Mar 2024','Boostrix · City Clinic','ok')+dose('Hep B','Dose 1','10 Nov 2026','Engerix-B · City Clinic','nc')+'''</div>
<div class="gh"><span class="gt">Next dose, as written</span></div><div class="gc">'''+it('“Next dose due 12 Jan 2027”','As written on the card','nc')+'''</div>
<div class="gh"><span class="gt">Reactions noted<small>Written on the card</small></span></div><div class="gc">'''+it('“Fever after dose 2”','Covishield · as written','nc')+'''</div>
<div class="gh"><span class="gt">Notes</span></div><div class="gc"><div class="coll"><span>Notes<small>Remarks, site, vaccinator · optional</small></span>'''+ic('<path d="M6 9l6 6 6-6"></path>',16)+'''</div></div>'''
CHILD=HEAD+DET+'''<div class="gh"><span class="gt">Doses given<small>Oldest first</small></span></div>
<p class="hint">Only rows filled in on the card are shown. Empty rows aren’t doses.</p>
<div class="gc">'''+dose('BCG','','2 Feb 2025','','ok')+dose('Hep B','Birth dose','2 Feb 2025','','ok')+dose('OPV','0','2 Feb 2025','','ok')+dose('Pentavalent','1','16 Mar 2025','Batch [unclear]','at',flag='Unclear')+dose('OPV','1','Ticked on the card','','at',flag='Date not written')+'''</div>'''
UPD='''<div class="ban"><b>Updated copy of your card</b>5 doses are already in your record. Only the new one needs checking.</div>
<div class="gh"><span class="gt">Doses given<small>Oldest first</small></span></div><div class="gc">'''+dose('Covishield','Dose 1','14 Apr 2021','','ok',have=True)+dose('Covishield','Dose 2','14 Jun 2021','','ok',have=True)+dose('Typhoid conjugate','','12 Aug 2022','','ok',have=True)+dose('Tdap','Booster','4 Mar 2024','','ok',have=True)+dose('Hep B','Dose 1','10 Nov 2026','','ok',have=True)+dose('Influenza','2026–27','18 Nov 2026','Vaxigrip · City Clinic','nc')+'''</div>'''
body='''<div class="{{rootCls}}">
'''+MESH+'''
'''+SBAR.format(t='11:20')+'''
<div class="top">'''+BACK+'''<span class="ttl">Check your vaccination record</span><button class="orig" type="button">'''+EYE+''' Original</button></div>
<div class="scroll">
<sc-if value="{{isAdult}}" hint-placeholder-val="{{ true }}">'''+REVIEW+'''</sc-if>
<sc-if value="{{isLower}}" hint-placeholder-val="{{ false }}">'''+LOWER+'''</sc-if>
<sc-if value="{{isCard}}" hint-placeholder-val="{{ false }}">'''+CHILD+'''</sc-if>
<sc-if value="{{isUpd}}" hint-placeholder-val="{{ false }}">'''+UPD+'''</sc-if>
</div>
<div class="cta"><button class="btn" type="button">Save Record</button></div>
<sc-if value="{{isItem}}" hint-placeholder-val="{{ false }}">
<div class="scrim"></div>
<div class="sheet" role="dialog" aria-label="Check this dose"><div class="grab"></div>
<p class="sht">Check this dose</p><p class="shs">Compare with the line from your card.</p>
<div class="crop"><small>Card · row 2</small>Covishield · 2nd dose · 14/06/2021 · Batch 4121Z0 (smudged)</div>
<div class="flds"><div class="f"><span class="k">Vaccine</span><span class="v">Covishield</span><a href="#">Edit</a></div><div class="f"><span class="k">Dose</span><span class="v">2nd dose</span><a href="#">Edit</a></div><div class="f"><span class="k">Date given</span><span class="v">14 Jun 2021</span><a href="#">Edit</a></div><div class="f"><span class="k">Batch</span><span class="v" style="color: var(--amb)">4121Z0[unclear]</span><a href="#">Edit</a></div><div class="f"><span class="k">Given at</span><span class="v">UPHC Indiranagar</span><a href="#">Edit</a></div></div>
<div class="sbtns"><button class="btn" type="button">Confirm</button><button class="btn2" type="button">Unable to Verify</button></div>
</div>
</sc-if>
<sc-if value="{{isPending}}" hint-placeholder-val="{{ false }}">
<div class="scrim"></div>
<div class="sheet" role="dialog" aria-label="Some doses aren’t checked yet"><div class="grab"></div>
<p class="sht">Some doses aren’t checked yet</p><p class="shs">4 of 6 doses checked · 1 date not written. You can save now and finish later.</p>
<div class="plist"><div class="pl"><span class="ri ok">✓</span><span>Details and 4 doses</span><small>Confirmed</small></div><div class="pl"><span class="ri at">!</span><span>OPV 1 · date</span><small>Date not written</small></div><div class="pl"><span class="ri nc">○</span><span>Pentavalent 1</span><small>Not checked</small></div></div>
<div class="sbtns"><button class="btn" type="button">Save &amp; Verify Later</button><button class="btn2" type="button">Keep Checking</button></div>
</div>
</sc-if>
<sc-if value="{{isLink}}" hint-placeholder-val="{{ false }}">
<div class="scrim"></div>
<div class="sheet" role="dialog" aria-label="Link to a prescribed vaccine"><div class="grab"></div>
<p class="sht">Is this the vaccine Dr. Rao prescribed on 2 Nov?</p><p class="shs">If you link them, the prescription shows it as given. Nothing else changes.</p>
<div class="pair"><div class="pr"><span>Prescribed · not given yet</span><b>Hep B vaccine</b><small>Dr. Rao · 2 Nov 2026</small></div><div class="pr"><span>On this card</span><b>Hep B · Dose 1</b><small>10 Nov 2026 · City Clinic</small></div></div>
<div class="sbtns"><button class="btn" type="button">Link</button><button class="btn alt" type="button">Not the Same</button><button class="btn2" type="button">Not Now</button></div>
</div>
</sc-if>
<sc-if value="{{isNext}}" hint-placeholder-val="{{ false }}">
<div class="scrim"></div>
<div class="sheet" role="dialog" aria-label="Next dose reminder"><div class="grab"></div>
<p class="sht">Add a reminder for the next dose?</p><p class="shs">The card says the next dose is due 12 Jan 2027.</p>
<div class="rem"><div><b>Remind me on 12 Jan 2027</b><small>9:00 AM · Change</small></div><span class="tog offt" role="switch" aria-checked="false" aria-label="Remind me"></span></div>
<p class="foot">A reminder doesn’t record the dose. You’ll add it when you have the record.</p>
<div class="sbtns"><button class="btn off" type="button" aria-disabled="true">Add Reminder</button><button class="btn2" type="button">Not Now</button></div>
</div>
</sc-if>
<div class="home"></div>
</div>'''
props='{"theme":{"editor":"enum","options":["light","dark"],"default":"light"},"state":{"editor":"enum","options":["review","lower","card","item","pending","link","nextdue","updated"],"default":"review"},"$preview":{"width":402,"height":874}}'
logic='''    const t = this.props.theme ?? 'light';
    const s = this.props.state ?? 'review';
    const child = s === 'card' || s === 'pending';
    return {
      rootCls: 'vr' + (t === 'dark' ? ' dark' : ''),
      isAdult: ['review', 'item', 'link', 'nextdue'].includes(s),
      isLower: s === 'lower', isCard: child, isUpd: s === 'updated',
      isItem: s === 'item', isPending: s === 'pending', isLink: s === 'link', isNext: s === 'nextdue',
      progTxt: child ? '4 of 6 doses checked' : '3 of 5 doses checked',
      docName: child ? 'Aarav Sharma · born 2 Feb 2025' : 'Ananya Sharma',
      issuer: child ? 'MCP card · PHC Whitefield' : 'City Clinic, Bengaluru'
    };'''
open(sys.argv[1],'w').write(page('S-RX-03 v1.5 Vaccination review','vr',extra,body,props,logic))
