import math,sys
P=dict(apex=(376,84),lf=(102,604),rf=(650,604),aw=132,lw=58,gap=22,
       cx=928,cy=393,r=144,a0=188,a1=143)
def pt(a): return (P['cx']+P['r']*math.cos(math.radians(a)), P['cy']+P['r']*math.sin(math.radians(a)))
s=pt(P['a0']); e=pt(P['a1'])
HB=f"M58 410 L578 410 Q598 410 604 391 L668 162 L746 548 L{s[0]:.1f} {s[1]:.1f} A{P['r']} {P['r']} 0 1 1 {e[0]:.1f} {e[1]:.1f}"
A=f"M{P['lf'][0]} {P['lf'][1]} L{P['apex'][0]} {P['apex'][1]} L{P['rf'][0]} {P['rf'][1]}"
def mark(blue='#0A63E8',green='#14C79A',gapw=None,lw=None,idp='m',aw=None):
    lw=lw or P['lw']; gw=gapw or lw+2*P['gap']; aw=aw or P['aw']
    return f'''<defs><mask id="{idp}" maskUnits="userSpaceOnUse" x="-40" y="-40" width="1200" height="780"><rect x="-40" y="-40" width="1200" height="780" fill="#fff"/><path d="{HB}" fill="none" stroke="#000" stroke-width="{gw}" stroke-linecap="round" stroke-linejoin="round"/></mask></defs>
<path d="{A}" fill="none" stroke="{blue}" stroke-width="{aw}" stroke-linecap="round" stroke-linejoin="round" mask="url(#{idp})"/>
<path d="{HB}" fill="none" stroke="{green}" stroke-width="{lw}" stroke-linecap="round" stroke-linejoin="round"/>'''
VB='0 0 1120 700'
if __name__=='__main__':
    open('mark.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{VB}" width="1120" height="700">'+mark()+'</svg>')
