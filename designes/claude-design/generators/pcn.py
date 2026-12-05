import sys
src=open(sys.argv[2]+'/m03.py').read()
ns={'__name__':'x','sys':sys}; exec(src[:src.index("def steps")],ns)
g=ns; extra=g['extra'].replace('.sd','.pc'); ic=g['ic']; MESH=g['MESH']; SBAR=g['SBAR']; page=g['page']
extra+='''
.pc .scroll{top:104px;bottom:130px}
.pc .stl{font-size:12px;font-weight:700;color:var(--act);letter-spacing:.03em;text-transform:uppercase;margin:2px 4px 6px}
.pc h1{font-size:28px;line-height:34px;font-weight:700;letter-spacing:-.025em;margin:0 4px}
.pc .sub{font-size:16px;line-height:23px;color:var(--t2);margin:8px 4px 0}
.pc .numbox{margin-top:18px;display:flex;gap:8px}
.pc .cc{width:76px;height:56px;border-radius:16px;border:1px solid var(--fbd);background:var(--field);display:flex;align-items:center;justify-content:center;font-size:17px;font-weight:600}
.pc .nf{flex:1;height:56px;border-radius:16px;border:1.5px solid var(--act);background:var(--field);display:flex;align-items:center;padding:0 16px;font-size:18px;font-weight:600;letter-spacing:.02em}
.pc .nf.ph{border:1px solid var(--fbd);color:var(--t3);font-weight:500}
.pc .cur{margin-top:18px;padding:16px;border-radius:18px;background:var(--card);border:1px solid var(--bd);box-shadow:var(--sh);display:flex;justify-content:space-between;align-items:center}
.pc .cur span{font-size:14px;color:var(--t2)}.pc .cur b{font-size:18px;letter-spacing:.02em}
.pc .boxes{display:flex;gap:8px;margin-top:22px}
.pc .boxes i{flex:1;height:58px;border-radius:14px;border:1px solid var(--fbd);background:var(--field);display:flex;align-items:center;justify-content:center;font-style:normal;font-size:24px;font-weight:700}
.pc .boxes i.f{border:1.5px solid var(--act)}
.pc .rowl{display:flex;justify-content:space-between;align-items:center;margin:12px 4px 0;font-size:14px;color:var(--t2)}
.pc .rowl a,.pc .lk{color:var(--act);font-weight:700;text-decoration:none}
.pc .lk{display:inline-block;font-size:15px;margin:16px 4px 0}
.pc .lk.small{font-size:13px;font-weight:600;color:var(--t2)}
.pc .rcf{margin-top:18px;height:56px;border-radius:16px;border:1.5px solid var(--act);background:var(--field);display:flex;align-items:center;padding:0 16px;font-size:20px;font-weight:600;letter-spacing:.08em}
.pc .rcf.er{border-color:var(--err);box-shadow:0 0 0 4px var(--errb)}
.pc .em{display:flex;gap:8px;margin:10px 4px 0;font-size:14px;line-height:20px;color:var(--err);font-weight:600}
.pc .calm{margin-top:18px;padding:14px;border-radius:16px;background:var(--off);font-size:15px;line-height:21px}
.pc .sumc{margin-top:18px;border-radius:20px;background:var(--card);border:1px solid var(--bd);box-shadow:var(--sh);overflow:hidden}
.pc .sumc div{display:flex;justify-content:space-between;padding:12px 14px;font-size:15px}.pc .sumc div+div{border-top:1px solid var(--hair)}
.pc .sumc span{color:var(--t2)}
.pc .okic{width:64px;height:64px;border-radius:50%;background:var(--tkb);color:var(--tk);display:flex;align-items:center;justify-content:center;margin:20px 0 16px 4px}
.pc .key{margin-top:18px;border-radius:22px;background:var(--card);border:1px solid var(--bd);box-shadow:var(--sh);padding:20px 16px 14px;text-align:center}
.pc .key b{display:block;font-size:22px;letter-spacing:.08em}.pc .key small{display:block;font-size:13px;color:var(--t2);margin-top:6px}
.pc .key button{margin-top:12px;height:42px;padding:0 18px;border-radius:999px;border:0;background:var(--btint);color:var(--act);font-family:inherit;font-size:15px;font-weight:700}
.pc .ck2{display:flex;gap:10px;align-items:center;margin:16px 4px 0;font-size:15px}.pc .ck2 i{width:22px;height:22px;border-radius:7px;border:1.5px solid var(--t3)}
.pc .amb{margin-top:14px;padding:12px 14px;border-radius:14px;background:var(--ambb);color:var(--t1);font-size:14px;line-height:20px}
.pc .cta{flex-direction:column;align-items:stretch}
.pc .cta .btn2{width:100%}
.pc .toast2{display:flex;align-items:center;padding:12px 14px;border-radius:18px;background:rgba(15,23,42,.92);color:#fff;font-size:15px}
.pc .s02link{display:flex;align-items:center;justify-content:center;min-height:44px;text-align:center;font-size:13px;font-weight:600;color:var(--act);text-decoration:none;margin-top:14px}
'''
BACK='<button class="back" type="button" aria-label="Back"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"></path></svg></button>'
ERR=ic('<circle cx="12" cy="12" r="9"></circle><path d="M12 7v6M12 17h.01"></path>',18)
OK=ic('<path d="M5 12l5 5 9-10"></path>',30)
def boxes(d='',n=0): return '<div class="boxes">'+''.join(f'<i class="{"f" if i==n else ""}">{d[i] if i<len(d) else ""}</i>' for i in range(6))+'</div>'
SCREENS={
'c1':('Change phone number','Step 1 of 3 · Verify it’s you','Verify your current number','We’ll send a code on WhatsApp to the number on your account.','<div class="cur"><span>Your number</span><b>+91 ••••• 43210</b></div><a class="lk" href="#">Don’t have this number?</a>','Send Code',''),
'c1code':('Change phone number','Step 1 of 3 · Verify it’s you','Enter the code','Sent to your <b>current</b> number +91 ••••• 43210.',boxes('482',3)+'<div class="rowl"><span>Resend in 0:24</span><a href="#">Paste</a></div><a class="lk" href="#">Don’t have this number?</a>','Verify',''),
'rec':('Change phone number','Step 1 of 3 · Verify it’s you','Use your recovery code','Enter the 16-character code you saved when you set up Ayoreni.','<div class="rcf">K7QF-29XD-M4PN-8R</div><p class="hint">Dashes are added for you. Lowercase is fine.</p><div class="rowl"><span></span><a href="#">Paste</a></div><a class="lk" href="#">I don’t have my recovery code</a>','Verify',''),
'cant':('Change phone number','','We can’t change your number','We need your current number or your recovery code to change it.','<div class="calm">You can keep using Ayoreni on this phone. Your number hasn’t changed and your records are safe.</div><a class="lk" href="#">Contact Support</a>','Back to Profile','x'),
'c2':('Change phone number','Step 2 of 3 · New number','Your new number','We’ll send a code on WhatsApp to check it.','<div class="numbox"><div class="cc">+91</div><div class="nf">98123 00210</div></div>','Send Code',''),
'c2code':('Change phone number','Step 2 of 3 · New number','Enter the code','Sent to your <b>new</b> number +91 98••• ••210.',boxes('',0)+'<div class="rowl"><span>Resend in 0:30</span><a href="#">Paste</a></div><a class="lk" href="#">Wrong number? Change it</a>','Verify',''),
'confirm':('Change phone number','Step 3 of 3 · Confirm','Change your number?','<div></div>','<div class="sumc"><div><span>From</span><b>+91 ••••• 43210</b></div><div><span>To</span><b>+91 98••• ••210</b></div></div><div class="amb">Other phones will be signed out. Nothing changes until you tap Change Number.</div>','Change Number','Cancel'),
'done':('','', 'Your number is changed','Your number is now +91 98••• ••210. Other phones have been signed out.','','Continue',''),
'newcode':('','','Save your new recovery code','Here’s your new recovery code. Any code shown before no longer works. It’s the only way to recover your account.','<div class="key"><b>7RTX-3MQN-K92D-HV4P</b><small>Your recovery code</small><button type="button">Copy Code</button></div><div class="ck2"><i></i>I’ve saved my recovery code</div>','Continue',''),
'p02s02':('','','Enter the code','If this number has an Ayoreni account, we sent a code on WhatsApp to +91 ••••• 43210.',boxes('',0)+'<div class="rowl"><span>Resend in 0:41</span><a href="#">Paste</a></div>','Verify',''),
'p02r1':('Recover your account','','Recover your account','Enter your recovery code.','<div class="rcf">K7QF-29XD-M4PN-8RWC</div><p class="hint">Dashes are added for you. Lowercase is fine.</p><a class="lk" href="#">I don’t have my recovery code</a>','Verify',''),
'p02wrong':('Recover your account','','Recover your account','Enter your recovery code.','<div class="rcf er">K7QF-29XD-M4PN-8RWE</div><div class="em">'+ERR+'<span>This recovery code doesn’t match. A recovery code is required to recover your account. Check the number you entered and your recovery code.</span></div><a class="lk small" href="#">Contact Support</a>','Verify',''),
'p02new':('Recover your account','','Your new number','We’ll send a code on WhatsApp to check it.','<div class="numbox"><div class="cc">+91</div><div class="nf">98123 00210</div></div>','Send Code',''),
'p02newcode':('Recover your account','','Enter the code','Sent to your <b>new</b> number +91 98••• ••210.','<div class="boxes"><i class="f"></i><i></i><i></i><i></i><i></i><i></i></div><div class="rowl"><span>Resend in 0:30</span><a href="#">Paste</a></div><a class="lk" href="#">Wrong number? Change it</a>','Verify',''),
'p02none':('Recover your account','','We can’t recover your account','A recovery code is required to recover your account.','<div class="calm">For your safety, no one — including our support team — can recover an account without its recovery code. You can create a new account; it will start empty.</div><a class="lk" href="#">Contact Support</a>','Create a New Account','Cancel'),
'c2nowa':('Change phone number','Step 2 of 3 · New number','Your new number','We’ll send a code on WhatsApp to check it.','<div class="numbox"><div class="cc">+91</div><div class="nf">98123 00210</div></div><div class="calm" style="background: var(--infob, var(--btint)); color: var(--t1)"><b style="display:block">No WhatsApp on this number</b>We send codes on WhatsApp only for now. Try a number that uses WhatsApp.</div>','Send Code',''),
'cancelled':('Change phone number','Step 3 of 3 · Confirm','Change your number?','<div></div>','<div class="sumc"><div><span>From</span><b>+91 ••••• 43210</b></div><div><span>To</span><b>+91 98••• ••210</b></div></div><div class="toast2" style="position: static; margin-top: 16px"><span>Your number hasn’t changed.</span></div>','Change Number','Cancel'),
'p02move':('Recover your account','','Move your account?','<div></div>','<div class="sumc"><div><span>New number</span><b>+91 98••• ••210</b></div></div><div class="amb">Other phones will be signed out. Nothing changes until you tap Move Account.</div>','Move Account','Cancel'),
'p02done':('','','Welcome back','Your account is now on +91 98••• ••210. Your records are here.','','Continue',''),
}
def block(k,v):
    top,step,h,sub,mid,b1,b2=v
    t=f'<div class="top">{BACK}<span class="ttl">{top}</span><span style="width: 44px"></span></div>' if top else ''
    okic=f'<div class="okic">{OK}</div>' if k in ('done','p02done') else ''
    st=f'<p class="stl">{step}</p>' if step else ''
    subh=f'<p class="sub">{sub}</p>' if sub and sub!='<div></div>' else ''
    s02=f'<a class="s02link" href="#">Recover your account</a>' if k=='p02s02' else ''
    b1cls='btn off' if k in ('newcode','c2code','p02s02','c2nowa','p02newcode') else 'btn'
    second={'x':'','Cancel':'<button class="btn2" type="button">Cancel</button>'}.get(b2,'')
    return f'<sc-if value="{{{{is_{k}}}}}" hint-placeholder-val="{{{{ {"true" if k=="c1" else "false"} }}}}">{t}<div class="scroll" style="top: {104 if top else 70}px">{okic}{st}<h1>{h}</h1>{subh}{mid}</div><div class="cta"><button class="{b1cls}" type="button">{b1}</button>{second}{s02}</div></sc-if>'
body='''<div class="{{rootCls}}">
'''+MESH+'''
'''+SBAR.format(t='11:20')+''.join(block(k,v) for k,v in SCREENS.items())+'''
<div class="home"></div>
</div>'''
keys=list(SCREENS.keys())
props='{"theme":{"editor":"enum","options":["light","dark"],"default":"light"},"state":{"editor":"enum","options":'+str(keys).replace("'",'"')+',"default":"c1"},"$preview":{"width":402,"height":874}}'
logic='''    const t = this.props.theme ?? 'light';
    const s = this.props.state ?? 'c1';
    return {
      rootCls: 'pc' + (t === 'dark' ? ' dark' : ''),
'''+''.join(f"      is_{k}: s === '{k}',\n" for k in keys)+'''    };'''
open(sys.argv[1],'w').write(page('P01 P02 Change number and recovery','pc',extra,body,props,logic))
