import cairocffi as C, numpy as np, cv2, math
R=np.random.default_rng(7)
def surf(w,h):
    s=C.ImageSurface(C.FORMAT_RGB24,w,h); return s,C.Context(s)
def arr(s): return np.frombuffer(s.get_data(),np.uint8).reshape(s.get_height(),s.get_width(),4)[:,:,:3].copy()
def poly(c,p,col):
    c.move_to(*p[0]); [c.line_to(*q) for q in p[1:]]; c.close_path(); c.set_source_rgb(*col); c.fill()
def noise(a,s,chroma=.5):
    h,w=a.shape[:2]
    l=cv2.GaussianBlur(R.normal(0,1,(h,w,1)).astype(np.float32),(0,0),.8)[...,None]*1.7*s
    k=cv2.resize(R.normal(0,1,(h//3,w//3,3)).astype(np.float32),(w,h))*s*chroma
    return np.clip(a.astype(np.float32)+l+k,0,255).astype(np.uint8)
def person(c,x,y,s,col=(0,0,0),arm=False,bow=0):
    c.save(); c.translate(x,y); c.scale(s,s); c.set_source_rgb(*col)
    c.save(); c.translate(bow*5,-78+abs(bow)*4); c.rotate(bow*.25); c.scale(9.5,12.5); c.arc(0,0,1,0,7); c.restore(); c.fill()
    c.rectangle(-4.5,-70,9,12); c.fill()
    c.move_to(-5,-64); c.curve_to(-12,-60,-24,-60,-25,-46); c.curve_to(-27,-25,-26,-8,-24,6); c.line_to(-17,6)
    c.line_to(-16,60); c.line_to(-13,84); c.line_to(-2,84); c.line_to(0,30); c.line_to(3,84); c.line_to(14,84); c.line_to(16,60)
    c.line_to(17,6); c.line_to(24,6); c.curve_to(26,-8,27,-25,25,-46); c.curve_to(24,-60,12,-60,5,-64); c.close_path(); c.fill()
    if arm:
        c.set_line_width(8); c.set_line_cap(C.LINE_CAP_ROUND); c.move_to(20,-52); c.line_to(35,-60); c.line_to(33,-88); c.stroke(); c.arc(33,-93,5,0,7); c.fill()
    c.restore()
def building(mode):
    W,H=720,960; s,c=surf(W,H)
    g=C.LinearGradient(0,0,0,H); g.add_color_stop_rgb(0,.035,.035,.06); g.add_color_stop_rgb(1,.12,.085,.07); c.set_source(g); c.paint()
    # facade, seen from below
    def P(u,v): # u 0..1 v 0(top)..1
        l=150-150*v; r=640+130*v; return l+(r-l)*u, 40+840*(v**.92)
    poly(c,[P(0,0),P(1,0),P(1,1.1),P(0,1.1)],(.135,.118,.11))
    for f in range(6): 
        a=f/5.4; poly(c,[P(0,a),P(1,a),P(1,a+.014),P(0,a+.014)],(.19,.165,.15))
    lit=None
    for f in range(5):
        for k in range(4):
            u0=.06+k*.235; u1=u0+.17; v0=f/5.4+.05; v1=v0+.105
            q=[P(u0,v0),P(u1,v0),P(u1,v1),P(u0,v1)]
            on=(f==2 and k==1); col=(.03,.034,.045)
            if (f,k)==(4,3): col=(.16,.12,.07)
            poly(c,[(x+d[0],y+d[1]) for (x,y),d in zip(q,[(-5,-5),(5,-5),(5,5),(-5,5)])],(.22,.2,.19)); poly(c,q,col)
            if on: lit=q
            else:
                m=[(q[0][0]+q[1][0])/2,q[0][1]]; poly(c,[(m[0]-2,m[1]),(m[0]+2,m[1]),(m[0]+2,q[2][1]),(m[0]-2,q[2][1])],(.12,.11,.1))
            # AC units
            if (f+k)%3==0: x,y=P(u1-.05,v1+.012); c.rectangle(x,y,40,24); c.set_source_rgb(.2,.19,.18); c.fill()
    q=lit; x0,y0=q[0]; x1,y1=q[2]; c.save(); c.move_to(*q[0]); [c.line_to(*p) for p in q[1:]]; c.close_path(); c.clip()
    g=C.RadialGradient((x0+x1)/2+20,y0-5,4,(x0+x1)/2,y0+20,120); g.add_color_stop_rgb(0,1,.93,.72); g.add_color_stop_rgb(1,.72,.48,.24); c.set_source(g); c.paint()
    if mode!=3:
        for i in range(5):
            for sx in (x0+i*5,x1-i*5): c.rectangle(sx-2,y0,3,120); c.set_source_rgba(.45,.3,.17,.8); c.fill()
        if mode==1: person(c,(x0+x1)/2-4,y0+88,.80,(.05,.035,.03),True)
    else:
        for i in range(26): c.rectangle(x0+i*5,y0,2.4,130); c.set_source_rgba(.4,.25,.12,.55); c.fill()
        c.rectangle(x0,y0,200,200); c.set_source_rgba(.5,.33,.18,.45); c.fill()
    if mode==2: # someone in the dark window next door
        l,t=P(.06+2*.235,2/5.4+.05); r,bt=P(.06+2*.235+.17,2/5.4+.155); c.restore(); c.save(); c.rectangle(l,t,r-l,bt-t); c.clip()
        person(c,l+34,t+96,.92,(.075,.07,.07)); c.save(); c.translate(l+34,t+25); c.scale(7,9.5); c.arc(0,0,1,0,7); c.restore(); c.set_source_rgb(.2,.17,.15); c.fill()
    c.restore(); c.rectangle((x0+x1)/2+18,y0,3,y1-y0); c.set_source_rgb(.2,.16,.13); c.fill()
    a=arr(s)
    # branches in front
    s2,c2=surf(W,H); c2.set_source_rgb(1,1,1); 
    def br(x,y,an,l,w):
        if l<10: return
        x2=x+math.cos(an)*l; y2=y+math.sin(an)*l; c2.set_line_width(w); c2.move_to(x,y); c2.line_to(x2,y2); c2.stroke()
        for _ in range(2): br(x2,y2,an+R.uniform(-.6,.6),l*R.uniform(.68,.88),w*.68)
    c2.set_line_cap(C.LINE_CAP_ROUND); br(740,800,-2.35,150,13); br(-10,980,-1.1,120,11)
    m=cv2.GaussianBlur(arr(s2),(0,0),2.4).astype(np.float32)/255; a=(a*(1-m)+np.array([9,9,11])*m).astype(np.uint8)
    glow=cv2.GaussianBlur(cv2.threshold(a,150,255,cv2.THRESH_TOZERO)[1],(0,0),26); a=cv2.addWeighted(a,1,glow,.75,0)
    yy,xx=np.mgrid[0:H,0:W]; lamp=np.exp(-(((xx-60)/330)**2+((yy-930)/300)**2))[...,None]*np.array([22,52,88]); a=np.clip(a+lamp,0,255).astype(np.uint8)
    # slight handshake, phone zoom crop
    k=np.zeros((9,9),np.float32); cv2.line(k,(1,3),(7,5),1,1); a=cv2.filter2D(a,-1,k/k.sum())
    cx,cy=[(300,470),(310,455),(285,480)][mode-1]; z=[1.65,1.95,1.7][mode-1]
    M=cv2.getRotationMatrix2D((cx,cy),[-3,2.5,1.5][mode-1],z); M[0,2]+=W/2-cx; M[1,2]+=H/2-cy
    a=cv2.warpAffine(a,M,(W,H),borderMode=cv2.BORDER_REFLECT); a=cv2.GaussianBlur(a,(0,0),1.5)
    a=noise(a,10); cv2.imwrite(f'img/win{mode}.jpg',a,[1,68])
for m in (1,2,3): building(m)

def cam(mode):
    W,H=960,720; s,c=surf(W,H); c.set_source_rgb(.2,.2,.2); c.paint()
    vx,vy=520,300; ew,eh=62,82
    A=(-260,-200);B=(1240,-200);D=(1240,960);E=(-260,960); a=(vx-ew,vy-eh);b=(vx+ew,vy-eh);d=(vx+ew,vy+eh);e=(vx-ew,vy+eh)
    def grad(p,n,f,ax):
        g=C.LinearGradient(*ax); g.add_color_stop_rgb(0,n,n,n); g.add_color_stop_rgb(1,f,f,f); c.move_to(*p[0]); [c.line_to(*q) for q in p[1:]]; c.close_path(); c.set_source(g); c.fill()
    grad([A,B,b,a],.42,.09,(520,-100,520,vy-eh)); grad([E,D,d,e],.44,.07,(520,800,520,vy+eh)); grad([A,a,e,E],.62,.1,(0,300,vx-ew,300)); grad([B,b,d,D],.55,.1,(1100,300,vx+ew,300))
    L=lambda p,q,t:(p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t)
    T=[1-1/(1+i*.42) for i in range(1,16)]
    c.set_line_width(1.6)
    for t in T:
        c.set_source_rgba(0,0,0,.33*(1-t)); c.move_to(*L(E,e,t)); c.line_to(*L(D,d,t)); c.stroke()
    for i in range(1,8): c.set_source_rgba(0,0,0,.14); c.move_to(*L(E,D,i/8)); c.line_to(*L(e,d,i/8)); c.stroke()
    def door(side,t0,t1,k):
        if side: tp,tb,q0,q1=B,D,b,d
        else: tp,tb,q0,q1=A,E,a,e
        def pt(t,v): return L(L(tp,q0,t),L(tb,q1,t),v)
        poly(c,[pt(t0,.2),pt(t1,.2),pt(t1,1),pt(t0,1)],(k*.55,)*3); poly(c,[pt(t0+.012,.22),pt(t1-.008,.22),pt(t1-.008,.995),pt(t0+.012,.995)],(k,)*3)
        x,y=pt(t0+(t1-t0)*.16,.62); c.rectangle(x-4,y-13,9,30); c.set_source_rgb(k*.3,k*.3,k*.3); c.fill()
    door(0,.42,.62,.27); door(0,.76,.84,.16); door(1,.36,.58,.25); door(1,.73,.82,.15)
    c.rectangle(vx-34,vy-52,68,eh+52); c.set_source_rgb(.045,.045,.045); c.fill(); c.rectangle(vx-22,vy-72,44,13); c.set_source_rgb(.75,.75,.75); c.fill()
    # stair rail, meter box, box on floor
    c.rectangle(150,160,64,90); c.set_source_rgb(.4,.4,.4); c.fill_preserve(); c.set_source_rgb(.18,.18,.18); c.stroke()
    im=arr(s)
    def put(fn,bl,alpha=1.):
        nonlocal im
        s2,c2=surf(W,H); fn(c2,True); m=cv2.GaussianBlur(arr(s2),(0,0),bl).astype(np.float32)/255*alpha
        s3,c3=surf(W,H); fn(c3,False); im=(im*(1-m)+cv2.GaussianBlur(arr(s3),(0,0),bl*.6)*m).astype(np.uint8)
    sil=lambda x,y,sc,col,**k:(lambda q,m:person(q,x,y,sc,(1,1,1) if m else (col,)*3,**k))
    if mode==2: put(sil(462,338,1.0,.03),1.3)
    if mode==3: put(sil(420,385,2.05,.055,bow=-1.5),2)
    if mode==4:
        put(sil(500,440,3.5,.05,bow=1.2),3.2)
        g=np.zeros((H,W),np.float32); cv2.ellipse(g,(478,330),(36,9),-8,0,360,1,-1); halo=cv2.GaussianBlur(g,(0,0),46)*5+cv2.GaussianBlur(g,(0,0),16)*.9
        im=np.clip(im+(halo*70+cv2.GaussianBlur(g,(0,0),3)*190)[...,None],0,255).astype(np.uint8)
    if mode==5:
        put(sil(560,940,9.2,.035,bow=-.9),13)
        g=np.zeros((H,W),np.float32); hx,hy=520,238
        for dx,dy in((-34,4),(36,-6)): cv2.circle(g,(hx+dx,hy+dy),5,1,-1,cv2.LINE_AA)
        im=np.clip(im+(cv2.GaussianBlur(g,(0,0),2.4)*190+cv2.GaussianBlur(g,(0,0),12)*260)[...,None],0,255).astype(np.uint8)
    yy,xx=np.mgrid[0:H,0:W].astype(np.float32); u=(xx-W/2)/(W/2); v=(yy-H/2)/(H/2); r=u*u+v*v; k=1+.2*r-.1
    im=cv2.remap(im,W/2+u*k*W/2,H/2+v*k*H/2,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT)
    vg=np.clip(1.12-.5*r,.12,1.1)[...,None]; im=(np.clip(im*vg,0,255)).astype(np.uint8)
    im=cv2.GaussianBlur(im,(0,0),1.3); im=noise(im,8,0); im=cv2.cvtColor(cv2.cvtColor(im,cv2.COLOR_BGR2GRAY),cv2.COLOR_GRAY2BGR)
    im=cv2.addWeighted(im,.97,np.full_like(im,(8,12,5)),1,0); cv2.imwrite(f'img/cam{mode}.jpg',im,[1,62])
for m in range(1,6): cam(m)
# wallpaper: out-of-focus rainy street
W,H=540,1100; im=np.zeros((H,W,3),np.uint8); im[:]=(20,13,11)
for i in range(60):
    x,y=int(R.integers(0,W)),int(R.normal(640,90)); r=int(R.integers(10,42)); col=[(60,140,235),(90,180,250),(70,70,215),(190,165,130)][int(R.integers(0,4))]; l=im.copy(); cv2.circle(l,(x,y),r,col,-1,cv2.LINE_AA); im=cv2.addWeighted(l,.32,im,.68,0)
im=cv2.GaussianBlur(im,(0,0),4); ref=cv2.GaussianBlur(cv2.flip(im[380:760],0),(0,0),sigmaX=6,sigmaY=40); im[720:1100]=cv2.addWeighted(im[720:1100],.4,ref,.55,0)
im=cv2.GaussianBlur(im,(0,0),3); cv2.imwrite('img/wall.jpg',noise((im*.8).astype(np.uint8),4),[1,70])

# sleeping person photographed from the bedroom door: a height map lit by the phone's own light
def smooth(h,w,s): 
    n=cv2.GaussianBlur(R.normal(0,1,(h,w)).astype(np.float32),(0,0),s); return n/n.std()
def bed(mode):
    H,W=900,900; yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
    def blob(x,y,rx,ry,a): 
        c,s=math.cos(a),math.sin(a); u=((xx-x)*c+(yy-y)*s)/rx; v=(-(xx-x)*s+(yy-y)*c)/ry; return np.exp(-(u*u+v*v)**1.25)
    body=np.maximum.reduce([blob(430,420,170,130,.2)*92,blob(500,560,130,170,-.5)*84,blob(420,700,190,85,.35)*66,blob(300,800,90,70,.2)*44])
    wx,wy=smooth(H,W,60)*34,smooth(H,W,60)*34
    u=(xx+wx)*.8+(yy+wy)*.6; v=(xx-wy)*-.45+(yy+wx)*.9
    folds=(1-np.abs(np.sin(u/47)))**2.2*11*(.35+.65*np.clip(smooth(H,W,70),0,1))+(1-np.abs(np.sin(v/71)))**2.5*12*np.clip(smooth(H,W,80),0,1)
    h=body+folds+smooth(H,W,7)*.5
    edge=265+18*np.sin(xx/80)+wx*.25
    blanket=1/(1+np.exp(-(yy-edge)/5)); h=h*blanket+blanket*16
    pil=np.exp(-(((xx-440)/255)**4+((yy-165)/120)**4)); h=h+(pil*62+smooth(H,W,26)*2.5*pil)*(1-blanket)
    h=cv2.GaussianBlur(h,(0,0),2.2)
    gy,gx=np.gradient(h); n=np.sqrt(gx*gx+gy*gy+1); L=np.array([-.42,.52,.74]); sh=np.clip((-gx*L[0]-gy*L[1]+L[2])/n,0,1)
    alb=blanket[...,None]*np.array([.44,.36,.33])+(1-blanket[...,None])*np.array([.60,.66,.70])
    im=alb*(sh**1.25)[...,None]
    # hair: strands over a rounded head turned away
    q=((xx-452)/80)**2+((yy-205)/76)**2; head=1/(1+np.exp((q-1+.12*smooth(H,W,9))*9)); head*=1-blanket*.96
    ang=np.arctan2(yy-165,xx-440); st=cv2.resize(cv2.GaussianBlur(R.normal(0,1,(60,1400)).astype(np.float32),(0,0),sigmaX=1.3,sigmaY=14),(1400,1000))
    st/=st.std(); hair=st[np.clip(np.sqrt((xx-440)**2+(yy-165)**2)*3,0,999).astype(int),np.clip((ang+3.1416)*220,0,1399).astype(int)]
    hv=np.clip(.055+.028*hair+.05*np.exp(-((q-.35)/.2)**2),.01,.3)[...,None]*np.array([.85,.95,1.1])
    shadow=cv2.GaussianBlur(head.astype(np.float32),(0,0),18)[...,None]; im=im*(1-.5*shadow); im=im*(1-head[...,None])+hv*head[...,None]
    im=(np.clip(im,0,1)*255).astype(np.uint8)
    OW,OH=720,960; room=np.zeros((OH,OW,3),np.uint8); room[:]=(13,15,17)
    room[:330]=(30,34,38); cv2.rectangle(room,(60,190),(700,350),(16,22,33),-1); cv2.rectangle(room,(60,190),(700,199),(30,40,56),-1)
    src=np.float32([[60,30],[860,30],[860,890],[60,890]])
    dst=np.float32([[165,300],[655,285],[830,820],[60,870]]) if mode==1 else np.float32([[-190,60],[980,20],[1250,1230],[-420,1290]])
    M=cv2.getPerspectiveTransform(src,dst); w=cv2.warpPerspective(im,M,(OW,OH),flags=cv2.INTER_AREA); m=np.zeros((H,W),np.uint8); m[30:890,60:860]=255; m=cv2.GaussianBlur(cv2.warpPerspective(m,M,(OW,OH)),(0,0),2)[...,None]/255.
    a=room*(1-m)+w*m
    if mode==1:
        side=np.zeros((OH,OW),np.float32); cv2.fillPoly(side,[np.array([[60,868],[830,818],[830,960],[60,960]])],1); a=a*(1-side[...,None]*.72)+np.array([20,22,28])*side[...,None]*.7
        dr=np.zeros((OH,OW),np.float32); cv2.fillPoly(dr,[np.array([[0,0],[118,0],[92,960],[0,960]])],1); dr=cv2.GaussianBlur(dr,(0,0),9)[...,None]; a=a*(1-dr)+np.array([17,20,24])*dr
    Y,X=np.mgrid[0:OH,0:OW]; cx,cy,sp=(400,470,330) if mode==1 else (370,400,390)
    fall=.16+1.0*np.exp(-(((X-cx)/sp)**2+((Y-cy)/(sp*1.1))**2)); a=a*fall[...,None]*np.array([.8,.95,1.06])*(.92 if mode==1 else .85)
    a=np.clip(a,0,255).astype(np.uint8); k=np.zeros((7,7),np.float32); cv2.line(k,(0,2),(6,4),1,1); a=cv2.filter2D(a,-1,k/k.sum()); a=cv2.GaussianBlur(a,(0,0),1.5)
    cv2.imwrite(f'img/bed{mode}.jpg',noise(a,9),[1,68])
for m in (1,2): bed(m)
