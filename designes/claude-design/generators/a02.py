import sys; sys.path.insert(0,'.')
from common import *
extra='''
.a02 .code{margin-top:20px;border-radius:22px;background:var(--card);border:1px solid var(--bd);box-shadow:var(--sh);backdrop-filter:blur(24px);padding:20px 16px 14px;text-align:center}
.a02:not(.dark) .code{outline:1px solid var(--hair);outline-offset:-1px}
.a02 .cv{font-size:22px;line-height:30px;font-weight:700;letter-spacing:.08em;font-variant-numeric:tabular-nums;color:var(--t1)}
.a02 .cl{font-size:13px;color:var(--t2);margin-top:6px}
.a02 .cpy{margin-top:14px;display:inline-flex;align-items:center;gap:8px;height:44px;padding:0 18px;border-radius:999px;border:0;background:var(--btint);color:var(--act);font-family:inherit;font-size:15px;font-weight:600;cursor:pointer}
.a02 .lb{font-size:15px;font-weight:600;letter-spacing:-.01em;margin:22px 0 7px}
.a02 .in{height:56px;border-radius:16px;background:var(--field);border:1.5px solid var(--act);box-shadow:0 0 0 4px rgba(0,113,255,.12);display:flex;align-items:center;padding:0 16px;font-size:20px;font-weight:600;letter-spacing:.08em;font-variant-numeric:tabular-nums;text-transform:uppercase}
.a02 .in.er{border-color:var(--err);box-shadow:0 0 0 4px var(--errb)}
.a02 .caret{display:inline-block;width:2px;height:24px;background:var(--act);margin-left:2px}
.a02 .hint{font-size:13px;color:var(--t2);margin-top:8px}
.a02 .em{display:flex;align-items:center;gap:6px;font-size:13px;font-weight:600;color:var(--err);margin-top:8px}
.a02 .lnk{display:inline-block;margin-top:18px;font-size:15px;font-weight:600;color:var(--act);text-decoration:none}
'''
body='''<div class="{{rootCls}}">
'''+MESH+'''
'''+SBAR.format(t='9:47')+'''
<sc-if value="{{isShow}}" hint-placeholder-val="{{ true }}">
'''+TOPNB+'''
<div class="main">
<div class="ic">'''+I_KEY.format(s=26)+'''</div>
<h1>Save your recovery code</h1>
<p class="sub">If you change phones, this code proves it’s you. We’ll show it only once.</p>
<div class="code"><div class="cv">K7QF-29XD-M4PL-8RWC</div><div class="cl">Your recovery code</div>
<button class="cpy" type="button">'''+I_COPY+'''Copy Code</button></div>
<div class="note n-amb">'''+I_INFO+'''<div>Keep it somewhere safe, like your password manager. Ayoreni will never ask for it on a call or chat.</div></div>
<div class="{{ckCls}}"><div class="bx">'''+I_CHECK+'''</div><div>I’ve saved my recovery code</div></div>
</div>
<sc-if value="{{isCopied}}" hint-placeholder-val="{{ false }}">
<div class="toast" role="status"><span class="tk">'''+I_CHECK+'''</span><span style="flex: 1">Recovery code copied</span></div>
</sc-if>
<div class="cta"><button class="{{btnCls}}" type="button">Continue</button></div>
</sc-if>
<sc-if value="{{isEntry}}" hint-placeholder-val="{{ false }}">
'''+BACK+'''
<div class="main">
<div class="ic">'''+I_KEY.format(s=26)+'''</div>
<h1>Enter your recovery code</h1>
<p class="sub">You’re signing in on a new phone. Enter the code you saved when you set up Ayoreni.</p>
<p class="lb">Recovery code</p>
<div class="{{inCls}}">{{codeText}}<sc-if value="{{isEnter}}" hint-placeholder-val="{{ true }}"><span class="caret"></span></sc-if></div>
<sc-if value="{{isEnter}}" hint-placeholder-val="{{ true }}"><p class="hint">16 letters and numbers. Dashes are added for you.</p></sc-if>
<sc-if value="{{isWrong}}" hint-placeholder-val="{{ false }}"><div class="em">'''+I_WARN.replace('width="18" height="18"','width="15" height="15"')+'''That code doesn’t match. Check it and try again.</div></sc-if>
<a class="lnk" href="#no-code">I don’t have my code</a>
</div>
<div class="cta"><button class="{{enterBtnCls}}" type="button">Continue</button></div>
</sc-if>
<div class="home"></div>
</div>'''
props='{"theme":{"editor":"enum","options":["light","dark"],"default":"light"},"state":{"editor":"enum","options":["show","copied","enter","wrong"],"default":"show"},"$preview":{"width":402,"height":874}}'
logic='''    const t = this.props.theme ?? 'light';
    const s = this.props.state ?? 'show';
    return {
      rootCls: 'a02' + (t === 'dark' ? ' dark' : ''),
      isShow: s === 'show' || s === 'copied',
      isCopied: s === 'copied',
      ckCls: 'ck' + (s === 'copied' ? ' on' : ''),
      btnCls: 'btn' + (s === 'copied' ? '' : ' off'),
      isEntry: s === 'enter' || s === 'wrong',
      isEnter: s === 'enter',
      isWrong: s === 'wrong',
      inCls: 'in' + (s === 'wrong' ? ' er' : ''),
      codeText: s === 'wrong' ? 'K7QF-29XD-M4PL-8RWE' : 'K7QF-29XD-M4PL-8R',
      enterBtnCls: 'btn'
    };'''
open(sys.argv[1],'w').write(page('A02 Recovery code','a02',extra,body,props,logic))
