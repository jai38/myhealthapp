import sys; sys.path.insert(0, sys.argv[2])
from common import *
extra='''
.r05{--tk:#097539;--tkb:#E3F5EA;--upb:#EEF2F7;--up:#5B6B7F}
.r05.dark{--tk:#5FD38D;--tkb:rgba(95,211,141,.14);--upb:rgba(255,255,255,.07);--up:#B7C4D6}
.r05 .top .ttl{font-size:17px;font-weight:600;letter-spacing:-.015em}
.r05 .done{height:44px;padding:0 6px;border:0;background:none;color:var(--act);font-family:inherit;font-size:17px;font-weight:600;cursor:pointer}
.r05 .scroll{position:absolute;top:110px;left:0;right:0;bottom:0;overflow:hidden;padding:0 20px}
.r05 .hd{display:flex;gap:14px;align-items:center}
.r05 .hi{width:56px;height:56px;border-radius:18px;display:flex;align-items:center;justify-content:center;flex:none}
.r05 .hi.ok{background:var(--tkb);color:var(--tk)}.r05 .hi.am{background:var(--ambb);color:var(--amb)}
.r05 .hl{font-size:24px;line-height:29px;font-weight:700;letter-spacing:-.025em}
.r05 .meta{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:6px;font-size:13px;color:var(--t2);font-variant-numeric:tabular-nums}
.r05 .chip{font-size:12px;font-weight:700;padding:4px 9px;border-radius:999px}
.r05 .c-v{background:var(--tkb);color:var(--tk)}.r05 .c-p{background:var(--ambb);color:var(--amb)}.r05 .c-u{background:var(--upb);color:var(--up)}
.r05 .gt{font-size:13px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--t2);margin:16px 4px 6px}
.r05 .gc{border-radius:18px;background:var(--card);border:1px solid var(--bd);box-shadow:var(--sh);backdrop-filter:blur(24px);overflow:hidden}
.r05:not(.dark) .gc{outline:1px solid var(--hair);outline-offset:-1px}
.r05 .ln{display:flex;gap:10px;align-items:flex-start;padding:10px 14px;font-size:14px;line-height:19px}
.r05 .ln+.ln{border-top:1px solid var(--hair)}
.r05 .li{width:22px;height:22px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:800;margin-top:-1px}
.r05 .li.g{background:var(--tkb);color:var(--tk)}.r05 .li.b{background:var(--btint);color:var(--act)}.r05 .li.y{background:var(--upb);color:var(--up)}.r05 .li.a{background:var(--ambb);color:var(--amb)}.r05 .li.r{background:var(--errb);color:var(--err)}
.r05 .ln b{font-weight:600}.r05 .ln small{display:block;color:var(--t2);font-size:13px;margin-top:1px;font-variant-numeric:tabular-nums}
.r05 .gc.fail{background:var(--errb);border-color:transparent;box-shadow:none;outline:0}
.r05 .fh{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 14px}
.r05 .fh p{font-size:14px;line-height:19px;color:var(--t1)}.r05 .fh p b{display:block;color:var(--err);font-size:15px}
.r05 .rb{flex:none;height:38px;padding:0 16px;border-radius:999px;border:0;background:var(--err);color:#fff;font-family:inherit;font-size:14px;font-weight:700}
.r05.dark .rb{color:#2A0A0D}
.r05 .rem{margin-top:16px;border-radius:18px;background:var(--card);border:1px solid var(--bd);box-shadow:var(--sh);padding:14px}
.r05 .rem p{font-size:15px;font-weight:600}.r05 .rem small{display:block;font-size:13px;color:var(--t2);font-weight:400;margin-top:2px}
.r05 .opts{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
.r05 .op{height:36px;padding:0 13px;border-radius:999px;border:1.5px solid var(--fbd);background:var(--field);color:var(--t1);font-family:inherit;font-size:14px;font-weight:600}
.r05 .rset{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:10px;padding:10px 12px;border-radius:12px;background:var(--btint);font-size:14px;font-weight:600;color:var(--t1);font-variant-numeric:tabular-nums}
.r05 .rset span{display:flex;gap:14px}.r05 .rset a{color:var(--act);text-decoration:none;font-size:14px}
.r05 .lk{color:var(--act);font-weight:600;text-decoration:none}
.r05 .cta{bottom:30px;padding-top:24px;z-index:5}
.r05 .cta:before{content:"";position:absolute;left:-20px;right:-20px;top:-30px;bottom:-30px;background:linear-gradient(transparent,var(--bg) 32%);z-index:-1}
.r05 .btn.alt{background:var(--btint);color:var(--act);box-shadow:none}
'''
def ic(p,s=28): return f'<svg width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{p}</svg>'
OK=ic('<path d="M5 12l5 5 9-10"></path>')
CLK=ic('<circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path>')
AL=ic('<circle cx="12" cy="12" r="9"></circle><path d="M12 7v6M12 17h.01"></path>')
def L(cls,ico,t,s): return f'<div class="ln"><span class="li {cls}">{ico}</span><div><b>{t}</b><small>{s}</small></div></div>'
G='✓'
REM_BASE='<div class="rem"><p>Remind me to finish checking<small>One reminder, only if you want it.</small></p>'
body='''<div class="{{rootCls}}">
'''+MESH+'''
'''+SBAR.format(t='10:21')+'''
<div class="top"><div style="width: 56px"></div><span class="ttl">Summary</span><button class="done" type="button">Done</button></div>
<div class="scroll">
<div class="hd"><span class="{{hiCls}}">{{hIcon}}</span><div><p class="hl">{{headline}}</p><div class="meta"><span class="{{chipCls}}">{{chipText}}</span><span>{{metaText}}</span></div></div></div>

<sc-if value="{{isFailed}}" hint-placeholder-val="{{ false }}">
<p class="gt">Didn’t finish</p><div class="gc fail"><div class="fh"><p><b>1 change didn’t finish</b>Metformin: twice a day. Everything else is saved.</p><button class="rb" type="button">Retry</button></div></div>
</sc-if>

<p class="gt">Record</p><div class="gc">
<sc-for list="{{recLines}}" as="l" hint-placeholder-count="1"><div class="ln"><span class="{{l.cls}}">{{l.i}}</span><div><b>{{l.t}}</b><small>{{l.s}}</small></div></div></sc-for>
</div>

<sc-if value="{{showMeds}}" hint-placeholder-val="{{ true }}">
<p class="gt">Medicines</p><div class="gc">
<sc-for list="{{medLines}}" as="l" hint-placeholder-count="3"><div class="ln"><span class="{{l.cls}}">{{l.i}}</span><div><b>{{l.t}}</b><small>{{l.s}}</small></div></div></sc-for>
</div>
</sc-if>

<sc-if value="{{showRem}}" hint-placeholder-val="{{ false }}">
<p class="gt">Reminders</p><div class="gc">
<sc-if value="{{notifOff}}" hint-placeholder-val="{{ false }}"><div class="ln"><span class="li a">!</span><div><b>Notifications are off on this phone</b><small>Tracking is on, but you won’t get alerts. <a class="lk" href="#settings">Open Settings</a></small></div></div></sc-if>
<sc-if value="{{notifOn}}" hint-placeholder-val="{{ true }}"><div class="ln"><span class="li g">'''+G+'''</span><div><b>Reminders on</b><small>Metformin 8:00 AM, 9:00 PM · Telmisartan 8:00 AM (unchanged)</small></div></div></sc-if>
</div>
</sc-if>

<sc-if value="{{showRemCard}}" hint-placeholder-val="{{ false }}">
'''+REM_BASE+'''
<sc-if value="{{remUnset}}" hint-placeholder-val="{{ true }}"><div class="opts"><button class="op" type="button">Tomorrow</button><button class="op" type="button">In 3 Days</button><button class="op" type="button">In 1 Week</button><button class="op" type="button">Choose a Date</button></div></sc-if>
<sc-if value="{{remSet}}" hint-placeholder-val="{{ false }}"><div class="rset">Set for Tue 25 Nov, 10:15 AM<span><a href="#change">Change</a><a href="#remove">Remove</a></span></div></sc-if>
</div>
</sc-if>
</div>
<div class="cta"><button class="btn" type="button">{{primary}}</button><sc-if value="{{hasSecondary}}" hint-placeholder-val="{{ true }}"><button class="btn2" type="button">{{secondary}}</button></sc-if></div>
<div class="home"></div>
</div>'''
props='{"theme":{"editor":"enum","options":["light","dark"],"default":"light"},"state":{"editor":"enum","options":["done","partial","reminderset","recordonly","reading","failed","notifoff","other"],"default":"done"},"$preview":{"width":402,"height":874}}'
logic='''    const t = this.props.theme ?? 'light';
    const s = this.props.state ?? 'done';
    const G = '\\u2713';
    const ok = { cls: 'li g', i: G }, link = { cls: 'li b', i: '\\u2194' }, ch = { cls: 'li b', i: '\\u21bb' }, nr = { cls: 'li y', i: '\\u25cb' }, pend = { cls: 'li a', i: '!' };
    const partial = s === 'partial' || s === 'reminderset';
    let headline = 'Prescription saved', chipCls = 'chip c-v', chipText = 'Verified', hiCls = 'hi ok', hIcon = 'ok';
    let recLines = [{ ...ok, t: 'Saved to Records', s: 'Verified · all details checked' }];
    let medLines = [
      { ...link, t: 'Linked · Telmisartan 40 mg', s: 'To your current medicine · no new reminders' },
      { ...ch, t: 'Changed · Metformin 500 mg', s: 'Twice a day from 22 Nov · earlier history kept' }
    ];
    let primary = 'View Medicines', secondary = 'View Record', hasSecondary = true, showMeds = true, showRem = true, showRemCard = false;
    if (partial) {
      chipCls = 'chip c-p'; chipText = 'Partially Verified';
      recLines = [{ ...ok, t: 'Saved to Records', s: 'Partially Verified' }, { ...pend, t: '1 detail still to check', s: 'Vitamin D3 · strength' }];
      medLines = medLines.concat([{ ...nr, t: 'Not ready · Vitamin D3', s: 'Strength not verified · stays in the record' }]);
      showRemCard = true; secondary = 'Finish Checking';
    }
    if (s === 'recordonly') {
      recLines = [{ ...ok, t: 'Saved to Records', s: 'Verified · kept as a record only' }];
      medLines = [{ ...nr, t: 'No changes to your medicines', s: 'Metformin and Telmisartan stay as they are' }];
      showRem = false; primary = 'View Record'; hasSecondary = false;
    }
    if (s === 'reading') {
      chipCls = 'chip c-u'; chipText = 'Unverified'; hiCls = 'hi am'; hIcon = 'clk';
      recLines = [{ ...ok, t: 'Original saved to Records', s: 'Unverified · nothing checked yet' }, { ...pend, t: 'We’re still reading this document', s: 'It’ll be in Records to Review when it’s ready to check.' }];
      showMeds = false; showRem = false; showRemCard = true; primary = 'View Record'; hasSecondary = false;
    }
    if (s === 'failed') {
      headline = 'Prescription saved. Some changes didn’t finish.'; hiCls = 'hi am'; hIcon = 'al';
      medLines = [{ ...link, t: 'Linked · Telmisartan 40 mg', s: 'To your current medicine · no new reminders' }];
      showRem = false; primary = 'View Record'; secondary = 'Done'; 
    }
    if (s === 'notifoff') { }
    if (s === 'other') {
      headline = 'Lab report saved';
      recLines = [{ ...ok, t: 'Saved to Records', s: 'Verified · Blood test · City Diagnostics' }];
      showMeds = false; showRem = false; primary = 'View Record'; hasSecondary = false;
    }
    const icons = { ok: '\\u2713', clk: '\\u25f7', al: '!' };
    return {
      rootCls: 'r05' + (t === 'dark' ? ' dark' : ''),
      headline, chipCls, chipText, hiCls, hIcon: icons[hIcon],
      metaText: s === 'other' ? '18 Nov 2026 · 1 page' : '12 Oct 2026 · Dr. Meera Iyer · 1 page',
      isFailed: s === 'failed', recLines, medLines, showMeds, showRem,
      notifOff: s === 'notifoff', notifOn: s !== 'notifoff',
      showRemCard, remSet: s === 'reminderset', remUnset: s !== 'reminderset',
      primary, secondary, hasSecondary
    };'''
html=page('S-RX-05 Completion summary','r05',extra,body,props,logic)
html=html.replace('.r05 .hi{','.r05 .hi{font-size:28px;font-weight:800;')
open(sys.argv[1],'w').write(html)
