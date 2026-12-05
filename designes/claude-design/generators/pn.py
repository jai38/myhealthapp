# PR-05 Notifications (v1.1) — run: python3 -I pn.py <out.dc.html> <generators dir>
import sys
src=open(sys.argv[2]+'/pv.py').read()
g={'__name__':'x','sys':sys}; exec(src[:src.index("T='Privacy")],g)
for k in ['ic','MESH','SBAR','page','NAVP','NAVT','BACKB','I','grp','BIG','pr','sw','swrow','note','sheet','TOAST','hscr','profile']: globals()[k]=g[k]
settings=None
psrc=open(sys.argv[2]+'/pf.py').read(); pg={'__name__':'x','sys':sys}; exec(psrc[:psrc.index("def li(")],pg); settings=pg['settings']
I['shield']=I['ok']
CHEVR=g['CHEVR']
extra=g['extra'].replace('.pv','.pn')+'''
.pn .ghost2{opacity:.45}
.pn .nprev{margin:10px 2px 0;padding:12px 14px;border-radius:20px;background:rgba(240,243,248,.92);border:1px solid var(--hair);display:flex;gap:11px;align-items:flex-start;color:#0F172A}
.pn.dark .nprev{background:rgba(52,58,70,.85);color:#F1F5F9;border-color:transparent}
.pn .nprev img{width:34px;height:34px;border-radius:9px;background:#fff;padding:3px;flex:none}
.pn .nprev .nt{flex:1;min-width:0}.pn .nprev .nh{display:flex;justify-content:space-between;font-size:12px;opacity:.6;font-weight:600;letter-spacing:.02em}
.pn .nprev b{display:block;font-size:15px;margin-top:2px}.pn .nprev small{display:block;font-size:13px;opacity:.75;margin-top:1px}
.pn .plab2{font-size:13px;font-weight:600;color:var(--t2);margin:12px 4px 0}
.pn .lnk2{color:var(--act);font-weight:700}
.pn .mchev{display:flex;color:var(--t3);margin-right:2px}
.pn .ckr{display:flex;gap:12px;align-items:flex-start;padding:12px 14px;font-size:15px;line-height:21px}
.pn .ckr+.chk{border-top:1px solid var(--hair)}
.pn .ckr .ci{width:26px;height:26px;border-radius:50%;display:flex;align-items:center;justify-content:center;flex:none;margin-top:-1px}
.pn .ckr .ci.ok{background:var(--okb);color:var(--ok)}.pn .ckr .ci.no{background:var(--ambb);color:var(--amb)}.pn .ckr .ci.i{background:var(--btint);color:var(--act)}
.pn .ckr small{display:block;font-size:13px;color:var(--t2);margin-top:1px}
.pn .ckr .nb2{display:inline-block;margin-top:7px;height:32px;line-height:32px;padding:0 13px;border-radius:999px;background:var(--btint);color:var(--act);font-size:13px;font-weight:700}
.pn .lk{position:absolute;inset:0;background:linear-gradient(160deg,#1B3B6F,#0A1A33 55%,#0D3B3A);z-index:6}
.pn .lki{position:absolute;left:138px;top:11px;width:126px;height:37px;border-radius:20px;background:#000;z-index:7}
.pn .lkt{position:absolute;left:0;right:0;top:110px;text-align:center;color:#fff;z-index:7}
.pn .lkt small{display:block;font-size:18px;font-weight:600;opacity:.85}.pn .lkt b{display:block;font-size:84px;line-height:92px;font-weight:700;letter-spacing:-.02em}
.pn .lkn{position:absolute;left:12px;right:12px;z-index:7}
.pn .lkn .nprev{background:rgba(255,255,255,.72);backdrop-filter:blur(30px);color:#0F172A;margin:0 0 8px}
.pn .lkl{position:absolute;left:0;right:0;z-index:2;text-align:center;font-size:12px;color:rgba(255,255,255,.75)}
.pn .tdy2{border-radius:18px;background:var(--ambb);padding:14px;margin-top:12px;display:flex;gap:10px}
.pn .tdy2 b{display:block;font-size:15px;color:var(--t1)}.pn .tdy2 p{font-size:14px;line-height:20px;color:var(--t2);margin-top:2px}
.pn .tdy2 .acts{display:flex;gap:8px;margin-top:10px}.pn .tdy2 .acts span{height:32px;line-height:32px;padding:0 13px;border-radius:999px;background:var(--card);color:var(--act);font-size:13px;font-weight:700}
.pn .tdy2 .acts span.q{background:none;color:var(--t2)}
'''
LOGO='<img src="/_blob/e4f41c853a2d63dfe718d8db35175a37" alt="">'
def nprev(title,sub='',when='now'):
    return f'<div class="nprev">{LOGO}<div class="nt"><div class="nh"><span>AYORENI</span><span>{when}</span></div><b>{title}</b>{"<small>"+sub+"</small>" if sub else ""}</div></div>'
BLOCKED=note('amb','bell','Reminders can’t reach you','Turn on notifications for Ayoreni in your phone’s settings.','Open Phone Settings').replace('margin-top:14px','margin-top:0')
LATE=note('amb','bell','Reminders may arrive late on this phone','Allow Ayoreni to set alarms and reminders.','Open Phone Settings').replace('margin-top:14px','margin-top:0')
def rem(multi=False,thison=True,meds='On for 3 of 5 medicines',test=True):
    rows=[]
    if multi: rows.append(swrow('phone','Reminders on this phone','Medicine and record reminders ring on this phone' if thison else 'Reminders ring on iPhone 15',on=thison))
    rows.append(pr('bell','Medicine reminders',meds))
    if test: rows.append(pr('bell','Send a Test Reminder',cls='lnk',chev=False))
    rows.append(pr('help','Reminders not arriving?'))
    return grp('REMINDERS',rows)
def lockgrp(on=False):
    p=nprev('Time for Testmed A 500 mg' if on else 'Time for your medicine','' if on else 'Open Ayoreni to see which ones')
    return grp('LOCK SCREEN',[swrow('lock','Show medicine names','On' if on else 'Off',on=on)])+f'<p class="plab2">What you’ll see</p>{p}<p class="foot">Your phone’s own preview settings also apply.</p>'
ACC=grp('ACCOUNT ALERTS',[pr('shield','Security and account','New-phone sign-ins, your download being ready',val='Always on',chev=False)])+'<p class="foot">These keep your account safe, so they can’t be turned off.</p>'
def helpg(test=True):
    return '<p class="foot" style="margin-top: 14px">Sound and vibration follow your phone’s settings for Ayoreni.</p><p class="foot">Ayoreni never sends marketing or promotional notifications.</p><div style="height: 120px"></div>'
def main(top='',multi=False,thison=True,names=False,test=True):
    t=f'<div style="margin-bottom: 12px">{top}</div>' if top else ''
    return t+rem(multi,thison,test=test)+lockgrp(names)+ACC+helpg(test)
def med(name,times,on,sub2=''):
    s=times+(' · '+sub2 if sub2 else '')
    return swrow('bell',name,s,on=on).replace('<span class="sw',f'<span class="mchev">{CHEVR}</span><span class="sw',1)
MEDS=grp('',[med('Testmed A 500 mg','8:00 AM · 8:00 PM',True),med('Testmed B 10 mg','9:00 PM',True),med('Testmed C 250 mg','Every 6 hours','True' and True,'Every dose · <span class="lnk2">Change</span>'),med('Vitamin D3 1000 IU','8:00 AM',False),med('Testmed D 5 mg','2:00 PM',False)])+'<p class="foot">Only medicines you take on a schedule are listed. Tap a medicine to change its times.</p>'
EMPTY='<div class="gc" style="padding: 26px 18px; text-align: center"><p style="font-size: 16px; font-weight: 600">No medicines with a schedule yet.</p><span class="nb2" style="display: inline-block; margin-top: 12px; height: 36px; line-height: 36px; padding: 0 16px; border-radius: 999px; background: var(--btint); color: var(--act); font-size: 14px; font-weight: 700">Add Medicine</span></div>'
def chk(kind,t,s='',btn=''):
    ico={'ok':I['tick'],'no':'!','i':'i'}[kind]
    return f'<div class="ckr"><span class="ci {kind}">{ico}</span><span>{t}{"<small>"+s+"</small>" if s else ""}{"<br><span class=nb2>"+btn+"</span>" if btn else ""}</span></div>'
HELPA='<div class="gc">'+chk('no','Alarms &amp; reminders not allowed','Reminders may arrive late.','Open Phone Settings')+chk('i','Battery saver can stop reminders on some phones','','Steps for Xiaomi phones')+chk('ok','Notifications are on for Ayoreni')+'</div>'+grp('',[pr('bell','Send a Test Reminder',cls='lnk',chev=False)])
HELPI='<div class="gc">'+chk('i','Focus or Do Not Disturb can silence notifications','Medicine reminders are marked Time Sensitive, so they come through unless you turn that off for Ayoreni.','Open Phone Settings')+chk('ok','Notifications are on for Ayoreni')+'</div>'+grp('',[pr('bell','Send a Test Reminder',cls='lnk',chev=False)])
SETR=settings().replace('Medicine names hidden on lock screen','<span class="amb">Off for Ayoreni on this phone</span>')
TODAY='<div class="tdy"><b>Good morning, Asha</b><p>2 of 6 taken · next at 2:00 PM</p></div><div class="tdy2">'+I['bell'].replace('width="18"','width="18" style="flex:none;margin-top:2px;color:var(--amb)"')+'<div><b>Reminders can’t reach you</b><p>Notifications are off for Ayoreni on this phone.</p><div class="acts"><span>Fix This</span><span class="q">Not Now</span></div></div></div>'
def lock(names,keep=False):
    if keep:
        n=nprev('Open Ayoreni to keep your reminders going','Your reminders are set up to 7 Dec.','9:00 PM')
        return f'<div class="lk"></div><div class="lki"></div><div class="lkt"><small>Sunday 7 December</small><b>9:00</b></div><div class="lkn" style="top: 560px">{n}</div>'
    n=nprev('Time for Testmed A 500 mg','and 2 more','8:00 AM') if names else nprev('Time for your medicines','Open Ayoreni to see which ones','8:00 AM')
    return f'<div class="lk"></div><div class="lki"></div><div class="lkt"><small>Friday 5 December</small><b>8:00</b></div><div class="lkn" style="top: 560px">{n}</div>'
def raw(k,html):
    return f'<sc-if value="{{{{is_{k}}}}}" hint-placeholder-val="{{{{ false }}}}">{html}</sc-if>'
T='Notifications'
S=[
 ('main','All well',hscr('main',T,main())),
 ('blocked','Notifications off',hscr('blocked',T,main(top=BLOCKED,test=False))),
 ('late','Android · may arrive late',hscr('late',T,main(top=LATE))),
 ('second','Second phone · rings on iPhone 15',hscr('second',T,main(multi=True,thison=False))),
 ('nameson','Medicine names on',hscr('nameson',T,main(names=True))),
 ('namesconfirm','Show names · confirm',hscr('namesconfirm',T,main(),over=sheet('Show medicine names on the lock screen?','Anyone who sees your phone, or your watch, could see which medicines you take.','Show Names','Keep Hidden'))),
 ('testsent','Test reminder sent',hscr('testsent',T,main(),over=TOAST('Test sent. Check your notifications.'))),
 ('settingsrow','Settings row · blocked',hscr('settingsrow','Settings',SETR)),
 ('meds','Medicine reminders',hscr('meds','Medicine reminders',MEDS)),
 ('medsempty','Medicine reminders · empty',hscr('medsempty','Medicine reminders',EMPTY)),
 ('helpa','Not arriving? · Android',hscr('helpa','Reminders not arriving?',HELPA)),
 ('helpi','Not arriving? · iPhone',hscr('helpi','Reminders not arriving?',HELPI)),
 ('today','Today card (S06 v1.2)',hscr('today','Today',TODAY,navh=NAVT,big=True,back=False)),
 ('lockoff','Lock screen · names off (one per time; Snooze 15 min on long-press)',raw('lockoff',lock(False))),
 ('lockon','Lock screen · names on (same time, grouped)',raw('lockon',lock(True))),
 ('lockkeep','Lock screen · app not opened (last scheduled reminder)',raw('lockkeep',lock(False,True))),
]
keys=[x[0] for x in S]; assert len(set(keys))==len(keys)
body='<div class="{{rootCls}}">\n'+MESH+'\n'+SBAR.format(t='11:20')+''.join(x[2] for x in S)+'\n<div class="home"></div>\n</div>'
props='{"theme":{"editor":"enum","options":["light","dark"],"default":"light"},"state":{"editor":"enum","options":'+str(keys).replace("'",'"')+',"default":"main"},"$preview":{"width":402,"height":874}}'
logic='''    const t = this.props.theme ?? 'light';
    const s = this.props.state ?? 'main';
    return {
      rootCls: 'pn' + (t === 'dark' ? ' dark' : ''),
'''+''.join(f"      is_{k}: s === '{k}',\n" for k in keys)+'''    };'''
open(sys.argv[1],'w').write(page('PR-05 Notifications','pn',extra,body,props,logic))
LABELS=[(x[0],x[1]) for x in S]
