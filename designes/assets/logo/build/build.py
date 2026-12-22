import sys; sys.path.insert(0,'.')
from geo import mark
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
OUT=sys.argv[1]
VB='20 10 1090 670'  # tight box around the mark
def svg(body,vb=VB,w=None,h=None,title='Ayoreni'):
    x,y,W,H=map(float,vb.split())
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" width="{w or W:g}" height="{h or H:g}" role="img" aria-label="{title}"><title>{title}</title>{body}</svg>\n'
BLUE,GREEN='#0A63E8','#14C79A'
open(f'{OUT}/ayoreni-mark.svg','w').write(svg(mark(BLUE,GREEN)))
# small sizes / one colour: wider gap so the cut through the A survives at 24 dp
open(f'{OUT}/ayoreni-mark-white.svg','w').write(svg(mark('#FFFFFF','#FFFFFF',gapw=58+2*34,idp='w')))
open(f'{OUT}/ayoreni-mark-white-small.svg','w').write(svg(mark('#FFFFFF','#FFFFFF',gapw=156,lw=88,aw=142,idp='ws')))
open(f'{OUT}/ayoreni-mark-mono.svg','w').write(svg(mark('#0F172A','#0F172A',gapw=58+2*34,idp='k')))
# wordmark, outlined from Plus Jakarta Sans Bold 700, letter-spacing 0.22em
f=TTFont('fnt/package/files/plus-jakarta-sans-latin-700-normal.woff')
gs=f.getGlyphSet(); cmap=f.getBestCmap(); upm=f['head'].unitsPerEm; hmtx=f['hmtx']
def word(text,size,x0,base):
    sc=size/upm; x=x0; d=[]
    for ch in text:
        gn=cmap[ord(ch)]; pen=SVGPathPen(gs)
        tp=TransformPen(pen,(sc,0,0,-sc,x,base)); gs[gn].draw(tp); d.append(pen.getCommands())
        x+=hmtx[gn][0]*sc+0.22*size
    return ' '.join(d), x-0.22*size
def lockup(textcol,idp):
    # mark scaled to height 100 (670 -> 100), wordmark cap height lines up with the mark's middle
    s=100/670
    m=f'<g transform="translate(0 0) scale({s:.5f}) translate(-20 -10)">'+mark(BLUE,GREEN,idp=idp)+'</g>'
    d,end=word('AYORENI',46,1090*s+26,67)
    return svg(m+f'<path fill="{textcol}" d="{d}"/>',vb=f'0 0 {end+2:.0f} 100')
open(f'{OUT}/ayoreni-lockup.svg','w').write(lockup('#0F172A','l1'))
open(f'{OUT}/ayoreni-lockup-dark.svg','w').write(lockup('#F7FAFF','l2'))
# raster sources: square pages, rendered by png.js
def square(px,markw,bg=None,col=(BLUE,GREEN),gapw=None,idp='s',lw=None,aw=None):
    h=markw*670/1090; x=(px-markw)/2; y=(px-h)/2; s=markw/1090
    b=f'<rect width="{px}" height="{px}" fill="{bg}"/>' if bg else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {px} {px}" width="{px}" height="{px}">{b}<g transform="translate({x:.2f} {y:.2f}) scale({s:.5f}) translate(-20 -10)">'+mark(*col,gapw=gapw,idp=idp,lw=lw,aw=aw)+'</g></svg>'
import os; os.makedirs('src',exist_ok=True)
open('src/app-icon-1024.svg','w').write(square(1024,740,'#FFFFFF'))
open('src/android-adaptive-foreground.svg','w').write(square(1024,520))
open('src/android-adaptive-monochrome.svg','w').write(square(1024,520,col=('#000000','#000000'),gapw=126))
open('src/splash-icon.svg','w').write(square(1024,1000))
for n,px in [('mdpi',24),('hdpi',36),('xhdpi',48),('xxhdpi',72),('xxxhdpi',96)]:
    # 24 dp canvas, mark 22 dp wide inside the 2 dp padding Android expects
    open(f'src/notification-icon-{n}.svg','w').write(square(px,px*22/24,col=('#FFFFFF','#FFFFFF'),gapw=156,lw=88,aw=142))
print('ok')
