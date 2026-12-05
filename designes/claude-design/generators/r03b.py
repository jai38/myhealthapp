import sys,re; sys.path.insert(0, sys.argv[2])
from common import *
src=open(sys.argv[2]+'/r03h.py').read()
extra=re.search(r"extra='''(.*?)'''",src,re.S).group(1).replace('.hr','.bl')
extra+='''
.bl .tot{padding:14px 14px 12px;display:flex;align-items:flex-end;justify-content:space-between;gap:10px}
.bl .tot span{display:block;font-size:12px;font-weight:600;color:var(--t2)}
.bl .tot b{display:block;font-size:30px;line-height:36px;font-weight:700;letter-spacing:-.02em;font-variant-numeric:tabular-nums;margin-top:2px}
.bl .tot b.unc{font-size:24px;color:var(--amb)}
.bl .tot .ri{margin-bottom:8px}
.bl .flag{margin:0 14px 12px;padding:11px 12px;border-radius:14px;background:var(--ambb);font-size:13px;line-height:18px}
.bl .flag b{display:block;color:var(--amb);font-size:13px;margin-bottom:2px}
.bl .flag .acts{display:flex;gap:6px;flex-wrap:wrap;margin-top:9px}
.bl .flag .acts button{height:32px;padding:0 12px;border-radius:999px;border:0;background:var(--card);color:var(--act);font-family:inherit;font-size:13px;font-weight:700}
.bl .ln{display:flex;gap:10px;width:100%;padding:9px 14px;border:0;background:none;font-family:inherit;color:var(--t1);text-align:left;align-items:flex-start}
.bl .ln+.ln{border-top:1px solid var(--hair)}
.bl .ln .d{flex:1;min-width:0;font-size:14px;font-weight:500}.bl .ln .d small{display:block;font-size:12px;color:var(--t2);margin-top:1px}
.bl .ln .a{font-size:14px;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}
.bl .more{display:block;width:100%;padding:11px 14px;border:0;border-top:1px solid var(--hair);background:none;font-family:inherit;font-size:14px;font-weight:700;color:var(--act);text-align:left}
.bl .mask a{font-size:13px;font-weight:700;color:var(--act);text-decoration:none;margin-left:6px}
.bl .crop{margin-top:12px;border-radius:12px;background:#FFFFFF;border:1px solid var(--hair);padding:10px 12px;font:500 14px/1.5 'Courier New',monospace;color:#33445E;position:relative}
.bl.dark .crop{background:#EEF2F7}
.bl .crop small{position:absolute;right:10px;top:6px;font:600 11px 'Plus Jakarta Sans',sans-serif;color:#5B6B7F}
.bl .flds{border-radius:16px;border:1px solid var(--hair);overflow:hidden;margin-top:10px}
.bl .f{display:flex;align-items:center;gap:10px;padding:8px 12px;min-height:44px}.bl .f+.f{border-top:1px solid var(--hair)}
.bl .f .k{width:96px;flex:none;font-size:13px;color:var(--t2)}.bl .f .v{flex:1;font-size:15px;font-weight:600;font-variant-numeric:tabular-nums}
.bl .f a{font-size:13px;font-weight:600;color:var(--act);text-decoration:none}
.bl .pair{margin-top:14px;border-radius:16px;border:1px solid var(--hair);overflow:hidden}
.bl .pr{padding:11px 14px}.bl .pr+.pr{border-top:1px solid var(--hair)}
.bl .pr span{display:block;font-size:11px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--t2)}
.bl .pr b{display:block;font-size:16px;margin-top:2px}.bl .pr small{font-size:13px;color:var(--t2)}
.bl .foot{font-size:12px;line-height:17px;color:var(--t2);margin-top:10px}
'''
def ic(p,s=18): return f'<svg width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{p}</svg>'
EYE=ic('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"></path><circle cx="12" cy="12" r="3"></circle>',15)
BACK='<button class="back" type="button" aria-label="Back"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"></path></svg></button>'
def ln(d,sub,a): return f'<button class="ln" type="button"><span class="d">{d}<small>{sub}</small></span><span class="a">{a}</span></button>'
HEAD='''<div class="prog"><p>{{progTxt}} · <span>1 needs attention</span></p><div class="pbar"><i></i></div></div>
<p class="disc">This is a bill as written. It shows charges, not the care you received.</p>
<div class="gh"><span class="gt">Bill details</span><button class="mini" type="button">Confirm Details</button></div>
<div class="gc"><div class="kv"><span>Provider</span><b>{{prov}}</b></div><div class="kv"><span>Bill date</span><b>{{bdate}}</b></div><div class="kv"><span>Name on document</span><b>Ananya Sharma</b></div><div class="kv"><span>Bill number</span><b>{{bno}}<span class="tg">{{btype}}</span></b></div></div>
<div class="gh"><span class="gt">Amounts<small>As printed</small></span></div>'''
HOSP_AMT='''<div class="gc"><div class="tot"><div><span>Total as printed</span><b>₹1,23,450.00</b></div><span class="ri nc">○</span></div>
<div class="kv"><span>Paid</span><b>₹1,00,000.00</b></div><div class="kv"><span>Balance due</span><b>₹23,450.00</b></div><div class="kv"><span>Insurer / TPA share</span><b>₹80,000.00</b></div><div class="kv"><span>Discount</span><b>₹2,500.00</b></div></div>'''
TOTAL_AMT='''<div class="gc"><div class="tot"><div><span>Total as printed</span><b>₹1,23,450.00</b></div><span class="ri at">!</span></div>
<div class="flag"><b>⚠ Check the total</b>The lines on this bill don’t seem to add up to the total printed. Compare with the original.<div class="acts"><button type="button">View Original</button><button type="button">Total Is Correct</button><button type="button">Edit Total</button></div></div>
<div class="kv"><span>Paid</span><b>₹1,00,000.00</b></div><div class="kv"><span>Balance due</span><b>₹23,450.00</b></div></div>'''
HOSP_LINES='''<div class="gh"><span class="gt">Line items<small>42 lines</small></span><button class="mini" type="button">Confirm All Lines</button></div>
<div class="gc">'''+ln('Room rent — Twin sharing','4 days × ₹4,500','₹18,000.00')+ln('Cath lab charges','1','₹35,000.00')+ln('Consultation — Dr. R. Menon','5 visits × ₹1,200','₹6,000.00')+ln('Pharmacy (IP)','As billed','₹21,640.00')+ln('Laboratory','As billed','₹8,920.00')+'''<button class="more" type="button">Show All 42 Lines</button></div>
<div class="gh"><span class="gt">Payment</span></div>
<div class="gc"><div class="kv"><span>Mode</span><b>Cashless — insurer · UPI</b></div><div class="kv"><span>Policy number</span><b class="mask">•••• 7712<a href="#">Show</a></b></div></div>'''
PH_AMT='''<div class="gc"><div class="tot"><div><span>Total as printed</span><b>₹1,284.00</b></div><span class="ri ok">✓</span></div><div class="kv"><span>Discount</span><b>₹142.00</b></div><div class="kv"><span>GST (included)</span><b>₹61.14</b></div></div>
<div class="gh"><span class="gt">Line items<small>6 lines · billed, not prescribed</small></span><button class="mini" type="button">Confirm All Lines</button></div>
<div class="gc">'''+ln('Clopidogrel 75 Tab','Qty 30 · Batch CL2291 · Exp 08/28','₹312.00')+ln('Atorvastatin 40 Tab','Qty 30 · Batch AT7710 · Exp 03/28','₹486.00')+ln('Dolo 650 Tab','Qty 15 · Batch D6501 · Exp 11/27','₹34.00')+ln('Pantoprazole 40 Tab','Qty 15 · Batch PN4402 · Exp 01/28','₹128.00')+ln('ORS sachet','Qty 4 · Batch OR118 · Exp 06/27','₹88.00')+'''<button class="more" type="button">Show All 6 Lines</button></div>
<div class="gh"><span class="gt">Payment</span></div><div class="gc"><div class="kv"><span>Mode</span><b>UPI</b></div></div>'''
body='''<div class="{{rootCls}}">
'''+MESH+'''
'''+SBAR.format(t='11:20')+'''
<div class="top">'''+BACK+'''<span class="ttl">{{ttl}}</span><button class="orig" type="button">'''+EYE+''' Original</button></div>
<div class="scroll">
'''+HEAD+'''
<sc-if value="{{isHosp}}" hint-placeholder-val="{{ true }}">'''+HOSP_AMT+HOSP_LINES+'''</sc-if>
<sc-if value="{{isTotal}}" hint-placeholder-val="{{ false }}">'''+TOTAL_AMT+HOSP_LINES+'''</sc-if>
<sc-if value="{{isPh}}" hint-placeholder-val="{{ false }}">'''+PH_AMT+'''</sc-if>
</div>
<div class="cta"><button class="btn" type="button">Save Record</button></div>
<sc-if value="{{isItem}}" hint-placeholder-val="{{ false }}">
<div class="scrim"></div>
<div class="sheet" role="dialog" aria-label="Check this line"><div class="grab"></div>
<p class="sht">Check this line</p><p class="shs">Compare with the line from your bill.</p>
<div class="crop"><small>Page 2 · line 3</small>CONSULTATION-DR R MENON   5 x 1200   6,000.00</div>
<div class="flds"><div class="f"><span class="k">Description</span><span class="v">Consultation — Dr. R. Menon</span><a href="#">Edit</a></div><div class="f"><span class="k">Quantity</span><span class="v">5 × ₹1,200.00</span><a href="#">Edit</a></div><div class="f"><span class="k">Amount</span><span class="v">₹6,000.00</span><a href="#">Edit</a></div></div>
<div class="sbtns"><button class="btn" type="button">Confirm</button><button class="btn2" type="button">Unable to Verify</button></div>
</div>
</sc-if>
<sc-if value="{{isPending}}" hint-placeholder-val="{{ false }}">
<div class="scrim"></div>
<div class="sheet" role="dialog" aria-label="Some items aren’t checked yet"><div class="grab"></div>
<p class="sht">Some items aren’t checked yet</p><p class="shs">3 of 5 items checked · total needs checking. You can save now and finish later.</p>
<div class="plist"><div class="pl"><span class="ri ok">✓</span><span>Bill details</span><small>Confirmed</small></div><div class="pl"><span class="ri ok">✓</span><span>Paid and balance</span><small>Confirmed</small></div><div class="pl"><span class="ri at">!</span><span>Total</span><small>Check the total</small></div><div class="pl"><span class="ri nc">○</span><span>42 line items</span><small>Not checked</small></div></div>
<div class="sbtns"><button class="btn" type="button">Save &amp; Verify Later</button><button class="btn2" type="button">Keep Checking</button></div>
</div>
</sc-if>
<sc-if value="{{isLink}}" hint-placeholder-val="{{ false }}">
<div class="scrim"></div>
<div class="sheet" role="dialog" aria-label="Link to a record"><div class="grab"></div>
<p class="sht">Is this the bill for your hospital stay at Apollo Hospital, 3–7 Nov?</p>
<div class="pair"><div class="pr"><span>This bill</span><b>Final bill · ₹1,23,450</b><small>Apollo Hospital · 7 Nov 2026</small></div><div class="pr"><span>Your record</span><b>Hospital stay</b><small>Apollo Hospital · 3–7 Nov 2026</small></div></div>
<p class="foot">Linking shows the bill with this record. It doesn’t change anything in it.</p>
<div class="sbtns"><button class="btn" type="button">Link</button><button class="btn alt" type="button">Not the Same</button><button class="btn2" type="button">Not Now</button></div>
</div>
</sc-if>
<sc-if value="{{isRcpt}}" hint-placeholder-val="{{ false }}">
<div class="scrim"></div>
<div class="sheet" role="dialog" aria-label="Link this receipt"><div class="grab"></div>
<p class="sht">Is this a payment for your Apollo Hospital bill of 7 Nov?</p>
<div class="pair"><div class="pr"><span>This receipt</span><b>Receipt · ₹23,450</b><small>Apollo Hospital · 12 Nov 2026 · Bill IPB-24-5521</small></div><div class="pr"><span>Your bill</span><b>Final bill · ₹1,23,450</b><small>Apollo Hospital · 7 Nov 2026 · IPB-24-5521</small></div></div>
<p class="foot">The receipt is listed under the bill. Ayoreni doesn’t add up payments.</p>
<div class="sbtns"><button class="btn" type="button">Link</button><button class="btn2" type="button">Not Now</button></div>
</div>
</sc-if>
<div class="home"></div>
</div>'''
props='{"theme":{"editor":"enum","options":["light","dark"],"default":"light"},"state":{"editor":"enum","options":["review","total","pharmacy","item","pending","link","receipt"],"default":"review"},"$preview":{"width":402,"height":874}}'
logic='''    const t = this.props.theme ?? 'light';
    const s = this.props.state ?? 'review';
    const ph = s === 'pharmacy';
    return {
      rootCls: 'bl' + (t === 'dark' ? ' dark' : ''),
      isHosp: ['review', 'item', 'link', 'receipt'].includes(s),
      isTotal: s === 'total' || s === 'pending', isPh: ph,
      isItem: s === 'item', isPending: s === 'pending', isLink: s === 'link', isRcpt: s === 'receipt',
      ttl: 'Check your bill',
      progTxt: ph ? '4 of 5 items checked' : '3 of 5 items checked',
      prov: ph ? 'Wellness Pharmacy, Indiranagar' : 'Apollo Hospital',
      bdate: ph ? '8 Nov 2026' : '7 Nov 2026',
      bno: ph ? 'CM-88214' : 'IPB-24-5521',
      btype: ph ? 'Cash memo' : 'Final bill'
    };'''
open(sys.argv[1],'w').write(page('S-RX-03 v1.6 Bill review','bl',extra,body,props,logic))
