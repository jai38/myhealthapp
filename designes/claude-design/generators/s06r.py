import sys
src,dst5src,out6,out5=sys.argv[1:5]
ICON='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h9l4 4v14H6z"></path><path d="M9 13l2 2 4-4"></path></svg>'
CHEV='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"></path></svg>'
def css(p): return f'''.{p} .rvw{{display:flex;align-items:center;gap:12px;width:100%;min-height:68px;padding:12px 14px;border-radius:22px;background:var(--card);border:1px solid var(--bd);box-shadow:var(--sh);backdrop-filter:blur(24px);-webkit-backdrop-filter:blur(24px);font-family:inherit;color:var(--t1);text-align:left;margin:-10px 0 22px}}
.{p} .rvw .ri{{width:40px;height:40px;border-radius:12px;display:flex;align-items:center;justify-content:center;flex:none;background:var(--btint);color:var(--act)}}
.{p} .rvw .rt2{{flex:1;min-width:0}}.{p} .rvw b{{display:block;font-size:17px;line-height:22px;font-weight:600;letter-spacing:-.01em}}
.{p} .rvw small{{display:block;font-size:14px;line-height:20px;color:var(--t2);margin-top:1px}}
.{p} .rvw .cv{{color:var(--t3);flex:none}}
'''
ROW=f'''<sc-if value="{{{{showRv}}}}" hint-placeholder-val="{{{{ true }}}}"><button class="rvw" type="button" aria-label="Records to Review, {{{{rvSub}}}}"><span class="ri">{ICON}</span><span class="rt2"><b>Records to Review</b><small>{{{{rvSub}}}}</small></span><span class="cv">{CHEV}</span></button></sc-if>
'''
LOGIC='''      showRv: s !== 'none',
      rvSub: s === 'one' || s === 'first' ? '1 document requires verification' : s === 'offline' ? '3 documents require verification · may not be up to date' : '3 documents require verification',
'''
# S06
s=open(src).read()
s=s.replace('<title>S06 Today returning user</title>','<title>S06 v1.1 Today with Records to Review</title>',1)
i=s.index('</style>'); s=s[:i]+css('s06')+s[i:]
a='<div class="sh"><span class="st"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4">'
assert s.count(a)==1; s=s.replace(a,ROW+a,1)
a='"state":{"editor":"enum","options":["default","toast"],"default":"default"}'
assert a in s; s=s.replace(a,'"state":{"editor":"enum","options":["three","one","offline","none"],"default":"three"}')
a="    const s = this.props.state ?? 'default';"; assert a in s; s=s.replace(a,"    const s = this.props.state ?? 'three';")
a="      isToast: toast\n"; assert a in s; s=s.replace(a,"      isToast: toast,\n"+LOGIC.rstrip(',\n')+"\n")
s=s.replace("const toast = s === 'toast';","const toast = false;")
open(out6,'w').write(s)
# S05
s=open(dst5src).read()
s=s.replace('<title>','<title>S05 v1.1 · ',1)
i=s.index('</style>'); s=s[:i]+css('s05')+s[i:]
a='<div class="shd"><span class="st">Quick Actions</span></div>'
assert s.count(a)==1; s=s.replace(a,ROW+a,1)
a='"state":{"editor":"enum","options":["incomplete","sheet","complete"],"default":"incomplete"}'
assert a in s; s=s.replace(a,'"state":{"editor":"enum","options":["first","none"],"default":"first"}')
a="    const s = this.props.state ?? 'incomplete';"; assert a in s; s=s.replace(a,"    const s = this.props.state ?? 'first';")
a="      showSheet: s === 'sheet'\n"; assert a in s; s=s.replace(a,"      showSheet: false,\n"+LOGIC.rstrip(',\n')+"\n")
s=s.replace("showProfile: s !== 'complete',","showProfile: true,")
open(out5,'w').write(s)
