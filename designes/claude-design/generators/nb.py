# NB-01 Notification centre (v1.1) — run: python3 -I nb.py <out.dc.html> <generators dir>
import sys
src=open(sys.argv[2]+'/pv.py').read()
g={'__name__':'x','sys':sys}; exec(src[:src.index("T='Privacy")],g)
for k in ['ic','MESH','SBAR','page','NAVP','BACKB','I','grp','pr','sheet','TOAST','CHEVR']: globals()[k]=g[k]
pf=open(sys.argv[2]+'/pf.py').read(); pg={'__name__':'x','sys':sys}; exec(pf[:pf.index("def li(")],pg); NAVT=pg['nav']('Today')
extra=g['extra'].replace('.pv','.nb')+'''
.nb .ssub{font-size:13px;line-height:18px;color:var(--t2);margin:-2px 4px 6px}
.nb .ni{display:flex;align-items:flex-start;gap:11px;padding:12px 8px 12px 12px;position:relative}
.nb .ni+.ni{border-top:1px solid var(--hair)}
.nb .ni .t{width:36px;height:36px;border-radius:11px;display:flex;align-items:center;justify-content:center;flex:none}
.nb .t.b{background:var(--btint);color:var(--act)}.nb .t.a{background:var(--ambb);color:var(--amb)}.nb .t.g{background:var(--okb);color:var(--ok)}.nb .t.n{background:var(--off);color:var(--t2)}
.nb .ni .tx{flex:1;min-width:0}.nb .ni b{display:block;font-size:15.5px;line-height:20px;font-weight:700}.nb .ni.isread b{font-weight:600}
.nb .ni small{display:block;font-size:13px;line-height:18px;color:var(--t2);margin-top:2px}
.nb .ni .tm{font-size:12px;color:var(--t2);margin-top:3px}
.nb .ni .dot{position:absolute;left:4px;top:24px;width:7px;height:7px;border-radius:50%;background:var(--act)}
.nb .ni .mn{width:44px;height:44px;margin:-6px -4px 0 0;border-radius:50%;display:flex;align-items:center;justify-content:center;color:var(--t2);font-size:18px;font-weight:800;flex:none;letter-spacing:1px}
.nb .ni .qb{display:inline-block;margin-top:8px;height:40px;line-height:40px;padding:0 16px;border-radius:999px;background:var(--btint);color:var(--act);font-size:13px;font-weight:700;margin-right:6px}
.nb .ni.isdone{opacity:.62}.nb .ni.isdone b{font-size:14px;font-weight:600}
.nb .grp2{display:flex;justify-content:space-between;align-items:center;margin:16px 4px 4px}.nb .grp2 b{font-size:12px;font-weight:700;letter-spacing:.06em;color:var(--t2)}
.nb .ttop{display:flex;justify-content:space-between;align-items:center;position:absolute;top:58px;left:16px;right:16px;z-index:4}
.nb .ttop .lg{display:flex;align-items:center;gap:7px;font-weight:700;letter-spacing:.22em;font-size:12px;color:var(--t2)}.nb .ttop .lg img{width:30px}
.nb .ttop .ics{display:flex;gap:8px}.nb .ttop .ib{position:relative;width:44px;height:44px;border-radius:50%;background:var(--card);border:1px solid var(--bd);box-shadow:var(--sh);display:flex;align-items:center;justify-content:center;color:var(--t1)}
.nb .ttop .bdg{position:absolute;top:-3px;right:-3px;min-width:20px;height:20px;padding:0 5px;border-radius:999px;background:#D0101F;color:#fff;font-size:12px;font-weight:800;display:flex;align-items:center;justify-content:center;border:2px solid var(--bg)}
.nb .hdact{margin-left:auto;display:flex;gap:8px;align-items:center}.nb .hdact span{font-size:14px;font-weight:700;color:var(--act)}
.nb .ce{text-align:center;padding:40px 20px}.nb .ce .ic2{width:64px;height:64px;border-radius:20px;background:var(--okb);color:var(--ok);display:inline-flex;align-items:center;justify-content:center;margin-bottom:14px}
.nb .ce b{display:block;font-size:20px}.nb .ce p{font-size:14px;color:var(--t2);margin-top:6px}
.nb .ofl{font-size:13px;color:var(--t2);margin:0 4px 8px;padding:8px 12px;border-radius:12px;background:var(--off)}
'''
BELL=ic('<path d="M6 16V11a6 6 0 0112 0v5l2 2H4z"></path><path d="M10 20a2 2 0 004 0"></path>',20)
SRCH=ic('<circle cx="11" cy="11" r="7"></circle><path d="M20 20l-3.5-3.5"></path>',20)
GEAR=I['gear']
LOGO='<img src="/_blob/e4f41c853a2d63dfe718d8db35175a37" alt="">'
D=dict(doc=I['doc'],pill=ic('<rect x="3" y="9" width="18" height="7" rx="3.5" transform="rotate(-45 12 12.5)"></rect><path d="M9.5 10l5 5"></path>',18),phone=I['phone'],key=I['key'],dl=I['dl'],bell=I['bell'],cond=ic('<rect x="6" y="4" width="12" height="17" rx="2.5"></rect><path d="M9.5 4V3h5v1"></path><path d="M8.5 13h2l1.2-2.5 1.6 5 1.2-2.5h1"></path>',18),em=ic('<path d="M12 4v16M4 12h16"></path>',18),tick=I['tick'],cal=I['cal'],law=I['doc'])
def ni(icon,col,title,det,tm,unread=True,qb='',done=False):
    q=''.join(f'<span class="qb">{x}</span>' for x in (qb if isinstance(qb,tuple) else (qb,))) if qb else ''
    cls='ni'+('' if unread else ' isread')+(' isdone' if done else '')
    return f'<div class="{cls}">{"<span class=dot></span>" if unread and not done else ""}<span class="t {col}">{D[icon]}</span><span class="tx"><b>{title}</b><small>{det}</small><div class="tm">{tm}</div>{q}</span>{"" if done else "<span class=mn>⋯</span>"}</div>'
def card(*r): return '<div class="gc">'+''.join(r)+'</div>'
INTRO='<p class="ssub" style="margin: 0 4px 10px; font-size: 14px">Things to check and updates about your account.</p>'
ATT_H='<div class="grp2" style="margin-top: 0"><b>NEEDS YOUR ATTENTION</b><span style="font-size: 14px; font-weight: 700; color: var(--act)">Mark All as Read</span></div>'
ATT_H0='<p class="mon" style="margin-top: 0">NEEDS YOUR ATTENTION</p><p class="ssub">Tap to sort these out.</p>'
UPD_H='<p class="mon">UPDATES</p><p class="ssub">For your information.</p>'
A1=ni('doc','b','Your prescription is ready to check','Dr. Rao · 7 Dec · 3 medicines','2 h ago')
A2=ni('pill','a','Testmed A course ended today','Still taking it?','5 h ago',qb=('Extend','I’ve Finished'))
A3=ni('phone','a','Signed in on a new phone · Pixel 7','If this wasn’t you, sign it out','Yesterday',qb=('This Was Me','Not Me'))
U1=ni('doc','n','Your scan report is saved','City Imaging · 9 Jan','Today, 9:10',unread=False)
DONE='<div class="ni isdone"><span class="t g">'+D['tick']+'</span><span class="tx"><b>3 done this week</b><small>Prescription checked · Download saved · Card reviewed</small></span>'+CHEVR+'</div>'
U2=ni('law','n','Privacy Policy updated','See what changed','3 Dec',unread=False)
MAIN=INTRO+ATT_H+card(A1,A2,A3)+UPD_H+'<div class="grp2"><b>TODAY</b></div>'+card(U1)+'<div class="grp2"><b>THIS WEEK</b></div>'+card(DONE)+'<div class="grp2"><b>EARLIER</b></div>'+card(U2)+'<div style="height: 60px"></div>'
MORE=(INTRO+ATT_H+card(ni('doc','a','We couldn’t read your document','Photo added 5 Dec · 2 pages · Try again or add the details yourself','1 h ago'),
  ni('cond','b','Your records mention 2 conditions','Check what your doctors wrote','Yesterday'),
  ni('em','a','Review your Emergency card','Your medicines changed','2 days ago'),
  ni('bell','a','Turn on notifications so reminders arrive','Notifications are off for Ayoreni','3 days ago'),
  ni('dl','b','Your Ayoreni file is ready','Available until 12 Dec','4 Dec'),
  ni('cal','b','Your schedule is back','Check your times','4 Dec'))+'<div style="height: 60px"></div>')
DONEEXP=(INTRO+UPD_H+'<div class="grp2"><b>THIS WEEK</b><span style="font-size: 13px; font-weight: 700; color: var(--act)">Hide</span></div>'
  +card(ni('tick','g','Done ✓ · Prescription checked','Dr. Meera Iyer · 12 Oct','Mon',unread=False,done=True),ni('tick','g','Done ✓ · Download saved','Your Ayoreni file','Tue',unread=False,done=True),ni('tick','g','Done ✓ · Emergency card reviewed','Reviewed by you','Wed',unread=False,done=True))+'<div style="height: 60px"></div>')
EMPTY=INTRO+'<div class="ce"><span class="ic2">'+ic('<path d="M5 12l5 5 9-10"></path>',30)+'</span><b>You’re all caught up</b><p>Things to check and account updates will appear here.</p></div>'
OFFL='<p class="ofl">Updated 11:20 · will refresh when online</p>'+MAIN
MENU=sheet('Your prescription is ready to check','<p class="shs" style="margin-top: 0">Dr. Rao · 7 Dec</p><button class="btn2" type="button" style="height: 48px">Mark as Read</button>','Dismiss','Cancel')
DISMISS=sheet('Dismiss?','You haven’t checked this prescription yet. You can still do this from Records.','Dismiss','Keep')
def hdr(k,content,over=''):
    h=f'<div class="hdr">{BACKB}<h1>Notifications</h1><span class="hdact"><span style="color: var(--t2)" aria-label="Notification settings">{GEAR}</span></span></div>'
    return f'<sc-if value="{{{{is_{k}}}}}" hint-placeholder-val="{{{{ false }}}}">{h}<div class="lst" style="top: 116px; bottom: 0">{content}</div>{over}</sc-if>'
TODAY=('<sc-if value="{{is_today}}" hint-placeholder-val="{{ true }}"><div class="ttop"><span class="lg">'+LOGO+'AYORENI</span><span class="ics"><span class="ib">'+SRCH+'</span><span class="ib" aria-label="Notifications, 3 things to sort out">'+BELL+'<span class="bdg">3</span></span></span></div>'
 +'<div class="lst" style="top: 120px; bottom: 0"><div class="tdy"><b>Good morning, Asha</b><p>2 of 6 taken · next at 2:00 PM</p></div></div>'+NAVT+'</sc-if>')
S=[('today','Today · bell with count (things to sort out)',TODAY),
   ('main','Notifications · Attention + Updates',hdr('main',MAIN)),
   ('more','More Attention items',hdr('more',MORE)),
   ('menu','⋯ menu · Mark as Read / Dismiss',hdr('menu',MAIN,MENU)),
   ('dismiss','Dismiss an unfinished item',hdr('dismiss',MAIN,DISMISS)),
   ('undo','Dismissed · Undo',hdr('undo',INTRO+ATT_H+card(A2,A3)+UPD_H+card(U1),TOAST('Dismissed<span style="margin-left: auto; height: 34px; line-height: 34px; padding: 0 14px; border-radius: 999px; background: rgba(255,255,255,.18); font-weight: 800">Undo</span>'))),
   ('done','Done this week · expanded',hdr('done',DONEEXP)),
   ('empty','All caught up',hdr('empty',EMPTY)),
   ('offline','Offline',hdr('offline',OFFL))]
keys=[x[0] for x in S]
body='<div class="{{rootCls}}">\n'+MESH+'\n'+SBAR.format(t='11:20')+''.join(x[2] for x in S)+'\n<div class="home"></div>\n</div>'
props='{"theme":{"editor":"enum","options":["light","dark"],"default":"light"},"state":{"editor":"enum","options":'+str(keys).replace("'",'"')+',"default":"today"},"$preview":{"width":402,"height":874}}'
logic='''    const t = this.props.theme ?? 'light';
    const s = this.props.state ?? 'today';
    return {
      rootCls: 'nb' + (t === 'dark' ? ' dark' : ''),
'''+''.join(f"      is_{k}: s === '{k}',\n" for k in keys)+'''    };'''
open(sys.argv[1],'w').write(page('NB-01 Notification centre','nb',extra,body,props,logic))
LABELS=[(x[0],x[1]) for x in S]
