import re,sys,json
def rules(css):
    out=[];i=0;n=len(css);start=0;depth=0;j=0
    while j<n:
        if css.startswith('/*',j):
            k=css.index('*/',j)+2; j=k; continue
        c=css[j]
        if c=='{': depth+=1
        elif c=='}':
            depth-=1
            if depth==0:
                out.append(css[start:j+1]); start=j+1
        elif c=='"' or c=="'":
            k=css.index(c,j+1); j=k
        j+=1
    tail=css[start:]
    return out,tail
if __name__=='__main__':
    src=open(sys.argv[1]).read().split('\n')
    css='\n'.join(src[9:798])  # lines 11..799
    r,t=rules(css)
    print(len(r),repr(t[:100]))
    assert ''.join(r)+t==css
    for x in r:
        s=x[:x.index('{')].strip()
        s=re.sub(r'/\*.*?\*/','',s,flags=re.S).strip()
        print(s[:150].replace('\n',' '))
