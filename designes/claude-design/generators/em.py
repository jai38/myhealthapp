# EM-01 Emergency card (v1.2) + PR-03 v1.2 Implants — run: python3 -I em.py <out.dc.html> <generators dir>
import sys
src=open(sys.argv[2]+'/pv.py').read()
g={'__name__':'x','sys':sys}; exec(src[:src.index("T='Privacy")],g)
for k in ['ic','MESH','SBAR','page','NAVP','BACKB','I','grp','BIG','pr','sw','swrow','note','sheet','TOAST','hscr','profile','CHEVR']: globals()[k]=g[k]
extra=g['extra'].replace('.pv','.em')+'''
.em .ecard{position:absolute;left:0;right:0;top:0;padding-top:54px;bottom:0;background:#FFFFFF;color:#0F172A;z-index:8;overflow:hidden}
.em .ecard .ehome{position:absolute;bottom:8px;left:134px;width:134px;height:5px;border-radius:3px;background:#0F172A}
.em .ecard b,.em .ecard h2,.em .ecard h3,.em .ecard p,.em .ecard span{color:inherit}
.em .ecard .ckl{color:#0F172A}
.em .ecard .esb .sbar{color:#0F172A}
.em .ecard .eh{display:flex;justify-content:space-between;align-items:center;padding:6px 20px 0}
.em .ecard .eh span{display:flex;align-items:center;gap:8px;font-size:15px;font-weight:800;letter-spacing:.06em;color:#C0141F}
.em .ecard .ex{width:44px;height:44px;border-radius:50%;background:#EEF2F7;display:flex;align-items:center;justify-content:center;font-size:20px;color:#0F172A}
.em .ecard .ebody{padding:8px 20px 0}
.em .ecard h2{font-size:30px;line-height:36px;font-weight:800;letter-spacing:-.02em;margin-top:8px}
.em .ecard .id{font-size:17px;color:#334155;margin-top:2px}
.em .ecard .bg{display:inline-flex;align-items:center;gap:8px;margin-top:10px;padding:8px 14px;border-radius:14px;background:#FDECEE;color:#A30F1A;font-size:19px;font-weight:800}
.em .ecard .es{margin-top:16px;border-top:2px solid #E2E8F0;padding-top:12px}
.em .ecard .es h3{font-size:14px;font-weight:800;letter-spacing:.06em;color:#0F172A}
.em .ecard .es p.s{font-size:13px;color:#5B6B7F;margin-top:1px}
.em .ecard .ei{display:block;margin-top:8px;font-size:18px;line-height:24px;color:#0F172A}
.em .ecard .ei b{font-weight:800;color:#0F172A}.em .ecard .ei small{display:block;font-size:15px;color:#475569;margin-top:1px}
.em .ecard .sev{display:inline-block;margin-left:6px;padding:1px 8px;border-radius:999px;background:#FDECEE;color:#A30F1A;font-size:13px;font-weight:800;vertical-align:2px}
.em .ecard .nc{display:inline-block;margin-left:6px;padding:1px 8px;border-radius:999px;background:#EEF2F7;color:#475569;font-size:13px;font-weight:700;vertical-align:2px}
.em .ecard .call{display:flex;align-items:center;justify-content:space-between;margin-top:8px;padding:12px 14px;border-radius:16px;background:#F1F5F9}
.em .ecard .call b{font-size:18px}.em .ecard .call small{display:block;font-size:14px;color:#475569}
.em .ecard .call span{height:48px;padding:0 22px;border-radius:999px;background:#0F9D58;color:#fff;font-size:17px;font-weight:800;display:flex;align-items:center;gap:6px}
.em .ecard .ft{font-size:13px;color:#5B6B7F;margin-top:14px;padding-top:10px;border-top:1px solid #E2E8F0}
.em .ecard .ebtn{position:absolute;left:20px;right:20px;bottom:30px;display:flex;flex-direction:column;gap:8px}
.em .ecard .ebtn button{height:50px;border-radius:999px;border:0;font-family:inherit;font-size:16px;font-weight:700;background:#E8F0FD;color:#0062DB}
.em .ecard .ebtn button.p{background:linear-gradient(180deg,#006AE6,#0058E8);color:#fff}
.em .ecard .ebtn .row{display:flex;gap:8px}.em .ecard .ebtn .row button{flex:1}
.em .ecard .ebtn p{text-align:center;font-size:12px;color:#5B6B7F}
.em .ecard .rv{margin-top:10px;padding:10px 14px;border-radius:14px;background:#FFF4E0;color:#7A4A00;font-size:14px;line-height:20px}
.em .ecard .rv b{display:block;color:#0F172A;font-size:15px}.em .ecard .rv .a{display:flex;gap:8px;margin-top:8px}.em .ecard .rv .a span{height:34px;line-height:34px;padding:0 14px;border-radius:999px;background:#fff;color:#0062DB;font-weight:700;font-size:14px}
.em .ecard .ckl{margin-top:12px;border-radius:16px;background:#F1F5F9;padding:12px 14px}
.em .ecard .ckl b{display:block;font-size:16px}.em .ecard .ckl .r{display:flex;justify-content:space-between;align-items:center;padding:9px 0;border-top:1px solid #E2E8F0;font-size:16px}
.em .ecard .ckl .r:first-of-type{border-top:0}.em .ecard .ckl .ok{color:#0F9D58;font-weight:800}.em .ecard .ck .ad{color:#0062DB;font-weight:700}
.em .emb{display:inline-flex;align-items:center;gap:5px;height:36px;padding:0 13px;border-radius:999px;background:#FDECEE;color:#C0141F;font-family:inherit;font-size:14px;font-weight:800;border:0;flex:none}
.em.dark .emb{background:rgba(255,107,118,.16);color:#FF8A93}
.em .mid{display:flex;align-items:center;gap:10px;padding:12px 14px}.em .mid+.mid{border-top:1px solid var(--hair)}
.em .mid .tx{flex:1;min-width:0}.em .mid b{display:block;font-size:15px}.em .mid small{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;font-size:13px;line-height:18px;color:var(--t2);margin-top:2px;overflow:hidden}
.em .cp{height:34px;padding:0 14px;border-radius:999px;background:var(--btint);color:var(--act);font-size:14px;font-weight:700;display:flex;align-items:center;flex:none}
.em .mstp{font-size:14px;line-height:21px;color:var(--t1);margin:0 4px 12px}.em .mstp b{font-weight:700}
.em .ops{display:flex;flex-direction:column;gap:8px;margin-top:6px}
.em .ops div{display:flex;gap:12px;align-items:center;padding:14px;border-radius:16px;border:1px solid var(--fbd);background:var(--field)}
.em .ops div.on{border-color:var(--act);box-shadow:0 0 0 3px rgba(0,113,255,.12)}
.em .ops b{display:block;font-size:16px}.em .ops small{display:block;font-size:13px;color:var(--t2)}
.em .tk{display:flex;gap:10px;align-items:center;font-size:15px;margin-top:10px}
.em .tk i{width:22px;height:22px;border-radius:7px;background:var(--act);color:#fff;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:14px;font-weight:800;flex:none}
.em .shot{position:absolute;left:36px;right:36px;top:110px;bottom:130px;border-radius:18px;background:#fff;color:#0F172A;box-shadow:0 20px 60px rgba(0,0,0,.25);padding:18px;z-index:5;overflow:hidden;font-size:13px}
.em .shot .lg{display:flex;align-items:center;gap:8px;font-weight:800;letter-spacing:.14em;font-size:12px;color:#334155}.em .shot .lg img{width:26px}
.em .shot h4{font-size:22px;font-weight:800;margin-top:10px}.em .shot .k{font-size:11px;font-weight:800;letter-spacing:.06em;color:#5B6B7F;margin-top:10px}
.em .shot .v{font-size:14px;margin-top:2px}.em .shot .f{position:absolute;left:18px;right:18px;bottom:14px;font-size:11px;color:#5B6B7F;border-top:1px solid #E2E8F0;padding-top:8px}
.em .shotl{position:absolute;left:0;right:0;top:66px;text-align:center;font-size:14px;font-weight:700;color:var(--t2);z-index:5}
.em .hr2{display:flex;align-items:center;gap:12px;padding:12px;min-height:66px}.em .hr2+.hr2{border-top:1px solid var(--hair)}
.em .hr2 .tile{width:36px;height:36px;border-radius:11px;background:var(--btint);color:var(--act);display:flex;align-items:center;justify-content:center;flex:none}
.em .hr2 .tx{flex:1;min-width:0}.em .hr2 b{display:block;font-size:16px;font-weight:600}.em .hr2 small{display:block;font-size:13px;color:var(--t2);margin-top:1px}
.em .hr2 .v{font-size:18px;font-weight:700}
.em .ssub{font-size:13px;line-height:18px;color:var(--t2);margin:-2px 4px 6px}
.em .seg3{display:flex;gap:6px;flex-wrap:wrap}.em .seg3 span{padding:9px 13px;border-radius:999px;border:1px solid var(--fbd);background:var(--field);font-size:14px;font-weight:600}
.em .seg3 span.on{background:var(--act);border-color:var(--act);color:#fff}
.em .sgl{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;padding:11px 14px;border-radius:14px;background:var(--infob);font-size:14px;color:var(--t1)}
.em .sgl a{color:var(--act);font-weight:700;text-decoration:none}
'''
I['pill']=ic('<rect x="3" y="9" width="18" height="7" rx="3.5" transform="rotate(-45 12 12.5)"></rect><path d="M9.5 10l5 5"></path>',18)
I['cond']=ic('<rect x="6" y="4" width="12" height="17" rx="2.5"></rect><path d="M9.5 4V3h5v1"></path><path d="M8.5 13h2l1.2-2.5 1.6 5 1.2-2.5h1"></path>',18)
I['person']=ic('<circle cx="12" cy="8" r="4"></circle><path d="M4 21a8 8 0 0116 0"></path>',18)
I['imp']=ic('<rect x="7" y="3" width="10" height="13" rx="3"></rect><path d="M12 16v5M9 21h6M10 8h4"></path>',18)
DROP=ic('<path d="M12 3c4 4.5 6 7.5 6 10.5a6 6 0 01-12 0C6 10.5 8 7.5 12 3z" fill="currentColor"></path>',20)
CROSS=ic('<path d="M12 4v16M4 12h16"></path>',16)
PH=ic('<path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a1 1 0 01-1 1A16 16 0 014 5a1 1 0 011-1z"></path>',18)
IMP=ic('<rect x="7" y="3" width="10" height="13" rx="3"></rect><path d="M12 16v5M9 21h6M10 8h4"></path>',18)
LOGO='<img src="/_blob/e4f41c853a2d63dfe718d8db35175a37" alt="">'
def sec(t,sub,items): return f'<div class="es"><h3>{t}</h3><p class="s">{sub}</p>{items}</div>'
def it(t,s=''): return f'<div class="ei">{t}{"<small>"+s+"</small>" if s else ""}</div>'
HEAD='<div class="eh"><span>'+CROSS+'EMERGENCY CARD</span><span class="ex" aria-label="Close">✕</span></div>'
IDB='<h2>Asha Test</h2><p class="id">Born 12 Mar 1992 (34) · Female</p><span class="bg">'+DROP+'Blood group B+</span>'
ALG=sec('ALLERGIES','Medicines and other things that caused a reaction.',it('<b>Penicillin</b><span class="sev">Severe</span>','Allergy · Doctor confirmed · rash, swelling')+it('<b>Ibuprofen</b>','Side effect · Not confirmed · stomach upset'))
MED=sec('CURRENT MEDICINES','Medicines you take now.',it('<b>Testmed A 500 mg</b>','Twice a day')+it('<b>Testmed E inhaler</b>','As needed'))
CON=sec('CONDITIONS','Conditions you have now.',it('<b>Asthma</b>')+it('<b>Type 2 diabetes</b>')+it('<b>Migraine</b><span class="nc">Not confirmed</span>'))
IMPS=sec('IMPLANTS AND DEVICES','Pacemaker, stent, joint replacement, lens…',it('<b>Pacemaker</b>','Left chest · 2022 · Medtronic Azure'))
CNT=sec('EMERGENCY CONTACT','Who to call.','<div class="call"><div><b>Ravi Test</b><small>Brother · +91 98765 01234</small></div><span>'+PH.replace('stroke="currentColor"','stroke="#fff"')+'Call</span></div>')
FT='<p class="ft">Reviewed by you on 5 Dec 2026 · Information added or confirmed by you in Ayoreni.</p>'
BTN='<div class="ebtn"><button class="p" type="button">Share Card</button><div class="row"><button type="button">Add to Medical ID</button><button type="button">Edit Card</button></div><p>To keep a copy, use Share Card → Save Image.</p></div>'
ESBAR='<div class="esb">'+SBAR.format(t='11:20')+'</div>'
def card(body,btn=True,top=0): return f'<div class="ecard">{ESBAR}{HEAD}<div class="ebody" style="margin-top: -{top}px">{body}</div>{BTN if btn else ""}<div class="ehome"></div></div>'
CARD_TOP=card(IDB+ALG+MED)
CARD_BOT=card(CON+IMPS+CNT+FT,btn=False)
REVIEW=card('<div class="rv"><b>Review your card</b>Your medicines changed since you last reviewed it.<div class="a"><span>It’s Correct</span><span>Edit Card</span></div></div>'+IDB+ALG)
FIRST=card('<h2>Asha Test</h2><p class="id">Born 12 Mar 1992 (34) · Female</p><div class="ckl"><b>Add your health details so they’re ready in an emergency.</b><div class="r"><span>Blood group</span><span class="ad">Add</span></div><div class="r"><span>Allergies</span><span class="ad">Add</span></div><div class="r"><span>Current medicines</span><span class="ok">✓</span></div><div class="r"><span>Emergency contact</span><span class="ad">Add</span></div></div>'+sec('CURRENT MEDICINES','Medicines you take now.',it('<b>Testmed A 500 mg</b>','Twice a day')))
# profile header with Emergency button
PROF=profile().replace('<button class="edit" type="button">Edit</button>','<button class="edit" type="button">Edit</button>',1)
def hdr_prof():
    return '<div class="hdr" style="justify-content: space-between"><h1 class="ttl">Profile</h1><button class="emb" type="button">'+CROSS+'Emergency</button></div>'
def raw(k,html,first=False): return f'<sc-if value="{{{{is_{k}}}}}" hint-placeholder-val="{{{{ {"true" if first else "false"} }}}}">{html}</sc-if>'
PROFILE=raw('profile',hdr_prof()+f'<div class="lst" style="top: 116px; bottom: 0">{PROF}</div>'+NAVP,True)
def tog(t,s,on=True,dis=False): return swrow('ok' if not dis else 'lock',t,s,on=on,dis=dis)
EDIT=('<p class="ssub" style="margin: 0 4px 10px">Your card uses your health details. Change them where they live; choose here what shows.</p>'
 +grp('ABOUT YOU',[swrow('person','Gender','Female',on=True)])
 +grp('ALLERGIES',[pr('alrg','Allergies always show','For your safety',chev=False)])
 +grp('MEDICINES',[swrow('pill','Testmed A 500 mg','Twice a day',on=True),swrow('pill','Testmed E inhaler','As needed',on=True),swrow('pill','Testmed H 10 mg','Once a day',on=False)])
 +grp('CONDITIONS',[swrow('cond','Asthma','Current',on=True),swrow('cond','Migraine','Not confirmed',on=True),pr('lock','Anxiety','Private — not on card',chev=False,cls='ghost')])
 +'<div class="gc" style="margin-top: 10px">'+swrow('cond','Also show conditions marked Not sure','Off',on=False)+'</div>'
 +grp('IMPLANTS',[swrow('imp','Pacemaker','Left chest · 2022',on=True),pr('doc','Change in Health Details',cls='lnk',chev=True)])
 +'<div style="height: 130px"></div>')
MIDP=('<p class="mstp">Open the <b>Health</b> app → tap your picture → <b>Medical ID</b> → <b>Edit</b>. Turn on <b>Show When Locked</b>. Then copy each part below into the same box.</p>'
 +'<div class="gc">'+''.join(f'<div class="mid"><span class="tx"><b>{a}</b><small>{b}</small></span><span class="cp">Copy</span></div>' for a,b in [('Medical Conditions','Asthma; Type 2 diabetes; Migraine (not confirmed)'),('Allergies & Reactions','Penicillin – allergy, severe; Ibuprofen – side effect'),('Medications','Testmed A 500 mg twice a day; Testmed E inhaler as needed'),('Blood Type','B+'),('Medical Notes','Pacemaker, left chest, 2022, Medtronic Azure')])+'</div>'
 +'<p class="hint" style="margin-top: 10px">Medical ID can be seen by anyone who picks up your phone, even when it’s locked. Only add what you’re comfortable with.</p><div style="height: 130px"></div>')
MIDA=('<p class="mstp">Open <b>Settings</b> → <b>Safety &amp; emergency</b> → <b>Medical information</b>. Steps differ by phone. See the help for your phone. Then copy each part below into the same box.</p>'
 +'<div class="gc">'+''.join(f'<div class="mid"><span class="tx"><b>{a}</b><small>{b}</small></span><span class="cp">Copy</span></div>' for a,b in [('Medical conditions','Asthma; Type 2 diabetes; Migraine (not confirmed)'),('Allergies and reactions','Penicillin – allergy, severe; Ibuprofen – side effect, not confirmed'),('Medications','Testmed A 500 mg twice a day; Testmed E inhaler as needed'),('Blood type','B+'),('Medical notes','Pacemaker, left chest, 2022, Medtronic Azure')])+'</div>'
 +'<p class="hint" style="margin-top: 10px">Medical information can be seen by anyone who picks up your phone, even when it’s locked. Only add what you’re comfortable with.</p><div style="height: 130px"></div>')
SHAREHOW=sheet('Share your card','<p class="shs" style="margin-top: 0">Choose how to send it.</p><div class="ops"><div class="on"><span class="tx"><b>As an image</b><small>Best for WhatsApp and messages · recommended</small></span></div><div><span class="tx"><b>As a PDF</b><small>For email and printing (wallet size or A4)</small></span></div></div>','Continue','Cancel')
SHARECONF=sheet('Share your health details?','<p class="shs" style="margin-top: 0">Anyone you send it to can keep and forward it. It includes your emergency contact’s number.</p><div class="tk"><i>✓</i>Include emergency contact</div><div class="tk"><i>✓</i>Include date of birth</div>','Share','Cancel')
SHOT=('<p class="shotl">The image you share</p><div class="shot"><div class="lg">'+LOGO+'AYORENI · EMERGENCY CARD</div><h4>Asha Test</h4><div class="v">Born 12 Mar 1992 (34) · Female · Blood group B+</div>'
 +'<div class="k">ALLERGIES</div><div class="v"><b>Penicillin</b> · Allergy · Doctor confirmed · Severe<br>Ibuprofen · Side effect · Not confirmed</div>'
 +'<div class="k">CURRENT MEDICINES</div><div class="v">Testmed A 500 mg · Twice a day<br>Testmed E inhaler · As needed</div>'
 +'<div class="k">CONDITIONS</div><div class="v">Asthma · Type 2 diabetes · Migraine (not confirmed)</div>'
 +'<div class="k">IMPLANTS</div><div class="v">Pacemaker · Left chest · 2022 · Medtronic Azure</div>'
 +'<div class="k">EMERGENCY CONTACT</div><div class="v">Ravi Test · Brother · +91 98765 01234</div>'
 +'<div class="f">Information added or confirmed by Asha Test. Made on 5 Dec 2026 with Ayoreni.</div></div>')
# Health Details with implants (PR-03 v1.2)
def hr(icon,t,sub,val,btn=''):
    return f'<div class="hr2"><span class="tile">{icon}</span><span class="tx"><b>{t}</b>{"<small>"+sub+"</small>" if sub else ""}</span><span class="v">{val}</span>{CHEVR}</div>'
HD=('<div class="gc">'+hr(I['body'],'Height','','168 cm')+hr(I['ok'],'Weight','Latest reading · 3 Dec','72.4 kg')+hr(I['alrg'],'Blood group','From your blood group card','B+')+'</div>'
 +'<p class="mon">IMPLANTS AND DEVICES</p><p class="ssub">Things placed in your body, like a pacemaker, stent or knee replacement.</p><div class="gc">'+hr(IMP,'Implants and devices','2 added','')+'</div>')
IMPL=('<p class="ssub" style="margin: 0 4px 10px">Things placed in your body, like a pacemaker, stent or knee replacement.</p><div class="sgl"><span><b>Your hospital record mentions 1 implant</b></span><a href="#">Review</a></div>'
 +'<div class="gc">'+''.join(f'<div class="hr2"><span class="tile">{IMP}</span><span class="tx"><b>{a}</b><small>{b}</small><small>{c}</small></span>{CHEVR}</div>' for a,b,c in [('Pacemaker','Left chest · 2022 · Medtronic Azure · Serial ••••1234','From your hospital record · City Hospital'),('Knee replacement','Right knee · 2019','Added by you')])+'</div>')
IMPADD=('<p class="lab">What is it? *</p><div class="seg3"><span>Pacemaker</span><span class="on">Stent</span><span>Joint replacement</span><span>Eye lens</span><span>Other</span></div>'
 +'<p class="lab">Where in the body?</p><div class="inp">Optional</div><p class="hint">Your record says: coronary</p>'
 +'<p class="lab">When was it put in?</p><div class="inp fill">November 2026</div><p class="hint">From your hospital record · procedure on 4 Nov 2026. Change it if it’s wrong.</p>'
 +'<p class="lab">Hospital</p><div class="inp fill">Apollo Hospital</div>'
 +'<p class="lab">Brand or model</p><div class="inp">Optional</div><p class="lab">Serial number</p><div class="inp">Optional · shown as ••••1234 in lists</div><div style="height: 30px"></div>')
IMPSUG=('<p class="ssub" style="margin: 0 4px 10px">From your checked hospital record. Nothing is added until you choose.</p><p class="mon">HOSPITAL RECORD · APOLLO HOSPITAL · 3–7 NOV 2026</p>'
 +'<div class="gc" style="padding: 14px"><p style="font-size: 20px; font-weight: 700">Coronary stent (DES) x1</p><p style="font-size: 14px; color: var(--t2); margin-top: 4px">Often means: <b style="color: var(--t1)">drug-coated stent</b></p><p class="hint" style="margin-top: 4px">As written · procedure on 4 Nov 2026</p>'
 +'<button class="btn" type="button" style="margin-top: 12px; height: 46px; font-size: 15px">Add</button><button class="btn2" type="button" style="height: 40px; font-size: 15px">This Isn’t an Implant</button></div>')
def full(k,html): return raw(k,html)
S=[
 ('profile','Profile · ✚ Emergency button',PROFILE),
 ('card','Emergency card · top (stays light, screen on)',full('card',CARD_TOP)),
 ('cardbottom','Emergency card · scrolled (conditions, implants, contact)',full('cardbottom',CARD_BOT)),
 ('review','Review your card',full('review',REVIEW)),
 ('first','First time · checklist',full('first',FIRST)),
 ('edit','Edit card · choose what shows',hscr('edit','Edit Card',EDIT,navh=None)),
 ('hidemed','Hide a medicine · confirm',hscr('hidemed','Edit Card',EDIT,navh=None,over=sheet('Hide Testmed H 10 mg?','Emergency staff won’t see this medicine on your card.','Hide','Cancel'))),
 ('medid','Add to Medical ID · iPhone (copy per field, 2 lines + more)',hscr('medid','Add to Medical ID',MIDP,navh=None,over=TOAST('Copied. Paste it into Medical ID.'))),
 ('medida','Add to Medical information · Android',hscr('medida','Add to Medical information',MIDA,navh=None)),
 ('sharehow','Share Card · image or PDF',full('sharehow',CARD_TOP+SHAREHOW)),
 ('shareconf','Share · confirm with ticks',full('shareconf',CARD_TOP+SHARECONF)),
 ('shot','The shared image',full('shot',SHOT)),
 ('hd','Health Details · Implants row (PR-03 v1.2)',hscr('hd','Health Details',HD)),
 ('implants','Implants and devices · list',hscr('implants','Implants and devices',IMPL)),
 ('impsug','From your hospital record',hscr('impsug','Check your hospital record',IMPSUG,navh=None)),
 ('impadd','Add implant · prefilled from record',hscr('impadd','Add Implant',IMPADD,navh=None,cta='Save')),
]
keys=[x[0] for x in S]
body='<div class="{{rootCls}}">\n'+MESH+'\n'+SBAR.format(t='11:20')+''.join(x[2] for x in S)+'\n<div class="home"></div>\n</div>'
props='{"theme":{"editor":"enum","options":["light","dark"],"default":"light"},"state":{"editor":"enum","options":'+str(keys).replace("'",'"')+',"default":"profile"},"$preview":{"width":402,"height":874}}'
logic='''    const t = this.props.theme ?? 'light';
    const s = this.props.state ?? 'profile';
    return {
      rootCls: 'em' + (t === 'dark' ? ' dark' : ''),
'''+''.join(f"      is_{k}: s === '{k}',\n" for k in keys)+'''    };'''
open(sys.argv[1],'w').write(page('EM-01 Emergency card','em',extra,body,props,logic))
LABELS=[(x[0],x[1]) for x in S]
