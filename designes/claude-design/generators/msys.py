import sys,re; sys.path.insert(0, sys.argv[2])
from common import *
src=open(sys.argv[2]+'/r03h.py').read()
extra=re.search(r"extra='''(.*?)'''",src,re.S).group(1).replace('.hr','.fm')
extra+='''
.fm .top .ttl{font-size:17px}
.fm .scroll{top:104px}
.fm .lab{font-size:13px;font-weight:700;color:var(--t2);margin:14px 4px 6px}
.fm .two{display:flex;gap:8px}
.fm .two button{flex:1;height:48px;border-radius:16px;border:1.5px solid var(--fbd);background:var(--field);font-family:inherit;font-size:16px;font-weight:600;color:var(--t1)}
.fm .two button.on{border-color:var(--act);background:var(--btint);color:var(--act)}
.fm .inp{height:50px;border-radius:16px;border:1px solid var(--fbd);background:var(--field);display:flex;align-items:center;padding:0 14px;font-size:16px;color:var(--t1)}
.fm .inp.ph{color:var(--t3)}
.fm .row2{display:flex;gap:8px}.fm .row2 .inp{flex:1}
.fm .hint{font-size:12px;color:var(--t2);margin:5px 4px 0}
.fm .slot{flex:1;height:44px;border-radius:14px;border:1.5px dashed var(--fbd);display:flex;align-items:center;padding:0 12px;color:var(--t3);font-size:15px}
.fm .more{display:flex;align-items:center;justify-content:space-between;width:100%;margin-top:16px;padding:14px;border-radius:16px;border:1px solid var(--hair);background:var(--card);font-family:inherit;font-size:16px;font-weight:600;color:var(--t1);text-align:left}
.fm .more small{display:block;font-size:12px;font-weight:500;color:var(--t2);margin-top:2px}
.fm .mbox{margin-top:16px;border-radius:16px;border:1px solid var(--hair);background:var(--card);padding:6px 14px 14px}
.fm .mbox .hd2{display:flex;justify-content:space-between;align-items:center;padding:8px 0;font-size:16px;font-weight:600}
.fm .chips{display:flex;flex-wrap:wrap;gap:6px}
.fm .chips span{height:36px;padding:0 13px;border-radius:999px;border:1px solid var(--fbd);font-size:14px;font-weight:600;display:inline-flex;align-items:center;color:var(--t1)}
.fm .chips span.on{background:var(--act);border-color:var(--act);color:#fff}
.fm .ann{margin-top:10px;padding:10px 12px;border-radius:12px;background:var(--ambb);color:var(--t1);font-size:12px;line-height:17px}
.fm .ann b{color:var(--amb)}
'''
CHEVD='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"></path></svg>'
CHEVU='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6"></path></svg>'
BACK='<button class="back" type="button" aria-label="Close"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"></path></svg></button>'
body='''<div class="{{rootCls}}">
'''+MESH+'''
'''+SBAR.format(t='11:20')+'''
<div class="top">'''+BACK+'''<span class="ttl">Schedule a Medicine</span><span style="width: 44px"></span></div>
<div class="scroll">
<sc-if value="{{isClosed}}" hint-placeholder-val="{{ true }}">
<p class="lab">What is it?</p>
<div class="two"><button type="button" class="{{medCls}}">Medicine</button><button type="button" class="{{supCls}}">Supplement</button></div>
<p class="lab">Name</p><div class="inp">{{nm}}</div>
<p class="lab">Strength, as written</p><div class="inp">{{str}}</div><p class="hint">Keep it as on the label: 500 mg, 30C, Q, 10 mL</p>
<p class="lab">Each time</p><div class="row2"><div class="inp">{{amt}}</div><div class="inp">{{unit}}</div></div>
<p class="lab">Times</p><div class="row2"><div class="slot">{{t1}}</div><div class="slot">Add a time</div></div>
<p class="lab">Instructions, as written</p><div class="inp">{{ins}}</div>
</sc-if>
<sc-if value="{{isClosedMore}}" hint-placeholder-val="{{ true }}">
<button class="more" type="button"><span>More details (optional)<small>{{moreSub}}</small></span>'''+CHEVD+'''</button>
<div class="ann">{{annClosed}}</div>
</sc-if>
<sc-if value="{{isOpen}}" hint-placeholder-val="{{ false }}">
<div class="mbox"><div class="hd2"><span>More details (optional)</span>'''+CHEVU+'''</div>
<sc-if value="{{hasSys}}" hint-placeholder-val="{{ true }}"><p class="lab" style="margin-top: 4px">Medicine system</p>
<p class="hint" style="margin: -2px 0 8px">For example homeopathic or Ayurvedic. Leave empty if not needed.</p>
<div class="chips"><span class="{{homCls}}">Homeopathic</span><span>Ayurvedic</span><span>Unani</span><span>Siddha</span><span>Other</span></div></sc-if>
<p class="lab">Suggested by</p>
<div class="chips"><span>Doctor</span><span>Pharmacist</span><span>Myself</span><span>Family or friend</span></div>
<p class="lab">Notes</p><div class="inp ph">Only you can see your notes</div>
<div class="ann">{{annTxt}}</div>
</div>
</sc-if>
</div>
<div class="cta"><button class="btn" type="button">Continue</button></div>
<div class="home"></div>
</div>'''
props='{"theme":{"editor":"enum","options":["light","dark"],"default":"light"},"state":{"editor":"enum","options":["closed","homeopathic","empty","nosysmed","nosyssupp","nosysopen"],"default":"closed"},"$preview":{"width":402,"height":874}}'
logic='''    const t = this.props.theme ?? 'light';
    const s = this.props.state ?? 'closed';
    const nos = s.startsWith('nosys'); const supp = s === 'nosyssupp'; const med = s === 'nosysmed';
    const open = s === 'homeopathic' || s === 'empty' || s === 'nosysopen';
    return {
      rootCls: 'fm' + (t === 'dark' ? ' dark' : ''),
      isClosed: !open, isClosedMore: !open, isOpen: open,
      nm: supp ? 'Whey protein' : med ? 'Metformin' : 'Arnica Montana', str: supp ? '24 g protein per scoop' : med ? '500 mg' : '30C', amt: supp ? '1' : med ? '1' : '4', unit: supp ? 'Scoop' : med ? 'Tablet' : 'Pills', ins: supp ? 'After workout, with water or milk' : med ? 'After breakfast' : '15 min before food, under the tongue', t1: supp ? '7:00 AM' : med ? '9:00 AM' : '8:00 AM',
      medCls: supp ? '' : 'on', supCls: supp ? 'on' : '', hasSys: !nos,
      moreSub: nos ? 'Notes, who suggested it' : 'Medicine system, notes, who suggested it',
      annClosed: nos ? 'Without Medicine system: More details holds only notes and who suggested it. Still closed by default.' : 'Optional: closed by default. Most people never open it, and saving doesn’t need it.',
      homCls: s === 'homeopathic' ? 'on' : '',
      annTxt: nos ? 'Without Medicine system: only who suggested it and notes.' : s === 'homeopathic' ? 'Homeopathic selected · shows as a small “Homeopathic” tag on the list. Tap it again to clear.' : 'Nothing selected · that’s fine. Save works and no tag is shown.'
    };'''
open(sys.argv[1],'w').write(page('Medicine system preview','fm',extra,body,props,logic))
