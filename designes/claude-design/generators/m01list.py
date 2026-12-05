import sys
src=open(sys.argv[2]+'/rd01.py').read()
ns={'__name__':'x'}; exec(src[:src.index("body='''")],ns)
g=ns; extra=g['extra'].replace('.dl','.ml'); ic=g['ic']; SEARCH=g['SEARCH']; MESH=g['MESH']; SBAR=g['SBAR']; page=g['page']
NAV=g['NAV'].replace('<div class="tab a">','<div class="tab">').replace('fill="currentColor" stroke="currentColor" stroke-width="1" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h9l4 4v14H6z"></path>','fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h9l4 4v14H6z"></path><path d="M9 12h7M9 16h7"></path>')
NAV=NAV.replace('<div class="tab"><div class="pl"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="9"','<div class="tab a"><div class="pl"><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="9"')
assert NAV.count('tab a')==1
extra+='''
.ml .hdr h1{font-size:34px;line-height:40px}
.ml .gh2{display:flex;justify-content:space-between;align-items:baseline;margin:18px 4px 8px}
.ml .gh2 b{font-size:20px;line-height:25px;font-weight:700;letter-spacing:-.02em}.ml .gh2 span{font-size:13px;font-weight:600;color:var(--t2)}
.ml .gh2 a{font-size:14px;font-weight:700;color:var(--act);text-decoration:none}
.ml .tile.sp{background:var(--ttint);color:var(--tl)}
.ml .chip2{flex:none;font-size:12px;font-weight:700;border-radius:999px;padding:3px 9px}
.ml .chip2.er{background:var(--errb);color:var(--err)}.ml .chip2.gr{background:var(--upb);color:var(--up)}
.ml .src{flex:none;font-size:11px;font-weight:700;color:var(--t2);background:var(--off);border-radius:999px;padding:3px 8px}
.ml .flg{display:inline-block;margin-top:5px;font-size:12px;font-weight:700;color:var(--amb);background:var(--ambb);border-radius:999px;padding:2px 8px}
.ml .tag2{font-size:11px;font-weight:700;color:var(--t2);margin-left:6px}
.ml .calm{margin-top:4px;padding:12px 14px;border-radius:16px;background:var(--off);font-size:14px;line-height:20px;color:var(--t1)}
.ml .opt{display:flex;align-items:center;gap:12px;width:100%;min-height:60px;padding:10px 4px;border:0;border-bottom:1px solid var(--hair);background:none;font-family:inherit;font-size:16px;font-weight:600;color:var(--t1);text-align:left}
.ml .opt small{display:block;font-size:13px;font-weight:500;color:var(--t2)}
.ml .opt.off{color:var(--t2)}.ml .opt.off .tile{background:var(--off);color:var(--t3)}
'''
PILL=ic('<rect x="3" y="9" width="18" height="7" rx="3.5" transform="rotate(-45 12 12.5)"></rect><path d="M9.5 10l4.5 4.5"></path>')
DROP=ic('<path d="M12 3c4 4 6 7 6 10a6 6 0 01-12 0c0-3 2-6 6-10z"></path>')
def row(name,l2,sup=False,chip='',src='',flag='',tag=''):
    t='tile sp' if sup else 'tile'
    c=f'<span class="chip2 {chip[0]}">{chip[1]}</span>' if chip else ''
    s=f'<span class="src">{src}</span>' if src else ''
    f=f'<span class="flg">⚠ {flag}</span>' if flag else ''
    tg=f'<span class="tag2">{tag}</span>' if tag else ''
    return f'<div class="rw" role="button" tabindex="0"><span class="{t}">{DROP if sup else PILL}</span><span class="rx2"><b>{name}{tg}</b><small>{l2}</small>{f}</span>{s}{c}</div>'
def grp(title,n,rows,link=''):
    a=f'<a href="#">{link}</a>' if link else f'<span>{n}</span>'
    return f'<div class="gh2"><b>{title}</b>{a}</div><div class="gc">'+''.join(rows)+'</div>'
TAKING=grp('Taking now','4',[row('Amlodipine','5 mg · Tablet · Next: 1:00 PM'),row('Metformin','500 mg · Tablet · Next: 8:00 PM',flag='Prescription corrected'),row('Telmisartan','40 mg · Tablet · Next: tomorrow, 8:00 AM'),row('Vitamin D3','1000 IU · Next: tomorrow, 9:00 AM',sup=True,src='Added by you')])
PRN=grp('As needed','1',[row('Paracetamol','650 mg · Tablet · Log when you take it')])
PAUSED=grp('Paused','1',[row('Atorvastatin','10 mg · Tablet · Paused since 23 Nov')])
HIST=grp('Not in your daily list','2',[row('Pantoprazole','40 mg · Tablet · From Dr. Rao · 12 Oct 2024'),row('Amoxicillin','500 mg · Capsule · From City Clinic · 3 Mar 2023',flag='Reaction on record')])
FIN_C='<div class="gh2"><b>Finished</b><a href="#">Show 3</a></div>'
FIN_O=grp('Finished','',[row('Aspirin','75 mg · Tablet · Stopped 23 Nov',chip=('er','✕ Stopped')),row('Azithromycin','500 mg · Tablet · Completed 9 Nov',chip=('gr','✓ Completed')),row('Prednisolone','10 mg · Tablet · Completed 2 Sep',chip=('gr','✓ Completed'))],link='Show Less')
SRES='<p class="ctx">2 results for “metf”</p><div class="gc" style="margin-top: 10px">'+row('Metformin','500 mg · Tablet · Next: 8:00 PM',tag='Taking now')+row('Metformin SR','1000 mg · Tablet · Completed 2 Aug',tag='Finished',chip=('gr','✓ Completed'))+'</div>'
FIRST='<div class="empty"><span class="tile">'+PILL+'</span><b>Your medicines will appear here</b><p>Scan a prescription and choose what you take — nothing is tracked until you say so.</p><button class="btn" type="button">Scan a Prescription</button></div>'
HONLY='<div class="calm">Nothing is in your daily list yet. Open a medicine to start it if you’re taking it now.</div>'+grp('Not in your daily list','2',[row('Pantoprazole','40 mg · Tablet · From Dr. Rao · 12 Oct 2024'),row('Amoxicillin','500 mg · Capsule · From City Clinic · 3 Mar 2023')])
HDR='<div class="hdr"><h1>Medications</h1><button class="ib" type="button" aria-label="Search">'+SEARCH+'</button></div>'
SHDR='<div class="hdr"><div class="srch">'+SEARCH+'<span>metf</span><a href="#">Clear</a></div><span class="cncl">Cancel</span></div>'
SCAN=ic('<path d="M4 8V6a2 2 0 012-2h2M16 4h2a2 2 0 012 2v2M20 16v2a2 2 0 01-2 2h-2M8 20H6a2 2 0 01-2-2v-2"></path><path d="M8 12h8"></path>')
PEN=ic('<path d="M4 20h4l11-11-4-4L4 16z"></path>')
body='''<div class="{{rootCls}}">
'''+MESH+'''
'''+SBAR.format(t='11:20')+'''
<sc-if value="{{isSearch}}" hint-placeholder-val="{{ false }}">'''+SHDR+'''</sc-if>
<sc-if value="{{notSearch}}" hint-placeholder-val="{{ true }}">'''+HDR+'''</sc-if>
<div class="lst" style="top: 110px">
<sc-if value="{{isOff}}" hint-placeholder-val="{{ false }}"><div class="ban" style="margin: 0 0 4px"><b>You’re offline</b> · showing medicines saved on this phone.</div></sc-if>
<sc-if value="{{isTyp}}" hint-placeholder-val="{{ true }}">'''+TAKING+PRN+PAUSED+HIST+FIN_C+'''</sc-if>
<sc-if value="{{isFin}}" hint-placeholder-val="{{ false }}">'''+PAUSED+HIST+FIN_O+'''</sc-if>
<sc-if value="{{isSearch}}" hint-placeholder-val="{{ false }}">'''+SRES+'''</sc-if>
<sc-if value="{{isFirst}}" hint-placeholder-val="{{ false }}">'''+FIRST+'''</sc-if>
<sc-if value="{{isHist}}" hint-placeholder-val="{{ false }}">'''+HONLY+'''</sc-if>
</div>
<sc-if value="{{showFab}}" hint-placeholder-val="{{ true }}"><button class="fab" type="button">+ Add Medication</button></sc-if>
'''+NAV+'''
<sc-if value="{{isAdd}}" hint-placeholder-val="{{ false }}"><div class="scrim"></div>
<div class="sheet" role="dialog" aria-label="Add Medication"><div class="grab"></div>
<p class="sht">Add Medication</p>
<div style="margin-top: 8px"><button class="opt" type="button"><span class="tile">'''+SCAN+'''</span><span>Scan a Prescription<small>Ayoreni reads it; you check everything</small></span></button>
<div class="opt off" aria-disabled="true"><span class="tile">'''+PEN+'''</span><span>Add Manually<small>Coming soon</small></span></div></div>
<div class="sbtns"><button class="btn2" type="button">Cancel</button></div></div></sc-if>
<div class="home"></div>
</div>'''
props='{"theme":{"editor":"enum","options":["light","dark"],"default":"light"},"state":{"editor":"enum","options":["typical","finished","search","add","historyonly","first","offline"],"default":"typical"},"$preview":{"width":402,"height":874}}'
logic='''    const t = this.props.theme ?? 'light';
    const s = this.props.state ?? 'typical';
    const srch = s === 'search';
    return {
      rootCls: 'ml' + (t === 'dark' ? ' dark' : ''),
      isSearch: srch, notSearch: !srch, isOff: s === 'offline',
      isTyp: ['typical', 'add', 'offline'].includes(s), isFin: s === 'finished',
      isFirst: s === 'first', isHist: s === 'historyonly', isAdd: s === 'add',
      showFab: s !== 'first' && !srch
    };'''
open(sys.argv[1],'w').write(page('M01 Medications','ml',extra,body,props,logic))
