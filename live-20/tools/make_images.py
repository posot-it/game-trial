"""img/ 를 만드는 스크립트. live-20 폴더에서 python3 tools/make_images.py"""
import cairocffi as C, numpy as np, cv2
R=np.random.default_rng(5); W,H=720,1280
yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
def surf(): s=C.ImageSurface(C.FORMAT_ARGB32,W,H); return s,C.Context(s)
def arr(s): return np.frombuffer(s.get_data(),np.uint8).reshape(H,W,4).astype(np.float32)
def field(s): n=cv2.GaussianBlur(R.normal(0,1,(H,W)).astype(np.float32),(0,0),s); return n/n.std()
def box(c,x,y,w,h,v): c.rectangle(x,y,w,h); c.set_source_rgb(*v); c.fill()
DX,DW,DB=478,196,742            # door: left, width, bottom (top is above the frame)
def room():
    s,c=surf(); box(c,0,0,W,H,(.60,.55,.49)); box(c,0,730,W,14,(.72,.68,.62)); box(c,0,744,W,H,(.33,.24,.17))
    for i in range(-3,12): c.move_to(360+(i*90-360)*.75,744); c.line_to(360+(i*90-360)*2.2,1280); c.set_line_width(2); c.set_source_rgba(0,0,0,.3); c.stroke()
    # wardrobe
    box(c,0,0,176,772,(.40,.29,.20)); box(c,0,0,170,764,(.47,.345,.24)); box(c,84,0,3,764,(.2,.14,.1)); box(c,68,330,7,72,(.75,.7,.6)); box(c,96,330,7,72,(.75,.7,.6)); box(c,170,0,7,772,(.26,.18,.13))
    # door frame and black hallway
    box(c,DX-18,0,DW+36,DB,(.80,.77,.71)); box(c,DX-4,0,DW+8,DB,(.5,.47,.43)); box(c,DX,0,DW,DB,(.018,.018,.022))
    # poster, switch, picture
    c.save(); c.translate(236,60); c.rotate(.02); box(c,3,4,132,176,(.4,.36,.32)); box(c,0,0,132,176,(.82,.80,.74)); box(c,14,16,104,92,(.35,.45,.5)); box(c,14,122,80,7,(.45,.43,.4)); box(c,14,138,56,6,(.55,.53,.5)); c.restore()
    box(c,424,330,24,38,(.86,.85,.8)); box(c,431,340,10,18,(.72,.71,.67))
    # empty chair
    X=322; c.save(); c.translate(X+16,908); c.scale(150,20); c.arc(0,0,1,0,7); c.restore(); c.set_source_rgba(0,0,0,.42); c.fill()
    d1,d2,d3=(.27,.17,.10),(.40,.26,.155),(.52,.35,.21)
    for sx in(-1,1): box(c,X+sx*84-9,376,18,300,d2); box(c,X+sx*84-9,376,5,300,d3); box(c,X+sx*88-10,690,20,214,d2); box(c,X+sx*88-10,690,5,214,d3); box(c,X+sx*66-7,690,14,160,d1)
    for y,h in((384,40),(452,26),(520,26)): box(c,X-80,y,160,h,d2); box(c,X-80,y,160,6,d3)
    poly=[(X-88,648),(X+88,648),(X+106,694),(X-106,694)]; c.move_to(*poly[0]); [c.line_to(*p) for p in poly[1:]]; c.close_path(); c.set_source_rgb(*d3); c.fill(); box(c,X-106,694,212,18,d2); box(c,X-90,800,180,11,d1)
    a=arr(s)[:,:,:3]; f=field(2.2); a[:730]+=f[:730,:,None]*1.6; g=cv2.GaussianBlur(R.normal(0,1,(H,W)).astype(np.float32),(0,0),sigmaX=2,sigmaY=40); g/=g.std(); a[:764,:170]+=g[:764,:170,None]*4; a[744:]+=field(12)[744:,:,None]*4
    a=cv2.GaussianBlur(a,(0,0),2.6)
    sh=cv2.GaussianBlur((((xx>180)&(xx<200)&(yy<770))|((yy>744)&(yy<790)&(xx<190))).astype(np.float32),(0,0),14)[...,None]; a*=1-.45*sh
    light=.30+.95*np.exp(-(((xx-250)/360)**2+((yy-430)/520)**2)); a*=light[...,None]*np.array([.80,.95,1.08])
    a=np.clip(a+R.normal(0,2.2,(H,W,1)),0,255).astype(np.uint8); cv2.imwrite('img/room.jpg',a,[1,82])
    # door leaf as its own layer
    s,c=surf(); w,h=DW,DB; L=np.zeros((h,w,3),np.float32); L[:]=np.array([.66,.72,.76])*235
    def panel(x,y,pw,ph): L[y:y+ph,x:x+pw]*=.9; L[y:y+4,x:x+pw]*=.72; L[y:y+ph,x:x+4]*=.78; L[y+ph-4:y+ph,x:x+pw]*=1.16
    panel(26,0,w-52,300); panel(26,350,w-52,330)
    cv2.circle(L,(24,388),13,(70,86,96),-1,cv2.LINE_AA); cv2.circle(L,(21,384),7,(190,205,212),-1,cv2.LINE_AA); cv2.rectangle(L,(20,381),(66,393),(120,136,146),-1); cv2.line(L,(22,383),(64,383),(205,215,220),2)
    L=cv2.GaussianBlur(L,(0,0),2.2); lt=light[:h,DX:DX+w][...,None]*np.array([.80,.95,1.08]); L=L*lt+R.normal(0,2,(h,w,1)); cv2.imwrite('img/leaf.jpg',np.clip(L,0,255).astype(np.uint8),[1,82])
def path(f):
    s,c=surf(); c.set_source_rgb(1,1,1); f(c); c.fill(); return arr(s)[:,:,0]/255
def figure(name,out,v,blur,extra=None):
    """가장자리만 빛을 조금 받은 어두운 형체"""
    m=cv2.GaussianBlur(path(out),(0,0),blur); d=cv2.distanceTransform((m>.5).astype(np.uint8),cv2.DIST_L2,5)
    rim=np.exp(-d/13); gx=cv2.Sobel(cv2.GaussianBlur(m,(0,0),9),cv2.CV_32F,1,0); left=np.clip(gx/(gx.max()+1e-6),0,1)
    a=v*(.55+.45*np.clip(1-yy/900,0,1))+.16*rim*left+field(20)*.004
    if extra is not None: a=a+extra
    a=np.clip(cv2.GaussianBlur(a.astype(np.float32),(0,0),2),0,1)
    im=a[...,None]*255*np.array([.92,.97,1.0])+R.normal(0,1.5,(H,W,1))
    cv2.imwrite(f'img/{name}.webp',np.dstack([np.clip(im,0,255),m*255]).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,82])
def stand():
    cx=576
    def out(c):
        c.move_to(cx-20,-20); c.curve_to(cx-22,36,cx-62,40,cx-72,86); c.curve_to(cx-84,180,cx-86,300,cx-84,408); c.curve_to(cx-88,440,cx-76,462,cx-66,448); c.curve_to(cx-62,430,cx-62,400,cx-58,330)
        c.line_to(cx-58,470); c.curve_to(cx-60,560,cx-54,640,cx-50,734); c.line_to(cx-10,738); c.line_to(cx-1,520); c.line_to(cx+8,738); c.line_to(cx+48,734); c.curve_to(cx+54,640,cx+60,560,cx+58,470); c.line_to(cx+58,330)
        c.curve_to(cx+62,400,cx+62,452,cx+68,470); c.curve_to(cx+80,480,cx+88,450,cx+86,408); c.curve_to(cx+88,300,cx+82,180,cx+70,86); c.curve_to(cx+60,40,cx+22,36,cx+20,-20); c.close_path()
    figure('stand',out,.15,3)
def sit():
    cx=322
    def out(c):
        c.move_to(cx-20,262); c.curve_to(cx-24,300,cx-92,300,cx-104,350); c.curve_to(cx-124,430,cx-126,500,cx-108,566); c.line_to(cx-92,640); c.curve_to(cx-104,700,cx-96,800,cx-90,902); c.line_to(cx-34,906); c.line_to(cx-18,700); c.line_to(cx+18,700); c.line_to(cx+34,906); c.line_to(cx+90,902); c.curve_to(cx+96,800,cx+104,700,cx+92,640); c.line_to(cx+108,566); c.curve_to(cx+126,500,cx+124,430,cx+104,350); c.curve_to(cx+92,300,cx+24,300,cx+20,262); c.close_path(); c.new_sub_path()
        c.save(); c.translate(cx+5,196); c.rotate(.11); c.scale(47,64); c.arc(0,0,1,0,7); c.restore()
    f=cv2.imread('img/face.jpg',0).astype(np.float32)/255; z=.215; M=np.float32([[z,0,cx+5-372*z],[0,z,200-470*z]]); e=cv2.warpAffine(f,M,(W,H),flags=cv2.INTER_AREA)
    e*=np.exp(-(((xx-cx-5)/50)**4+((yy-200)/66)**4)); figure('sit',out,.075,2.6,e*.62)
def face():
    a=np.zeros((H,W),np.float32)
    def head(c): c.save(); c.translate(372,470); c.rotate(.09); c.scale(214,292); c.arc(0,0,1,0,7); c.restore()
    def body(c): c.move_to(230,640); c.curve_to(240,790,-30,770,-90,1000); c.line_to(-90,1300); c.line_to(820,1300); c.line_to(820,1000); c.curve_to(770,770,520,790,520,640); c.close_path()
    m=cv2.GaussianBlur(path(head),(0,0),20); b=cv2.GaussianBlur(path(body),(0,0),26)
    x=xx-372; y=yy-470; lit=np.exp(-((y-170)/210)**2)*np.exp(-((x+30)/150)**2)
    g=.10+.30*lit
    for sx in(-82,84): g-=.24*np.exp(-(((x-sx)/62)**2+((y+18)/44)**2))
    g+=.07*np.exp(-((x-4)/20)**2)*np.exp(-((y-50)/80)**2); g-=.13*np.exp(-(((x-4)/34)**2+((y-118)/14)**2)); g-=.26*np.exp(-(((x-6-y*.02)/86)**2+((y-196-(x/46)**2*3)/8)**2)); g-=.5*np.exp(-((y+230)/120)**2)
    a=.022+b*.035; a=a*(1-m)+np.clip(g,.012,1)*m
    a+=field(3)*.006; a=cv2.GaussianBlur(a.astype(np.float32),(0,0),7)
    for sx in(-80,86): a+=.9*np.exp(-(((x-sx)**2+(y+14)**2)/26))+.10*np.exp(-(((x-sx)**2+(y+14)**2)/700))
    im=a[...,None]*255*np.array([1.06,1.0,.90])+R.normal(0,7,(H,W,1)); cv2.imwrite('img/face.jpg',np.clip(im,0,255).astype(np.uint8),[1,76])
room(); stand(); face(); sit()
