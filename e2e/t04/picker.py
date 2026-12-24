#!/usr/bin/env python3
"""T04: in the Android photo picker, taps the first N pictures and then the Add / Done button. Synthetic pictures only.
Usage: picker.py <count> <out prefix>. Writes <prefix>-picker.xml (after the taps) and prints what it saw."""
import re, subprocess, sys, time
n, out = int(sys.argv[1]), sys.argv[2]
def sh(*a): return subprocess.run(['adb', 'shell', *a], capture_output=True, text=True).stdout
def dump():
    sh('uiautomator', 'dump', '/sdcard/t04.xml')
    return subprocess.run(['adb', 'exec-out', 'cat', '/sdcard/t04.xml'], capture_output=True, text=True, errors='replace').stdout
def nodes(x): return [dict(re.findall(r'([\w-]+)="([^"]*)"', m)) for m in re.findall(r'<node ([^>]*?)/?>', x)]
def centre(b):
    a = list(map(int, re.findall(r'\d+', b))); return (a[0] + a[2]) // 2, (a[1] + a[3]) // 2
x = dump(); ns = nodes(x)
pk = sorted(set(k.get('package', '') for k in ns)); print('picker packages:', pk)
thumbs = [k for k in ns if re.search(r'^(Photo|Image|Media)|taken on', k.get('content-desc', '')) and k.get('clickable') == 'true'] or \
         [k for k in ns if k.get('class', '').endswith('ImageView') and 'thumbnail' in k.get('resource-id', '')]
print('pictures on screen:', len(thumbs))
for k in thumbs[:n]:
    cx, cy = centre(k['bounds']); sh('input', 'tap', str(cx), str(cy)); time.sleep(0.6)
time.sleep(1.2); x = dump(); open(out + '-picker.xml', 'w').write(x); ns = nodes(x)
texts = [k.get('text') or k.get('content-desc') for k in ns if (k.get('text') or k.get('content-desc'))]
print('texts after', min(n, len(thumbs)), 'taps:', [t for t in texts if not re.search(r'taken on', t)][:25])
sel = [k for k in ns if k.get('checked') == 'true' or k.get('selected') == 'true']; print('marked selected:', len(sel))
btn = next((k for k in ns if re.match(r'^(Add|Done|Select)\b', (k.get('text') or k.get('content-desc') or '')) and k.get('enabled', 'true') == 'true'), None)
if btn:
    print('button:', btn.get('text') or btn.get('content-desc')); cx, cy = centre(btn['bounds']); sh('input', 'tap', str(cx), str(cy))
else:
    print('no Add / Done button found')
