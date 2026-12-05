import sys; sys.path.insert(0,'.')
from common import *
extra='''
.a01 .lock{position:absolute;top:150px;left:20px;width:362px;display:flex;flex-direction:column;align-items:center;text-align:center}
.a01 .lock img{width:92px;filter:drop-shadow(0 6px 14px rgba(0,96,252,.18))}
.a01 .wm{font-weight:700;letter-spacing:.26em;font-size:15px;margin-top:6px;padding-left:.26em}
.a01 .lt{font-size:28px;line-height:34px;font-weight:700;letter-spacing:-.025em;margin-top:56px}
.a01 .ls{font-size:16px;line-height:23px;color:var(--t2);margin-top:8px}
.a01 .bio{margin-top:36px;width:88px;height:88px;border-radius:28px;background:var(--card);border:1px solid var(--bd);box-shadow:var(--sh);backdrop-filter:blur(20px);display:flex;align-items:center;justify-content:center;color:var(--act);cursor:pointer;padding:0}
.a01 .bio.err{color:var(--err)}
.a01 .lock .note{text-align:left;width:100%;margin-top:28px}
.a01 .pts{margin-top:6px}
'''
body='''<div class="{{rootCls}}">
'''+MESH+'''
'''+SBAR.format(t='9:46')+'''
<sc-if value="{{isOffer}}" hint-placeholder-val="{{ true }}">
'''+TOPNB+'''
<div class="main">
<div class="ic">'''+I_LOCK.format(s=26)+'''</div>
<h1>Keep your health records private</h1>
<p class="sub">Lock Ayoreni with Face ID, fingerprint or your phone’s PIN. Only you can open it.</p>
<div class="card">
<div class="row"><div class="mi mb">'''+I_FACE.format(s=20)+'''</div><div class="rx"><div class="rt">App lock</div><div class="rs">Face ID, fingerprint or phone PIN</div></div><span class="tog" role="switch" aria-checked="true" aria-label="App lock"></span></div>
<div class="row"><div class="mi ms">'''+I_LOCK.format(s=19)+'''</div><div class="rx"><div class="rt">Locks when you leave</div><div class="rs">Opening the app again asks for it</div></div></div>
<div class="row"><div class="mi mb">'''+I_SHIELD.format(s=19)+'''</div><div class="rx"><div class="rt">Stays on this phone</div><div class="rs">Your face or fingerprint never leaves your phone</div></div></div>
</div>
<p class="sub" style="font-size: 13px; line-height: 18px; margin-top: 14px; padding: 0 4px">You can change this anytime in Profile → Privacy &amp; Security.</p>
</div>
<div class="cta"><button class="btn" type="button">Turn On App Lock</button><button class="btn2" type="button">Not Now</button></div>
</sc-if>
<sc-if value="{{isLockScreen}}" hint-placeholder-val="{{ false }}">
<div class="lock">
<img src="'''+LOGO+'''" alt="AYORENI logo"><div class="wm">AYORENI</div>
<p class="lt">Ayoreni is locked</p>
<p class="ls">Unlock to see your health information.</p>
<button class="{{bioCls}}" type="button" aria-label="Unlock with Face ID">'''+I_FACE.format(s=44)+'''</button>
<sc-if value="{{isFailed}}" hint-placeholder-val="{{ false }}">
<div class="note n-err" role="alert">'''+I_WARN+'''<div><b>We couldn’t confirm it’s you</b>Try again, or use your phone’s PIN instead.</div></div>
</sc-if>
</div>
<sc-if value="{{isLocked}}" hint-placeholder-val="{{ false }}"><div class="cta"><button class="btn" type="button">Unlock</button><button class="btn2" type="button">Use Phone PIN</button></div></sc-if>
<sc-if value="{{isFailed}}" hint-placeholder-val="{{ false }}"><div class="cta"><button class="btn" type="button">Use Phone PIN</button><button class="btn2" type="button">Try Again</button></div></sc-if>
</sc-if>
<div class="home"></div>
</div>'''
props='{"theme":{"editor":"enum","options":["light","dark"],"default":"light"},"state":{"editor":"enum","options":["offer","locked","failed"],"default":"offer"},"$preview":{"width":402,"height":874}}'
logic='''    const t = this.props.theme ?? 'light';
    const s = this.props.state ?? 'offer';
    return {
      rootCls: 'a01' + (t === 'dark' ? ' dark' : ''),
      isOffer: s === 'offer',
      isLockScreen: s !== 'offer',
      isLocked: s === 'locked',
      isFailed: s === 'failed',
      bioCls: 'bio' + (s === 'failed' ? ' err' : '')
    };'''
open(sys.argv[1],'w').write(page('A01 App lock','a01',extra,body,props,logic))
