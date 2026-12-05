import sys,re; sys.path.insert(0, sys.argv[2])
from common import *
src=open(sys.argv[2]+'/r03h.py').read()
extra=re.search(r"extra='''(.*?)'''",src,re.S).group(1).replace('.hr','.rd')
extra+='''
.rd .top .ttl{display:flex;align-items:center;gap:8px;font-size:17px}
.rd .top .ttl .tile{width:30px;height:30px;border-radius:9px;background:var(--btint);color:var(--act);display:flex;align-items:center;justify-content:center}
.rd .more{width:44px;height:44px;border-radius:50%;border:1px solid var(--bd);background:var(--card);box-shadow:var(--sh);color:var(--t1);display:flex;align-items:center;justify-content:center}
.rd .strip{display:flex;gap:8px;margin-top:2px}
.rd .pg{width:64px;height:84px;border-radius:10px;background:#FFFFFF;border:1px solid var(--hair);box-shadow:0 4px 12px rgba(20,60,120,.10);padding:9px 8px;display:flex;flex-direction:column;gap:5px;flex:none}
.rd.dark .pg{background:#EEF2F7}
.rd .pg i{display:block;height:4px;border-radius:2px;background:#CBD5E1}.rd .pg i.s{width:60%}.rd .pg i.h{height:6px;width:70%;background:#94A3B8}
.rd .pg.more2{align-items:center;justify-content:center;font-size:14px;font-weight:700;color:#5B6B7F;background:var(--off)}
.rd .stc{margin-top:12px;border-radius:20px;background:var(--card);border:1px solid var(--bd);box-shadow:var(--sh);padding:14px}
.rd .st{display:inline-flex;align-items:center;gap:4px;font-size:13px;font-weight:700;border-radius:999px;padding:3px 10px}
.rd .st.v{background:var(--tkb);color:var(--tk)}.rd .st.p{background:var(--ambb);color:var(--amb)}
.rd .stc p{font-size:14px;color:var(--t2);margin-top:6px}
.rd .stc .row2{display:flex;gap:8px;margin-top:12px}
.rd .stc .row2 .btn{position:static;flex:1;height:46px;font-size:15px}
.rd .stc .row2 .btn2{flex:none;height:46px;padding:0 14px;font-size:14px;border-radius:999px;background:var(--btint);width:auto}
.rd .rem{display:flex;align-items:center;gap:8px;margin-top:10px;font-size:13px;font-weight:600;color:var(--t1)}.rd .rem a{color:var(--act);text-decoration:none;font-weight:700}
.rd .trk{font-size:12px;font-weight:700;color:var(--t2);white-space:nowrap}
.rd .trk.on{color:var(--tk)}
.rd .bnr{display:flex;gap:10px;padding:12px 14px;background:var(--ambb);font-size:13px;line-height:18px}
.rd .bnr b{display:block;color:var(--amb);font-size:14px}
.rd .bnr button{margin-top:8px;height:32px;padding:0 12px;border-radius:999px;border:0;background:var(--card);color:var(--act);font-family:inherit;font-size:13px;font-weight:700}
.rd .lk{display:flex;align-items:center;gap:8px;font-size:15px;font-weight:600;padding:12px 14px}.rd .lk+.lk{border-top:1px solid var(--hair)}.rd .lk span{flex:1}.rd .lk small{display:block;font-size:12px;font-weight:500;color:var(--t2)}
.rd .crop{margin-top:12px;border-radius:12px;background:#FFFFFF;border:1px solid var(--hair);padding:10px 12px;font:italic 500 15px/1.45 Georgia,serif;color:#33445E;position:relative}
.rd.dark .crop{background:#EEF2F7}
.rd .crop small{position:absolute;right:10px;top:6px;font:600 11px 'Plus Jakarta Sans',sans-serif;font-style:normal;color:#5B6B7F}
.rd .opts{margin-top:12px;border-radius:16px;border:1px solid var(--hair);overflow:hidden}
.rd .opts div{padding:13px 14px;font-size:16px;display:flex;justify-content:space-between}.rd .opts div+div{border-top:1px solid var(--hair)}
.rd .opts div.on{color:var(--act);font-weight:700}
.rd .tm{display:flex;justify-content:space-between;margin-top:10px;padding:12px 14px;border-radius:14px;background:var(--off);font-size:15px}.rd .tm a{color:var(--act);font-weight:700;text-decoration:none}
.rd .btn.red{background:#D0101F;box-shadow:none}
.rd.dark .btn.red{background:#FF6B76;color:#07111F}
.rd .dl2{margin-top:12px;border-radius:16px;background:var(--off);padding:4px 0}
.rd .dl2 p{display:flex;gap:10px;padding:8px 14px;font-size:14px;line-height:20px}
.rd .rn{display:flex;gap:12px;margin-top:12px;padding:13px 14px;border-radius:18px;background:var(--btint);font-size:14px;line-height:20px}
.rd .rn .mi{background:var(--card);color:var(--act);flex:none}
.rd .vo{margin-top:12px;width:100%;height:50px;border-radius:999px;border:0;background:var(--btint);color:var(--act);font-family:inherit;font-size:16px;font-weight:700}
'''
def ic(p,s=18): return f'<svg width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{p}</svg>'
RXI=ic('<path d="M6 3h9l4 4v14H6z"></path><path d="M9 11h2.5a1.5 1.5 0 010 3H9v-5M11 14l3 3"></path>',17)
LOCK=lambda s=18: ic('<rect x="5" y="11" width="14" height="10" rx="2.5"></rect><path d="M8 11V8a4 4 0 018 0v3"></path>',s)
DOTS='<svg width="18" height="4" viewBox="0 0 18 4" fill="currentColor" aria-hidden="true"><circle cx="2" cy="2" r="1.8"></circle><circle cx="9" cy="2" r="1.8"></circle><circle cx="16" cy="2" r="1.8"></circle></svg>'
PILL=ic('<rect x="3" y="9" width="18" height="7" rx="3.5" transform="rotate(-45 12 12.5)"></rect><path d="M9.5 10l4.5 4.5"></path>')
CHEV=ic('<path d="M9 6l6 6-6 6"></path>',16)
BACK='<button class="back" type="button" aria-label="Back"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"></path></svg></button>'
def page_(): return '<div class="pg"><i class="h"></i><i></i><i class="s"></i><i></i><i></i><i class="s"></i></div>'
STRIP='<div class="strip">'+page_()+page_()+'</div>'
def it(name,sub,st):
    m={'ok':('ok','✓'),'nc':('nc','○'),'at':('at','!')}[st]
    return f'<button class="it" type="button"><span class="mi mb">{PILL}</span><span class="ix"><b>{name}</b><small>{sub}</small></span><span class="ri {m[0]}">{m[1]}</span></button>'
def med(name,trk,on=False): return f'<button class="it" type="button"><span class="ix"><b>{name}</b></span><span class="trk{" on" if on else ""}">{trk}</span>{CHEV}</button>'
STATUS='''<div class="stc">
<sc-if value="{{isPartial}}" hint-placeholder-val="{{ true }}"><span class="st p">◐ Partially Verified</span><p>{{progTxt}}</p>
<div class="row2"><button class="btn" type="button">Continue Verification</button><button class="btn2" type="button">Remind Me</button></div>
<sc-if value="{{hasRem}}" hint-placeholder-val="{{ false }}"><p class="rem">Reminder · Thu 27 Nov, 9:00 AM <a href="#">Change</a> <a href="#">Remove</a></p></sc-if></sc-if>
<sc-if value="{{isVer}}" hint-placeholder-val="{{ false }}"><span class="st v">✓ Verified</span><p>All details checked · 24 Nov 2026</p></sc-if>
</div>'''
CHECKED='''<div class="gh"><span class="gt">What you checked<small>Prescription · Dr. Rao · 22 Nov 2026</small></span></div>
<div class="gc">'''+'<sc-if value="{{notAffected}}" hint-placeholder-val="{{ true }}">'+it('Amlodipine 5 mg','Tablet · 1 in the morning','ok')+'</sc-if><sc-if value="{{isAffected}}" hint-placeholder-val="{{ false }}">'+it('Amlodipine 5 mg','Tablet · 1 twice a day · changed 24 Nov','nc')+'</sc-if>'+it('Metformin 500 mg','Tablet · 1 twice a day','ok')+it('Telmisartan 40 mg','Tablet · 1 in the morning','ok')+'''<sc-if value="{{isPartial}}" hint-placeholder-val="{{ true }}">'''+it('Atorvastatin [unclear] mg','Strength not readable','nc')+'''</sc-if><sc-if value="{{isVer}}" hint-placeholder-val="{{ false }}">'''+it('Atorvastatin 10 mg','Tablet · 1 at night','ok')+'''</sc-if></div>'''
MEDS='''<div class="gh"><span class="gt">Medicines from this record</span></div>
<div class="gc"><sc-if value="{{isAffected}}" hint-placeholder-val="{{ false }}"><div class="bnr"><span>⚠</span><div><b>Amlodipine dose changed on this record.</b>Your tracked medicine hasn’t changed. Review it to decide.<br><button type="button">Review Medicine</button></div></div></sc-if>'''+med('Amlodipine 5 mg','Tracking · reminders on',True)+med('Metformin 500 mg','Tracking · reminders on',True)+med('Telmisartan 40 mg','Record only')+'''<sc-if value="{{isPartial}}" hint-placeholder-val="{{ true }}">'''+med('Atorvastatin','Not ready to track')+'''</sc-if></div>'''
LINKS='''<div class="gh"><span class="gt">Linked records</span></div>
<div class="gc"><div class="lk"><span>Bill · Wellness Pharmacy<small>22 Nov 2026 · ₹1,284</small></span>'''+CHEV+'''</div><div class="lk"><span>Condition · Hypertension<small>Your condition</small></span>'''+CHEV+'''</div></div>
<div class="gh"><span class="gt">Copies and history</span></div>
<div class="gc"><div class="lk"><span>History<small>{{histTxt}}</small></span>'''+CHEV+'''</div><div class="lk"><span>About this record<small>Added to Ayoreni 22 Nov 2026 · 2 pages</small></span>'''+CHEV+'''</div></div>'''
NORMAL='''<div class="top">'''+BACK+'''<span class="ttl"><span class="tile">'''+RXI+'''</span>Prescription · Dr. Rao</span><button class="more" type="button" aria-label="More">'''+DOTS+'''</button></div>
<div class="scroll">'''+STRIP+STATUS+CHECKED+MEDS+LINKS+'''</div>'''
RESTR='''<div class="top">'''+BACK+'''<span class="ttl"><span class="tile">'''+LOCK(17)+'''</span>Restricted record</span><button class="more" type="button" aria-label="More">'''+DOTS+'''</button></div>
<div class="scroll">
<div class="rn"><span class="mi">'''+LOCK(18)+'''</span><div>Kept restricted. Ayoreni doesn’t read or explain the results. They stay only in your original report.</div></div>
<div class="stc"><span class="st v">✓ Verified</span><p>Details checked · 12 Oct 2026</p></div>
<div class="gh"><span class="gt">Report details</span></div>
<div class="gc"><div class="kv"><span>Name on document</span><b>Ananya Sharma</b></div><div class="kv"><span>Report date</span><b>12 Oct 2026</b></div><div class="kv"><span>Laboratory</span><b>Genome Diagnostics</b></div><div class="kv"><span>Test name</span><b>Pharmacogenomic Panel</b></div></div>
<button class="vo" type="button">View Original</button>
<div class="gh"><span class="gt">History</span></div>
<div class="gc"><div class="lk"><span>Saved and checked<small>12 Oct 2026</small></span>'''+CHEV+'''</div></div>
</div>'''
SHEETS='''<sc-if value="{{isEdit}}" hint-placeholder-val="{{ false }}"><div class="scrim"></div>
<div class="sheet" role="dialog" aria-label="Change this detail?"><div class="grab"></div>
<p class="sht">Change this detail?</p><p class="shs">It will be marked as not checked until you confirm it again. Your tracked medicine won’t change.</p>
<div class="crop"><small>Page 1 · line 2</small>Tab Amlodipine 5 mg  1-0-0</div>
<div class="sbtns"><button class="btn" type="button">Change</button><button class="btn2" type="button">Cancel</button></div></div></sc-if>
<sc-if value="{{isRemind}}" hint-placeholder-val="{{ false }}"><div class="scrim"></div>
<div class="sheet" role="dialog" aria-label="Reminder"><div class="grab"></div>
<p class="sht">Remind you to finish checking?</p><p class="shs">One reminder only. The notification won’t show what the record is.</p>
<div class="opts"><div>Tomorrow</div><div class="on">In 3 days<span>✓</span></div><div>In 1 week</div><div>Choose a date</div></div>
<div class="tm"><span>9:00 AM</span><a href="#">Change</a></div>
<div class="sbtns"><button class="btn" type="button">Set Reminder</button><button class="btn2" type="button">Don’t Remind Me</button></div></div></sc-if>
<sc-if value="{{isType}}" hint-placeholder-val="{{ false }}"><div class="scrim"></div>
<div class="sheet" role="dialog" aria-label="Change type"><div class="grab"></div>
<p class="sht">Check it as a Laboratory Report?</p><p class="shs">Ayoreni will read it again as a lab report. You’ll check its details again. Medicines you already track won’t change.</p>
<div class="sbtns"><button class="btn" type="button">Change Type</button><button class="btn2" type="button">Cancel</button></div></div></sc-if>
<sc-if value="{{isDel}}" hint-placeholder-val="{{ false }}"><div class="scrim"></div>
<div class="sheet" role="dialog" aria-label="Delete this prescription?"><div class="grab"></div>
<p class="sht">Delete this prescription?</p><p class="shs">The original and everything you checked will be removed from Ayoreni.</p>
<div class="dl2"><p>'''+PILL+'''<span>Medicines you track from it <b>keep running</b>. You can stop them in Medications.</span></p><p>'''+ic('<path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"></path>')+'''<span>2 linked records stay. Only the link is removed.</span></p></div>
<div class="sbtns"><button class="btn red" type="button">Delete</button><button class="btn2" type="button">Cancel</button></div></div></sc-if>'''
body='''<div class="{{rootCls}}">
'''+MESH+'''
'''+SBAR.format(t='11:20')+'''
<sc-if value="{{notRestr}}" hint-placeholder-val="{{ true }}">'''+NORMAL+'''</sc-if>
<sc-if value="{{isRestr}}" hint-placeholder-val="{{ false }}">'''+RESTR+'''</sc-if>
'''+SHEETS+'''
<div class="home"></div>
</div>'''
props='{"theme":{"editor":"enum","options":["light","dark"],"default":"light"},"state":{"editor":"enum","options":["partial","verified","edit","affected","reminder","changetype","delete","restricted"],"default":"partial"},"$preview":{"width":402,"height":874}}'
logic='''    const t = this.props.theme ?? 'light';
    const s = this.props.state ?? 'partial';
    const ver = s === 'verified', aff = s === 'affected';
    return {
      rootCls: 'rd' + (t === 'dark' ? ' dark' : ''),
      notRestr: s !== 'restricted', isRestr: s === 'restricted',
      isVer: ver, isPartial: !ver,
      progTxt: aff ? '3 of 4 checked · Amlodipine needs checking again' : '3 of 4 checked · 1 strength not readable',
      hasRem: s === 'partial',
      isAffected: aff, notAffected: !aff,
      histTxt: aff ? 'Dose for Amlodipine changed 24 Nov — needs checking again' : 'Saved 22 Nov · 3 items checked 22 Nov',
      isEdit: s === 'edit', isRemind: s === 'reminder', isType: s === 'changetype', isDel: s === 'delete'
    };'''
open(sys.argv[1],'w').write(page('R-DOC-02 Record detail','rd',extra,body,props,logic))
