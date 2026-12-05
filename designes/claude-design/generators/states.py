import sys, json
def board(title, comp, states, h, extra_attr=''):
    n=len(states); W=96+n*402+(n-1)*40; H=48+2*(48+34+h)+56+48
    FONT='<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&amp;display=swap" rel="stylesheet">'
    def blk(theme,sh,lab):
        return f'''  <div style="display: flex; flex-direction: column; gap: 16px">
    <div style="font-size: 22px; line-height: 32px; font-weight: 700; letter-spacing: -0.02em">{lab}</div>
    <div style="display: flex; gap: 40px">
      <sc-for list="{{{{{theme}}}}}" as="it" hint-placeholder-count="{n}">
        <div style="display: flex; flex-direction: column; gap: 10px; width: 402px">
          <div style="font-size: 15px; line-height: 24px; font-weight: 600; color: #5B6B7F">{{{{it.label}}}}</div>
          <div style="width: 402px; height: {h}px; border-radius: 44px; overflow: hidden; box-shadow: 0 20px 50px {sh}">
            <dc-import name="{comp}" theme="{{{{it.theme}}}}" state="{{{{it.state}}}}"{extra_attr} hint-size="402px,{h}px"></dc-import>
          </div>
        </div>
      </sc-for>
    </div>
  </div>'''
    full = ' · full scroll' if h>874 else ''
    st=json.dumps([{'state':a,'label':b} for a,b in states],ensure_ascii=True)
    return W,H,f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>{title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
{FONT}
<style>
body{{margin:0}}
</style>
</helmet>
<div style="width: {W}px; height: {H}px; box-sizing: border-box; padding: 48px; background: #E9EEF4; font-family: 'Plus Jakarta Sans', sans-serif; color: #0F172A; display: flex; flex-direction: column; gap: 56px">
{blk('light','rgba(20,60,120,0.16)','Light'+full)}
{blk('dark','rgba(0,0,0,0.30)','Dark'+full)}
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":{W},"height":{H}}}}}'>
class Component extends DCLogic {{
  renderVals() {{
    const states = {st};
    return {{
      light: states.map((s) => ({{ ...s, theme: 'light' }})),
      dark: states.map((s) => ({{ ...s, theme: 'dark' }}))
    }};
  }}
}}
</script>
</body>
</html>
'''
