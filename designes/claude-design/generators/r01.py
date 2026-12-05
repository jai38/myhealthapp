import sys; sys.path.insert(0, sys.argv[2])
from common import *
P='r01'
extra='''
.r01 .top .ttl{font-size:17px;font-weight:600;letter-spacing:-.015em}
.r01 .main{top:114px}
.r01 .for{display:inline-flex;align-items:center;gap:8px;padding:7px 12px 7px 8px;border-radius:999px;background:var(--card);border:1px solid var(--bd);box-shadow:var(--sh);font-size:14px;font-weight:500}
.r01 .for .av{width:22px;height:22px;border-radius:50%;background:var(--btint);color:var(--act);display:flex;align-items:center;justify-content:center}
.r01 .for b{font-weight:600}
.r01 h1{margin-top:18px}
.r01 .card{padding:4px 14px;margin-top:20px}
.r01 .row{min-height:64px;padding:8px 0;width:100%;border:0;background:none;font-family:inherit;color:var(--t1);text-align:left;cursor:pointer}
.r01 .row+.row{border-top:1px solid var(--hair)}
.r01 .mi{width:44px;height:44px;border-radius:13px}
.r01 .row.off .rt{color:var(--t2)}
.r01 .row.off .mi{background:var(--off);color:var(--t3)}
.r01 .rs.warn{color:var(--amb);font-weight:500}
.r01 .set{flex:none;height:34px;padding:0 14px;border-radius:999px;background:var(--btint);color:var(--act);font-size:14px;font-weight:600;display:flex;align-items:center}
.r01 .tips{display:inline-flex;align-items:center;gap:7px;margin-top:14px;padding:6px 4px;font-size:15px;font-weight:600;color:var(--act);text-decoration:none}
.r01 .offl{display:flex;align-items:center;gap:8px;margin-top:12px;padding:9px 12px;border-radius:12px;background:var(--infob);color:var(--info);font-size:13px;line-height:18px;font-weight:500}
.r01 .sh{display:flex;align-items:baseline;justify-content:space-between;margin:20px 4px 10px}
.r01 .st{font-size:17px;font-weight:700;letter-spacing:-.015em}
.r01 .sc{font-size:13px;color:var(--t2);font-variant-numeric:tabular-nums}
.r01 .strip{display:flex;gap:10px;overflow:hidden;margin-right:-20px;padding:4px 0 6px}
.r01 .th{position:relative;flex:none;width:92px;height:120px;border-radius:14px;background:#FFFFFF;border:1px solid var(--hair);box-shadow:0 6px 16px rgba(20,60,120,.12);padding:16px 12px 0;overflow:hidden}
.r01.dark .th{background:#E9EEF4;border-color:rgba(255,255,255,.2);box-shadow:0 6px 16px rgba(0,0,0,.4)}
.r01 .th i{display:block;height:5px;border-radius:3px;background:#D5DEEA;margin-bottom:7px}
.r01 .th i:nth-child(1){width:55%;background:#9DB4D3}.r01 .th i:nth-child(3){width:80%}.r01 .th i:nth-child(5){width:65%}
.r01 .pn{position:absolute;left:6px;bottom:6px;min-width:22px;height:22px;padding:0 6px;border-radius:999px;background:rgba(15,23,42,.78);color:#fff;font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center;gap:3px;font-variant-numeric:tabular-nums}
.r01 .x{position:absolute;right:4px;top:4px;width:26px;height:26px;border-radius:50%;border:0;padding:0;background:rgba(15,23,42,.72);color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer}
.r01 .add{flex:none;width:92px;height:120px;border-radius:14px;border:1.5px dashed var(--fbd);background:var(--card);color:var(--act);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;font-family:inherit;font-size:13px;font-weight:600;cursor:pointer}
.r01 .sk{background:var(--off);border-color:transparent;box-shadow:none;display:flex;align-items:center;justify-content:center}
.r01 .spin{width:22px;height:22px;border:2.5px solid var(--fbd);border-top-color:var(--act);border-radius:50%}
.r01 .pdf{display:flex;align-items:center;gap:12px;padding:14px;border-radius:18px;background:var(--card);border:1px solid var(--bd);box-shadow:var(--sh)}
.r01:not(.dark) .pdf{outline:1px solid var(--hair);outline-offset:-1px}
.r01 .pi{width:48px;height:58px;border-radius:10px;background:var(--errb);color:var(--err);display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:800;letter-spacing:.04em;flex:none}
.r01 .pdf .x2{width:44px;height:44px;border-radius:50%;border:0;background:var(--off);color:var(--t2);display:flex;align-items:center;justify-content:center;flex:none;cursor:pointer}
.r01 .cap{font-size:13px;line-height:18px;color:var(--t2);margin:10px 4px 0}
.r01 .cap a{color:var(--act);font-weight:600;text-decoration:none}
.r01 .scrim{position:absolute;inset:0;background:rgba(15,23,42,.36);z-index:30}
.r01.dark .scrim{background:rgba(0,0,0,.55)}
.r01 .alert{position:absolute;left:58px;width:286px;top:330px;z-index:31;border-radius:22px;background:rgba(255,255,255,.96);backdrop-filter:blur(30px);text-align:center;overflow:hidden;box-shadow:0 20px 50px rgba(0,0,0,.25)}
.r01.dark .alert{background:rgba(22,40,62,.96)}
.r01 .alert .at{font-size:17px;font-weight:700;padding:20px 18px 4px}
.r01 .alert .ab{font-size:14px;line-height:20px;color:var(--t2);padding:0 18px 18px}
.r01 .alert button{display:block;width:100%;height:48px;border:0;border-top:1px solid var(--hair);background:none;font-family:inherit;font-size:17px;cursor:pointer}
.r01 .alert .dz{color:var(--err);font-weight:600}.r01 .alert .ke{color:var(--act);font-weight:600}
'''
I_CAM='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"></path><circle cx="12" cy="13" r="3.5"></circle></svg>'
I_PHO='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"></rect><circle cx="9" cy="10" r="2"></circle><path d="M21 16l-5-5-9 9"></path></svg>'
I_FILE='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h8l5 5v13H6z"></path><path d="M14 3v5h5"></path><path d="M12 17v-6M9.5 13.5L12 11l2.5 2.5"></path></svg>'
I_X='<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"></path></svg>'
I_PLUS='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"></path></svg>'
I_BULB='<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6M10 21h4"></path><path d="M12 3a6 6 0 00-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0012 3z"></path></svg>'
I_WIFI='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M2 8.5a15 15 0 0120 0M5.5 12a10 10 0 0113 0M9 15.5a5 5 0 016 0"></path><path d="M3 3l18 18"></path><circle cx="12" cy="19" r="1" fill="currentColor"></circle></svg>'
I_USER='<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><circle cx="12" cy="8" r="4"></circle><path d="M4 21c1-4 4-6 8-6s7 2 8 6"></path></svg>'
CAMSM='<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"></path></svg>'
TH='<div class="th"><i></i><i></i><i></i><i></i><i></i><i></i><span class="pn">'+CAMSM+'{{p.n}}</span><button class="x" type="button" aria-label="{{p.label}}">'+I_X+'</button></div>'
body='''<div class="{{rootCls}}">
'''+MESH+'''
'''+SBAR.format(t='10:12')+'''
<div class="top"><button class="back" type="button" aria-label="Back"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"></path></svg></button>
<span class="ttl">Add Health Record</span><div style="width: 44px"></div></div>
<div class="main">
<span class="for"><span class="av">'''+I_USER+'''</span>For: <b>You · Ananya Sharma</b></span>
<sc-if value="{{isOffline}}" hint-placeholder-val="{{ false }}"><div class="offl" role="status">'''+I_WIFI+'''You’re offline. You can add pages now. We’ll upload them when you’re back online.</div></sc-if>
<h1>Scan or upload a medical document</h1>
<sc-if value="{{showSub}}" hint-placeholder-val="{{ true }}"><p class="sub">A prescription, lab report, discharge summary or any other health document. You’ll review what we read before it’s treated as fact.</p></sc-if>

<sc-if value="{{showOptions}}" hint-placeholder-val="{{ true }}">
<div class="card">
<button class="{{camCls}}" type="button"><div class="mi mb">'''+I_CAM+'''</div><div class="rx"><div class="rt">Take Photo</div><div class="{{camHintCls}}">{{camHint}}</div></div><sc-if value="{{camOff}}" hint-placeholder-val="{{ false }}"><span class="set">Settings</span></sc-if><sc-if value="{{camOn}}" hint-placeholder-val="{{ true }}">'''+CHEV+'''</sc-if></button>
<button class="row" type="button"><div class="mi mb">'''+I_PHO+'''</div><div class="rx"><div class="rt">Choose from Photos</div><div class="rs">Pick one or more pictures</div></div>'''+CHEV+'''</button>
<button class="row" type="button"><div class="mi ms">'''+I_FILE+'''</div><div class="rx"><div class="rt">Upload File</div><div class="rs">PDF, JPG or PNG · up to 15 MB</div></div>'''+CHEV+'''</button>
</div>
</sc-if>

<sc-if value="{{isError}}" hint-placeholder-val="{{ false }}"><div class="note n-err" role="alert">'''+I_WARN+'''<div><b>This file is over 15 MB</b>Try a smaller file, or take photos of the pages instead.</div></div></sc-if>
<sc-if value="{{showTips}}" hint-placeholder-val="{{ true }}"><a class="tips" href="#tips">'''+I_BULB+'''Tips for a clear photo</a></sc-if>

<sc-if value="{{hasPhotos}}" hint-placeholder-val="{{ false }}">
<div class="sh"><span class="st">Selected</span><span class="sc">{{countText}}</span></div>
<div class="strip">
<sc-for list="{{pages}}" as="p" hint-placeholder-count="3">'''+TH+'''</sc-for>
<button class="add" type="button">'''+I_PLUS+'''Add Page</button>
</div>
</sc-if>

<sc-if value="{{isPreparing}}" hint-placeholder-val="{{ false }}">
<div class="sh"><span class="st">Selected</span><span class="sc">Preparing pages…</span></div>
<div class="strip"><div class="th sk"><span class="spin"></span></div><div class="th sk"><span class="spin"></span></div><div class="th sk"><span class="spin"></span></div><div class="th sk"><span class="spin"></span></div></div>
</sc-if>

<sc-if value="{{isPdf}}" hint-placeholder-val="{{ false }}">
<div class="sh"><span class="st">Selected</span><span class="sc">1 file · 2 pages</span></div>
<div class="pdf"><span class="pi">PDF</span><div class="rx"><div class="rt">Prescription-12-Oct.pdf</div><div class="rs">2 pages · 1.4 MB</div></div><button class="x2" type="button" aria-label="Remove file">'''+I_X.replace('width="12" height="12"','width="15" height="15"')+'''</button></div>
<p class="cap">A PDF is added as it is. To add photos instead, remove the file. <a href="#other">Choose a different file</a></p>
</sc-if>
</div>

<div class="cta"><button class="{{btnCls}}" type="button">Continue</button></div>

<sc-if value="{{isDiscard}}" hint-placeholder-val="{{ false }}">
<div class="scrim"></div>
<div class="alert" role="alertdialog" aria-label="Discard 3 pages?"><p class="at">Discard 3 pages?</p><p class="ab">The photos you took for this record won’t be kept.</p><button class="dz" type="button">Discard</button><button class="ke" type="button">Keep Editing</button></div>
</sc-if>
<div class="home"></div>
</div>'''
props='{"theme":{"editor":"enum","options":["light","dark"],"default":"light"},"state":{"editor":"enum","options":["empty","photos","pdf","preparing","cameraoff","fileerror","offline","discard"],"default":"empty"},"$preview":{"width":402,"height":874}}'
logic='''    const t = this.props.theme ?? 'light';
    const s = this.props.state ?? 'empty';
    const n = s === 'offline' ? 2 : 3;
    const photos = s === 'photos' || s === 'offline' || s === 'discard';
    const pages = [];
    for (let i = 1; i <= n; i++) pages.push({ n: i, label: 'Remove page ' + i + ' of ' + n });
    const camOff = s === 'cameraoff';
    const ready = photos || s === 'pdf';
    return {
      rootCls: 'r01' + (t === 'dark' ? ' dark' : ''),
      isOffline: s === 'offline',
      showSub: !photos && s !== 'preparing' && s !== 'pdf',
      showOptions: s !== 'pdf',
      camCls: 'row' + (camOff ? ' off' : ''),
      camHintCls: 'rs' + (camOff ? ' warn' : ''),
      camHint: camOff ? 'Camera access is off' : 'Best for paper documents · add several pages',
      camOff, camOn: !camOff,
      isError: s === 'fileerror',
      showTips: s === 'empty' || s === 'cameraoff' || s === 'fileerror',
      hasPhotos: photos,
      pages,
      countText: n + ' pages',
      isPreparing: s === 'preparing',
      isPdf: s === 'pdf',
      btnCls: 'btn' + (ready ? '' : ' off'),
      isDiscard: s === 'discard'
    };'''
open(sys.argv[1],'w').write(page('S-RX-01 Add Health Record','r01',extra,body,props,logic))
