# PR-04 Privacy & Security (v1.1) — run: python3 -I pv.py <out.dc.html> <generators dir>
import sys
src=open(sys.argv[2]+'/pf.py').read()
g={'__name__':'x','sys':sys}; exec(src[:src.index("def li(")],g)
ic=g['ic']; MESH=g['MESH']; SBAR=g['SBAR']; page=g['page']; NAVP=g['NAVP']; NAVT=g['NAVT']; BACKB=g['BACKB']; I=g['I']; CHEVR=g['CHEVR']; profile=g['profile']; grp=g['grp']; BIG=g['BIG']
I['globe']=ic('<circle cx="12" cy="12" r="9"></circle><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"></path>',18)
I['shot']=ic('<rect x="3" y="5" width="18" height="14" rx="3"></rect><circle cx="12" cy="12" r="3"></circle><path d="M8 5l1.5-2h5L16 5"></path>',18)
I['clock']=ic('<circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path>',18)
pr0=g['pr']
def pr(*a,**k): return pr0(*a,**k)
extra=g['extra'].replace('.pf','.pv')+'''
.pv .sw.on{background:var(--act);border-color:var(--act)}.pv .sw.on:after{left:20px}
.pv .sw.dis{opacity:.4}
.pv .rdr{display:flex;align-items:center;gap:12px;padding:12px 14px;min-height:52px;font-size:16px;font-weight:500}
.pv .rdr+.rdr{border-top:1px solid var(--hair)}
.pv .rd{width:22px;height:22px;border-radius:50%;border:2px solid var(--fbd);flex:none}
.pv .rd.on{border:7px solid var(--act)}
.pv .rdr small{display:block;font-size:13px;color:var(--t2);font-weight:400}
.pv .amb{color:var(--amb);font-weight:600}
.pv .tp{display:inline-block;margin-left:8px;padding:2px 8px;border-radius:999px;background:var(--btint);color:var(--act);font-size:12px;font-weight:700;vertical-align:2px}
.pv .note .nb{display:inline-block;margin-top:8px;height:32px;line-height:32px;padding:0 13px;border-radius:999px;background:var(--card);color:var(--act);font-size:13px;font-weight:700}
.pv .foot{font-size:13px;line-height:18px;color:var(--t2);margin:10px 4px 0}
.pv .sysp{position:absolute;left:50%;top:330px;transform:translateX(-50%);width:230px;padding:22px 18px 18px;border-radius:26px;background:rgba(245,247,250,.96);backdrop-filter:blur(30px);z-index:30;text-align:center;box-shadow:0 20px 60px rgba(0,0,0,.25);color:#0F172A}
.pv.dark .sysp{background:rgba(40,44,52,.96);color:#F1F5F9}
.pv .sysp .fi{display:flex;justify-content:center;color:#0068EE;margin-bottom:10px}
.pv .sysp b{display:block;font-size:16px}.pv .sysp p{font-size:13px;line-height:18px;margin-top:6px;opacity:.75}
.pv .pill{height:32px;padding:0 13px;border-radius:999px;border:0;background:var(--btint);color:var(--act);font-family:inherit;font-size:14px;font-weight:700;flex:none}
.pv .done{font-size:14px;color:var(--t2);font-weight:600;flex:none}
.pv .btn.quiet{background:var(--btint);color:var(--act);box-shadow:none}
.pv .sysl{position:absolute;left:0;right:0;top:560px;text-align:center;font-size:12px;color:#fff;z-index:30;opacity:.85}
'''
FACEB=I['face'].replace('width="20" height="20"','width="54" height="54"')
AMB=lambda t:f'<span class="amb">{t}</span>'
def sw(on=True,dis=False): return f'<span class="sw{" on" if on else ""}{" dis" if dis else ""}"></span>'
def swrow(icon,t,sub,on=True,dis=False,tile=''):
    return f'<div class="pr{" ghost" if dis else ""}"><span class="tile {tile}">{I[icon]}</span><span class="tx"><b>{t}</b><small>{sub}</small></span>{sw(on)}</div>'
def rdr(t,on=False,s=''): return f'<div class="rdr"><span class="rd{" on" if on else ""}"></span><span>{t}{"<small>"+s+"</small>" if s else ""}</span></div>'
def note(kind,icon,b,t,btn=''):
    return f'<div class="note n-{kind}">'+I[icon]+f'<span><b>{b}</b>{t}'+(f'<br><span class="nb">{btn}</span>' if btn else '')+'</span></div>'
LINK='<div class="gc" style="margin-top: 12px">'+pr('dl','Download or delete your data',cls='lnk')+'</div>'
def main(lock='On · Face ID',code='Made 21 Nov',phones='This phone and 1 other',top=''):
    return top+grp('',[pr('lock','App lock',lock),pr('phone','Phone number','+91 •••••• 3210'),pr('key','Recovery code',code),pr('phones','Signed-in phones',phones)])+LINK
ROOTED=note('info','alrg','This phone’s security settings have been changed','This may have happened before you got it. Other apps may be able to read data on it. Ayoreni still works.','OK')
ROOTED='<div style="margin-bottom: 12px">'+ROOTED.replace('margin-top:14px','')+'</div>'
SCREEN_HELP='<p class="foot">Blocks screenshots and screen sharing of your health screens, including on video calls.</p>'
FOOT='<p class="foot" style="margin-top: 14px">App lock is set on each phone separately. Your face or fingerprint never leaves this phone.</p>'
def lockscr(on=True,nolock=False):
    top=note('info','lock','Set up a screen lock on your phone first','Ayoreni uses your phone’s own lock.','Open Phone Settings').replace('margin-top:14px','margin-top:0') if nolock else ''
    first=grp('',[swrow('lock','App lock','Only you can open it' if nolock else ('Face ID · only you can open it' if on else 'Off · uses Face ID'),on=on and not nolock,dis=nolock)])
    after=grp('LOCK AFTER',[rdr('Right away',True,'As soon as you leave Ayoreni'),rdr('After 1 minute'),rdr('After 5 minutes')]) if on and not nolock else ''
    shots=grp('SCREENSHOTS',[swrow('shot','Allow screenshots','Blocked on health screens',on=False)])+SCREEN_HELP
    return (f'<div style="margin-bottom: 12px">{top}</div>' if top else '')+first+after+shots+FOOT
CODEHERO='<div class="hero">'+BIG('key')+'<h2>Recovery code</h2><p>If you lose your phone or number, this code proves the account is yours.</p></div>'
def codescr(state):
    if state=='set':
        body='<div class="gc" style="margin-top: 16px"><div class="li">'+I['tick']+'<span>Made on 21 Nov 2026</span></div></div><p class="foot">Ayoreni can’t show your code again. If you’ve lost it, make a new one; the old one stops working.</p>'
    elif state=='none':
        body=note('amb','alrg','You don’t have a recovery code','Without it, getting back in after losing your phone or number goes through our support team.')
    elif state=='used':
        body=note('amb','alrg','You used your recovery code on 3 Dec','Make a new one so you can recover your account again.')
    else:
        body=note('amb','alrg','You made a new code today but didn’t confirm you saved it','If you didn’t save it, make another.')
    return CODEHERO+body
def dev(icon,name,sub,val='',this=False):
    t=name+('<span class="tp">This phone</span>' if this else '')
    return pr(icon,t,sub,val=val,chev=not this)
LOST=note('info','help','Lost a phone?','Sign it out here, then make a new recovery code.').replace('margin-top:14px','margin-top:0')
def phones(pixel=True,toast=False):
    rows=[dev('phone','iPhone 15','Signed in 16 Nov · Active now',this=True)]
    if pixel: rows.append(dev('phone','Pixel 7','Signed in 16 Nov',val='Last used 2 Dec'))
    rows.append(dev('globe','Web browser','Signed in 1 Dec',val='Active today'))
    return f'<div style="margin-bottom: 12px">{LOST}</div>'+grp('',rows)+'<button class="so" type="button">Sign Out All Other Phones</button>'
OFFLINE=f'<div style="margin-bottom: 12px">{LOST}</div>'+'<div class="gc" style="padding: 22px 16px; text-align: center"><p style="font-size: 16px; font-weight: 600">Can’t load phones while offline.</p><button class="pill" type="button" style="margin-top: 12px; height: 36px; padding: 0 16px; border-radius: 999px; border: 0; background: var(--btint); color: var(--act); font-family: inherit; font-size: 14px; font-weight: 700">Try Again</button></div>'
def sheet(title,sub,btn='',btn2='Cancel',red='',btnred=False,label='',redlast=''):
    r=f'<button class="so" type="button" style="color: var(--err); margin-top: 4px">{red}</button>' if red else ''
    b=f'<button class="btn{" red" if btnred else ""}" type="button">{btn}</button>' if btn else ''
    b2=f'<button class="btn2" type="button">{btn2}</button>' if btn2 else ''
    rl=f'<button class="btn2" type="button" style="color: var(--err)">{redlast}</button>' if redlast else ''
    return f'<div class="scrim"></div><div class="sheet" role="dialog" aria-label="{label or title}"><div class="grab"></div><p class="sht">{title}</p><p class="shs">{sub}</p>{r}<div class="sbtns">{b}{b2}{rl}</div></div>'
TOAST=lambda t:'<div class="toast"><span class="tk">'+I['tick']+f'</span>{t}</div>'
SYSP=lambda r:f'<div class="scrim"></div><div class="sysp"><span class="fi">{FACEB}</span><b>Face ID</b><p>{r}</p></div>'
AFTER='<div class="hero" style="margin-top: 8px">'+BIG('phones')+'<h2>Sign out phones you don’t have?</h2><p>You’ve signed in on this new phone. These are also signed in to your account.</p></div><div style="margin-top: 16px">'+grp('',[pr('phone','Pixel 7','Last used 2 Dec',val='<button class="pill" type="button">Sign Out</button>',chev=False),pr('globe','Web browser','Active today',val='<span class="done">Signed out</span>',chev=False)])+'</div>'
PROFR=profile().replace('App lock on · Recovery code set up','<span class="amb">Recovery code not set up</span>')
assert PROFR!=profile()
def hscr(k,title,content,navh=NAVP,cta='',cta2='',over='',big=False,back=True,quiet=False):
    hdr=f'<div class="hdr">{BACKB if back else ""}<h1{" class=\"ttl\"" if big else ""}>{title}</h1></div>' if title else (f'<div class="hdr">{BACKB}</div>' if back else '')
    c=(f'<div class="cta"><button class="btn{" quiet" if quiet else ""}" type="button">{cta}</button>'+(f'<button class="btn2" type="button">{cta2}</button>' if cta2 else '')+'</div>') if cta else ''
    bot='200px' if c else '0'
    top=116 if (title or back) else 64
    return f'<sc-if value="{{{{is_{k}}}}}" hint-placeholder-val="{{{{ {"true" if k=="main" else "false"} }}}}">{hdr}<div class="lst" style="top: {top}px; bottom: {bot}">{content}</div>{c}{navh or ""}{over}</sc-if>'
T='Privacy &amp; Security'
MK='Make a New Code'
S=[
 ('main','All good',hscr('main',T,main())),
 ('nocode','No code · app lock off',hscr('nocode',T,main(lock='Off',code=AMB('Not set up')))),
 ('codeusedrow','Code used up · row',hscr('codeusedrow',T,main(code=AMB('Used on 3 Dec · make a new one')))),
 ('rooted','Rooted phone card',hscr('rooted',T,main(top=ROOTED))),
 ('profilerow','Profile row · no code',hscr('profilerow','Profile',PROFR,big=True,back=False)),
 ('lock','App lock (screenshots row: Android only)',hscr('lock','App lock',lockscr())),
 ('lockoffst','App lock off',hscr('lockoffst','App lock',lockscr(on=False))),
 ('lockoff','Turn off app lock',hscr('lockoff','App lock',lockscr(),over=sheet('Turn off app lock?','Anyone who picks up this phone can open your health records.','Keep On','',redlast='Turn Off'))),
 ('nolock','No screen lock on phone',hscr('nolock','App lock',lockscr(on=False,nolock=True))),
 ('lockgone','Screen lock removed',hscr('lockgone','Today','<div class="tdy"><b>Good morning, Asha</b><p>2 medicines due today</p></div>',navh=NAVT,big=True,back=False,over=sheet('App lock is off','This phone no longer has a screen lock, so Ayoreni can’t lock. Set a screen lock, then turn app lock back on in Privacy &amp; Security.','Open Phone Settings','OK'))),
 ('code','Recovery code',hscr('code','',codescr('set'),navh=None,cta=MK,quiet=True)),
 ('codenone','Not set up',hscr('codenone','',codescr('none'),navh=None,cta='Set Up Recovery Code')),
 ('codeused','Used up',hscr('codeused','',codescr('used'),navh=None,cta=MK)),
 ('codeunconf','Not confirmed as saved',hscr('codeunconf','',codescr('unconf'),navh=None,cta=MK)),
 ('newcode','New code confirm',hscr('newcode','',codescr('set'),navh=None,cta=MK,quiet=True,over=sheet('Make a new code?','Your current code will stop working. You’ll see the new one once — save it before you continue.','Make New Code','Cancel'))),
 ('recheck','Then Face ID (phone’s own prompt; Ayoreni sets the reason)',hscr('recheck','',codescr('set'),navh=None,cta=MK,quiet=True,over=SYSP('Confirm it’s you to make a new recovery code'))),
 ('phones','Signed-in phones',hscr('phones','Signed-in phones',phones())),
 ('phonesheet','Another phone',hscr('phonesheet','Signed-in phones',phones(),over=sheet('Pixel 7','Signed in 16 Nov · Last used 2 Dec','','Close',red='Sign Out Pixel 7'))),
 ('signoutconf','Sign out a phone',hscr('signoutconf','Signed-in phones',phones(),over=sheet('Sign out Pixel 7?','Anyone using Pixel 7 will need to sign in again.','Sign Out','Cancel'))),
 ('signoutall','Sign out all others',hscr('signoutall','Signed-in phones',phones(),over=sheet('Sign out 2 other phones?','Pixel 7 and Web browser will need to sign in again.','Sign Out','Cancel'))),
 ('signedout','Signed out',hscr('signedout','Signed-in phones',phones(pixel=False),over=TOAST('Pixel 7 signed out'))),
 ('offline','Phones offline',hscr('offline','Signed-in phones',OFFLINE)),
 ('afternew','After new-phone sign-in',hscr('afternew','',AFTER,navh=None,cta='Done',back=False)),
]
keys=[x[0] for x in S]
assert len(set(keys))==len(keys)
parts=''.join(x[2] for x in S)
body='<div class="{{rootCls}}">\n'+MESH+'\n'+SBAR.format(t='11:20')+parts+'\n<div class="home"></div>\n</div>'
props='{"theme":{"editor":"enum","options":["light","dark"],"default":"light"},"state":{"editor":"enum","options":'+str(keys).replace("'",'"')+',"default":"main"},"$preview":{"width":402,"height":874}}'
logic='''    const t = this.props.theme ?? 'light';
    const s = this.props.state ?? 'main';
    return {
      rootCls: 'pv' + (t === 'dark' ? ' dark' : ''),
'''+''.join(f"      is_{k}: s === '{k}',\n" for k in keys)+'''    };'''
open(sys.argv[1],'w').write(page('PR-04 Privacy & Security','pv',extra,body,props,logic))
LABELS=[(x[0],x[1]) for x in S]
