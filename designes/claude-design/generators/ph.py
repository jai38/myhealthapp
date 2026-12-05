# PR-03 Health Details (v1.1) — run: python3 -I ph.py <out.dc.html> <generators dir>
import sys
src=open(sys.argv[2]+'/pf.py').read()
g={'__name__':'x','sys':sys}; exec(src[:src.index("def li(")],g)
ic=g['ic']; MESH=g['MESH']; SBAR=g['SBAR']; page=g['page']; NAVP=g['NAVP']; NAVT=g['NAVT']; BACKB=g['BACKB']; I=g['I']; CHEVR=g['CHEVR']; profile=g['profile']
extra=g['extra'].replace('.pf','.ph')+'''
.ph .hr{display:flex;align-items:center;gap:12px;padding:12px 12px 12px 14px;min-height:66px}
.ph .hr+.hr{border-top:1px solid var(--hair)}
.ph .hr .tile{width:36px;height:36px;border-radius:11px;background:var(--btint);color:var(--act);display:flex;align-items:center;justify-content:center;flex:none}
.ph .hr .tile.r{background:var(--errb);color:var(--err)}.ph .hr .tile.t{background:var(--ttint);color:var(--tl)}
.ph .hr .tx{flex:1;min-width:0}.ph .hr .tx b{display:block;font-size:16px;font-weight:600}.ph .hr .tx small{display:block;font-size:13px;line-height:18px;color:var(--t2);margin-top:1px}
.ph .hr .v{font-size:20px;font-weight:700;letter-spacing:-.015em;white-space:nowrap;font-variant-numeric:tabular-nums}
.ph .hr .na{font-size:15px;color:var(--t2);white-space:nowrap}
.ph .pill{height:32px;padding:0 13px;border-radius:999px;border:0;background:var(--btint);color:var(--act);font-family:inherit;font-size:14px;font-weight:700;flex:none}
.ph .cfl{border-radius:18px;background:var(--infob);padding:14px;margin-bottom:12px}
.ph .cfl b{display:block;font-size:15px;color:var(--t1)}.ph .cfl p{font-size:14px;line-height:20px;color:var(--t2);margin-top:3px}
.ph .cfl .acts{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap}.ph .cfl .acts button{height:34px;padding:0 14px;border-radius:999px;border:0;background:var(--card);color:var(--act);font-family:inherit;font-size:14px;font-weight:700}
.ph .big2{display:flex;align-items:center;gap:8px;margin-top:14px}
.ph .big2 .inp{height:60px;font-size:26px;font-weight:700;flex:1}
.ph .big2 .u{font-size:16px;font-weight:600;color:var(--t2);flex:none;margin-right:6px}
.ph .bg{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:14px}
.ph .bg span{height:48px;border-radius:14px;border:1px solid var(--fbd);background:var(--field);display:flex;align-items:center;justify-content:center;font-size:17px;font-weight:700}
.ph .bg span.on{background:var(--act);border-color:var(--act);color:#fff}
.ph .bgk{margin-top:8px;height:46px;border-radius:14px;border:1px solid var(--fbd);background:var(--field);display:flex;align-items:center;justify-content:center;font-size:15px;font-weight:600}
.ph .hist{font-size:13px;color:var(--t2);margin-top:12px;padding:9px 12px;border-radius:12px;background:var(--off)}
.ph .stepl{display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;font-size:13px;font-weight:700;color:var(--t2)}
.ph .stepl a{color:var(--act);text-decoration:none;font-size:15px}
.ph .seg2{display:flex;padding:3px;border-radius:999px;background:var(--off);margin-top:12px;width:max-content}
.ph .seg2 span{min-width:84px;text-align:center;height:34px;line-height:34px;border-radius:999px;font-size:14px;font-weight:600;color:var(--t2);padding:0 10px}
.ph .seg2 span.on{background:var(--card);color:var(--t1);box-shadow:0 2px 8px rgba(20,60,120,.12)}
'''
RULER=I['body']; SCALE=ic('<rect x="4" y="4" width="16" height="16" rx="4"></rect><path d="M9 9h6"></path>',18); DROP=ic('<path d="M12 3c4 4 6 7 6 10a6 6 0 01-12 0c0-3 2-6 6-10z"></path>',18)
def row(icon,t,sub,val,tile='',btn='',add=False):
    right=(f'<span class="na">Not added</span><button class="pill" type="button">Add</button>' if add else f'<span class="v">{val}</span>'+(f'<button class="pill" type="button">{btn}</button>' if btn else CHEVR))
    s=f'<small>{sub}</small>' if sub else ''
    return f'<div class="hr"><span class="tile {tile}">{icon}</span><span class="tx"><b>{t}</b>{s}</span>{right}</div>'
H_OK=row(RULER,'Height','','168 cm')
W_OK=row(SCALE,'Weight','Latest reading · 3 Dec','72.4 kg',tile='t',btn='Update')
B_CARD=row(DROP,'Blood group','From your blood group card · City Hospital','B+',tile='r')
def card(*r): return '<div class="gc">'+''.join(r)+'</div>'
DETAILS=card(H_OK,W_OK,B_CARD)
PARTIAL=card(row(RULER,'Height','','',add=True),row(SCALE,'Weight','Latest · 3 Dec 2024','71 kg',tile='t',btn='Update'),row(DROP,'Blood group','','<span style="font-size: 15px; font-weight: 600; color: var(--t2)">Not known</span>',tile='r'))
EMPTY=card(row(RULER,'Height','','',add=True),row(SCALE,'Weight','','',tile='t',add=True),row(DROP,'Blood group','','',tile='r',add=True))
CONFLICT='<div class="cfl"><b>Your blood group card says B+. Your profile says O+.</b><p>Choose which to keep. Nothing changes until you do.</p><div class="acts"><button type="button">Keep O+</button><button type="button">Use B+</button><button type="button">View Card</button></div></div>'+card(H_OK,W_OK,row(DROP,'Blood group','Added by you','O+',tile='r'))
FOOT='<p class="hint" style="margin-top: 10px">Weight comes from your readings in Health Measurements.</p>'
def sheet(title,body,btn='Save',extra_btn='Cancel',rm='',step=''):
    st=f'<div class="stepl"><span>{step}</span></div>' if step else ''
    r=f'<button class="so" type="button" style="color: var(--err); margin-top: 0; height: 40px">{rm}</button>' if rm else ''
    return f'<div class="scrim"></div><div class="sheet" role="dialog" aria-label="{title}"><div class="grab"></div>{st}<p class="sht">{title}</p>{body}<div class="sbtns"><button class="btn" type="button">{btn}</button><button class="btn2" type="button">{extra_btn}</button>{r}</div></div>'
SEG=lambda on:'<div class="seg2">'+''.join(f'<span class="{"on" if x==on else ""}">{x}</span>' for x in ['cm','ft/in'])+'</div>'
HCM=SEG('cm')+'<div class="big2"><div class="inp fill">168</div><span class="u">cm</span></div><p class="hint">As measured, without shoes.</p><div class="hist">Last changed 3 Dec · was 167 cm</div>'
HFT=SEG('ft/in')+'<div class="big2"><div class="inp fill">5</div><span class="u">ft</span><div class="inp fill">6</div><span class="u">in</span></div><p class="hint">As measured, without shoes.</p>'
HBAD=SEG('cm')+'<div class="big2"><div class="inp fill" style="border-color: var(--err)">1680</div><span class="u">cm</span></div><p class="err">Check this number. Height must be between 30 and 250 cm.</p>'
def bgs(on): return '<div class="bg">'+''.join(f'<span class="{"on" if x==on else ""}">{x}</span>' for x in ['A+','A−','B+','B−','AB+','AB−','O+','O−'])+'</div><div class="bgk">I don’t know</div>'
BLOOD=bgs('B+')+'<div class="hist">Last changed 3 Dec · was O+ (added by you)</div><p class="hint" style="margin-top: 10px">Have a blood group card? Add it in Records and it can be saved here.</p>'
CHANGE='<p class="shs">Your blood group card says <b style="color: var(--t1)">B+</b>. Change to <b style="color: var(--t1)">O+</b>?</p><p class="hint" style="margin-top: 8px">The card stays in your history.</p>'
TODAYBG='<div class="hdr"><h1 class="ttl">Today</h1></div><div class="lst" style="top: 116px"><div class="tdy"><b>Complete your health profile</b><p>3 details left · about 1 min</p></div></div>'
PROFC=profile().replace('168 cm · 72.4 kg · Blood group B+','Blood group: choose which to keep')
assert PROFC!=profile()
def scr(k,title,content,navh=NAVP):
    return f'<sc-if value="{{{{is_{k}}}}}" hint-placeholder-val="{{{{ {"true" if k=="details" else "false"} }}}}"><div class="hdr">{BACKB}<h1>{title}</h1></div><div class="lst" style="top: 116px; bottom: 0">{content}</div>{navh}</sc-if>'
T='Health Details'
S=[('details',DETAILS+FOOT,''),('partial',PARTIAL+FOOT,''),('empty',EMPTY+FOOT,''),('conflict',CONFLICT,''),
   ('height',DETAILS+FOOT,sheet('Height',HCM,rm='Remove Height')),('heightft',DETAILS+FOOT,sheet('Height',HFT,rm='Remove Height')),('heightbad',DETAILS+FOOT,sheet('Height',HBAD)),
   ('blood',DETAILS+FOOT,sheet('Blood group',BLOOD,rm='Remove Blood Group')),('bloodchange',CONFLICT,sheet('Change blood group?',CHANGE,btn='Change',extra_btn='Keep B+'))]
parts=''.join(scr(k,T,c) for k,c,_ in S)
parts+=f'<sc-if value="{{{{is_profconflict}}}}" hint-placeholder-val="{{{{ false }}}}"><div class="hdr"><h1 class="ttl">Profile</h1></div><div class="lst" style="top: 116px; bottom: 0">{PROFC}</div>{NAVP}</sc-if>'
parts+=f'<sc-if value="{{{{is_seq}}}}" hint-placeholder-val="{{{{ false }}}}">{TODAYBG}{NAVT}{sheet("Height",HFT,btn="Next",extra_btn="Skip",step="1 of 3")}</sc-if>'
parts+=f'<sc-if value="{{{{is_seq2}}}}" hint-placeholder-val="{{{{ false }}}}">{TODAYBG}{NAVT}{sheet("Blood group",bgs(""),btn="Next",extra_btn="Skip",step="2 of 3")}</sc-if>'
ov=''.join(f'<sc-if value="{{{{is_{k}}}}}" hint-placeholder-val="{{{{ false }}}}">{o}</sc-if>' for k,_,o in S if o)
body='<div class="{{rootCls}}">\n'+MESH+'\n'+SBAR.format(t='11:20')+parts+ov+'\n<div class="home"></div>\n</div>'
keys=[x[0] for x in S]+['profconflict','seq','seq2']
props='{"theme":{"editor":"enum","options":["light","dark"],"default":"light"},"state":{"editor":"enum","options":'+str(keys).replace("'",'"')+',"default":"details"},"$preview":{"width":402,"height":874}}'
logic='''    const t = this.props.theme ?? 'light';
    const s = this.props.state ?? 'details';
    return {
      rootCls: 'ph' + (t === 'dark' ? ' dark' : ''),
'''+''.join(f"      is_{k}: s === '{k}',\n" for k in keys)+'''    };'''
open(sys.argv[1],'w').write(page('PR-03 Health Details','ph',extra,body,props,logic))
