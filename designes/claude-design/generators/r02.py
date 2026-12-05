import sys; sys.path.insert(0, sys.argv[2])
from common import *
extra='''
.r02 .top .ttl{font-size:17px;font-weight:600;letter-spacing:-.015em}
.r02 .pos{min-width:44px;height:30px;padding:0 10px;border-radius:999px;background:var(--card);border:1px solid var(--bd);font-size:13px;font-weight:600;display:flex;align-items:center;justify-content:center;font-variant-numeric:tabular-nums;color:var(--t2)}
.r02 .main{top:112px}
.r02 .for{display:inline-flex;align-items:center;gap:8px;padding:6px 12px 6px 8px;border-radius:999px;background:var(--card);border:1px solid var(--bd);box-shadow:var(--sh);font-size:14px;font-weight:500}
.r02 .for .av{width:22px;height:22px;border-radius:50%;background:var(--btint);color:var(--act);display:flex;align-items:center;justify-content:center}
.r02 .for b{font-weight:600}
.r02 .pv{position:relative;margin-top:12px;height:344px;border-radius:24px;background:var(--card);border:1px solid var(--bd);box-shadow:var(--sh);backdrop-filter:blur(24px);display:flex;align-items:center;justify-content:center;overflow:hidden}
.r02:not(.dark) .pv{outline:1px solid var(--hair);outline-offset:-1px}
.r02 .paper{width:228px;height:300px;border-radius:6px;background:#FFFFFF;box-shadow:0 10px 26px rgba(20,60,120,.18);padding:22px 20px;transform:rotate(-1.2deg)}
.r02.dark .paper{background:#EEF2F7;box-shadow:0 10px 26px rgba(0,0,0,.5)}
.r02 .paper.blur{filter:blur(1.4px) brightness(.9)}
.r02 .ph1{display:flex;justify-content:space-between;align-items:center;margin-bottom:16px}
.r02 .ph1 i{display:block;height:8px;width:96px;border-radius:4px;background:#8FA8C9}
.r02 .ph1 span{width:28px;height:28px;border-radius:50%;border:2px solid #B7C8DE}
.r02 .rxm{font:700 22px/1 Georgia,serif;color:#5D7AA3;margin:6px 0 12px}
.r02 .paper .l{display:block;height:6px;border-radius:3px;background:#D5DEEA;margin-bottom:11px}
.r02 .l.s{width:62%}.r02 .l.m{width:84%}.r02 .l.k{width:48%}
.r02 .sig{margin-top:22px;margin-left:auto;width:70px;height:18px;border-bottom:2px solid #B7C8DE}
.r02 .qn{position:absolute;left:12px;right:12px;bottom:12px;display:flex;gap:10px;align-items:center;padding:10px 12px;border-radius:16px;background:var(--ambb);color:var(--amb);font-size:13px;line-height:18px;backdrop-filter:blur(20px)}
.r02:not(.dark) .qn{background:rgba(255,241,219,.96)}
.r02 .qn b{display:block;font-size:14px;color:var(--t1);font-weight:600}
.r02 .qn .rt2{flex:none;height:34px;padding:0 14px;border-radius:999px;border:0;background:var(--amb);color:#fff;font-family:inherit;font-size:14px;font-weight:600}
.r02.dark .qn .rt2{color:#1A1203}
.r02 .tools{display:flex;justify-content:space-around;margin-top:12px;padding:6px;border-radius:20px;background:var(--card);border:1px solid var(--bd);box-shadow:var(--sh)}
.r02 .tl{width:76px;height:52px;border:0;background:none;border-radius:14px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;font-family:inherit;font-size:12px;font-weight:600;color:var(--t1);cursor:pointer}
.r02 .tl svg{color:var(--act)}
.r02 .tl.dis{color:var(--t3)}.r02 .tl.dis svg{color:var(--t3)}
.r02 .strip{display:flex;gap:10px;margin-top:14px;align-items:center}
.r02 .tb{position:relative;flex:none;cursor:pointer;font-family:inherit;text-align:left;width:58px;height:76px;border-radius:10px;background:#FFFFFF;border:1px solid var(--hair);padding:9px 7px;box-shadow:0 4px 10px rgba(20,60,120,.10)}
.r02.dark .tb{background:#E9EEF4;border-color:rgba(255,255,255,.2)}
.r02 .tb i{display:block;height:3px;border-radius:2px;background:#D5DEEA;margin-bottom:5px}
.r02 .tb i:first-child{width:60%;background:#9DB4D3}
.r02 .tb.cur{outline:2.5px solid var(--act);outline-offset:2px}
.r02 .tb .nb{position:absolute;left:-6px;bottom:-6px;width:20px;height:20px;border-radius:50%;background:var(--act);color:#fff;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center}
.r02 .tb .fl{position:absolute;right:-4px;top:-4px;width:12px;height:12px;border-radius:50%;background:#F5A524;border:2px solid var(--bg)}
.r02 .addt{flex:none;width:58px;height:76px;border-radius:10px;border:1.5px dashed var(--fbd);background:var(--card);color:var(--act);display:flex;align-items:center;justify-content:center;font-family:inherit;cursor:pointer}
.r02 .hint{font-size:13px;line-height:18px;color:var(--t2);margin:14px 4px 0}
.r02 .note{margin-top:12px}
.r02 .cta{gap:0}
.r02 .bar{position:relative;overflow:hidden}
.r02 .bar .fill{position:absolute;left:0;top:0;bottom:0;width:62%;background:rgba(255,255,255,.18)}
.r02 .bar span{position:relative}
.r02 .scrim{position:absolute;inset:0;background:rgba(15,23,42,.36);z-index:30}
.r02.dark .scrim{background:rgba(0,0,0,.55)}
.r02 .sheet{position:absolute;left:0;right:0;bottom:0;z-index:31;border-radius:30px 30px 0 0;background:var(--bg);padding:10px 20px 40px;box-shadow:0 -12px 30px rgba(0,0,0,.18)}
.r02:not(.dark) .sheet{background:#FFFFFF}
.r02.dark .sheet{background:#0C1B2D}
.r02 .grab{width:38px;height:5px;border-radius:3px;background:var(--fbd);margin:0 auto 16px}
.r02 .sht{font-size:22px;line-height:28px;font-weight:700;letter-spacing:-.02em}
.r02 .shs{font-size:15px;line-height:21px;color:var(--t2);margin-top:6px}
.r02 .ex{display:flex;gap:14px;align-items:center;margin-top:18px;padding:14px;border-radius:18px;background:var(--off)}
.r02 .ex .tb{width:52px;height:68px}
.r02 .exd{font-size:14px;line-height:21px;color:var(--t2);font-variant-numeric:tabular-nums}
.r02 .exd b{display:block;font-size:17px;line-height:22px;color:var(--t1);font-weight:600}
.r02 .btns{display:flex;flex-direction:column;gap:8px;margin-top:20px}
.r02 .btn.alt{background:var(--btint);color:var(--act);box-shadow:none}
.r02 .fine{font-size:13px;line-height:18px;color:var(--t2);text-align:center;margin-top:2px}
.r02 .act{position:absolute;left:10px;right:10px;bottom:34px;z-index:31;display:flex;flex-direction:column;gap:8px}
.r02 .ag{border-radius:16px;background:rgba(255,255,255,.96);backdrop-filter:blur(30px);overflow:hidden;text-align:center}
.r02.dark .ag{background:rgba(22,40,62,.96)}
.r02 .ag p{font-size:13px;line-height:18px;color:var(--t2);padding:14px 16px}
.r02 .ag p b{display:block;font-size:15px;color:var(--t1);margin-bottom:2px}
.r02 .ag button{display:block;width:100%;height:56px;border:0;border-top:1px solid var(--hair);background:none;font-family:inherit;font-size:19px;cursor:pointer}
.r02 .ag .dz{color:var(--err)}
.r02 .ag .cn{color:var(--act);font-weight:600;border-top:0}
'''
def ic(p,s=22): return f'<svg width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{p}</svg>'
ROT=ic('<path d="M20 11a8 8 0 10-2.3 5.7"></path><path d="M20 4v7h-7"></path>')
CROP=ic('<path d="M6 2v14a2 2 0 002 2h14"></path><path d="M18 22V8a2 2 0 00-2-2H2"></path>')
CAM=ic('<path d="M4 8h3l2-3h6l2 3h3v11H4z"></path><circle cx="12" cy="13" r="3.5"></circle>')
TRASH=ic('<path d="M4 7h16M10 7V4h4v3M6 7l1 13h10l1-13"></path>')
PLUS=ic('<path d="M12 5v14M5 12h14"></path>',20)
USER='<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><circle cx="12" cy="8" r="4"></circle><path d="M4 21c1-4 4-6 8-6s7 2 8 6"></path></svg>'
WIFI='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M2 8.5a15 15 0 0120 0M5.5 12a10 10 0 0113 0M9 15.5a5 5 0 016 0"></path><path d="M3 3l18 18"></path></svg>'
TB='<div class="tb"><i></i><i></i><i></i><i></i><i></i><i></i></div>'
body='''<div class="{{rootCls}}">
'''+MESH+'''
'''+SBAR.format(t='10:13')+'''
<div class="top"><button class="back" type="button" aria-label="Back"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"></path></svg></button>
<span class="ttl">Review Your Document</span><span class="pos" aria-label="Page {{cur}} of {{total}}">{{cur}} of {{total}}</span></div>
<div class="main">
<span class="for"><span class="av">'''+USER+'''</span>For: <b>You · Ananya Sharma</b></span>
<div class="pv" role="img" aria-label="Page {{cur}} preview">
<div class="{{paperCls}}"><div class="ph1"><i></i><span></span></div><span class="l m"></span><span class="l s"></span><p class="rxm">℞</p><span class="l m"></span><span class="l"></span><span class="l k"></span><span class="l m"></span><span class="l s"></span><span class="l"></span><div class="sig"></div></div>
<sc-if value="{{isFlagged}}" hint-placeholder-val="{{ false }}"><div class="qn" role="status"><div style="flex: 1"><b>This page may be hard to read</b>It looks blurry. Retake it, or continue.</div><button class="rt2" type="button">Retake</button></div></sc-if>
</div>
<div class="tools">
<button class="{{tlCls}}" type="button">'''+ROT+'''Rotate</button>
<sc-if value="{{isPhotos}}" hint-placeholder-val="{{ true }}">
<button class="{{tlCls}}" type="button">'''+CROP+'''Crop</button>
<button class="{{tlCls}}" type="button">'''+CAM+'''Retake</button>
<button class="{{tlCls}}" type="button">'''+TRASH+'''Remove</button>
</sc-if>
</div>
<div class="strip">
<sc-for list="{{thumbs}}" as="t" hint-placeholder-count="3"><button class="{{t.cls}}" type="button" aria-label="{{t.label}}"><i></i><i></i><i></i><i></i><i></i><i></i><span class="nb">{{t.n}}</span><sc-if value="{{t.flag}}" hint-placeholder-val="{{ false }}"><span class="fl"></span></sc-if></button></sc-for>
<sc-if value="{{showAdd}}" hint-placeholder-val="{{ true }}"><button class="addt" type="button" aria-label="Add page">'''+PLUS+'''</button></sc-if>
</div>
<sc-if value="{{showHint}}" hint-placeholder-val="{{ true }}"><p class="hint">{{hintText}}</p></sc-if>
<sc-if value="{{isFailed}}" hint-placeholder-val="{{ false }}"><div class="note n-err" role="alert">'''+I_WARN+'''<div><b>Upload didn’t finish</b>Check your connection and try again. Your pages are still here.</div></div></sc-if>
<sc-if value="{{isOffline}}" hint-placeholder-val="{{ false }}"><div class="note n-info" role="status">'''+WIFI+'''<div><b>You’re offline</b>We’ll upload when you’re back online. Keep this screen open, or your pages won’t be kept.</div></div></sc-if>
</div>
<div class="cta">
<sc-if value="{{isUploading}}" hint-placeholder-val="{{ false }}"><button class="btn bar" type="button" aria-disabled="true"><span class="fill"></span><span>Uploading 2 of 3…</span></button><button class="btn2" type="button">Stop</button></sc-if>
<sc-if value="{{notUploading}}" hint-placeholder-val="{{ true }}"><button class="{{btnCls}}" type="button">{{btnText}}</button></sc-if>
</div>
<sc-if value="{{isDuplicate}}" hint-placeholder-val="{{ false }}">
<div class="scrim"></div>
<div class="sheet" role="dialog" aria-label="You’ve already saved this document"><div class="grab"></div>
<p class="sht">You’ve already saved this document</p>
<p class="shs">This file is an exact copy of a record in your Documents.</p>
<div class="ex">'''+TB+'''<div class="exd"><b>Prescription</b>Dated 12 Oct 2026 · 2 pages<br>Saved on 14 Oct 2026</div></div>
<div class="btns"><button class="btn" type="button">View Saved Record</button><button class="btn alt" type="button">Save as a Separate Record</button><p class="fine">Only if this is a different visit or a new copy you need to keep.</p><button class="btn2" type="button">Cancel</button></div>
</div>
</sc-if>
<sc-if value="{{isRemove}}" hint-placeholder-val="{{ false }}">
<div class="scrim"></div>
<div class="act" role="alertdialog" aria-label="Remove page 2?"><div class="ag"><p><b>Remove page 2?</b>It won’t be part of this record.</p><button class="dz" type="button">Remove Page</button></div><div class="ag"><button class="cn" type="button">Cancel</button></div></div>
</sc-if>
<div class="home"></div>
</div>'''
props='{"theme":{"editor":"enum","options":["light","dark"],"default":"light"},"state":{"editor":"enum","options":["ready","flagged","pdf","uploading","duplicate","failed","offline","remove"],"default":"ready"},"$preview":{"width":402,"height":874}}'
logic='''    const t = this.props.theme ?? 'light';
    const s = this.props.state ?? 'ready';
    const pdf = s === 'pdf';
    const total = pdf ? 2 : 3;
    const cur = (s === 'flagged' || s === 'remove') ? 2 : 1;
    const thumbs = [];
    for (let i = 1; i <= total; i++) thumbs.push({ n: i, cls: 'tb' + (i === cur ? ' cur' : ''), flag: s === 'flagged' && i === 2, label: 'Page ' + i + ' of ' + total });
    const up = s === 'uploading';
    return {
      rootCls: 'r02' + (t === 'dark' ? ' dark' : ''),
      cur, total, thumbs,
      paperCls: 'paper' + (s === 'flagged' ? ' blur' : ''),
      isFlagged: s === 'flagged',
      isPhotos: !pdf,
      tlCls: 'tl' + (up ? ' dis' : ''),
      showAdd: !pdf && !up,
      showHint: s === 'ready' || s === 'flagged' || pdf || up || s === 'duplicate' || s === 'remove',
      hintText: pdf ? 'A PDF is added as it is. You can rotate pages if they’re sideways.' : 'Check every page is clear and in the right order.',
      isFailed: s === 'failed',
      isOffline: s === 'offline',
      isUploading: up, notUploading: !up,
      btnCls: 'btn',
      btnText: s === 'failed' ? 'Try Again' : s === 'offline' ? 'Continue When Online' : 'Continue',
      isDuplicate: s === 'duplicate',
      isRemove: s === 'remove'
    };'''
open(sys.argv[1],'w').write(page('S-RX-02 Review Your Document','r02',extra,body,props,logic))
