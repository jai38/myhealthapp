# PR-01 Profile tab (v1.3) — run: python3 -I pf.py <out.dc.html> <generators dir>
import sys
src=open(sys.argv[2]+'/hm.py').read()
ns={'__name__':'x','sys':sys}; exec(src[:src.index("HEART=")],ns)
g=ns; ic=g['ic']; MESH=g['MESH']; SBAR=g['SBAR']; page=g['page']
extra=g['extra'].replace('.hm','.pf')
NAV0=g['NAV'].replace('<div class="tab a">','<div class="tab">')
def nav(which):
    i=NAV0.index('</div>'+which) if False else None
    parts=NAV0.split('<div class="tab">')
    names=['Today','Records','Medications','Profile']
    out=parts[0]
    for n,p in zip(names,parts[1:]):
        out+=('<div class="tab a">' if n==which else '<div class="tab">')+p
    return out
NAVP=nav('Profile'); NAVT=nav('Today')
assert NAVP.count('tab a')==1
extra+='''
.pf .btn.red{background:#D0101F;box-shadow:none;color:#fff}
.pf .phd{display:flex;align-items:center;gap:14px;padding:14px;border-radius:20px;background:var(--card);border:1px solid var(--bd);box-shadow:var(--sh);backdrop-filter:blur(24px)}
.pf:not(.dark) .phd{outline:1px solid var(--hair);outline-offset:-1px}
.pf .av{width:52px;height:52px;border-radius:50%;background:linear-gradient(135deg,#0058E6,#0068EE 60%,#00B894 140%);color:#fff;display:flex;align-items:center;justify-content:center;font-size:19px;font-weight:700;flex:none}
.pf .phd .tx{flex:1;min-width:0}.pf .phd b{display:block;font-size:18px;line-height:23px;font-weight:700;letter-spacing:-.015em}.pf .phd small{display:block;font-size:14px;color:var(--t2);margin-top:1px}
.pf .edit{height:34px;padding:0 14px;border-radius:999px;border:0;background:var(--btint);color:var(--act);font-family:inherit;font-size:14px;font-weight:700;flex:none}
.pf .pr{display:flex;align-items:center;gap:12px;padding:9px 12px 9px 14px;min-height:58px}
.pf .pr+.pr{border-top:1px solid var(--hair)}
.pf .pr .tile{width:34px;height:34px;border-radius:10px;background:var(--btint);color:var(--act);display:flex;align-items:center;justify-content:center;flex:none}
.pf .pr .tile.t{background:var(--ttint);color:var(--tl)}.pf .pr .tile.a{background:var(--ambb);color:var(--amb)}.pf .pr .tile.r{background:var(--errb);color:var(--err)}
.pf .pr .tx{flex:1;min-width:0}.pf .pr .tx b{display:block;font-size:16px;line-height:21px;font-weight:600;letter-spacing:-.01em}
.pf .pr .tx small{display:block;font-size:13px;line-height:18px;color:var(--t2);margin-top:1px}
.pf .pr .tx small.miss{color:var(--t1)}
.pf .pr .val{font-size:14px;color:var(--t2);flex:none;white-space:nowrap}
.pf .pr.red .tx b{color:var(--err)}
.pf .pr.lnk .tx b{color:var(--act)}
.pf .mon{margin:14px 4px 6px}
.pf .so{display:block;width:100%;height:46px;margin-top:10px;border:0;background:none;font-family:inherit;font-size:16px;font-weight:700;color:var(--act)}
.pf .ver{text-align:center;font-size:12px;color:var(--t3);margin-top:0}
.pf .ttl{font-size:34px;line-height:40px}
.pf .ban{display:flex;gap:10px;align-items:flex-start;padding:12px 14px;border-radius:16px;background:var(--ambb);font-size:14px;line-height:20px;color:var(--t1);margin-top:4px}
.pf .ban b{display:block;color:var(--amb)}.pf .ban .acts{display:flex;gap:8px;margin-top:8px}
.pf .ban .acts button{height:32px;padding:0 13px;border-radius:999px;border:0;background:var(--card);color:var(--act);font-family:inherit;font-size:13px;font-weight:700}
.pf .hero{display:flex;flex-direction:column;align-items:flex-start;margin:4px 4px 0}
.pf .hero .ic{margin-bottom:14px}
.pf .hero h2{font-size:26px;line-height:32px;font-weight:700;letter-spacing:-.02em}
.pf .hero p{font-size:15px;line-height:22px;color:var(--t2);margin-top:6px}
.pf .li{display:flex;gap:12px;align-items:flex-start;padding:11px 14px;font-size:15px;line-height:21px}
.pf .li+.li{border-top:1px solid var(--hair)}.pf .li svg{flex:none;margin-top:2px;color:var(--act)}
.pf .li small{display:block;font-size:13px;color:var(--t2)}
.pf .cmp{display:flex;gap:8px}.pf .cmp div{flex:1;padding:12px;border-radius:16px;background:var(--off);font-size:13px;line-height:18px;color:var(--t2)}
.pf .cmp b{display:block;font-size:15px;color:var(--t1);margin-bottom:3px}.pf .cmp div.on{background:var(--btint)}
.pf .sw{width:46px;height:28px;border-radius:999px;background:var(--off);position:relative;flex:none;border:1.5px solid var(--t3)}
.pf .sw:after{content:"";position:absolute;left:2px;top:2px;width:22px;height:22px;border-radius:50%;background:#fff;box-shadow:0 2px 6px rgba(0,0,0,.2)}
.pf .cta{bottom:34px}
.pf .err{font-size:13px;color:var(--err);margin:6px 4px 0;font-weight:600}
.pf .inp.bad{border-color:var(--err)}
.pf .cpy{display:inline-flex;align-items:center;gap:4px;color:var(--act);font-weight:700}
.pf .tdy{border-radius:20px;background:var(--card);border:1px solid var(--bd);box-shadow:var(--sh);padding:16px}
.pf .tdy b{display:block;font-size:17px;line-height:22px}.pf .tdy p{font-size:14px;line-height:20px;color:var(--t2);margin:4px 0 12px}
.pf .tdy .btn{height:44px;font-size:15px}
.pf .ghost{opacity:.45}
.pf .slink{display:block;text-align:center;font-size:15px;font-weight:700;color:var(--act);margin-top:14px;text-decoration:none}
.pf .sheet .hint{margin-top:10px}
.pf .sheet .slk{font-size:14px;color:var(--t2);margin-top:10px}.pf .sheet .slk a{color:var(--act);font-weight:700;text-decoration:none}
'''
CHEVR='<svg class="chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"></path></svg>'
BACKB='<button class="back" type="button" aria-label="Back"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"></path></svg></button>'
I=dict(
 body=ic('<rect x="3" y="8" width="18" height="8" rx="2"></rect><path d="M7 8v3M11 8v4M15 8v3M19 8v2"></path>',18),
 phones=ic('<rect x="3" y="5" width="9" height="15" rx="2"></rect><rect x="13" y="3" width="8" height="13" rx="2"></rect><path d="M6.5 17h2M16 13h2"></path>',18),
 alrg=ic('<path d="M12 3l8 4v5c0 4.4-3.4 8.2-8 9-4.6-.8-8-4.6-8-9V7z"></path><path d="M12 8v5M12 16h.01"></path>',18),
 cont=ic('<path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a1 1 0 01-1 1A16 16 0 014 5a1 1 0 011-1z"></path>',18),
 lock=ic('<rect x="5" y="10.5" width="14" height="10" rx="3"></rect><path d="M8 10.5V7.5a4 4 0 018 0v3"></path>',18),
 gear=ic('<circle cx="12" cy="12" r="3"></circle><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"></path>',18),
 help=ic('<circle cx="12" cy="12" r="9"></circle><path d="M9.5 9.5a2.5 2.5 0 015 .5c0 1.5-2.5 2-2.5 3.5M12 17h.01"></path>',18),
 doc=ic('<path d="M6 3h9l4 4v14H6z"></path><path d="M9 12h7M9 16h5"></path>',18),
 units=ic('<path d="M4 7h16M4 12h10M4 17h6"></path>',18),
 bell=ic('<path d="M6 16V11a6 6 0 0112 0v5l2 2H4z"></path><path d="M10 20a2 2 0 004 0"></path>',18),
 moon=ic('<path d="M20 14A8 8 0 1110 4a6.5 6.5 0 0010 10z"></path>',18),
 dl=ic('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"></path>',18),
 ok=ic('<path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6z"></path><path d="M9 12l2 2 4-4"></path>',18),
 pause=ic('<circle cx="12" cy="12" r="9"></circle><path d="M10 9v6M14 9v6"></path>',18),
 trash=ic('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"></path>',18),
 phone=ic('<rect x="6" y="2.5" width="12" height="19" rx="3"></rect><path d="M10.5 18h3"></path>',18),
 key=ic('<circle cx="8" cy="15" r="4"></circle><path d="M11 12l8-8M16 7l2 2M14 9l2 2"></path>',18),
 mail=ic('<rect x="3" y="5" width="18" height="14" rx="3"></rect><path d="M3 8l9 6 9-6"></path>',18),
 chat=ic('<path d="M4 5h16v11H9l-5 4z"></path>',18),
 tick=ic('<path d="M5 12l5 5 9-10"></path>',16),
 face=ic('<path d="M3 8V6a3 3 0 013-3h2M16 3h2a3 3 0 013 3v2M21 16v2a3 3 0 01-3 3h-2M8 21H6a3 3 0 01-3-3v-2"></path><path d="M9 9.5v1M15 9.5v1M12 9.5v3.5h-1"></path><path d="M9 16a4.5 4.5 0 006 0"></path>',20),
 copy=ic('<rect x="8" y="8" width="12" height="12" rx="2.5"></rect><path d="M16 8V6.5A2.5 2.5 0 0013.5 4h-7A2.5 2.5 0 004 6.5v7A2.5 2.5 0 006.5 16H8"></path>',14),
 cal=ic('<rect x="3" y="5" width="18" height="16" rx="3"></rect><path d="M3 10h18M8 3v4M16 3v4"></path>',18),
)
BIG=lambda k:'<span class="ic">'+I[k].replace('width="18" height="18"','width="26" height="26"')+'</span>'
def pr(icon,t,sub='',cls='',tile='',val='',chev=True,miss=False):
    s=f'<small style="color: var(--t1)">{sub}</small>' if miss else (f'<small>{sub}</small>' if sub else '')
    v=f'<span class="val">{val}</span>' if val else ''
    return f'<div class="pr {cls}"><span class="tile {tile}">{I[icon]}</span><span class="tx"><b>{t}</b>{s}</span>{v}{CHEVR if chev else ""}</div>'
def grp(label,rows): return (f'<p class="mon">{label}</p>' if label else '')+'<div class="gc">'+''.join(rows)+'</div>'
def head(name='Asha Test',sub='34 years · Female'):
    return f'<div class="phd"><span class="av">AT</span><span class="tx"><b>{name}</b><small>{sub}</small></span><button class="edit" type="button">Edit</button></div>'
def profile(missing=False):
    if missing:
        h=[pr('body','Health Details','168 cm · Blood group not added',miss=True),pr('alrg','Allergies &amp; Reactions','Not answered yet',tile='a',miss=True),pr('cont','Emergency contact','Add someone to call in an emergency',tile='t',miss=True)]
    else:
        h=[pr('body','Health Details','168 cm · 72.4 kg · Blood group B+'),pr('alrg','Allergies &amp; Reactions','2 allergies · 1 medicine reaction',tile='a'),pr('cont','Emergency contact','Ravi Test · Brother',tile='t')]
    return head()+grp('YOUR HEALTH',h)+grp('ACCOUNT',[pr('lock','Privacy &amp; Security','App lock on · Recovery code set up'),pr('gear','Settings','Units, notifications, your data')])+grp('HELP &amp; LEGAL',[pr('help','Help &amp; support'),pr('doc','Legal &amp; privacy')])+'<button class="so" type="button">Sign Out</button><p class="ver">Ayoreni · version 1.0.0</p><div style="height: 130px"></div>'
def settings(banner=False):
    b='<div class="ban">'+I['trash'].replace('width="18"','width="18" style="flex:none;margin-top:2px;color:var(--amb)"')+'<div><b>Deletion waiting for your file</b>Your account will be deleted once you’ve downloaded your data.<div class="acts"><button type="button">Continue</button><button type="button">Cancel Deletion</button></div></div></div>' if banner else ''
    return b+grp('PREFERENCES',[pr('units','Units',val='kg · mg/dL · °C'),pr('bell','Notifications','Medicine names hidden on lock screen'),pr('moon','Appearance',val='Same as phone')])+grp('YOUR DATA',[pr('dl','Download my data','A copy of your records and files'),pr('ok','Consent &amp; permissions','What you agreed to, and when')])+grp('CLOSE ACCOUNT',[pr('pause','Deactivate account','Pause on all phones. Your data is kept.',tile='a'),pr('trash','Delete account','Permanently, after 30 days.',cls='red',tile='r')])
PRIV=grp('',[pr('lock','App lock',val='On · Face ID'),pr('phone','Phone number',val='+91 •••••• 3210'),pr('key','Recovery code','Set up 21 Nov · Make a new code'),pr('phones','Signed-in phones','This phone and 1 other')])+'<div class="gc" style="margin-top: 12px">'+pr('dl','Download or delete your data',cls='lnk')+'</div>'
HELP=grp('',[pr('help','FAQs','Answers to common questions'),pr('mail','Contact support','Email us. Your reference: <b style="display: inline; font-size: 13px; color: var(--t1)">AYR-7K2Q9M</b> <span class="cpy" style="margin-left: 6px">'+I['copy']+'Copy</span>'),pr('chat','Report a problem','Describe what happened. No health data is attached.')])
LEGAL='<p class="hint" style="margin: 0 4px 8px; font-size: 13px">Each document shows when it was last updated.</p>'+grp('',[pr('doc',t,'Updated 1 Dec 2026') for t in ['Privacy Policy','Terms of Use','Medical disclaimer']]+[pr('ok','Health data consent','You agreed on 16 Nov 2026'),pr('doc','How AI reading works','Updated 1 Dec 2026'),pr('doc','Who processes your data','Updated 1 Dec 2026'),pr('mail','Contact our privacy team','Data protection officer · EU representative'),pr('doc','Open-source licences')])
def personal(u18=False):
    dob='<div class="inp fill'+(' bad' if u18 else '')+'">'+('14 / 03 / 2010' if u18 else '16 / 05 / 1992')+'</div>'+('<p class="err">You must be 18 or older to use Ayoreni.</p><button class="btn alt" type="button" style="height: 40px; margin-top: 8px; font-size: 15px">Contact Support</button>' if u18 else '')
    chips=''.join(f'<span class="{"on" if t=="Female" else ""}">{t}</span>' for t in ['Male','Female','Other','Self-describe','Prefer not to say'])
    return f'''<p class="lab">Full name *</p><div class="inp fill">Asha Test</div><p class="hint">Documents you’ve already checked keep their checks.</p>
<p class="lab">Date of birth *</p>{dob}
<p class="lab">Gender *</p><div class="chips">{chips}</div>
<p class="lab">Email (optional)</p><div class="inp fill">asha.test@seed.ayoreni.test</div><p class="hint">For receipts and updates. Not used to sign in.</p>
<p class="hint" style="margin-top: 14px">Your phone number is changed in Privacy &amp; Security.</p>'''
EMC='''<p class="sub" style="margin: 0 4px 6px; font-size: 14px; color: var(--t2)">Someone you’d want called in an emergency. All fields are optional.</p>
<button class="btn alt" type="button" style="height: 44px; font-size: 15px; margin-top: 6px">'''+I['cont']+'''Pick from Contacts</button>
<p class="lab">Name</p><div class="inp fill">Ravi Test</div>
<p class="lab">Relationship</p><div class="chips">'''+''.join(f'<span class="{"on" if t=="Brother" else ""}">{t}</span>' for t in ['Spouse','Parent','Child','Brother','Sister','Friend','Other'])+'''</div>
<p class="lab">Phone number</p><div class="row2"><div class="inp fill" style="flex: none; width: 92px; font-weight: 600">+91 ▾</div><div class="inp fill" style="flex: 1">90000 04567</div></div>
<p class="hint">Only you can see this. Ayoreni never contacts them.</p><button class="so" type="button" style="color: var(--err); margin-top: 14px">Remove Contact</button>'''
def li(t,s=''): return f'<div class="li">{I["tick"]}<span>{t}{"<small>"+s+"</small>" if s else ""}</span></div>'
DOWNLOAD='<div class="hero">'+BIG('dl')+'<h2>Download my data</h2><p>A copy of everything in your account, in one file.</p></div><div class="gc" style="margin-top: 16px">'+li('Your original files','Prescriptions, reports, photos')+li('Data files (JSON, CSV)','Medicines, doses, readings, allergies, profile')+li('A readable PDF summary')+'<div class="pr"><span class="tile a">'+I['alrg']+'</span><span class="tx"><b>Include genetic reports</b><small>Off · kept out unless you turn this on</small></span><span class="sw"></span></div></div><div class="note n-info" style="margin-top: 12px">'+I['dl'].replace('width="18"','width="18" style="flex:none;margin-top:2px"')+'<span><b>About 180 MB · Wi-Fi recommended</b>We’ll let you know when it’s ready. The download works for 7 days.</span></div>'
DLREADY='<div class="hero">'+BIG('dl')+'<h2>Your file is ready</h2><p>182 MB · available until 12 Dec 2026.</p></div><div class="note n-ok" style="margin-top: 16px">'+I['tick']+'<span><b>Prepared 5 Dec, 11:42 AM</b>Saving opens your phone’s Save or Share options.</span></div><p class="hint" style="margin-top: 10px">Genetic reports not included.</p>'
CONSENT=grp('WHAT YOU AGREED TO',[pr('ok','Health data consent','Given 16 Nov 2026 · version 1.0',val='<span class="cpy">Withdraw</span>',chev=False),pr('doc','AI reading of documents','On since 16 Nov 2026',val='<span class="cpy">Withdraw</span>',chev=False)])+grp('PHONE PERMISSIONS',[pr('phone','Camera',val='Allowed',chev=False),pr('bell','Notifications',val='<span class="cpy">Open Settings</span>',sub='Off for Ayoreni',chev=False)])+'<p class="hint" style="margin-top: 10px">Withdrawing is as easy as agreeing. We’ll tell you what changes first.</p>'
DEACT='<div class="hero">'+BIG('pause')+'<h2>Deactivate your account?</h2><p>Your account pauses on all phones. Nothing is deleted.</p></div><div class="cmp" style="margin-top: 16px"><div><b>Sign out</b>This phone only.</div><div class="on"><b>Deactivate</b>All phones. Reminders stop. Data kept.</div></div><div class="gc" style="margin-top: 12px">'+li('Reminders stop')+li('You’re signed out on all phones')+li('Your records, medicines and readings are kept')+li('Sign in anytime to come back')+'</div>'
DELETE='<div class="hero">'+BIG('trash').replace('class="ic"','class="ic" style="background: #D0101F; box-shadow: none"')+'<h2>Delete your account</h2><p>Your records, files and readings will be permanently deleted.</p></div><div class="gc" style="margin-top: 16px">'+li('Deactivated straight away','No reminders. Nobody can see your records.')+li('Deleted for good on 4 Jan 2027','30 days from today')+li('Change your mind?','Sign in before 4 Jan 2027 to restore it.')+'</div><p class="hint" style="margin-top: 10px">After 4 Jan 2027, your records can’t be recovered.</p>'
SIGNIN=lambda t,p,b1,b2,lk: '<div style="display: flex; justify-content: center; margin-top: 6px"><span style="display: flex; align-items: center; gap: 7px; font-weight: 700; letter-spacing: .22em; font-size: 12px; color: var(--t2)"><img src="/_blob/e4f41c853a2d63dfe718d8db35175a37" alt="" style="width: 30px">AYORENI</span></div><div class="hero" style="margin-top: 36px">'+BIG('ok')+f'<h2>{t}</h2><p>{p}</p><span style="display: inline-flex; align-items: center; gap: 6px; margin-top: 14px; height: 34px; padding: 0 14px; border-radius: 999px; background: var(--card); border: 1px solid var(--bd); box-shadow: var(--sh); font-size: 15px; font-weight: 600">'+I['phone']+'+91 •••••• 3210</span></div>'+f'<div class="cta"><button class="btn" type="button">{b1}</button><button class="btn2" type="button">{b2}</button>'+(f'<a class="slink" href="#">{lk}</a>' if lk else '')+'</div>'
TODAY='''<div class="tdy"><b>Your schedule is back</b><p>Your account was paused 1–20 Dec. Reminders are off until you check your times.</p><button class="btn" type="button">Check Schedule</button><button class="btn2" type="button" style="height: 40px; font-size: 15px; margin-top: 4px">Turn On All Reminders</button></div>
<p class="mon">Medicines</p><div class="gc"><div class="pr"><span class="tile">'''+ic('<rect x="3" y="9" width="18" height="7" rx="3.5" transform="rotate(-45 12 12.5)"></rect>',18)+'''</span><span class="tx"><b>Testmed A 500 mg</b><small>Account paused 1–20 Dec · no doses for these days</small></span></div></div>'''
SO='''<div class="scrim"></div><div class="sheet" role="dialog" aria-label="Sign out"><div class="grab"></div><p class="sht">Sign out of Ayoreni on this phone?</p><p class="shs">Your records stay safe in your account. To sign in again you’ll need a code on WhatsApp.</p><p class="slk">Want to pause your account on all phones?<br><a href="#">Deactivate Instead</a></p><div class="sbtns"><button class="btn" type="button">Sign Out</button><button class="btn2" type="button">Cancel</button></div></div>'''
WD='''<div class="scrim"></div><div class="sheet" role="dialog" aria-label="Withdraw health data consent"><div class="grab"></div><p class="sht">Withdraw health data consent?</p><p class="shs">Without this, Ayoreni can’t keep your health records. Your account will be deactivated. You can then delete it, or give consent again to continue.</p><p class="hint">Nothing is deleted.</p><div class="sbtns"><button class="btn" type="button">Withdraw and Deactivate</button><button class="btn2" type="button">Cancel</button></div></div>'''
DELDL='''<div class="scrim"></div><div class="sheet" role="dialog" aria-label="Download your data first"><div class="grab"></div><p class="sht">Download your data first?</p><p class="shs">Keep a copy of your records and files before your account is deleted. Deletion waits until your file is ready.</p><div class="sbtns"><button class="btn" type="button">Download</button><button class="btn2" type="button">Skip</button></div></div>'''
DELFIN='''<div class="scrim"></div><div class="sheet" role="dialog" aria-label="Delete account"><div class="grab"></div><p class="sht">Delete your account?</p><p class="shs">Your account will be permanently deleted on <b style="color: var(--t1)">4 Jan 2027</b>. Until then it’s deactivated. Sign in before that date to restore it. After that, your records can’t be recovered.</p><div class="sbtns"><button class="btn red" type="button">Delete Account</button><button class="btn2" type="button">Cancel</button></div></div>'''
NOTMINE='''<div class="scrim"></div><div class="sheet" role="dialog" aria-label="This isn't my account"><div class="grab"></div><p class="sht">This number is linked to an account being deleted</p><p class="shs">You can create a new account with this number after 4 Jan 2027.</p><div class="sbtns"><button class="btn" type="button">OK</button></div></div>'''
FACE=lambda t: f'<span style="display:flex">{I["face"]}</span>{t}'
def scr(k,title,content,navh=None,cta='',back=True,big=False,top=116,cta2='',ctared=False):
    hdr=f'<div class="hdr">{BACKB if back else ""}<h1{" class=\"ttl\"" if big else ""}>{title}</h1></div>' if title else ''
    c=''
    if cta: c=f'<div class="cta"><button class="btn{" red" if ctared else ""}{" off" if k=="under18" else ""}" type="button">{cta}</button>'+(f'<button class="btn2" type="button">{cta2}</button>' if cta2 else '')+'</div>'
    bottom='200px' if c else '0'
    return f'<sc-if value="{{{{is_{k}}}}}" hint-placeholder-val="{{{{ {"true" if k=="profile" else "false"} }}}}">{hdr}<div class="lst" style="top: {top}px; bottom: {bottom}">{content}</div>{c}{navh or ""}</sc-if>'
S=[
 ('profile','Profile',profile(),NAVP,'',False,True),
 ('missing','Profile',profile(True),NAVP,'',False,True),
 ('signout','Profile',profile(),NAVP,'',False,True),
 ('personal','Personal details',personal(),None,'Save',True,False),
 ('under18','Personal details',personal(True),None,'Save',True,False),
 ('emcontact','Emergency contact',EMC,None,'Save',True,False),
 ('privacy','Privacy &amp; Security',PRIV,NAVP,'',True,False),
 ('settings','Settings',settings(),NAVP,'',True,False),
 ('help','Help &amp; support',HELP,NAVP,'',True,False),
 ('legal','Legal &amp; privacy',LEGAL,NAVP,'',True,False),
 ('download','',DOWNLOAD,None,FACE('Prepare My File'),True,False),
 ('dlready','',DLREADY,None,'Save File',True,False),
 ('consent','Consent &amp; permissions',CONSENT,None,'',True,False),
 ('withdraw','Consent &amp; permissions',CONSENT,None,'',True,False),
 ('deactivate','',DEACT,None,FACE('Deactivate Account'),True,False),
 ('delete','',DELETE,None,FACE('Continue'),True,False),
 ('deldl','',DELETE,None,'',True,False),
 ('delfinal','',DELETE,None,'',True,False),
 ('delwait','Settings',settings(True),NAVP,'',True,False),
 ('reactivate','',SIGNIN('Reactivate your account?','Your account was deactivated on 1 Dec 2026. Your records are kept.','Reactivate','Delete Instead',''),None,'',False,False),
 ('restore','',SIGNIN('Restore your account?','This account is set to be deleted on 4 Jan 2027. Restore it to keep your records.','Restore','Keep Deletion','This isn’t my account'),None,'',False,False),
 ('notmine','',SIGNIN('Restore your account?','This account is set to be deleted on 4 Jan 2027. Restore it to keep your records.','Restore','Keep Deletion','This isn’t my account'),None,'',False,False),
 ('back','Today',TODAY,NAVT,'',False,True),
]
def mk(x):
    k,t,c,n,cta,back,big=x
    top=116 if t else 64
    cta2='Cancel' if k in ('deactivate','delete') else ''
    if not t and back: return f'<sc-if value="{{{{is_{k}}}}}" hint-placeholder-val="{{{{ false }}}}"><div class="hdr">{BACKB}</div><div class="lst" style="top: 116px; bottom: {"200px" if cta else "0"}">{c}</div>'+(f'<div class="cta"><button class="btn{" red" if k=="delete" else ""}" type="button">{cta}</button>'+(f'<button class="btn2" type="button">{cta2}</button>' if cta2 else '')+'</div>' if cta else '')+'</sc-if>'
    if not t: return f'<sc-if value="{{{{is_{k}}}}}" hint-placeholder-val="{{{{ false }}}}"><div class="lst" style="top: 64px; bottom: 0">{c}</div></sc-if>'
    return scr(k,t,c,n,cta,back,big,top,cta2)
OVL={'signout':SO,'withdraw':WD,'deldl':DELDL,'delfinal':DELFIN,'notmine':NOTMINE}
body='''<div class="{{rootCls}}">
'''+MESH+'''
'''+SBAR.format(t='11:20')+''.join(mk(x) for x in S)+''.join(f'<sc-if value="{{{{is_{k}}}}}" hint-placeholder-val="{{{{ false }}}}">{v}</sc-if>' for k,v in OVL.items())+'''
<div class="home"></div>
</div>'''
keys=[x[0] for x in S]
props='{"theme":{"editor":"enum","options":["light","dark"],"default":"light"},"state":{"editor":"enum","options":'+str(keys).replace("'",'"')+',"default":"profile"},"$preview":{"width":402,"height":874}}'
logic='''    const t = this.props.theme ?? 'light';
    const s = this.props.state ?? 'profile';
    return {
      rootCls: 'pf' + (t === 'dark' ? ' dark' : ''),
'''+''.join(f"      is_{k}: s === '{k}',\n" for k in keys)+'''    };'''
open(sys.argv[1],'w').write(page('PR-01 Profile','pf',extra,body,props,logic))
