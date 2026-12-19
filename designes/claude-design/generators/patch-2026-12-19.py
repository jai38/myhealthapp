# Apply the 19 Dec versioned design changes to the live canvas files (in place).
import re, json, sys
P = sys.argv[1]  # project dir

def rd(f): return open(f'{P}/{f}').read()
def wr(f, s): open(f'{P}/{f}', 'w').write(s)
def rep(s, a, b, n=1):
    assert a in s, a[:90]
    return s.replace(a, b, n)
def add_opt(s, key):
    m = re.search(r'"state":\{"editor":"enum","options":\[([^\]]*)\]', s)
    assert m
    return s[:m.end(1)] + f',"{key}"' + s[m.end(1):]

def board_add(f, items):
    s = rd(f)
    m = re.search(r'const states = (\[.*?\]);', s)
    st = json.loads(m.group(1))
    keep = [x for x in st if x['state'] not in {i['state'] for i in items}]
    st = keep + items
    n = len(st)
    w = 96 + n * 402 + (n - 1) * 40
    s = s[:m.start(1)] + json.dumps(st) + s[m.end(1):]
    s = re.sub(r'width: \d+px; height: (\d+)px; box-sizing', f'width: {w}px; height: \\1px; box-sizing', s, 1)
    s = re.sub(r'"\$preview":\{"width":\d+', f'"$preview":{{"width":{w}', s, 1)
    s = re.sub(r'hint-placeholder-count="\d+"', f'hint-placeholder-count="{n}"', s)
    wr(f, s)
    return w

SW_ON = '<i style="width:51px;height:31px;border-radius:999px;background:var(--act);position:relative;flex:none;display:inline-block" role="switch" aria-checked="true" aria-label="Remind me"><b style="position:absolute;right:2px;top:2px;width:27px;height:27px;border-radius:50%;background:#fff;box-shadow:0 3px 8px rgba(0,0,0,.18)"></b></i>'
def menu(items, top, right=16):
    rows = ''.join(
        f'<div style="display:flex;justify-content:space-between;align-items:center;height:50px;padding:0 16px;font-size:16px;font-weight:600;{"color:#D0101F;" if red else "color:var(--t1);"}{"border-top:1px solid var(--hair);" if i else ""}">{t}</div>'
        for i, (t, red) in enumerate(items))
    return (f'<div style="position:absolute;inset:0;background:rgba(7,17,31,.18);z-index:30"></div>'
            f'<div role="menu" style="position:absolute;top:{top}px;right:{right}px;width:236px;border-radius:16px;background:var(--card);'
            f'border:1px solid var(--bd);box-shadow:0 16px 40px rgba(0,0,0,.22);backdrop-filter:blur(30px);z-index:31;overflow:hidden">{rows}</div>')

out = {}

# 1. R-DOC-02: ⋯ menu with Rename as the fifth item
f = 'RD02RecordDetail.dc.html'; s = rd(f)
s = rep(s, "const s = this.props.state ?? 'partial';", "const s0 = this.props.state ?? 'partial';\n    const s = s0 === 'menu' ? 'verified' : s0;")
s = rep(s, "isEdit: s === 'edit',", "isMenu: s0 === 'menu', isEdit: s === 'edit',")
s = add_opt(s, 'menu')
i = s.rindex('<div class="home"></div>')
s = s[:i] + '<sc-if value="{{isMenu}}" hint-placeholder-val="{{ false }}">' + menu([('Change Type', 0), ('Share Original', 0), ('Save to Files', 0), ('Rename', 0), ('Delete Record', 1)], 108) + '</sc-if>\n' + s[i:]
wr(f, s)
out['RD02States.dc.html'] = board_add('RD02States.dc.html', [{'state': 'menu', 'label': '⋯ menu · Rename added (v1.1)'}])

# 3. M03: Unit chips (nothing preselected) + amount at each time
UNITS = ['Tablet', 'Capsule', 'mL', 'Drops', 'Puffs', 'Units', 'Sachet', 'Scoop', 'g', 'Pills / globules', 'Spoon']
def unitrow(on):
    ch = ''.join(f'<span class="{"on" if u == on else ""}">{u}</span>' for u in UNITS)
    return f'<p class="lab">Unit</p><div class="chips">{ch}</div>'
f = 'M03Schedule.dc.html'; s = rd(f)
s = rep(s, '<p class="lab">Amount each time *</p><div class="{{fillCls}}">{{amtTxt}}</div><p class="hint">e.g. 1 tablet, 5 mL</p></sc-if>',
        '<p class="lab">Amount each time *</p><div class="{{fillCls}}">{{amtTxt}}</div><p class="hint">e.g. 1 tablet, 5 mL</p>'
        '<sc-if value="{{uOff}}" hint-placeholder-val="{{ true }}">' + unitrow('') + '<p class="hint">Pick a unit, or type it with the amount (e.g. 1 tablet).</p></sc-if>'
        '<sc-if value="{{uOn}}" hint-placeholder-val="{{ false }}">' + unitrow('Tablet') + '</sc-if></sc-if>')
s = rep(s, "noDup: s0 !== 'duplicate'", "uOn: filled, uOff: !filled, noDup: s0 !== 'duplicate'")
AMT = lambda txt, ph: f'<div class="{"inp ph" if ph else "inp fill"}" style="height:42px;margin:6px 0 10px;font-size:14px">{txt}</div>'
s = re.sub(r'(<div class="tslot"><div class="slot set">.*?</span></div>)', lambda m: m.group(1) + '<p class="hint" style="margin:6px 4px 0">Amount at this time (optional)</p>' + AMT('1 tablet', False), s, 1, flags=re.S)
s = re.sub(r'(<div class="tslot"><div class="slot">(?:(?!</div>).)*?Pick a time</div>.*?</span></div>)', lambda m: m.group(1) + '<p class="hint" style="margin:6px 4px 0">Amount at this time (optional)</p>' + AMT('e.g. ½ tablet', True), s, 1, flags=re.S)
wr(f, s)

# 3. M04: Unit chips
f = 'M04Record.dc.html'; s = rd(f)
s = rep(s, '<div style="flex: 1"><p class="lab">Amount each time</p><div class="{{fillCls}}">{{amtTxt}}</div></div></div>',
        '<div style="flex: 1"><p class="lab">Amount each time</p><div class="{{fillCls}}">{{amtTxt}}</div></div></div>'
        '<sc-if value="{{uOff}}" hint-placeholder-val="{{ true }}">' + unitrow('') + '</sc-if><sc-if value="{{uOn}}" hint-placeholder-val="{{ false }}">' + unitrow('Tablet') + '</sc-if>')
s = rep(s, "hasMiss: empty,", "uOn: !empty, uOff: empty, hasMiss: empty,")
wr(f, s)

# 4. R-00: search bar at the top (v1.2)
f = 'R00RecordsHome.dc.html'; s = rd(f)
s = re.sub(r'<button class="ib" type="button" aria-label="Search">.*?</button>', '', s, 1, flags=re.S)
SRCH = ('<div role="search" style="display:flex;align-items:center;gap:8px;height:46px;padding:0 14px;border-radius:14px;background:var(--card);border:1px solid var(--bd);box-shadow:var(--sh);color:var(--t2);font-size:15px;margin:0 0 12px">'
        '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="M20 20l-3.5-3.5"></path></svg>Search your records</div>')
s = rep(s, '<div class="lst" style="top: 116px">', '<div class="lst" style="top: 116px">' + SRCH)
wr(f, s)

# 5. S-RX-04: drop More, show every action
f = 'R04Reconcile.dc.html'; s = rd(f)
s = rep(s, '<button class="ab" type="button">Review Change</button><button class="ab" type="button">More</button>',
        '<button class="ab" type="button">Review Change</button><button class="ab" type="button">Record Only</button><button class="ab" type="button">Decide Later</button>')
s = rep(s, '.r04 .ab{height:38px;padding:0 14px;', '.r04 .ab{height:38px;padding:0 13px;')
wr(f, s)

# 6. M02: ⋯ menu (Edit Details, Edit Schedule, Delete), Remind me switch, amount at each time
f = 'M02v11Details.dc.html'; s = rd(f)
s = rep(s, "const base = { asneeded: 'active',", "const base = { menu: 'active', asneeded: 'active',")
s = rep(s, "remText: prn ? 'None' : running ? '8:00 AM · 8:00 PM'", "isMenu: s === 'menu', remOn: running && !prn,\n      remText: prn ? 'None' : running ? '8:00 AM · 8:00 PM'")
s = rep(s, '<a class="sl" href="#edit-times">Edit</a></sc-if></div>',
        '<a class="sl" href="#edit-times">Edit</a></sc-if></div>\n<sc-if value="{{canEdit}}" hint-placeholder-val="{{ true }}"><div class="r"><span class="rl">Amount</span><span class="rv">1 tablet at 8:00 AM<small>½ tablet at 8:00 PM</small></span></div></sc-if>\n<sc-if value="{{remOn}}" hint-placeholder-val="{{ true }}"><div class="r" style="align-items:center"><span class="rl">Remind me</span><span class="rv">Alerts at these times</span>' + SW_ON + '</div></sc-if>')
s = add_opt(s, 'menu')
i = s.rindex('</div>\n</x-dc>')
s = s[:i] + '<sc-if value="{{isMenu}}" hint-placeholder-val="{{ false }}">' + menu([('Edit Details', 0), ('Edit Schedule', 0), ('Delete Medicine', 1)], 110) + '</sc-if>\n' + s[i:]
wr(f, s)
out['M02v11States.dc.html'] = board_add('M02v11States.dc.html', [{'state': 'menu', 'label': '⋯ menu · Edit Details, Edit Schedule, Delete (v1.3)'}])

# 7. Units: height and weight units
f = 'HMeasure.dc.html'; s = rd(f)
s = rep(s, '<p class="sub" style="margin: 0 4px 12px; font-size: 14px; color: var(--t2)">Changes apply to new readings. Past readings stay as you entered them.</p>\n<div class="gc"><div class="uopt">Weight<div class="seg2"><span class="on">kg</span><span>lb</span></div></div>',
        '<p class="sub" style="margin: 0 4px 12px; font-size: 14px; color: var(--t2)">Changes apply to new readings and entries. What you entered before stays as you entered it.</p>\n'
        '<p class="mon" style="margin: 4px 4px 6px">YOUR PROFILE</p><div class="gc" style="margin-bottom: 14px"><div class="uopt">Height<div class="seg2"><span class="on">cm</span><span>ft/in</span></div></div><div class="uopt">Weight<div class="seg2"><span class="on">kg</span><span>lb</span></div></div></div>'
        '<p class="mon" style="margin: 4px 4px 6px">READINGS</p><div class="gc">')
wr(f, s)
print(json.dumps(out))
