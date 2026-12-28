"""img/ 를 만드는 스크립트. lab-314 폴더에서 python3 tools/make_images.py (gcc, numpy, opencv-python 필요, 15분쯤)"""
import subprocess,tempfile,os,sys,numpy as np,cv2
D=tempfile.mkdtemp(); subprocess.run(['gcc','-O3','-march=native','-ffast-math','-fopenmp','tools/room.c','-o',D+'/room','-lm'],check=True)
R=np.random.default_rng(3); P=(440,660); Lm=(600,450)
# 이름: 시점, 크기, 샘플, 불, PC3, 나, 다른 사람, 소파, 노출
S={'back_on':(1,P,110,1,0,0,0,0,7),'back_off':(1,P,130,0,1,0,0,0,17),'back_sit':(1,P,130,0,1,0,1,0,17),'back_near':(1,P,130,0,1,0,2,0,17),
'cam_a':(2,Lm,100,1,0,1,0,0,7),'cam_b':(2,Lm,100,1,1,1,1,0,7),'cam_c':(2,Lm,100,1,1,1,4,0,7),
'web_a':(4,Lm,100,1,1,1,0,0,7),'web_b':(4,Lm,100,1,1,1,5,0,7),'web_c':(4,Lm,100,1,1,1,4,0,7),
'print':(3,P,90,1,0,0,0,0,7),'prof':(5,P,90,1,0,0,0,1,7)}
os.makedirs('img',exist_ok=True)
for k,(vw,(w,h),n,lit,p3,me,gh,so,ex) in S.items():
    if len(sys.argv)>1 and k not in sys.argv[1:]: continue
    subprocess.run([D+'/room',*map(str,(vw,w,h,n,lit,p3,me,gh,so)),D+'/o'],check=True)
    a=np.fromfile(D+'/o',np.float32).reshape(h,w,3)[:,:,::-1]*ex; a=1-np.exp(-a*1.05); a=np.clip(a,0,1)**(1/2.1)
    u=(a*255).astype(np.uint8); m=cv2.medianBlur(u,3); d=np.abs(u.astype(int)-m).max(2,keepdims=True)>26; u=np.where(d,m,u).astype(np.uint8)
    u=cv2.fastNlMeansDenoisingColored(u,None,7 if lit else 9,9,5,15); a=cv2.resize(u,None,fx=1.5,fy=1.5,interpolation=cv2.INTER_CUBIC).astype(np.float32); H,W=a.shape[:2]
    g=cv2.GaussianBlur(np.maximum(a-205,0),(0,0),14); a=a+g*1.6
    if k[:3]=='cam':
        y,x=np.mgrid[0:H,0:W].astype(np.float32); U=(x-W/2)/(W/2);V=(y-H/2)/(H/2);r=U*U+V*V;q=1+.15*r-.08; a=cv2.remap(a,W/2+U*q*W/2,H/2+V*q*H/2,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT)
        g=a@np.array([.2,.55,.25],np.float32); a=np.dstack([g*.98,g*1.03,g*.96])*np.clip(1.1-.32*r,.2,1.1)[...,None]
    y,x=np.mgrid[0:H,0:W]; a*=(1.05-.3*(((x-W/2)/(W/2))**2+((y-H/2)/(H/2))**2)*.6)[...,None]
    s=(4 if lit else 6.5) if k[:3]!='cam' else 7; n1=cv2.GaussianBlur(R.normal(0,1,(H,W)).astype(np.float32),(0,0),.9)*1.8*s; a=cv2.GaussianBlur(a,(0,0),.8)+n1[...,None]+R.normal(0,s*.25,(H,W,3))
    cv2.imwrite(f'img/{k}.jpg',np.clip(a,0,255).astype(np.uint8),[1,74]); print(k,flush=True)
