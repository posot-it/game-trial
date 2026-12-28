// 랩실을 3D로 지어서 찍는 작은 렌더러. gcc -O3 -march=native -ffast-math -fopenmp tools/room.c -o /tmp/room -lm
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
typedef struct{float x,y,z;}V;
static inline V v(float x,float y,float z){V a={x,y,z};return a;}
static inline V add(V a,V b){return v(a.x+b.x,a.y+b.y,a.z+b.z);}static inline V sub(V a,V b){return v(a.x-b.x,a.y-b.y,a.z-b.z);}
static inline V mul(V a,float s){return v(a.x*s,a.y*s,a.z*s);}static inline V had(V a,V b){return v(a.x*b.x,a.y*b.y,a.z*b.z);}
static inline float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}static inline V nrm(V a){return mul(a,1/sqrtf(dot(a,a)+1e-12f));}
static inline V crs(V a,V b){return v(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);}
typedef struct{V lo,hi,c,e;int t;}Box;typedef struct{V a,b;float ra;V c;}Cyl;typedef struct{V p;float yaw;int sit;V bmin,bmax;int look;}Per;
static Box B[400];static int nb;static Cyl K[200];static int nk;static Per P[4];static int np;static int Lt[40];static int nl;
static void box(float x,float y,float z,float w,float h,float d,V c,int t){Box b={v(x,y,z),v(x+w,y+h,z+d),c,v(0,0,0),t};B[nb++]=b;}
static void light(float x,float y,float z,float w,float h,float d,V e){box(x,y,z,w,h,d,v(.02,.02,.02),0);B[nb-1].e=e;Lt[nl++]=nb-1;}
static void cyl(float x,float y,float z,float h,float r,V c){Cyl k={v(x,y,z),v(x,y+h,z),r,c};K[nk++]=k;}
static float smin(float a,float b,float k){float h=fmaxf(k-fabsf(a-b),0)/k;return fminf(a,b)-h*h*k*.25f;}
static float cap(V p,V a,V b,float r1,float r2){V pa=sub(p,a),ba=sub(b,a);float h=dot(pa,ba)/dot(ba,ba);h=h<0?0:h>1?1:h;V q=sub(pa,mul(ba,h));return sqrtf(dot(q,q))-(r1+(r2-r1)*h);}
static float ell(V p,V r){V q=v(p.x/r.x,p.y/r.y,p.z/r.z);float k=sqrtf(dot(q,q));V s=v(p.x/(r.x*r.x),p.y/(r.y*r.y),p.z/(r.z*r.z));float l=sqrtf(dot(s,s));return k*(k-1)/(l+1e-5f);}
static __thread int pm;static __thread V hl,ql; // which part was nearest: 0 cloth 1 skin 2 hair 3 trousers
static float person(const Per*P,V p){p=sub(p,P->p);float c=cosf(P->yaw),s=sinf(P->yaw);p=v(c*p.x-s*p.z,p.y,s*p.x+c*p.z);
 float hy=P->sit?.46f:.92f;V q=v(p.x,p.y-hy,p.z);float ax=fabsf(q.x);V a=v(ax,q.y,q.z);float lean=P->sit?.07f:0;
 float t=ell(sub(q,v(0,.30f,.0f+lean*.5f)),v(.165f,.35f,.105f));t=smin(t,ell(sub(q,v(0,.05f,0)),v(.150f,.15f,.115f)),.09f);t=smin(t,cap(a,v(.04f,.52f,lean),v(.165f,.465f,lean),.05f,.05f),.05f);
 float ar;if(P->sit)ar=smin(cap(a,v(.20f,.46f,lean),v(.25f,.18f,.05f),.055f,.047f),cap(a,v(.25f,.18f,.05f),v(.15f,.25f,.36f),.045f,.036f),.03f);else ar=smin(cap(a,v(.20f,.46f,0),v(.245f,.18f,-.01f),.055f,.046f),cap(a,v(.245f,.18f,-.01f),v(.235f,-.10f,.03f),.045f,.036f),.03f);
 t=smin(t,ar,.05f);t+=.0035f*sinf(q.y*26+q.x*34+2*sinf(q.x*9))*(.4f+.6f*(q.y<.22f))+.002f*sinf(q.x*60-q.y*31);t=smin(t,ell(sub(q,v(0,.535f,lean+.01f)),v(.075f,.026f,.075f)),.02f);
 if(P->sit)t=fmaxf(t,-(q.y+.03f));else{V w=v(q.x,q.y,q.z*1.22f);float sk2=cap(w,v(0,.16f,0),v(0,-.40f,0),.150f,.205f);sk2=fmaxf(sk2,-(q.y+.47f))-.006f;sk2+=.006f*sinf(atan2f(q.x,q.z)*9)*fmaxf(0,.1f-q.y);t=smin(t,sk2,.05f);}ql=q;float lg;if(P->sit)lg=smin(cap(a,v(.09f,.0f,0),v(.12f,.02f,.44f),.088f,.066f),cap(a,v(.12f,.02f,.44f),v(.12f,-.42f,.40f),.062f,.048f),.03f);else lg=smin(cap(a,v(.09f,.02f,0),v(.10f,-.44f,.01f),.088f,.062f),cap(a,v(.10f,-.44f,.01f),v(.10f,-.88f,-.01f),.062f,.045f),.03f);
 V h=sub(q,v(0,.70f,lean+.035f));if(P->look){float k=cosf(.32f),l=sinf(.32f);h=v(k*h.x-l*h.y,l*h.x+k*h.y,h.z);}
 float sk=smin(ell(h,v(.078f,.112f,.098f)),cap(q,v(0,.50f,lean),v(0,.62f,lean+.02f),.05f,.05f),.04f);hl=h;sk=smin(sk,cap(h,v(0,.012f,.088f),v(0,-.022f,.106f),.008f,.013f),.02f);{V e=v(fabsf(h.x),h.y,h.z);float so=ell(sub(e,v(.031f,.012f,.100f)),v(.021f,.013f,.020f));sk=fmaxf(sk,-so);}float hd=cap(a,P->sit?v(.15f,.25f,.36f):v(.235f,-.10f,.03f),P->sit?v(.13f,.255f,.45f):v(.235f,-.20f,.045f),.036f,.026f);sk=fminf(sk,hd);
 float hr=ell(sub(h,v(0,.022f,-.022f)),v(.092f,.118f,.108f));hr=fmaxf(hr,-(h.y+.02f)*.4f-( -h.z*.9f+.045f)*.5f);hr=fmaxf(hr,h.z*.9f+h.y*-.55f-.055f);if(P->look&&!P->sit)hr=smin(ell(sub(h,v(0,.004f,.004f)),v(.094f,.128f,.120f)),cap(h,v(0,-.05f,.055f),v(0,-.155f,.060f),.066f,.035f),.05f);hr+=.0035f*sinf(h.x*210+3*sinf(h.y*14))*(P->look?1.f:.8f);
 float d=t;pm=0;if(lg<d){d=lg;pm=3;}if(sk<d){d=sk;pm=1;}if(hr<d){d=hr;pm=2;}return d;}
typedef struct{float t;V n,c,e;float gl;int g;}Hit;
static int bx(const V lo,const V hi,V o,V id,float mx,float*tn,float*tf){float a=(lo.x-o.x)*id.x,b=(hi.x-o.x)*id.x;float t0=fminf(a,b),t1=fmaxf(a,b);a=(lo.y-o.y)*id.y;b=(hi.y-o.y)*id.y;t0=fmaxf(t0,fminf(a,b));t1=fminf(t1,fmaxf(a,b));a=(lo.z-o.z)*id.z;b=(hi.z-o.z)*id.z;t0=fmaxf(t0,fminf(a,b));t1=fminf(t1,fmaxf(a,b));*tn=t0;*tf=t1;return t1>=t0&&t1>0&&t0<mx;}
static float hash(int a,int b){unsigned n=(unsigned)a*374761393u+(unsigned)b*668265263u;n=(n^(n>>13))*1274126177u;return ((n^(n>>16))&0xffff)/65535.f;}
static int trace(V o,V d,float mx,Hit*H,int any){V id=v(1/d.x,1/d.y,1/d.z);float best=mx;int f=0,bi=-1;float tn,tf;
 for(int i=0;i<nb;i++)if(bx(B[i].lo,B[i].hi,o,id,best,&tn,&tf)){float t=tn>1e-4f?tn:tf;if(t>1e-4f&&t<best&&(tn>1e-4f||B[i].t==9)){best=t;bi=i;f=1;if(any)return 1;}}
 int ck=-1;V cn=v(0,0,0);for(int i=0;i<nk;i++){float dx=o.x-K[i].a.x,dz=o.z-K[i].a.z,a=d.x*d.x+d.z*d.z,b=dx*d.x+dz*d.z,c=dx*dx+dz*dz-K[i].ra*K[i].ra,D=b*b-a*c;if(D<0)continue;float t=(-b-sqrtf(D))/a,y=o.y+d.y*t;if(t>1e-4f&&t<best&&y>K[i].a.y&&y<K[i].b.y){best=t;ck=i;cn=v((dx+d.x*t)/K[i].ra,0,(dz+d.z*t)/K[i].ra);f=1;if(any)return 1;}t=(K[i].b.y-o.y)*id.y;if(t>1e-4f&&t<best){float px=dx+d.x*t,pz=dz+d.z*t;if(px*px+pz*pz<K[i].ra*K[i].ra){best=t;ck=i;cn=v(0,1,0);f=1;if(any)return 1;}}}
 int pi=-1,part=0;for(int i=0;i<np;i++)if(bx(P[i].bmin,P[i].bmax,o,id,best,&tn,&tf)){float t=fmaxf(tn,.002f);for(int k=0;k<110&&t<tf&&t<best;k++){float q=person(&P[i],add(o,mul(d,t)));if(q<.0012f){best=t;pi=i;part=pm;f=1;if(any)return 1;break;}t+=fmaxf(q*.8f,.0012f);}}
 if(!f)return 0;H->t=best;V p=add(o,mul(d,best));H->e=v(0,0,0);H->gl=0;H->g=0;
 if(pi>=0){const Per*q=&P[pi];float e=.0015f;V n=v(person(q,v(p.x+e,p.y,p.z))-person(q,v(p.x-e,p.y,p.z)),person(q,v(p.x,p.y+e,p.z))-person(q,v(p.x,p.y-e,p.z)),person(q,v(p.x,p.y,p.z+e))-person(q,v(p.x,p.y,p.z-e)));H->n=nrm(n);V cs[2][4]={{v(.30,.33,.38),v(.62,.42,.32),v(.025,.02,.018),v(.06,.07,.10)},{v(.78,.78,.76),v(.50,.40,.35),v(.018,.016,.016),v(.05,.05,.055)}};H->c=cs[q->look>=0&&q->yaw!=3.1415f?1:0][part];if(part==0){person(q,p);V h=ql;if(h.z>.02f&&fabsf(h.x-.012f)<.004f&&h.y<.42f)H->c=mul(H->c,.35f);if(h.z>.02f)for(int k=0;k<4;k++){float dy=h.y-.30f+k*.15f,dx=h.x+.012f;if(dx*dx+dy*dy<.00012f)H->c=mul(H->c,.45f);}if(h.z>.02f&&h.y<.17f&&h.y>.16f&&h.x>.05f&&h.x<.14f)H->c=mul(H->c,.5f);}if(part==1){person(q,p);V h=hl;float ex=fabsf(h.x)-.031f;if(h.z>.04f){if(ex*ex/(.017f*.017f)+(h.y-.012f)*(h.y-.012f)/(.0075f*.0075f)<1)H->c=v(.012f,.010f,.010f);if(fabsf(h.y-.036f+fabsf(ex)*.25f)<.004f&&fabsf(ex)<.019f)H->c=v(.05f,.035f,.03f);if(fabsf(h.y+.058f)<.0035f&&fabsf(h.x)<.026f)H->c=v(.20f,.09f,.08f);}}return 1;}
 if(ck>=0){H->n=cn;H->c=K[ck].c;H->gl=.12f;return 1;}
 Box*b=&B[bi];V m=mul(add(b->lo,b->hi),.5f),h=mul(sub(b->hi,b->lo),.5f),q=sub(p,m);float ax=fabsf(q.x)/h.x,ay=fabsf(q.y)/h.y,az=fabsf(q.z)/h.z;V n=ax>ay&&ax>az?v(q.x>0?1:-1,0,0):ay>az?v(0,q.y>0?1:-1,0):v(0,0,q.z>0?1:-1);if(dot(n,d)>0)n=mul(n,-1);H->n=n;H->c=b->c;H->e=b->e;
 if(b->t==1){float s=.6f;int i=floorf(p.x/s),j=floorf(p.z/s);float fx=p.x/s-i,fz=p.z/s-j;float k=.9f+.12f*hash(i,j)+.05f*hash((int)(p.x*60),(int)(p.z*60));if(fx<.008f||fz<.008f)k*=.6f;H->c=mul(b->c,k);H->gl=.14f;}
 if(b->t==2){float s=.6f;float fx=p.x/s-floorf(p.x/s),fz=p.z/s-floorf(p.z/s);float k=1-.1f*hash((int)(p.x*70),(int)(p.z*70));if(fx<.025f||fz<.025f)k*=.72f;H->c=mul(b->c,k);}
 if(b->t==3)H->gl=.10f;
 if(b->t==5){int r=floorf(q.y/.022f+50);float u=(q.x+h.x)/(2*h.x);float w=.3f+.6f*hash(r,3);int on=(r%2==0)&&u>.08f&&u<w&&ay<.86f;H->e=mul(b->e,on?.45f:1);}
 return 1;}
static inline float rf(unsigned*s){*s^=*s<<13;*s^=*s>>17;*s^=*s<<5;return (*s&0xffffff)/16777216.f;}
static V shade(V o,V d,unsigned*s){V L=v(0,0,0),T=v(1,1,1);int spec=1;for(int k=0;k<5;k++){Hit h;if(!trace(o,d,1e9f,&h,0))break;if(h.e.x+h.e.y+h.e.z>0){if(spec)L=add(L,had(T,h.e));break;}V p=add(add(o,mul(d,h.t)),mul(h.n,.0012f));
  if(h.gl>0){float fr=h.gl*(.35f+.65f*powf(1-fabsf(dot(d,h.n)),4)*4);if(rf(s)<fr){V r=sub(d,mul(h.n,2*dot(d,h.n)));r=nrm(add(r,mul(v(rf(s)-.5f,rf(s)-.5f,rf(s)-.5f),.10f)));if(dot(r,h.n)<=0)break;o=p;d=r;spec=1;continue;}}
  T=had(T,h.c);if(nl){int i=(int)(rf(s)*nl);if(i>=nl)i=nl-1;Box*b=&B[Lt[i]];V z=sub(b->hi,b->lo);V q=v(b->lo.x+z.x*rf(s),b->lo.y+z.y*rf(s),b->lo.z+z.z*rf(s));V n;float A;if(z.y<=z.x&&z.y<=z.z){n=v(0,-1,0);q.y=b->lo.y-.001f;A=z.x*z.z;}else if(z.z<=z.x){n=v(0,0,p.z>q.z?1:-1);q.z=p.z>q.z?b->hi.z+.001f:b->lo.z-.001f;A=z.x*z.y;}else{n=v(p.x>q.x?1:-1,0,0);q.x=p.x>q.x?b->hi.x+.001f:b->lo.x-.001f;A=z.y*z.z;}
   V w=sub(q,p);float r2=dot(w,w),r=sqrtf(r2);w=mul(w,1/r);float c1=dot(w,h.n),c2=-dot(w,n);if(c1>0&&c2>0){Hit g;if(!trace(p,w,r-.004f,&g,1))L=add(L,mul(had(T,b->e),fminf(c1*c2*A*nl/(r2*3.14159f),6)));}}
  spec=0;float m=fmaxf(T.x,fmaxf(T.y,T.z));if(k>1){if(rf(s)>m)break;T=mul(T,1/m);}
  float u=6.2832f*rf(s),r=rf(s),q=sqrtf(r);V t=nrm(fabsf(h.n.y)<.9f?crs(h.n,v(0,1,0)):crs(h.n,v(1,0,0))),bt=crs(h.n,t);d=nrm(add(add(mul(t,q*cosf(u)),mul(bt,q*sinf(u))),mul(h.n,sqrtf(1-r))));o=p;}return L;}
static void chair(float x,float z,int dir){V c=v(.045,.047,.055);box(x-.24f,.42f,z-.23f,.48f,.07f,.46f,c,0);box(x-.21f,.60f,dir>0?z-.25f:z+.20f,.42f,.42f,.05f,c,0);cyl(x,.08f,z,.34f,.03f,v(.3,.3,.32));box(x-.28f,.03f,z-.025f,.56f,.05f,.05f,c,0);box(x-.025f,.03f,z-.28f,.05f,.05f,.56f,c,0);}
static void pc(float x,float z,int dir,int on,float w){V k=v(.03,.03,.035);float s=z;box(x-.29f,.90f,s-.015f,.58f,.35f,.03f,k,3);box(x-.03f,.74f,s-.02f,.06f,.18f,.04f,k,0);box(x-.12f,.735f,s-.09f,.24f,.012f,.18f,k,0);float f=dir>0?s+.016f:s-.022f;if(on){light(x-.275f,.915f,f,.55f,.32f,.006f,v(1.1f*w,1.45f*w,1.75f*w));B[nb-1].t=5;}else box(x-.275f,.915f,f,.55f,.32f,.006f,v(.012,.012,.014),3);box(x-.22f,.735f,dir>0?s+.18f:s-.32f,.44f,.02f,.14f,v(.05,.05,.055),0);box(x+.29f,.735f,dir>0?s+.2f:s-.3f,.06f,.025f,.1f,v(.05,.05,.055),0);}
static void per(float x,float z,float yaw,int sit,int look){Per p={v(x,0,z),yaw,sit,v(x-.62f,0,z-.62f),v(x+.62f,1.85f,z+.62f),look};P[np++]=p;}
int main(int n,char**a){ // view w h spp lit pc3 me ghost sofa out
 int vw=atoi(a[1]),W=atoi(a[2]),H=atoi(a[3]),N=atoi(a[4]),lit=atoi(a[5]),p3=atoi(a[6]),me=atoi(a[7]),gh=atoi(a[8]),so=atoi(a[9]);
 V wall=v(.66,.68,.64),wood=v(.50,.42,.33),wt=v(.72,.73,.72),mt=v(.42,.44,.45);
 box(-.1,-.1,-.1,6.2,.1,7.2,v(.44,.46,.45),1);box(-.1,2.7,-.1,6.2,.1,7.2,v(.74,.74,.72),2);box(-.1,0,-.1,.1,2.7,7.2,wall,0);box(6,0,-.1,.1,2.7,7.2,wall,0);box(0,0,-.1,6,2.7,.1,wall,0);
 box(0,0,7,4.3,2.7,.1,wall,0);box(5.25,0,7,.75,2.7,.1,wall,0);box(4.3,2.12,7,.95,.58,.1,wall,0);box(4.22,0,6.97,.08,2.18,.05,mt,3);box(5.25,0,6.97,.08,2.18,.05,mt,3);box(4.22,2.12,6.97,1.11,.07,.05,mt,3);
 V dr=v(.24,.33,.36);box(4.3,0,7.02,.33,2.12,.05,dr,3);box(4.92,0,7.02,.33,2.12,.05,dr,3);box(4.63,0,7.02,.29,1.0,.05,dr,3);box(4.63,1.85,7.02,.29,.27,.05,dr,3);box(4.40,.98,6.95,.14,.03,.05,v(.7,.7,.7),3);
 box(3.6,0,8.4,2.4,2.7,.1,v(.4,.42,.42),0);if(lit)light(4.3,2.5,7.6,.7,.02,.3,v(2.2,2.5,2.3));else light(4.72,2.42,8.36,.3,.12,.02,v(.1,2.6,.9));
 box(.35,.70,.12,3.9,.035,.78,wood,3);box(.35,0,.12,.03,.7,.75,mt,0);box(4.22,0,.12,.03,.7,.75,mt,0);box(2.3,0,.12,.03,.7,.75,mt,0);
 box(.7,.70,6.1,3.1,.035,.78,wood,3);box(.7,0,6.13,.03,.7,.73,mt,0);box(3.77,0,6.13,.03,.7,.73,mt,0);
 pc(1.5,.36,1,1,vw==1?1.f:1.5f);pc(3.4,.36,1,0,1);chair(3.45,1.35,1);pc(2.2,6.62,-1,p3,1.6);if(gh!=1)chair(p3?2.62f:2.2f,5.72f,p3?1:-1);else chair(2.2,5.85,1);if(vw!=1)chair(1.5,1.12,-1);
 // 오른쪽 실험대와 시약 선반
 box(5.2,0,1.3,.78,.86,3.9,wt,3);box(5.16,.86,1.26,.84,.04,3.98,v(.06,.065,.07),3);for(int i=0;i<5;i++){box(5.18,.10,1.36+i*.78,.02,.68,.7,v(.62,.64,.62),3);box(5.15,.62,1.6+i*.78,.03,.02,.2,mt,0);}
 for(int j=0;j<2;j++){box(5.66,1.32+j*.42,1.3,.32,.025,3.9,wt,0);for(int i=0;i<26;i++){float hh=.13f+.13f*hash(i,j+1),r=.030f+.018f*hash(i,j+7);V cs[6]={v(.32,.14,.04),v(.75,.77,.74),v(.30,.13,.04),v(.62,.66,.68),v(.20,.30,.38),v(.70,.68,.60)};cyl(5.80f+.06f*(hash(i,j+3)-.5f),1.345f+j*.42f,1.42f+i*.145f,hh,r,cs[(int)(hash(i,j+11)*5.99f)]);cyl(5.80f+.06f*(hash(i,j+3)-.5f),1.345f+j*.42f+hh,1.42f+i*.145f,.03f,r*.55f,v(.15,.15,.17));}}
 cyl(5.45,.90,2.0,.16,.055,v(.72,.78,.78));cyl(5.40,.90,2.25,.11,.04,v(.72,.78,.78));box(5.32,.90,3.0,.34,.20,.30,v(.78,.78,.76),3);box(5.318,1.0,3.05,.006,.06,.12,v(.05,.2,.1),0);cyl(5.45,.90,3.75,.22,.07,v(.55,.6,.62));box(5.3,.90,4.2,.4,.34,.42,v(.7,.7,.68),3);
 // 왼쪽: 프린터장과 소파
 box(.02,0,2.55,.56,.68,.80,v(.58,.59,.58),3);box(.02,.34,2.93,.565,.01,.42,mt,0);box(.07,.68,2.65,.46,.27,.60,v(.70,.71,.70),3);box(.07,.95,2.68,.38,.035,.54,v(.10,.10,.11),3);box(.42,.80,2.72,.125,.055,.46,v(.02,.02,.02),0);box(.50,.775,2.74,.20,.012,.42,v(.16,.16,.17),0);box(.45,.955,2.72,.07,.02,.14,v(.05,.05,.06),0);light(.531,.90,3.13,.004,.012,.022,v(.2,5,.8));
 box(.03,0,3.95,.80,.40,1.95,v(.20,.13,.10),0);box(.03,.4,3.95,.22,.42,1.95,v(.20,.13,.10),0);box(.03,.4,3.95,.80,.20,.18,v(.20,.13,.10),0);box(.03,.4,5.72,.80,.20,.18,v(.20,.13,.10),0);
 if(so)per(.47,4.9,1.5708f,1,1);else for(int i=0;i<26;i++){float z=4.22f+i*.055f;Cyl k={v(.52f+.025f*sinf(i*.9f),.38f,z),v(.52f,.52f+.13f*sinf(3.1f*i/26.f)+.05f*(i<6)+.012f*sinf(i*2.1f),z),.245f+.02f*sinf(i*1.7f),v(.28,.30,.36)};K[nk++]=k;}
 // 벽: 화이트보드, 종이, 시계
 box(1.0,1.35,6.975,2.3,.95,.02,v(.86,.87,.86),3);box(.97,1.32,6.98,2.36,1.01,.012,mt,0);for(int i=0;i<9;i++)box(1.15+.02*hash(i,1),2.14-.085*i,6.972,.5+1.3*hash(i,2),.012,.004,i%4==2?v(.5,.06,.06):v(.05,.07,.2),0);
 for(int i=0;i<5;i++)box(3.55+.02*hash(i,4),1.05+.0*i+.32*(i%3),6.985,.21,.28,.006,v(.8,.8,.76),0);box(.6,1.4,.004,.42,.55,.006,v(.75,.74,.7),0);box(2.4,1.45,.004,.6,.4,.006,v(.8,.8,.77),0);
 box(4.45,2.32,6.96,.6,.2,.03,v(.05,.3,.15),0);
 if(lit)for(int i=0;i<2;i++)for(int j=0;j<3;j++)light(1.35+i*2.5,2.68,.9+j*2.2,1.15,.015,.28,v(2.35,2.5,2.3));
 if(me)per(1.5,1.12,3.1415f,1,0);
 if(gh==1)per(2.2,5.80,0.f,1,0);if(gh==2)per(1.95,2.35,3.1414f,0,1);if(gh==3)per(4.78,7.45,3.1414f,0,1);if(gh==4)per(1.62,1.95,3.1414f,0,1);if(gh==5)per(2.2,5.35,3.1414f,0,1);
 V o,t;float fov;if(vw==1){o=v(1.55,1.22,1.15);t=v(2.95,1.10,6.6);fov=.66f;}else if(vw==2){o=v(5.75,2.52,.22);t=v(1.9,.55,4.0);fov=1.02f;}else if(vw==3){o=v(1.72,1.42,2.72);t=v(.22,.72,3.02);fov=.60f;}else if(vw==4){o=v(2.35,1.28,6.3);t=v(1.62,1.0,.8);fov=.46f;}else{o=v(2.6,1.35,4.6);t=v(.3,.78,4.95);fov=.62f;}
 V f=nrm(sub(t,o)),r=nrm(crs(v(0,1,0),f)),u=crs(f,r);r=mul(r,1);float*im=calloc(W*H*3,4);
#pragma omp parallel for schedule(dynamic,4)
 for(int y=0;y<H;y++)for(int x=0;x<W;x++){unsigned s=(y*W+x)*2654435761u+12345u;if(!s)s=1;V L=v(0,0,0);for(int k=0;k<N;k++){float px=((x+rf(&s))/W*2-1)*fov*(W>H?1:(float)W/H),py=(1-(y+rf(&s))/H*2)*fov*(W>H?(float)H/W:1);V c=shade(o,nrm(add(f,add(mul(r,px),mul(u,py)))),&s);float m=fmaxf(c.x,fmaxf(c.y,c.z));if(m>8)c=mul(c,8/m);L=add(L,c);}for(int q=0;q<3;q++)im[(y*W+x)*3+q]=(q==0?L.x:q==1?L.y:L.z)/N;}
 FILE*F=fopen(a[10],"wb");fwrite(im,4,W*H*3,F);fclose(F);return 0;}
