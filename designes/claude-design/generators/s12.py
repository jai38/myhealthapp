# S01/S02 v1.2 (country picker + SMS backup) — run: python3 -I s12.py <in dir with locked S01/S02> <out dir>
# Builds new components from the LOCKED S01MobileNumber / S02OTP markup; the locked files are not changed.
import sys,re
IN,OUT=sys.argv[1],sys.argv[2]
def rep(s,o,n):
    assert o in s,o[:80]; return s.replace(o,n,1)
def set_script(s,states,default,logic):
    i=s.index('<script type="text/x-dc"'); j=s.index('</script>',i)+len('</script>')
    props='{"theme":{"editor":"enum","options":["light","dark"],"default":"light"},"state":{"editor":"enum","options":'+str(states).replace("'",'"')+',"default":"'+default+'"},"$preview":{"width":402,"height":874}}'
    return s[:i]+f"<script type=\"text/x-dc\" data-dc-script data-props='{props}'>\nclass Component extends DCLogic {{\n  renderVals() {{\n{logic}\n  }}\n}}\n</script>"+s[j:]
CHEV='<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 9l6 6 6-6"></path></svg>'
TICK='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"></path></svg>'
SRCH='<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="M20 20l-3.5-3.5"></path></svg>'
CLOCK='<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path></svg>'

# ---------- S01 ----------
s=open(IN+'/S01MobileNumber.dc.html').read()
s=rep(s,'<div class="cc">+91'+CHEV,'<div class="cc" role="button" aria-label="{{ccLabel}}">{{cc}}'+CHEV)
s=rep(s,'<sc-if value="{{hasNum}}" hint-placeholder-val="{{ false }}">98765 43210</sc-if>','<sc-if value="{{hasNum}}" hint-placeholder-val="{{ false }}">{{num}}</sc-if>')
s=rep(s,'<sc-if value="{{isError}}" hint-placeholder-val="{{ false }}">12345 6789</sc-if>','<sc-if value="{{isError}}" hint-placeholder-val="{{ false }}">{{badNum}}</sc-if>')
s=rep(s,'Enter a valid 10-digit mobile number.</div>','{{errTxt}}</div>')
s=rep(s,'<b>No WhatsApp on this number</b>We send codes on WhatsApp only for now. Try a number that uses WhatsApp.','<b>No WhatsApp on this number</b>We can send your code by SMS instead, or try a number that uses WhatsApp.')
s=rep(s,'<sc-if value="{{isSending}}" hint-placeholder-val="{{ false }}"><span class="sp"></span>Sending code…</sc-if>','<sc-if value="{{isSending}}" hint-placeholder-val="{{ false }}"><span class="sp"></span>{{sendTxt}}</sc-if>')
s=rep(s,'<sc-if value="{{notSending}}" hint-placeholder-val="{{ true }}">Continue</sc-if>','<sc-if value="{{notSending}}" hint-placeholder-val="{{ true }}">{{ctaTxt}}</sc-if>')
common=[('India','+91',True),('United Kingdom','+44',False),('Germany','+49',False),('France','+33',False),('Spain','+34',False),('Italy','+39',False)]
allc=[('Austria','+43'),('Belgium','+32')]
row=lambda n,c,on:f'<div class="crow"><span>{n}</span><span class="cc2">{c}</span>{"<span class=ctk>"+TICK+"</span>" if on else "<span class=ctk></span>"}</div>'
rows=''.join(row(*x) for x in common)+'<div class="plab">ALL COUNTRIES</div>'+''.join(row(n,c,False) for n,c in allc)
PICK=f'<sc-if value="{{{{isPicker}}}}" hint-placeholder-val="{{{{ false }}}}"><div class="pscrim"></div><div class="psheet" role="dialog" aria-label="Country code"><div class="pgrab"></div><div class="pttl">Country code</div><div class="psrch">{SRCH}<span>Search country or code, like UK or +44</span></div><div class="plab">COMMON</div>{rows}</div></sc-if>'
s=rep(s,'<div class="home"></div>\n</div>\n</x-dc>',PICK+'<div class="home"></div>\n</div>\n</x-dc>')
s=rep(s,'body{margin:0}','''body{margin:0}
.s01 .pscrim{position:absolute;inset:0;background:rgba(7,17,31,.42);z-index:40}
.s01 .psheet{position:absolute;left:0;right:0;bottom:0;top:150px;z-index:41;background:#FFFFFF;border-radius:28px 28px 0 0;padding:10px 20px 40px;box-shadow:0 -10px 40px rgba(0,0,0,.18);overflow:hidden}
.s01.dark .psheet{background:#0E1B2C}
.s01 .pgrab{width:40px;height:5px;border-radius:3px;background:var(--fbd);margin:0 auto 14px}
.s01 .pttl{font-size:20px;font-weight:700;letter-spacing:-.015em;color:var(--t1)}
.s01 .psrch{display:flex;align-items:center;gap:8px;height:46px;margin-top:12px;padding:0 14px;border-radius:14px;background:var(--off);color:var(--t2);font-size:15px}
.s01 .plab{font-size:12px;font-weight:700;letter-spacing:.06em;color:var(--t2);margin:16px 2px 4px}
.s01 .crow{display:flex;align-items:center;gap:10px;height:50px;border-bottom:1px solid var(--hair);font-size:16px;color:var(--t1)}
.s01 .crow span:first-child{flex:1}.s01 .cc2{color:var(--t2);font-variant-numeric:tabular-nums}.s01 .ctk{width:20px;color:var(--act);display:flex}
''')
S1=['picker','intl','intlerror','nowasms','smssending']
logic1='''    const t = this.props.theme ?? 'light';
    const s = this.props.state ?? 'picker';
    let form = 'form agreed';
    if (s === 'intl') form += ' focus';
    if (s === 'intlerror') form += ' error';
    const intl = s === 'intl' || s === 'intlerror';
    return {
      rootCls: 's01' + (t === 'dark' ? ' dark' : ''),
      formCls: form,
      phCls: 'ph val',
      ctaCls: 'cta' + (s === 'intl' || s === 'nowasms' || s === 'smssending' || s === 'intlerror' ? ' on' : ''),
      cc: intl ? '+44' : '+91',
      ccLabel: intl ? 'Country code, United Kingdom, +44' : 'Country code, India, +91',
      num: s === 'intl' ? '7700 900123' : '98765 43210',
      badNum: '7700 9001',
      errTxt: 'Enter a valid UK mobile number.',
      ctaTxt: s === 'nowasms' ? 'Send Code by SMS' : 'Continue',
      sendTxt: 'Sending code by SMS…',
      isDefault: false,
      isReady: s === 'intl',
      isSending: s === 'smssending',
      notSending: s !== 'smssending',
      isError: s === 'intlerror',
      hasNum: s === 'intl' || s === 'nowasms' || s === 'picker' || s === 'smssending',
      noWa: s === 'nowasms' || s === 'smssending',
      isPicker: s === 'picker'
    };'''
s=set_script(s,S1,'picker',logic1)
open(OUT+'/S01v12.dc.html','w').write(s)

# ---------- S02 ----------
s=open(IN+'/S02OTP.dc.html').read()
s=rep(s,'<p class="sub">We sent a code on WhatsApp to <b>+91 98765 43210</b></p>','<p class="sub">{{subTxt}} <b>{{numTxt}}</b></p>')
s=rep(s,'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path></svg>Resend code in 0:24</sc-if>',
      CLOCK+'{{timerTxt}}</sc-if>')
s=rep(s,'<sc-if value="{{isResend}}" hint-placeholder-val="{{ false }}">Didn’t get the code? <a href="#resend">Resend code</a></sc-if>',
      '<sc-if value="{{isChoice}}" hint-placeholder-val="{{ false }}">Didn’t get the code?</sc-if><sc-if value="{{isCool}}" hint-placeholder-val="{{ false }}">'+CLOCK+'Too many attempts. Try again in 9:40.</sc-if>')
# two pill choices + support line, below the message row
s=rep(s,'<sc-if value="{{noWa}}" hint-placeholder-val="{{ false }}">\n<div class="wa" role="alert">',
      '<sc-if value="{{isChoice}}" hint-placeholder-val="{{ false }}"><div class="chs"><button class="chp" type="button">{{ch1}}</button><button class="chp" type="button">{{ch2}}</button></div></sc-if><sc-if value="{{isCool}}" hint-placeholder-val="{{ false }}"><p class="sup">Still no code? <a href="#support">Contact Support</a></p></sc-if>\n<sc-if value="{{noWa}}" hint-placeholder-val="{{ false }}">\n<div class="wa" role="alert">')
s=rep(s,'<b>We couldn’t send your code</b>This number doesn’t seem to use WhatsApp. Check the number, or use one that has WhatsApp.','<b>We couldn’t send your code</b>WhatsApp couldn’t deliver to this number. We can send it by SMS instead.')
s=rep(s,'<sc-if value="{{noWa}}" hint-placeholder-val="{{ false }}">Use Another Number</sc-if>\n</button>','<sc-if value="{{noWa}}" hint-placeholder-val="{{ false }}">Send Code by SMS</sc-if>\n</button><sc-if value="{{noWa}}" hint-placeholder-val="{{ false }}"><a class="alt" href="#another">Use Another Number</a></sc-if>')
s=rep(s,'<div class="kb" aria-hidden="true"><div class="sugg"></div>','<div class="kb" aria-hidden="true"><div class="sugg"><sc-if value="{{isSms}}" hint-placeholder-val="{{ false }}"><span class="fm"><small>From Messages</small>482 913</span></sc-if></div>')
s=rep(s,'body{margin:0}','''body{margin:0}
.s02 .chs{display:flex;gap:8px;margin-top:8px}
.s02 .chp{flex:1;height:48px;border-radius:999px;border:1px solid var(--bd);background:var(--card);box-shadow:var(--sh);backdrop-filter:blur(20px);color:var(--act);font-family:inherit;font-size:15px;font-weight:700;letter-spacing:-.01em;padding:0 10px;cursor:pointer}
.s02 .sup{margin-top:10px;font-size:14px;color:var(--t2)}.s02 .sup a{color:var(--act);font-weight:700;text-decoration:none}
.s02 .alt{display:block;text-align:center;margin-top:14px;font-size:16px;font-weight:700;color:var(--act);text-decoration:none}
.s02 .fm{display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;font-size:17px;font-weight:600;color:var(--t1)}
.s02 .fm small{font-size:11px;font-weight:500;color:var(--t2)}
''')
S2=['resendchoice','smssent','smsresend','nowasms','intlnum','cooldown']
logic2='''    const t = this.props.theme ?? 'light';
    const s = this.props.state ?? 'resendchoice';
    const noWa = s === 'nowasms';
    const cool = s === 'cooldown';
    const choice = s === 'resendchoice' || s === 'smsresend';
    const boxes = [];
    for (let i = 0; i < 6; i++) {
      const caret = i === 0 && !noWa && !cool && !choice;
      boxes.push({ digit: '', caret, cls: 'b' + (caret ? ' f' : ''), gapAfter: i === 2 });
    }
    const kbUp = !noWa && !cool && !choice;
    const sms = s === 'smssent' || s === 'smsresend' || cool;
    let sub = sms ? 'We sent a code by SMS to' : 'We sent a code on WhatsApp to';
    if (noWa) sub = 'We tried to send a code on WhatsApp to';
    return {
      rootCls: 's02' + (t === 'dark' ? ' dark' : ''),
      boxes,
      boxesCls: 'boxes',
      msgCls: 'msg',
      subTxt: sub,
      numTxt: s === 'intlnum' ? '+44 7700 900123' : '+91 98765 43210',
      timerTxt: sms ? 'Resend by SMS in 0:24' : 'Resend code in 0:24',
      showTimer: s === 'smssent' || s === 'intlnum',
      isResend: false,
      isChoice: choice,
      isCool: cool,
      ch1: s === 'smsresend' ? 'Resend by SMS' : 'Resend on WhatsApp',
      ch2: s === 'smsresend' ? 'Try WhatsApp Again' : 'Get Code by SMS',
      isWrong: false,
      isExpired: false,
      isVerifying: false,
      showVerify: !noWa,
      noWa,
      showMsg: !noWa,
      showPaste: choice || s === 'intlnum',
      isSms: s === 'smssent',
      ctaCls: 'cta' + (noWa ? ' on' : ''),
      ctaBottom: kbUp ? '344px' : (noWa ? '76px' : '44px'),
      kbUp
    };'''
s=set_script(s,S2,'resendchoice',logic2)
open(OUT+'/S02v12.dc.html','w').write(s)
print('ok')
