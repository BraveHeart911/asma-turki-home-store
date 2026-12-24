import re,json,glob,html
def js2py(s,i):
    """tiny safe parser for the embedded literal (no eval)"""
    n=len(s)
    def ws(i):
        while s[i] in ' \n\t\r': i+=1
        return i
    def st(i):
        q=s[i]; j=i+1; o=[]
        while s[j]!=q:
            if s[j]=='\\':
                c=s[j+1]
                if c=='x': o.append(chr(int(s[j+2:j+4],16))); j+=4
                elif c=='u': o.append(chr(int(s[j+2:j+6],16))); j+=6
                else: o.append({'n':'\n','t':'\t','r':'','b':'','f':''}.get(c,c)); j+=2
            else: o.append(s[j]); j+=1
        return ''.join(o),j+1
    def val(i):
        i=ws(i); m=re.compile(r'\$R\[\d+\]=?').match(s,i)
        if m:
            if m[0].endswith('='): return val(m.end())
            return None,m.end()
        c=s[i]
        if c=='"' or c=="'": return st(i)
        if c=='{':
            d={}; i=ws(i+1)
            while s[i]!='}':
                if s[i] in '"\'': k,i=st(i)
                else: m=re.compile(r'[\w$]+').match(s,i); k=m[0]; i=m.end()
                assert s[i]==':'; v,i=val(i+1); d[k]=v; i=ws(i)
                if s[i]==',': i=ws(i+1)
            return d,i+1
        if c=='[':
            a=[]; i=ws(i+1)
            while s[i]!=']':
                v,i=val(i); a.append(v); i=ws(i)
                if s[i]==',': i=ws(i+1)
            return a,i+1
        for t,v in(('!0',True),('!1',False),('null',None),('void 0',None)):
            if s.startswith(t,i): return v,i+len(t)
        m=re.compile(r'-?[\d.]+(?:e\d+)?').match(s,i); x=m[0]
        return (float(x) if '.' in x or 'e' in x else int(x)),m.end()
    return val(i)
def product(pid):
    s=open(f'/home/claude/ath/raw/p/{pid}.html',encoding='utf8').read()
    m=re.search(r'product:\$R\[\d+\]=\{id:'+str(pid)+',',s)
    if not m: return None
    return js2py(s,m.start()+len('product:'))[0]
if __name__=='__main__':
    out={};bad=[]
    for f in glob.glob('/home/claude/ath/raw/p/*.html'):
        i=f.split('/')[-1][:-5]
        try: p=product(i)
        except Exception as e: p=None; print(i,repr(e))
        if p: out[i]=p
        else: bad.append(i)
    json.dump(out,open('/home/claude/ath/raw/products.json','w'),ensure_ascii=False); print(len(out),'parsed; bad',bad[:10])
    import collections; print(collections.Counter((p.get('category') or {}).get('name') for p in out.values()))
