import sys; sys.path.insert(0,'.')
from common import *
extra='''
.a04 .hero{position:absolute;top:150px;left:20px;width:362px;display:flex;flex-direction:column;align-items:center;text-align:center}
.a04 .art{width:120px;height:120px;border-radius:36px;background:var(--card);border:1px solid var(--bd);box-shadow:var(--sh);backdrop-filter:blur(20px);display:flex;align-items:center;justify-content:center;color:var(--act)}
.a04 h1{margin-top:28px}
.a04 .hero .note{text-align:left;width:100%;margin-top:24px}
'''
body='''<div class="{{rootCls}}">
'''+MESH+'''
'''+SBAR.format(t='9:44')+'''
'''+BACK+'''
<div class="hero">
<div class="art">'''+I_SHIELD.format(s=52)+'''</div>
<h1>Ayoreni is for adults for now</h1>
<p class="sub">You need to be 18 or older to create an account.</p>
<div class="note n-info">'''+I_INFO+'''<div>We’re working on a safe way for parents and guardians to keep a child’s health records. Nothing you entered has been saved.</div></div>
</div>
<div class="cta"><button class="btn" type="button">Check Date of Birth</button><button class="btn2" type="button">Close</button></div>
<div class="home"></div>
</div>'''
props='{"theme":{"editor":"enum","options":["light","dark"],"default":"light"},"$preview":{"width":402,"height":874}}'
logic='''    const t = this.props.theme ?? 'light';
    return { rootCls: 'a04' + (t === 'dark' ? ' dark' : '') };'''
open(sys.argv[1],'w').write(page('A04 Under 18','a04',extra,body,props,logic))
