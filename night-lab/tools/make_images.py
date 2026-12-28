"""img/ 를 만드는 스크립트. night-lab 폴더에서 python3 tools/make_images.py"""
import cairocffi as C, numpy as np, cv2
R=np.random.default_rng(11); W,H=720,760
def surf(): s=C.ImageSurface(C.FORMAT_RGB24,W,H); return s,C.Context(s)
def arr(s): return np.frombuffer(s.get_data(),np.uint8).reshape(H,W,4)[:,:,:3].astype(np.float32)
def noise(a,s):
    l=cv2.GaussianBlur(R.normal(0,1,(H,W)).astype(np.float32),(0,0),.8)[...,None]*1.7*s
    return np.clip(a+l,0,255).astype(np.uint8)
def cloud(s): n=cv2.GaussianBlur(R.normal(0,1,(H,W)).astype(np.float32),(0,0),s); return (n/n.std())[...,None]
def box(c,x,y,w,h,col): c.rectangle(x,y,w,h); c.set_source_rgb(*col); c.fill()
def lab():
    s,c=surf(); c.set_source_rgb(.55,.6,.56); c.paint(); T=66
    for j in range(-1,9):
        for i in range(-1,12):
            v=R.uniform(-.022,.022); box(c,i*T+20,j*T+8,T-3,T-3,(.74+v,.79+v,.745+v))
            c.move_to(i*T+20,j*T+8+T-3.5); c.line_to(i*T+20,j*T+8.5); c.line_to(i*T+20+T-3.5,j*T+8.5); c.set_line_width(1.6); c.set_source_rgb(.84,.88,.84); c.stroke()
    # hatch: frame, door, glass
    X,Y,w,h=190,92,340,330
    for k,v in((14,.3),(12,.62),(4,.5)): box(c,X-k,Y-k,w+2*k,h+2*k,(v,v*1.02,v))
    g=C.LinearGradient(X,Y,X+w,Y+h); [g.add_color_stop_rgb(o,v,v*1.02,v*1.0) for o,v in((0,.7),(.35,.56),(.55,.66),(1,.47))]; c.rectangle(X,Y,w,h); c.set_source(g); c.fill()
    box(c,X+38,Y+34,264,214,(.33,.34,.33)); box(c,X+44,Y+40,252,202,(.045,.055,.055))
    c.set_line_width(1); c.set_source_rgba(.55,.6,.57,.28)
    c.save(); c.rectangle(X+44,Y+40,252,202); c.clip()
    for i in range(-12,24): c.move_to(X+44+i*19,Y+40); c.line_to(X+44+i*19+202,Y+242); c.move_to(X+44+i*19+202,Y+40); c.line_to(X+44+i*19,Y+242); c.stroke()
    c.restore()
    box(c,X+126,Y+276,88,20,(.28,.29,.28)); box(c,X+126,Y+274,88,13,(.8,.82,.8)); box(c,X+126,Y+285,88,3,(.42,.43,.42))
    for px in(X+12,X+w-12):
        for py in(Y+12,Y+h-12): c.arc(px,py,4.5,0,7); c.set_source_rgb(.36,.37,.36); c.fill(); c.arc(px-1,py-1,2.4,0,7); c.set_source_rgb(.8,.82,.8); c.fill()
    # paper taped at left, switch at right
    c.save(); c.translate(56,150); c.rotate(-.03); box(c,3,4,96,130,(.5,.54,.5)); box(c,0,0,96,130,(.93,.92,.86))
    for i in range(8): box(c,12,20+i*12,60+(i*37)%16,2.4,(.45,.45,.45))
    box(c,34,-7,28,14,(.8,.78,.6)); c.restore()
    box(c,590,226,50,74,(.42,.45,.42)); box(c,588,222,50,74,(.88,.89,.85)); box(c,604,238,18,40,(.74,.75,.71)); box(c,604,238,18,20,(.95,.95,.92))
    # drip stain under the hatch
    for i in range(16):
        x=X+60+R.uniform(0,220); l=R.uniform(14,70); g=C.LinearGradient(0,Y+h+12,0,Y+h+12+l); g.add_color_stop_rgba(0,.36,.33,.24,.35); g.add_color_stop_rgba(1,.36,.33,.24,0); c.rectangle(x,Y+h+13,R.uniform(1.5,5),l); c.set_source(g); c.fill()
    a=arr(s)
    # steel bench with brushed grain and soft reflection
    B=505; ref=cv2.GaussianBlur(cv2.flip(a[B-(H-B):B],0),(0,0),sigmaX=5,sigmaY=20)
    grain=cv2.GaussianBlur(R.normal(0,1,(H-B,W)).astype(np.float32),(0,0),sigmaX=26,sigmaY=.6); grain=(grain/grain.std())[...,None]
    top=np.linspace(172,118,H-B)[:,None,None]*np.array([.97,1,.96]); a[B:]=ref*.34+top*.62+grain*3.2
    a[B-5:B]=np.array([84,90,84]); a[B:B+4]=np.array([222,230,222]); a[B-30:B-5]*=np.linspace(1,.62,25)[:,None,None]
    a+=cloud(60)*4+cloud(9)*1.3
    yy,xx=np.mgrid[0:H,0:W]; light=.62+.5*np.exp(-(((xx-360)/330)**2+((yy-60)/420)**2)); a*=light[...,None]*np.array([.95,1.0,.93])
    a=cv2.GaussianBlur(a,(0,0),.9); cv2.imwrite('img/lab.jpg',noise(a,4.5),[1,80])
    d=np.clip(a*np.array([.20,.17,.15]),0,255)*.55; cv2.imwrite('img/dark.jpg',noise(d,4),[1,74])
def bust(c,x,y,s,v,tilt=0):
    """어두운 유리에 비친 상반신. 아래쪽 불빛이 얼굴 밑을 비춘다"""
    c.save(); c.translate(x,y); c.scale(s,s); c.rotate(tilt*.05)
    g=C.LinearGradient(0,0,0,150); g.add_color_stop_rgb(0,v*.36,v*.36,v*.36); g.add_color_stop_rgb(1,v*.12,v*.12,v*.12)
    c.move_to(-11,8); c.curve_to(-14,28,-52,24,-56,60); c.line_to(-52,420); c.line_to(52,420); c.line_to(56,60); c.curve_to(52,24,14,28,11,8); c.close_path(); c.set_source(g); c.fill()
    c.save(); c.translate(0,-18); c.rotate(tilt*.16); c.scale(21,28); c.arc(0,0,1,0,7); c.restore()
    g=C.LinearGradient(0,-46,0,12); [g.add_color_stop_rgb(o,v*k,v*k,v*k) for o,k in((0,.1),(.42,.42),(.75,.95),(1,1.15))]; c.set_source(g); c.fill()
    c.save(); c.translate(0,-18); c.rotate(tilt*.16)
    for sx in(-8,8): c.save(); c.translate(sx,-3); c.scale(5.6,4.4); c.arc(0,0,1,0,7); c.restore(); c.set_source_rgba(0,0,0,.72); c.fill()
    c.save(); c.translate(0,14); c.scale(6,1.5); c.arc(0,0,1,0,7); c.restore(); c.set_source_rgba(0,0,0,.42); c.fill()
    c.move_to(-23,-14); c.curve_to(-26,-50,26,-50,23,-14); c.curve_to(17,-32,-17,-32,-23,-14); c.set_source_rgb(v*.05,v*.05,v*.05); c.fill(); c.restore(); c.restore()
def refl(name,others,me=True):
    s,c=surf(); c.set_source_rgb(0,0,0); c.paint(); acc=np.zeros((H,W,3),np.float32)
    for x,y,k,v,t,b in others:
        s,c=surf(); bust(c,x,y,k,v,t); L=arr(s); m=cv2.GaussianBlur((L>0).astype(np.float32),(0,0),b); acc=acc*(1-m)+cv2.GaussianBlur(L,(0,0),b)*m
    if me:
        s,c=surf(); bust(c,318,262,1.28,.5); L=arr(s); m=cv2.GaussianBlur((L>0).astype(np.float32),(0,0),2.6); acc=acc*(1-m)+cv2.GaussianBlur(L,(0,0),3.4)*m
    mask=np.zeros((H,W,1),np.float32); mask[132:334,234:486]=1; acc*=mask; acc=noise(acc,3)*mask
    cv2.imwrite(f'img/{name}.jpg',acc[132:334,234:486],[1,86])
lab()
refl('r1',[]); refl('r2',[(428,236,.42,.34,1,2.2)]); refl('r3',[(416,226,.8,.42,2,3.2)]); refl('r4',[(384,204,1.36,.62,3.2,4)]); refl('r5',[],False)
