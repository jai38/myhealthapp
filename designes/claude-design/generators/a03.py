import sys; sys.path.insert(0,'.')
from common import *
extra='''
.a03 .num{display:inline-flex;align-items:center;gap:8px;margin-top:14px;padding:7px 12px 7px 10px;border-radius:999px;background:var(--card);border:1px solid var(--bd);box-shadow:var(--sh);font-size:14px;font-weight:500;font-variant-numeric:tabular-nums}
.a03 .opt{display:flex;gap:12px;align-items:center;min-height:72px;padding:14px;border-radius:18px;background:var(--card);border:1px solid var(--bd);box-shadow:var(--sh);backdrop-filter:blur(20px);margin-top:10px;text-decoration:none;color:var(--t1)}
.a03:not(.dark) .opt{outline:1px solid var(--hair);outline-offset:-1px}
.a03 .opts{margin-top:20px}
.a03 .steps{margin-top:20px;border-radius:22px;background:var(--card);border:1px solid var(--bd);box-shadow:var(--sh);backdrop-filter:blur(24px);padding:6px 16px}
.a03 .sn{width:28px;height:28px;border-radius:50%;background:var(--btint);color:var(--act);display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:700;flex:none}
.a03 .foot{font-size:14px;line-height:20px;color:var(--t2);margin-top:18px;padding:0 4px}
.a03 .foot a{color:var(--act);font-weight:600;text-decoration:none}
'''
body='''<div class="{{rootCls}}">
'''+MESH+'''
'''+SBAR.format(t='9:48')+'''
'''+BACK+'''
<div class="main">
<sc-if value="{{isCheck}}" hint-placeholder-val="{{ true }}">
<div class="ic">'''+I_SHIELD.format(s=26)+'''</div>
<h1>Confirm it’s you</h1>
<p class="sub">This number is signing in on a new phone. To keep your records safe, confirm with one of these.</p>
<div class="num">'''+I_PHONE.format(s=16)+'''+91 ••••• •3210</div>
<div class="opts">
<a class="opt" href="#passkey"><div class="mi mb">'''+I_FACE.format(s=20)+'''</div><div class="rx"><div class="rt">Use a passkey</div><div class="rs">Saved on your old phone or password manager</div></div>'''+CHEV+'''</a>
<a class="opt" href="#recovery"><div class="mi ms">'''+I_KEY.format(s=20)+'''</div><div class="rx"><div class="rt">Enter recovery code</div><div class="rs">The code you saved when you signed up</div></div>'''+CHEV+'''</a>
</div>
<p class="foot">Don’t have either? <a href="#support">Contact support</a></p>
</sc-if>
<sc-if value="{{isHidden}}" hint-placeholder-val="{{ false }}">
<div class="ic">'''+I_LOCK.format(s=26)+'''</div>
<h1>Your records are kept safe</h1>
<p class="sub">This number hadn’t been used for a while, so we’ve hidden its records until our support team confirms it’s you.</p>
<div class="note n-info">'''+I_INFO+'''<div>Phone numbers are sometimes given to someone new. This keeps the records private if that happened.</div></div>
<div class="steps">
<div class="row"><span class="sn">1</span><div class="rx"><div class="rt">Contact support</div><div class="rs">Tell us the number and your name</div></div></div>
<div class="row"><span class="sn">2</span><div class="rx"><div class="rt">We confirm it’s you</div><div class="rs">Our team checks your details</div></div></div>
<div class="row"><span class="sn">3</span><div class="rx"><div class="rt">Your records come back</div><div class="rs">Nothing is deleted meanwhile</div></div></div>
</div>
</sc-if>
</div>
<sc-if value="{{isHidden}}" hint-placeholder-val="{{ false }}"><div class="cta"><button class="btn" type="button">Contact Support</button><button class="btn2" type="button">Sign Out</button></div></sc-if>
<div class="home"></div>
</div>'''
props='{"theme":{"editor":"enum","options":["light","dark"],"default":"light"},"state":{"editor":"enum","options":["check","hidden"],"default":"check"},"$preview":{"width":402,"height":874}}'
logic='''    const t = this.props.theme ?? 'light';
    const s = this.props.state ?? 'check';
    return {
      rootCls: 'a03' + (t === 'dark' ? ' dark' : ''),
      isCheck: s === 'check',
      isHidden: s === 'hidden'
    };'''
open(sys.argv[1],'w').write(page('A03 New-device check','a03',extra,body,props,logic))
