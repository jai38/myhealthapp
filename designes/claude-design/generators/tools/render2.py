import re,sys,json
src=open(sys.argv[1]).read(); out=sys.argv[2]; ROOT=sys.argv[3]
keys=json.loads(re.search(r"data-props='([^']*)'",src).group(1))['state']['options']
style=re.search(r'<style>(.*?)</style>',src,re.S).group(1)
body=src[src.index('<x-dc>')+6:src.index('</x-dc>')]
body=re.sub(r'<helmet>.*?</helmet>','',body,flags=re.S)
def resolve(b,st,theme):
    # innermost-first removal of sc-if blocks
    pat=re.compile(r'<sc-if value="\{\{(\w+)\}\}"[^>]*>((?:(?!<sc-if).)*?)</sc-if>',re.S)
    while True:
        m=pat.search(b)
        if not m: break
        v=m.group(1); keep=(v=='is_'+st)
        b=b[:m.start()]+(m.group(2) if keep else '')+b[m.end():]
    return b.replace('{{rootCls}}',ROOT+(' dark' if theme=='dark' else ''))
for st in keys:
    for th in ['light','dark']:
        h='<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0}'+style+'</style></head><body>'+resolve(body,st,th)+'</body></html>'
        open(f'{out}/{st}-{th}.html','w').write(h)
print(keys)
