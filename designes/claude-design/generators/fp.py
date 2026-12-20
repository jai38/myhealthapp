# PR-06 Family profiles (spec v1.3) — run: python3 -I fp.py <out.dc.html> <generators dir>
import sys
OUT,G=sys.argv[1],sys.argv[2]
src=open(G+'/pv.py').read()
g={'__name__':'x','sys':sys}
sys.argv=['pv.py','/dev/null',G]
exec(src[:src.index("S=[")],g)
ic=g['ic']; MESH=g['MESH']; SBAR=g['SBAR']; page=g['page']; I=g['I']; CHEVR=g['CHEVR']; BACKB=g['BACKB']; BIG=g['BIG']
pr=g['pr']; grp=g['grp']; sw=g['sw']; rdr=g['rdr']; note=g['note']; sheet=g['sheet']; TOAST=g['TOAST']; profile=g['profile']
NAVP=g['NAVP']; NAVT=g['NAVT']
NAV0=NAVP.replace('<div class="tab a">','<div class="tab">')
def nav(which):
    parts=NAV0.split('<div class="tab">'); out=parts[0]
    for n,p in zip(['Today','Records','Medications','Profile'],parts[1:]):
        out+=('<div class="tab a">' if n==which else '<div class="tab">')+p
    return out
NAVM=nav('Medications')
extra=g['extra'].replace('.pv','.fp')+'''
.fp .lab{font-size:15px;font-weight:600;color:var(--t1);margin:16px 4px 7px;line-height:20px}
.fp .lab:first-child{margin-top:4px}
.fp .inp{height:50px;border-radius:14px;background:var(--field);border:1.5px solid var(--fbd);display:flex;align-items:center;padding:0 14px;font-size:16px;color:var(--t1)}
.fp .inp.ph{color:var(--t3)}
.fp .inp.bad{border-color:var(--err)}
.fp .row2{display:flex;gap:8px}
.fp .hint{font-size:13px;line-height:18px;color:var(--t2);margin:6px 4px 0}
.fp .chips{display:flex;gap:6px;flex-wrap:wrap}
.fp .chips span{height:36px;padding:0 13px;border-radius:999px;border:1px solid var(--fbd);font-size:14px;font-weight:600;display:inline-flex;align-items:center;color:var(--t1)}
.fp .chips span.on{background:var(--act);border-color:var(--act);color:#fff}
.fp .err{font-size:13px;color:var(--err);margin:6px 4px 0;font-weight:600}
.fp .vw{position:absolute;left:0;right:0;top:48px;bottom:0}
.fp .vbar{position:absolute;left:0;right:0;top:50px;height:48px;z-index:6;background:#5B3FD6;color:#fff;display:flex;align-items:center;gap:10px;padding:0 12px 0 16px}
.fp .vbar .va{width:28px;height:28px;border-radius:50%;background:rgba(255,255,255,.22);font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center;flex:none}
.fp .vbar b{font-size:15px;font-weight:700;flex:none}
.fp .vbar .vc{font-size:12px;font-weight:700;padding:3px 8px;border-radius:999px;background:rgba(255,255,255,.2);flex:none}
.fp .vbar button{margin-left:auto;height:32px;padding:0 12px;border-radius:999px;border:0;background:#fff;color:#4A2FC4;font-family:inherit;font-size:13px;font-weight:700;flex:none}
.fp.vtop .sbar{background:#5B3FD6;color:#fff}
.fp .av{width:44px;height:44px;border-radius:50%;color:#fff;display:flex;align-items:center;justify-content:center;font-size:15px;font-weight:700;flex:none;background:linear-gradient(135deg,#0058E6,#0068EE 60%,#00B894 140%)}
.fp .av.m{background:linear-gradient(135deg,#00876A,#00A884)}
.fp .av.r{background:linear-gradient(135deg,#B86200,#D97A00)}
.fp .av.d{background:var(--off);color:var(--t2)}
.fp .av.s{width:36px;height:36px;font-size:13px}
.fp .avb{width:44px;height:44px;border-radius:50%;border:2px solid var(--card);box-shadow:var(--sh);padding:0;background:none;flex:none;position:relative}
.fp .avb .av{width:40px;height:40px;font-size:14px}
.fp .avb i{position:absolute;right:-2px;bottom:-2px;width:18px;height:18px;border-radius:50%;background:var(--card);border:1px solid var(--bd);display:flex;align-items:center;justify-content:center;color:var(--t1)}
.fp .per{display:flex;align-items:center;gap:12px;padding:10px 12px 10px 14px;min-height:66px}
.fp .per+.per{border-top:1px solid var(--hair)}
.fp .per .tx{flex:1;min-width:0}.fp .per .tx b{display:block;font-size:16px;line-height:21px;font-weight:600;letter-spacing:-.01em}
.fp .per .tx small{display:block;font-size:13px;line-height:18px;color:var(--t2);margin-top:1px}
.fp .per .acts{display:flex;gap:6px;margin-top:8px;flex-wrap:wrap}
.fp .pl2{height:30px;padding:0 11px;border-radius:999px;border:0;background:var(--btint);color:var(--act);font-family:inherit;font-size:13px;font-weight:700;flex:none;display:inline-flex;align-items:center}
.fp .pl2.r{background:var(--errb);color:var(--err)}
.fp .pend{display:inline-block;font-size:12px;font-weight:700;color:var(--amb);background:var(--ambb);border-radius:999px;padding:1px 8px;margin-left:6px;vertical-align:1px}
.fp .grey{opacity:.5}
.fp .msub{font-size:13px;line-height:18px;color:var(--t2);margin:-3px 4px 8px}
.fp .gc .rdr{align-items:flex-start}
.fp .gc .rdr .rd{margin-top:2px}
.fp .bul{font-size:13px;line-height:19px;color:var(--t2);margin-top:4px;font-weight:400}
.fp .bul span{display:block}.fp .bul span:before{content:"•";margin-right:6px}
.fp .otp{display:flex;gap:8px;margin-top:22px}
.fp .otp span{flex:1;height:58px;border-radius:14px;border:1.5px solid var(--fbd);background:var(--field);display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:700}
.fp .otp span.f{border-color:var(--act)}
.fp .code{margin-top:20px;padding:22px 16px;border-radius:20px;background:var(--card);border:1px solid var(--bd);box-shadow:var(--sh);text-align:center}
.fp .code b{display:block;font:700 36px/44px ui-monospace,Menlo,monospace;letter-spacing:.12em}
.fp .code .pl2{margin-top:12px;height:36px;padding:0 16px;font-size:14px}
.fp .cons{margin-top:8px;padding:14px;border-radius:16px;background:var(--off);font-size:14px;line-height:20px;color:var(--t2);font-style:italic}
.fp .ckr{display:flex;gap:10px;align-items:flex-start;font-size:14px;line-height:20px;margin:12px 4px 0}
.fp .bx2{width:22px;height:22px;border-radius:7px;border:1.5px solid var(--t3);flex:none;display:flex;align-items:center;justify-content:center;color:#fff}
.fp .ckr.on .bx2{background:var(--act);border-color:var(--act)}
.fp .three{display:flex;gap:6px;margin-top:10px}
.fp .three span{flex:1;height:36px;border-radius:999px;border:1px solid var(--fbd);font-size:13px;font-weight:600;display:flex;align-items:center;justify-content:center}
.fp .three span.rm{color:var(--err)}
.fp .dose{display:flex;align-items:center;gap:12px;padding:12px 12px 12px 14px;min-height:68px}
.fp .dose+.dose{border-top:1px solid var(--hair)}
.fp .dose .tx{flex:1}.fp .dose b{display:block;font-size:16px;font-weight:600;line-height:21px}.fp .dose small{display:block;font-size:13px;color:var(--t2);margin-top:2px}
.fp .dose .ok{color:var(--ok);font-weight:600}
.fp .vo{display:flex;gap:8px;align-items:center;font-size:13px;line-height:18px;color:var(--t2);margin:0 4px 10px}
.fp .lock{position:absolute;inset:0;background:linear-gradient(160deg,#1B2440,#3A2E5C 55%,#0E3B4A);z-index:1}
.fp .lock .tm{position:absolute;top:120px;left:0;right:0;text-align:center;color:#fff}
.fp .lock .tm small{display:block;font-size:17px;font-weight:600;opacity:.85}
.fp .lock .tm b{display:block;font-size:84px;line-height:92px;font-weight:700;letter-spacing:-.03em}
.fp .ln{position:absolute;left:12px;right:12px;padding:12px 14px;border-radius:20px;background:rgba(255,255,255,.22);backdrop-filter:blur(20px);color:#fff;display:flex;gap:10px}
.fp .ln .li2{width:36px;height:36px;border-radius:9px;background:#fff;flex:none;display:flex;align-items:center;justify-content:center;color:#0062DB}
.fp .ln .tx{flex:1}.fp .ln small{font-size:12px;opacity:.8;display:flex;justify-content:space-between}.fp .ln b{display:block;font-size:15px;line-height:20px;margin-top:2px}
.fp .ln p{font-size:14px;line-height:19px;opacity:.9}
.fp.lk .sbar{color:#fff}
.fp .hero2{text-align:center;margin-top:40px;display:flex;flex-direction:column;align-items:center}
.fp .hero2 h2{font-size:24px;line-height:30px;font-weight:700;letter-spacing:-.02em;margin-top:6px}
.fp .hero2 p{font-size:15px;line-height:22px;color:var(--t2);margin-top:8px}
.fp .hero2 .av{width:64px;height:64px;font-size:22px;margin-bottom:12px}
.fp .bell{display:flex;gap:12px;padding:12px 12px 12px 14px;align-items:flex-start}
.fp .bell+.bell{border-top:1px solid var(--hair)}
.fp .bell .tx{flex:1}.fp .bell b{display:block;font-size:15px;line-height:20px;font-weight:600}.fp .bell small{display:block;font-size:13px;color:var(--t2);margin-top:2px}
.fp .bell .for{display:inline-block;font-size:12px;font-weight:700;color:#5B3FD6;background:rgba(91,63,214,.12);border-radius:999px;padding:1px 8px;margin-bottom:4px}
.fp.dark .bell .for{color:#B7A8FF;background:rgba(183,168,255,.16)}
.fp .swr{display:flex;align-items:center;gap:12px;padding:12px 14px;min-height:58px}
.fp .swr+.swr{border-top:1px solid var(--hair)}
.fp .swr .tx{flex:1}.fp .swr b{display:block;font-size:16px;font-weight:600;line-height:21px}.fp .swr small{display:block;font-size:13px;color:var(--t2);margin-top:1px}
.fp .tk2{color:var(--act);flex:none}
.fp .hcard{padding:14px;border-radius:18px;background:var(--ambb);margin-bottom:12px}
.fp .hcard b{display:block;font-size:16px;color:var(--t1)}.fp .hcard p{font-size:14px;line-height:20px;color:var(--t2);margin-top:3px}
.fp .hcard .row3{display:flex;gap:8px;margin-top:10px}
.fp .hcard.i{background:var(--infob)}
.fp .lst{padding-bottom:40px}
'''
for k,p in dict(
 fam='<circle cx="9" cy="8" r="3.5"></circle><path d="M2.5 20c.8-3.6 3.3-5.5 6.5-5.5s5.7 1.9 6.5 5.5"></path><circle cx="17" cy="9" r="2.6"></circle><path d="M16.5 14.6c2.6.2 4.4 1.9 5 4.9"></path>',
 plus='<path d="M12 5v14M5 12h14"></path>',
 eye='<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"></path><circle cx="12" cy="12" r="3"></circle>',
 search='<circle cx="11" cy="11" r="7"></circle><path d="M20 20l-3.5-3.5"></path>',
 swap='<path d="M7 7h11l-3-3M17 17H6l3 3"></path>',
 child='<circle cx="12" cy="7" r="3.5"></circle><path d="M7 21v-5a5 5 0 0110 0v5"></path>',
 cake='<path d="M4 21h16v-8a2 2 0 00-2-2H6a2 2 0 00-2 2z"></path><path d="M4 16c2 1.5 4 1.5 6 0s4-1.5 6 0 3 1 4 0M12 11V7M12 4.5v.5"></path>',
 block='<circle cx="12" cy="12" r="9"></circle><path d="M5.6 5.6l12.8 12.8"></path>',
 pill='<rect x="3" y="9" width="18" height="7" rx="3.5" transform="rotate(-45 12 12.5)"></rect>',
 ai='<path d="M12 3l1.8 4.6L18.5 9l-4.7 1.6L12 15l-1.8-4.4L5.5 9l4.7-1.4z"></path><path d="M18 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"></path>',
 card='<rect x="3" y="5" width="18" height="14" rx="3"></rect><path d="M12 9v6M9 12h6"></path>',
 x='<path d="M6 6l12 12M18 6L6 18"></path>',
).items(): I[k]=ic(p,18)
CHK=ic('<path d="M5 12l5 5 9-10"></path>',20)
SMALLCHK=ic('<path d="M5 12l5 5 9-10"></path>',14).replace('stroke-width="2"','stroke-width="3.2"')
def av(init,c='',s=''): return f'<span class="av {c} {s}">{init}</span>'
def per(init,c,name,sub,val='',chev=True,acts='',cls=''):
    a=f'<span class="acts">{acts}</span>' if acts else ''
    return f'<div class="per {cls}">{av(init,c)}<span class="tx"><b>{name}</b><small>{sub}</small>{a}</span>{val}{CHEVR if chev else ""}</div>'
def P2(t,r=False): return f'<button class="pl2{" r" if r else ""}" type="button">{t}</button>'
def swr(t,sub,on=True,dis=False,cls=''):
    return f'<div class="swr {cls}"><span class="tx"><b>{t}</b>{"<small>"+sub+"</small>" if sub else ""}</span>{sw(on,dis)}</div>'
def sec(label,sub,inner): return f'<p class="mon">{label}</p>'+(f'<p class="msub">{sub}</p>' if sub else '')+'<div class="gc">'+inner+'</div>'
def SB(): return '<div class="sbar"></div>'
def hdr(title,back=True,switch=None,right=''):
    lead=BACKB if back else (f'<button class="avb" type="button" aria-label="Switch profile">{av(*switch)}<i>{ic("<path d=\"M7 10l5 5 5-5\"></path>",12)}</i></button>' if switch else '')
    return f'<div class="hdr">{lead}<h1>{title}</h1>{right}</div>'
IB=lambda k,lab: f'<button class="ib" type="button" aria-label="{lab}">{I[k]}</button>'
VBAR=lambda n,i,acc: f'<div class="vbar" role="status" aria-label="Viewing {n}’s profile"><span class="va">{i}</span><b>Viewing: {n}</b><span class="vc">{acc}</span><button type="button">Switch Back</button></div>'
def scr(k,title,content,nav=None,cta='',cta2='',ctaoff=False,cta2red=False,over='',back=True,switch=None,right='',view=None,top=116,quiet=False,raw=False):
    if raw: inner=content
    else:
        h=hdr(title,back,switch,right) if (title or back or switch) else ''
        c=''
        if cta:
            c=f'<div class="cta"><button class="btn{" off" if ctaoff else ""}{" quiet" if quiet else ""}" type="button">{cta}</button>'+(f'<button class="btn2" type="button"{" style=\"color: var(--err)\"" if cta2red else ""}>{cta2}</button>' if cta2 else '')+'</div>'
        elif cta2: c=f'<div class="cta"><button class="btn2" type="button">{cta2}</button></div>'
        bot='180px' if c else ('110px' if nav else '0')
        inner=f'{h}<div class="lst" style="top: {top}px; bottom: {bot}">{content}</div>{c}{nav or ""}'
    if view: inner=VBAR(*view)+f'<div class="vw">{inner}</div>'
    return f'<sc-if value="{{{{is_{k}}}}}" hint-placeholder-val="{{{{ {"true" if k=="fam" else "false"} }}}}">{inner}{over}</sc-if>'

# ---------- A · Family & profiles ----------
FAMSUB='<p class="sub" style="margin: 0 4px 4px; font-size: 15px">Profiles you look after, and people who can see yours.</p>'
YOU=sec('YOU','',per('AT','','Asha Test (you)','Your own profile',chev=False))
MANAGED=sec('PROFILES YOU MANAGE','Switch to any of these from the top of each tab.',
  per('ST','m','Mom · Sunita Test','Manager · Full access')+per('RT','r','Ravi · Ravi Test','Child · Guardian'))
PENDING=sec('PENDING','Nothing is shared until they allow it.',
  per('D','d','Dad <span class="pend">Pending</span>','Sent 18 Dec · expires 25 Dec',chev=False,acts=P2('Send Invite')+P2('Cancel Request'))+
  per('+','d','Second guardian for Ravi <span class="pend">Pending</span>','+91 •••••• 4567 · invited 19 Dec',chev=False,acts=P2('Cancel Invite'))+
  per('G','d','Grandma','Request expired',chev=False,acts=P2('Send Again')))
ADD=lambda off=False: f'<button class="btn{" off" if off else ""}" type="button" style="margin-top: 18px">{I["plus"]}Add Profile</button>'
WHOLINK='<div class="gc" style="margin-top: 12px">'+pr('eye','Who can see my profile','Only you',cls='lnk')+'</div>'
FAM=FAMSUB+YOU+MANAGED+ADD()+PENDING+WHOLINK
LIMIT=FAMSUB+YOU+sec('PROFILES YOU MANAGE','Switch to any of these from the top of each tab.',
  per('ST','m','Mom · Sunita Test','Manager · Full access')+per('RT','r','Ravi · Ravi Test','Child · Guardian')+per('MT','m','Dad · Mohan Test','Manager · View only')+per('GT','m','Grandma · Kamla Test','Manager · View only'))+sec('PENDING','',per('U','d','Uncle <span class="pend">Pending</span>','Sent 19 Dec',chev=False,acts=P2('Cancel Request')))+ADD(True)+'<p class="hint" style="text-align: center; margin-top: 8px">You can look after up to 5 profiles. Pending requests count too.</p>'
EMPTY=FAMSUB+YOU+'<div class="gc" style="margin-top: 16px; padding: 22px 18px; text-align: center"><span class="tile" style="width: 52px; height: 52px; border-radius: 16px; margin: 0 auto 12px; display: flex; align-items: center; justify-content: center; background: var(--btint); color: var(--act)">'+I['fam']+'</span><b style="display: block; font-size: 18px">Look after someone’s health</b><p style="font-size: 14px; line-height: 20px; color: var(--t2); margin-top: 6px">Manage a parent’s or child’s medicines, records and Emergency card from your phone. They stay in control of their own profile.</p>'+ADD()+'</div>'+WHOLINK
FAMROW=pr('fam','Family &amp; profiles','You manage 2 · 1 pending')
PROF=profile()
anchor='<div class="pr "><span class="tile ">'+I['lock']
assert anchor in PROF
PROF=PROF.replace(anchor,FAMROW+anchor,1).replace('34 years · Female','34 years · Female · <span style="color: var(--act); font-weight: 700">Switch</span>')
ADDSHEET='<div class="scrim"></div><div class="sheet" role="dialog" aria-label="Who do you want to add?"><div class="grab"></div><p class="sht">Who do you want to add?</p><div class="gc" style="margin-top: 14px">'+pr('phone','Someone with a phone number','An adult, like a parent. They allow it from their own phone.')+pr('child','A child','Under 18, without their own login.',tile='a')+'</div><div class="sbtns"><button class="btn2" type="button">Cancel</button></div></div>'
def adultform(sel=None,err=''):
    acc=''.join(rdr(t,sel==t,s) for t,s in [('Full access','Record doses, add records, keep their medicines up to date.'),('View only','See their medicines, records and Emergency card.')])
    rel=''.join(f'<span class="{"on" if t=="Parent" else ""}">{t}</span>' for t in ['Parent','Spouse or partner','Sibling','Grandparent','Other'])
    bad=' bad' if err else ''
    return f'''<p class="lab">What do you call them?</p><div class="inp">Mom</div><p class="hint">Shown in your app only.</p>
<p class="lab">What’s their mobile number?</p><div class="row2"><div class="inp" style="flex: none; width: 92px; font-weight: 600">+91 ▾</div><div class="inp{bad}" style="flex: 1">{"98765 43210" if err else "90000 07788"}</div></div>{f'<p class="err">{err}</p>' if err else ''}
<p class="lab">How are they related to you? <span style="color: var(--t2); font-weight: 500">(optional)</span></p><div class="chips">{rel}</div>
<p class="lab">What access are you asking for?</p><div class="gc">{acc}</div>'''
I['tickb']=ic('<path d="M5 12l5 5 9-10"></path>',18)
I['info']=ic('<circle cx="12" cy="12" r="9"></circle><path d="M12 11v6M12 7.5h.01"></path>',18)
SENT='<div class="hero2">'+BIG('tickb')+'<h2>Request sent</h2><p>If Mom uses Ayoreni, she’ll get a request to allow you. Otherwise you can send her an invite.</p></div>'+note('info','info','Nothing is shared until she allows it','The request expires in 7 days. You’ll find it under Pending in Family &amp; profiles.')
# ---------- C · consent on the adult's phone ----------
def consent(full=True,ask=False):
    rel='' if ask else '<p class="lab">How do you know Asha? <span style="color: var(--t2); font-weight: 500">(optional, only you see it)</span></p><div class="chips">'+''.join(f'<span>{t}</span>' for t in ['Child','Partner','Sibling','Other'])+'</div>'
    t='Asha asks for Full access' if ask else 'Asha Test wants to manage your profile'
    fa=f'<div class="rdr"><span class="rd{" on" if full else ""}"></span><span>Full access<div class="bul"><span>See your medicines, records and Emergency card</span><span>Record doses and add records for you</span><span>They can’t change your phone number, recovery code or delete your account</span></div></span></div>'
    vo=f'<div class="rdr"><span class="rd{"" if full else " on"}"></span><span>View only<div class="bul"><span>See your medicines, records and Emergency card</span><span>They can’t change anything</span></div></span></div>'
    opts=fa if ask else fa+vo
    q='What will they be able to do?' if not ask else 'What changes'
    sub='Asha asked for Full access. You can choose less.' if not ask else 'Asha has View only now.'
    return f'''<div style="display: flex; gap: 12px; align-items: center; margin: 4px 4px 0">{av("AT")}<div><b style="display: block; font-size: 22px; line-height: 27px; letter-spacing: -.02em">{t}</b><small style="display: block; font-size: 14px; color: var(--t2); margin-top: 3px">From +91 •••••• 3210</small></div></div>{rel}
<p class="mon">{q.upper()}</p><p class="msub">{sub}</p><div class="gc">{opts}</div>
<p class="hint" style="margin-top: 10px"><b style="color: var(--t1)">You stay in control.</b> Remove access any time in Who can see my profile. Conditions you’ve kept private stay hidden unless you share them.</p>'''
def otp(title,sub,n=3):
    boxes=''.join(f'<span class="{"f" if i==n else ""}">{d}</span>' for i,d in enumerate(['4','8','1','','','']))
    return f'<div class="hero" style="margin-top: 8px">{BIG("chat")}<h2>{title}</h2><p>{sub}</p></div><div class="otp">{boxes}</div><p class="hint" style="margin-top: 14px">Didn’t get it? Resend in 0:24 · or get a text message instead</p>'
DONEC='<div class="hero2">'+av('AT')+'<h2>Asha can now see your profile</h2><p>Full access. You can change or remove this any time in Privacy &amp; Security → Who can see my profile.</p></div>'
DECL='<div class="scrim"></div><div class="sheet" role="dialog" aria-label="Decline request"><div class="grab"></div><p class="sht">Decline Asha’s request?</p><p class="shs">Asha won’t see your profile. We won’t tell her you declined.</p><div class="ckr">'+'<span class="bx2"></span><span>Don’t let this number ask again<small style="display: block; color: var(--t2); font-size: 13px">You can undo this in Who can see my profile.</small></span></div><div class="sbtns"><button class="btn red" type="button" style="background: #D0101F; box-shadow: none">Decline</button><button class="btn2" type="button">Cancel</button></div></div>'
# ---------- D · Who can see my profile (Mom is the owner here) ----------
WHOSUB='<p class="sub" style="margin: 0 4px 4px; font-size: 15px">People who can see or manage your health record.</p>'
PEOPLE=sec('PEOPLE WITH ACCESS','',per('AT','','Asha Test','Manager · Full access · since 19 Dec',chev=False,acts=P2('Change')+P2('Remove',True))+per('KT','m','Kiran Test','Manager · View only · since 2 Dec',chev=False,acts=P2('Change')+P2('Remove',True)))
REQS=sec('REQUESTS FOR YOU','',per('MT','m','Meena Test','Asks for View only · From +91 •••••• 5512',chev=False,acts=P2('Allow')+P2('Decline')))
PRIVSH=sec('SHARE MY PRIVATE CONDITIONS WITH','Off means they can’t see conditions you’ve kept private.',swr('Asha Test','',on=False)+swr('Kiran Test','',on=False))
BLOCKED=sec('NUMBERS YOU’VE BLOCKED','These numbers can’t send you requests.',per('#','d','+91 •••••• 1122','Blocked 19 Dec',chev=False,val=P2('Unblock')))
WHO=WHOSUB+REQS+PEOPLE+PRIVSH+BLOCKED
WHOEMPTY=WHOSUB+'<div class="gc" style="margin-top: 16px; padding: 22px 18px; text-align: center"><span style="width: 52px; height: 52px; border-radius: 16px; margin: 0 auto 12px; display: flex; align-items: center; justify-content: center; background: var(--btint); color: var(--act)">'+I['lock']+'</span><b style="display: block; font-size: 18px">Only you can see your profile</b><p style="font-size: 14px; line-height: 20px; color: var(--t2); margin-top: 6px">If someone asks to manage your profile, you’ll get a request here to allow or decline.</p></div>'
CHANGE='<div class="scrim"></div><div class="sheet" role="dialog" aria-label="Change Asha’s access"><div class="grab"></div><p class="sht">Asha’s access</p><p class="shs">Choose what Asha can do in your profile.</p><div class="gc" style="margin-top: 12px">'+rdr('Full access',True,'Record doses, add records, keep medicines up to date')+rdr('View only',False,'See medicines, records and Emergency card')+'</div><div class="sbtns"><button class="btn" type="button">Save</button><button class="btn2" type="button">Cancel</button></div></div>'
REMOVE='<div class="scrim"></div><div class="sheet" role="dialog" aria-label="Remove access"><div class="grab"></div><p class="sht">Remove Asha’s access?</p><p class="shs">Asha won’t see your profile any more. Your records stay as they are.</p><div class="sbtns"><button class="btn" type="button" style="background: #D0101F; box-shadow: none">Remove</button><button class="btn2" type="button">Cancel</button></div></div>'
# ---------- E · switching ----------
TODAYR=IB('search','Search')+IB('bell','Notifications')
def doses(view_only=False,mine=False):
    mk='' if view_only else P2('Mark as Taken')
    T=lambda bg,c: f'<span style="width: 40px; height: 40px; border-radius: 12px; display: flex; align-items: center; justify-content: center; flex: none; background: var({bg}); color: var({c})">'+I['pill']+'</span>'
    by='' if mine else ' · by Asha'
    return ('<p class="mon">MORNING</p><div class="gc"><div class="dose">'+T('--ttint','--tl')+f'<span class="tx"><b>Testmed A 500 mg</b><small><span class="ok">Taken 8:05 AM</span>{by}</small></span></div>'
      +'<div class="dose">'+T('--ambb','--amb')+'<span class="tx"><b>Testmed C 5 mg</b><small>½ tablet · 7:30 AM · not confirmed yet</small></span>'+mk+'</div></div>'
      +'<p class="mon">AFTERNOON</p><div class="gc"><div class="dose">'+T('--btint','--act')+'<span class="tx"><b>Testmed B 10 mg</b><small>1 tablet · due 1:00 PM</small></span></div></div>')
TIPSW='<div class="note n-info" style="margin: 0 0 8px">'+I['info']+'<span><b>Tap your picture to switch between profiles</b>You now look after Mom. Your own profile is always one tap away.</span></div>'
MYTODAY='<p class="sub" style="margin: 0 4px 6px; font-size: 15px">Saturday, 20 December</p>'+doses(mine=True)
SWITCHSHEET='<div class="scrim"></div><div class="sheet" role="dialog" aria-label="Switch profile"><div class="grab"></div><p class="sht">Switch profile</p><div class="gc" style="margin-top: 14px">'+per('AT','','Asha (you)','Your profile',val='<span class="tk2">'+CHK+'</span>',chev=False)+per('ST','m','Mom','Full access',chev=False)+per('RT','r','Ravi','Child · Guardian',chev=False)+'</div><div class="gc" style="margin-top: 10px">'+pr('card','Your Emergency card',tile='r')+pr('fam','Family &amp; profiles')+'</div></div>'
TIP='<div class="note n-info" style="margin: 0 0 8px">'+I['info']+'<span><b>You’re now looking at Mom’s profile</b>Everything you do here is for Mom. Tap Switch Back to return to yours.</span></div>'
MOMTODAY=TIP+doses()
VOLINE='<div class="vo">'+I['eye']+'<span>View only · you can’t record or change anything for Mom.</span></div>'
VOTODAY=VOLINE+doses(True)
SWERR='<div class="note n-err" style="margin: 0 0 8px">'+I['alrg']+'<span><b>Couldn’t switch to Mom’s profile</b>Check your connection and try again.<br><span class="pl2" style="margin-top: 8px; background: var(--card)">Try Again</span></span></div>'+MYTODAY
MOMPROF='<div class="phd"><span class="av m" style="width: 52px; height: 52px; font-size: 19px">ST</span><span class="tx"><b>Sunita Test</b><small>62 years · Female</small></span></div>'+grp('MOM’S HEALTH',[pr('body','Health Details','158 cm · 64 kg · Blood group O+'),pr('alrg','Allergies &amp; Reactions','1 allergy',tile='a'),pr('cont','Emergency contact','Asha Test · Daughter',tile='t')])+'<p class="hint" style="margin-top: 14px">Only Mom can change her name, date of birth, phone number and account settings.</p>'
MOMREC=('<div class="inp" style="height: 46px; border-radius: 999px; gap: 8px; color: var(--t3)">'+I['search']+'Search Mom’s records</div>'
 +'<p class="mon">DECEMBER 2026</p><div class="gc">'+pr('doc','Prescription · Dr. Rao','18 Dec · 3 medicines · <span style="color: var(--amb); font-weight: 600">Not checked yet</span>')+pr('doc','Lab Report · City Diagnostics','12 Dec · 8 results · Added by Asha')+'</div>'
 +'<p class="mon">NOVEMBER 2026</p><div class="gc">'+pr('doc','Discharge summary · City Hospital','28 Nov · Checked by Asha')+pr('doc','Vaccination · City Clinic','3 Nov · 1 dose')+'</div>')
BELL='<div class="gc">'+''.join(f'<div class="bell"><span class="tile{" a" if a else ""}" style="width: 36px; height: 36px; border-radius: 10px; display: flex; align-items: center; justify-content: center; flex: none; background: var({"--ambb" if a else "--btint"}); color: var({"--amb" if a else "--act"})">{I[i]}</span><span class="tx">{"<span class=\"for\">"+f+"</span>" if f else ""}<b>{t}</b><small>{s}</small></span></div>' for i,f,t,s,a in [
 ('pill','For Ravi','Ravi’s 8:00 AM dose isn’t confirmed yet','8:30 AM',True),
 ('doc','For Mom','Your prescription is ready to check','Yesterday',False),
 ('pill','','Testmed A 500 mg · time for your 8:00 AM dose','8:00 AM',False),
 ('fam','','Handover started for Ravi','Yesterday · Ravi can take over from 3 Mar, 9:40 PM',False)])+'</div>'
LOCK='<div class="lock"></div>'+'<div class="lock" style="background: none; z-index: 2"><div class="tm"><small>Saturday 20 December</small><b>8:31</b></div>'+''.join(f'<div class="ln" style="top: {t}px"><span class="li2"><img src="/_blob/e4f41c853a2d63dfe718d8db35175a37" alt="" style="width: 26px"></span><span class="tx"><small><span>AYORENI</span><span>{w}</span></small><b>{h}</b><p>{p}</p></span></div>' for t,w,h,p in [
 (330,'now','A dose isn’t confirmed yet','Open Ayoreni to check.'),
 (420,'8:00 AM','Time for medicines','Open Ayoreni to see which ones.'),
 (510,'Yesterday','Update about your profile','Open Ayoreni to see it.')])+'</div>'
# ---------- F · per-link settings ----------
def linkhead(i,c,n,s): return f'<div style="display: flex; gap: 12px; align-items: center; margin: 0 4px">{av(i,c)}<div><b style="display: block; font-size: 20px; line-height: 25px">{n}</b><small style="display: block; font-size: 14px; color: var(--t2)">{s}</small></div></div>'
MOMLINK=(linkhead('ST','m','Mom · Sunita Test','You manage this profile')
 +sec('YOUR ACCESS','',pr('ok','Full access','Only Mom can change this.',chev=False))
 +sec('MY ALERTS ABOUT MOM','These change only your alerts, never Mom’s.',swr('Medicine reminders','When it’s time for Mom’s medicines')+swr('Doses not confirmed yet','When Mom hasn’t confirmed a dose')+swr('Records to check','When Mom’s records need checking',on=False)+swr('Emergency card review','When Mom’s card needs a look',on=False))
 +sec('LOCK SCREEN','',pr('bell','Names on the lock screen','Hidden · follows your Notifications setting'))
 +'<button class="so" type="button" style="color: var(--err)">Stop Managing</button>')
VOLINK=(linkhead('MT','m','Dad · Mohan Test','You manage this profile')
 +sec('YOUR ACCESS','',pr('eye','View only','Only Dad can change this.',chev=False,val=P2('Ask for Full Access'))))
CONSRCPT=pr('ok','Parental consent','Given 2 Dec 2026 · +91 •••••• 7788',chev=False)
RAVILINK=(linkhead('RT','r','Ravi · Ravi Test','Child · 17 years · You’re a guardian')
 +sec('MY ALERTS ABOUT RAVI','These change only your alerts.',swr('Medicine reminders','When it’s time for Ravi’s medicines')+swr('Doses not confirmed yet','Always on for guardians',dis=True)+swr('Records to check','',on=False)+swr('Emergency card review','',on=False))
 +sec('GUARDIANS','Up to two. You can remove only yourself.',per('AT','','You · Asha Test','Guardian',chev=False)+per('+','d','+91 •••••• 4567 <span class="pend">Pending</span>','Invited 19 Dec',chev=False,acts=P2('Cancel Invite'))))
RAVILINK2=(sec('AI READING FOR RAVI','',swr('Let Ayoreni read Ravi’s documents','Off until you turn it on',on=False))
 +sec('RAVI’S DATA','',pr('dl','Download Ravi’s data','A copy of Ravi’s records and files')+CONSRCPT)
 +sec('TURNING 18','',pr('cake','Start Handover','Available from 1 Feb 2027, 30 days before Ravi turns 18',chev=False,cls='grey'))
 +'<button class="so" type="button" disabled style="color: var(--t3); opacity: .6">Stop Managing</button><p class="hint" style="text-align: center; margin-top: 0">Ravi needs at least one guardian. Your second guardian must accept first.</p>')
STOP='<div class="scrim"></div><div class="sheet" role="dialog" aria-label="Stop managing"><div class="grab"></div><p class="sht">Stop managing Mom’s profile?</p><p class="shs">You won’t see Mom’s profile any more. Mom keeps everything, and we’ll let her know.</p><div class="sbtns"><button class="btn" type="button" style="background: #D0101F; box-shadow: none">Stop Managing</button><button class="btn2" type="button">Cancel</button></div></div>'
# ---------- G · add a child ----------
CHILD=f'''<p class="lab">What’s your child’s name?</p><div class="inp">Ravi Test</div>
<p class="lab">When were they born?</p><div class="inp">03 / 03 / 2009</div><p class="hint">Must be under 18.</p>
<p class="lab">What’s their gender?</p><div class="chips">{"".join(f'<span class="{"on" if t=="Male" else ""}">{t}</span>' for t in ["Male","Female","Other","Self-describe","Prefer not to say"])}</div>
<p class="lab">How are you related to them?</p><div class="chips"><span class="on">Parent</span><span>Legal guardian</span></div>
<p class="lab">Your consent as their parent</p><div class="cons">[Parental consent wording — pending legal review]</div>
<div class="ckr on"><span class="bx2">{SMALLCHK}</span><span>I confirm I’m Ravi’s parent or legal guardian and I agree to the above.</span></div>'''
# ---------- H · turning 18 ----------
NOTICE=('<div class="hcard"><b>Ravi turns 18 on 3 Mar</b><p>Ravi can then take over their own profile. Start the handover when you’re ready.</p><div class="row3">'+P2('Start Handover')+'</div></div>'
 +linkhead('RT','r','Ravi · Ravi Test','Child · 17 years · You’re a guardian')
 +sec('GUARDIANS','',per('AT','','You · Asha Test','Guardian',chev=False)+per('RK','m','Rahul Test','Guardian',chev=False)))
HNUM='''<p class="sub" style="margin: 0 4px 6px; font-size: 15px">We’ll make a one-time code for Ravi. Ravi uses it on their own phone to take over.</p>
<p class="lab">What’s Ravi’s mobile number?</p><div class="row2"><div class="inp" style="flex: none; width: 92px; font-weight: 600">+91 ▾</div><div class="inp" style="flex: 1">90000 02233</div></div><p class="hint">Ravi signs in with this number.</p>'''
HPEND=('<div class="hcard i"><b>Handover started 2 Mar</b><p>Ravi can take over from 3 Mar, 9:40 PM. The code works until 16 Mar.</p><div class="row3">'+P2('Cancel Handover',True)+'</div></div>'
 +linkhead('RT','r','Ravi · Ravi Test','17 years · You’re a guardian')
 +sec('GUARDIANS','',per('AT','','You · Asha Test','Guardian · started the handover',chev=False)+per('RK','m','Rahul Test','Guardian',chev=False)))
HPENDO=('<div class="hcard i"><b>Asha started a handover 2 Mar</b><p>Ravi can take over from 3 Mar, 9:40 PM. If you don’t agree, you can stop it.</p><div class="row3">'+P2('Object',True)+'</div></div>'
 +linkhead('RT','r','Ravi · Ravi Test','17 years · You’re a guardian'))
OBJECT='<div class="scrim"></div><div class="sheet" role="dialog" aria-label="Object"><div class="grab"></div><p class="sht">Object to this handover?</p><p class="shs">It will be stopped and the code will stop working. Asha will be told.</p><div class="sbtns"><button class="btn" type="button" style="background: #D0101F; box-shadow: none">Object</button><button class="btn2" type="button">Cancel</button></div></div>'
def claim(err=''):
    b=' bad' if err else ''
    return ('<div class="hero" style="margin-top: 4px">'+BIG('fam')+'<h2>Take over your health record</h2><p>Your parents kept your health record in Ayoreni. It’s yours now.</p></div>'
     +f'<p class="lab">What’s your date of birth?</p><div class="inp{b}">03 / 03 / 2009</div>'
     +f'<p class="lab">What’s your handover code?</p><div class="inp{b}" style="font-family: ui-monospace, Menlo, monospace; letter-spacing: .1em">{"K7QF-29XB" if err else "K7QF-29XD"}</div><p class="hint">8 letters and numbers · the dash is optional</p>'
     +(f'<p class="err">{err}</p>' if err else ''))
KEEPS=('<p class="sub" style="margin: 0 4px 10px; font-size: 15px">Choose for each person. You can change this later in Who can see my profile.</p>'
 +'<div class="gc">'+''.join(f'<div class="per" style="flex-wrap: wrap">{av(i,c)}<span class="tx"><b>{n}</b><small>Guardian until now</small></span><div class="three" style="flex-basis: 100%"><span>Full access</span><span>View only</span><span class="rm">Remove</span></div></div>' for i,c,n in [('AT','','Asha Test'),('RK','m','Rahul Test')])+'</div>'
 +note('info','info','Until you tap Done','Your guardians can’t see your profile.')+'<p class="hint" style="text-align: center; margin-top: 14px">Choose for each person to continue.</p>')
TAKING='<div class="hero2">'+av('RT','r')+'<h2>Ravi is taking over their profile</h2><p>You’ll get access again only if Ravi chooses.</p></div>'
HASACCT='<div class="hero2">'+BIG('info')+'<h2>You already have an Ayoreni account</h2><p>Taking over your old record into it isn’t available yet. Your parent can keep looking after your old record until it is.</p></div>'
# ---------- edges ----------
REMOVED='<div class="hero2">'+av('ST','m')+'<h2>You no longer have access to Mom’s profile</h2><p>Mom removed your access. Mom’s details and reminders have been removed from this phone.</p></div>'
PAUSED='<div class="hero2">'+av('ST','m')+'<h2>Mom’s profile isn’t available</h2><p>You can’t view Mom’s profile right now because her account is paused or closing.</p></div>'
SOLE='<div class="scrim"></div><div class="sheet" role="dialog" aria-label="Ravi’s profile"><div class="grab"></div><p class="sht">Ravi’s profile will be deleted too</p><p class="shs">You’re Ravi’s only guardian. Add a second guardian first to keep it.</p><div class="sbtns"><button class="btn" type="button">Invite a Second Guardian</button><button class="btn2" type="button" style="color: var(--err)">Delete Anyway</button><button class="btn2" type="button">Cancel</button></div></div>'
SETT=g['g']['settings']()
I['clock']=ic('<circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path>',18)
HCODE=('<div class="hero" style="margin-top: 4px">'+BIG('key')+'<h2>Give this code to Ravi</h2><p>It won’t be shown again. Give it only to Ravi: anyone with this code and Ravi’s date of birth can take over.</p></div>'
 +'<div class="code"><b>K7QF-29XD</b><button class="pl2" type="button">'+I['copy']+'&nbsp;Copy Code</button></div>'
 +note('info','clock','Ravi can take over from 3 Mar, 9:40 PM','Because Ravi has two guardians, there’s a 24-hour wait. The code works for 14 days.'))
MOMV=('Mom','ST','Full access'); MOMVO=('Dad','MT','View only'); RAVV=('Ravi','RT','Guardian')
FT='Family &amp; profiles'; WT='Who can see my profile'
S=[
 # A
 ('fam','A · Family & profiles',scr('fam',FT,FAM)),
 ('famempty','A · Only you',scr('famempty',FT,EMPTY)),
 ('famlimit','A · At the limit (5)',scr('famlimit',FT,LIMIT)),
 ('profrow','Profile tab · new row',scr('profrow','',PROF,nav=NAVP,back=False,top=64)),
 ('addsheet','B · Who do you want to add?',scr('addsheet',FT,FAM,over=ADDSHEET)),
 ('addadult','B1 · Add an adult (nothing preselected)',scr('addadult','Add a profile',adultform(),cta='Send Request',ctaoff=True)),
 ('addown','B1 · Your own number',scr('addown','Add a profile',adultform('Full access','That’s your own number.'),cta='Send Request',ctaoff=True)),
 ('sent','B2 · Request sent (same for any number)',scr('sent','',SENT,cta='Send Invite',cta2='Done',quiet=True)),
 # C
 ('consent','C · On Mom’s phone · request',scr('consent','',consent(),cta='Allow',cta2='Decline')),
 ('consentcode','C · Allow · code',scr('consentcode','',otp('To make sure it’s really you','Enter the code we sent on WhatsApp to your number +91 •••••• 7788'))),
 ('consentdone','C · Allowed',scr('consentdone','',DONEC,cta='Done',back=False)),
 ('decline','C · Decline',scr('decline','',consent(),cta='Allow',cta2='Decline',over=DECL)),
 ('askfull','C · Asha asks for Full access',scr('askfull','',consent(ask=True),cta='Allow',cta2='Decline')),
 # D
 ('who','D · Who can see my profile (Mom)',scr('who',WT,WHO)),
 ('whochange','D · Change access',scr('whochange',WT,WHO,over=CHANGE)),
 ('whoremove','D · Remove access',scr('whoremove',WT,WHO,over=REMOVE)),
 ('whoempty','D · Only you',scr('whoempty',WT,WHOEMPTY)),
 # E
 ('today','E · Today · switcher tip (first time)',scr('today','Today',TIPSW+MYTODAY,nav=NAVT,back=False,switch=('AT',''),right=TODAYR)),
 ('switch','E · Switch profile',scr('switch','Today',MYTODAY,nav=NAVT,back=False,switch=('AT',''),right=TODAYR,over=SWITCHSHEET)),
 ('momtoday','E · Viewing Mom · first time',scr('momtoday','Today',MOMTODAY,nav=NAVT,back=False,switch=('ST','m'),right=TODAYR,view=MOMV)),
 ('votoday','E · View only (Dad)',scr('votoday','Today',VOTODAY,nav=NAVT,back=False,switch=('MT','m'),right=TODAYR,view=MOMVO)),
 ('momrec','E · Mom’s Records · switcher + search',scr('momrec','Records',MOMREC,nav=nav('Records'),back=False,switch=('ST','m'),view=MOMV)),
 ('momprof','E · Mom’s Profile tab',scr('momprof','Profile',MOMPROF,nav=NAVP,back=False,switch=('ST','m'),view=MOMV)),
 ('switcherr','E · Couldn’t switch',scr('switcherr','Today',SWERR,nav=NAVT,back=False,switch=('AT',''),right=TODAYR)),
 ('bell','Bell · “For Mom” items',scr('bell','Notifications',BELL)),
 ('lock','Lock screen · names off',scr('lock','',LOCK,raw=True)),
 # F
 ('momlink','F · Mom (Full access)',scr('momlink','',MOMLINK)),
 ('volink','F · Dad (View only)',scr('volink','',VOLINK)),
 ('stop','F · Stop managing',scr('stop','',MOMLINK,over=STOP)),
 ('ravilink','F · Ravi (child) · top',scr('ravilink','',RAVILINK)),
 ('ravilink2','F · Ravi (child) · scrolled',scr('ravilink2','',RAVILINK2,top=64,back=False)),
 # G
 ('child','G · Add a child',scr('child','Add a child',CHILD,cta='Create Profile')),
 ('childcode','G · Confirm with a code',scr('childcode','',otp('Confirm it’s you','Enter the code we sent on WhatsApp to your number +91 •••••• 7788. Ravi’s profile is created after this.'))),
 # H
 ('notice','H · 30 days before 18',scr('notice','',NOTICE)),
 ('hnum','H · Start Handover · number',scr('hnum','Start the handover',HNUM,cta='Continue')),
 ('hcode','H · Handover code (shown once)',scr('hcode','',HCODE,cta='Done',back=False)),
 ('hpend','H · Pending · guardian who started',scr('hpend','',HPEND)),
 ('hobject','H · Other guardian · Object',scr('hobject','',HPENDO,over=OBJECT)),
 ('claim','H · Ravi’s phone · claim',scr('claim','',claim(),cta='Continue')),
 ('claimerr','H · Details don’t match',scr('claimerr','',claim('Those details do not match. 2 tries left.'),cta='Continue')),
 ('keeps','H · Who keeps access?',scr('keeps','Who keeps access?',KEEPS,cta='Done',ctaoff=True,back=False)),
 ('taking','H · Guardian while Ravi decides',scr('taking','',TAKING,cta='OK',back=False)),
 ('hasacct','H · Ravi already has an account',scr('hasacct','',HASACCT,cta='OK',back=False)),
 # edges
 ('removed','Edge · Access removed',scr('removed','',REMOVED,cta='OK',back=False)),
 ('paused','Edge · Owner paused or closing',scr('paused','',PAUSED,cta='OK',back=False)),
 ('soledel','Edge · Sole guardian deletes account',scr('soledel','Settings',SETT,over=SOLE)),
]
keys=[x[0] for x in S]; assert len(set(keys))==len(keys)
parts=''.join(x[2] for x in S)
body='<div class="{{rootCls}}">\n'+MESH+'\n'+SBAR.format(t='8:31')+parts+'\n<div class="home"></div>\n</div>'
props='{"theme":{"editor":"enum","options":["light","dark"],"default":"light"},"state":{"editor":"enum","options":'+str(keys).replace("'",'"')+',"default":"fam"},"$preview":{"width":402,"height":874}}'
logic='''    const t = this.props.theme ?? 'light';
    const s = this.props.state ?? 'fam';
    const view = ['momtoday','votoday','momprof'].includes(s);
    return {
      rootCls: 'fp' + (t === 'dark' ? ' dark' : '') + (view ? ' vtop' : '') + (s === 'lock' ? ' lk' : ''),
'''+''.join(f"      is_{k}: s === '{k}',\n" for k in keys)+'''    };'''
open(OUT,'w').write(page('PR-06 Family profiles','fp',extra,body,props,logic))
LABELS=[(x[0],x[1]) for x in S]
