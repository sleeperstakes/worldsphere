/* World generator: tectonic plates on a sphere. Continents ride on plates; mountains, island arcs,
   trenches, ocean ridges and rifts form where plates meet, depending on how they move. */
function makeWorld(o){
  var W=o.W,H=o.H,N=W*H,R=o.rough,M=1,np=o.plates,CL=o.cluster===undefined?0.5:o.cluster,i,j,k;
  var sa=(Math.imul(o.seed|0,0x9E3779B1)^0x85EBCA6B)>>>0;
  function rnd(){ sa=(sa+0x6D2B79F5)|0; var t=Math.imul(sa^(sa>>>15),1|sa); t=(t+Math.imul(t^(t>>>7),61|t))^t; return ((t^(t>>>14))>>>0)/4294967296; }
  var perm=new Uint8Array(512);
  (function(){ var p=[]; for(i=0;i<256;i++) p[i]=i; for(i=255;i>0;i--){ j=Math.floor(rnd()*(i+1)); var t=p[i]; p[i]=p[j]; p[j]=t; } for(i=0;i<512;i++) perm[i]=p[i&255]; })();
  function g(h,x,y,z){ h&=15; var u=h<8?x:y, v=h<4?y:(h===12||h===14?x:z); return ((h&1)?-u:u)+((h&2)?-v:v); }
  function pn(x,y,z){
    var X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z); x-=X; y-=Y; z-=Z; X&=255; Y&=255; Z&=255;
    var u=x*x*x*(x*(x*6-15)+10), v=y*y*y*(y*(y*6-15)+10), w=z*z*z*(z*(z*6-15)+10);
    var A=perm[X]+Y, AA=perm[A]+Z, AB=perm[A+1]+Z, B=perm[X+1]+Y, BA=perm[B]+Z, BB=perm[B+1]+Z;
    var a0=g(perm[AA],x,y,z), a1=g(perm[BA],x-1,y,z), a2=g(perm[AB],x,y-1,z), a3=g(perm[BB],x-1,y-1,z),
        a4=g(perm[AA+1],x,y,z-1), a5=g(perm[BA+1],x-1,y,z-1), a6=g(perm[AB+1],x,y-1,z-1), a7=g(perm[BB+1],x-1,y-1,z-1);
    var l0=a0+u*(a1-a0), l1=a2+u*(a3-a2), l2=a4+u*(a5-a4), l3=a6+u*(a7-a6), m0=l0+v*(l1-l0), m1=l2+v*(l3-l2);
    return m0+w*(m1-m0);
  }
  function fbm(x,y,z,oct){ var s=0,a=1,n=0; for(var q=0;q<oct;q++){ s+=a*pn(x,y,z); n+=a; x=x*2.03+13.1; y=y*2.03+7.7; z=z*2.03+3.3; a*=0.5; } return s/n; }
  function ridged(x,y,z,oct){ var s=0,a=0.5,w=1; for(var q=0;q<oct;q++){ var r=1-Math.abs(pn(x,y,z)); r*=r*w; w=r*2; if(w>1) w=1; s+=r*a; x=x*2.1+5.2; y=y*2.1+1.3; z=z*2.1+9.4; a*=0.5; } return s; }
  function ss(a,b,x){ x=(x-a)/(b-a); x=x<0?0:x>1?1:x; return x*x*(3-2*x); }
  function rdir(){ var z=rnd()*2-1, t=rnd()*6.2831853, r=Math.sqrt(1-z*z); return [r*Math.cos(t),z,r*Math.sin(t)]; }
  function nrm(v){ var l=Math.sqrt(v[0]*v[0]+v[1]*v[1]+v[2]*v[2])||1; return [v[0]/l,v[1]/l,v[2]/l]; }
  function acs(d){ return Math.acos(d>1?1:d<-1?-1:d); }

  /* plates */
  var SX=new Float64Array(np),SY=new Float64Array(np),SZ=new Float64Array(np),OX=new Float64Array(np),OY=new Float64Array(np),OZ=new Float64Array(np);
  var minSep=1.9/Math.sqrt(np), cnt=0, tries=0;
  while(cnt<np){ var d=rdir(), ok=true; for(j=0;j<cnt;j++) if(SX[j]*d[0]+SY[j]*d[1]+SZ[j]*d[2]>Math.cos(minSep)){ ok=false; break; }
    if(ok||tries>400){ SX[cnt]=d[0]; SY[cnt]=d[1]; SZ[cnt]=d[2]; var ax=rdir(), sp=0.3+0.7*rnd(); OX[cnt]=ax[0]*sp; OY[cnt]=ax[1]*sp; OZ[cnt]=ax[2]*sp; cnt++; tries=0; } else tries++; }
  /* continents: one to three overlapping lobes on some plates */
  var anchor=rdir(), score=[], order=[]; for(i=0;i<np;i++){ order.push(i); score.push(CL*(SX[i]*anchor[0]+SY[i]*anchor[1]+SZ[i]*anchor[2])+(1-CL)*(rnd()*2-1)); }
  order.sort(function(p,q){ return score[q]-score[p]; });   // gathered: continents sit on neighbouring plates, as in a supercontinent
  var NONE=o.land<=0.005, FULL=o.land>=0.995, nc=NONE?0:Math.max(1,Math.min(np,Math.round(np*Math.min(1,0.25+0.8*o.land))));
  var LS=new Int32Array(np+1), LX=[],LY=[],LZ=[],LR=[], isC=new Uint8Array(np);
  for(i=0;i<nc;i++) isC[order[i]]=1;
  for(i=0;i<np;i++){ LS[i]=LX.length;
    var dd=rdir(), off=0.25*rnd(), c0=nrm([SX[i]+off*dd[0],SY[i]+off*dd[1],SZ[i]+off*dd[2]]);
    if(!isC[i]){ if(rnd()<0.55&&!NONE){ var nf=1+Math.floor(rnd()*2); for(j=0;j<nf;j++){ dd=rdir(); off=0.1+0.5*rnd(); var cf=nrm([c0[0]+off*dd[0],c0[1]+off*dd[1],c0[2]+off*dd[2]]); LX.push(cf[0]); LY.push(cf[1]); LZ.push(cf[2]); LR.push(0.03+0.05*rnd()); } } continue; }
    var sz=rnd(); sz*=sz; var r0=0.11+0.34*sz, nl=1+Math.floor(rnd()*5), dir=rdir(), cc=c0;   // a few large continents, more small ones
    LX.push(c0[0]); LY.push(c0[1]); LZ.push(c0[2]); LR.push(r0);
    for(j=1;j<nl;j++){ dd=rdir(); dir=nrm([dir[0]+0.7*dd[0],dir[1]+0.7*dd[1],dir[2]+0.7*dd[2]]); var rr=r0*(0.55+0.5*rnd()); off=(LR[LR.length-1]+rr)*0.75;
      cc=nrm([cc[0]+off*dir[0],cc[1]+off*dir[1],cc[2]+off*dir[2]]); LX.push(cc[0]); LY.push(cc[1]); LZ.push(cc[2]); LR.push(rr); } }
  LS[np]=LX.length;
  var DN=new Float64Array(np); for(i=0;i<np;i++) DN[i]=rnd();   // how dense each plate is: decides which one dives where two ocean plates meet
  var cI=new Int32Array(8), cB=new Float64Array(8), cT=new Float64Array(8), cY=new Float64Array(8), cU=new Float64Array(8);
  /* scale continent sizes so the land share is close to what was asked for */
  (function(){ var lw=128, lh=64, own=new Int32Array(lw*lh), px=new Float32Array(lw*lh), py=new Float32Array(lw*lh), pz=new Float32Array(lw*lh), wt=new Float32Array(lw*lh), tot=0, x,y;
    for(y=0;y<lh;y++){ var la=(0.5-(y+0.5)/lh)*Math.PI, cl=Math.cos(la); for(x=0;x<lw;x++){ var lo=((x+0.5)/lw-0.5)*2*Math.PI, q=y*lw+x; px[q]=cl*Math.sin(lo); py[q]=Math.sin(la); pz[q]=cl*Math.cos(lo); wt[q]=cl; tot+=cl;
      var b=-2, bi=0; for(k=0;k<np;k++){ var dt=px[q]*SX[k]+py[q]*SY[k]+pz[q]*SZ[k]; if(dt>b){ b=dt; bi=k; } } own[q]=bi; } }
    var lo2=0.2, hi2=10, sc=1;
    for(var it=0;it<14;it++){ sc=(lo2+hi2)/2; var land=0;
      for(var q2=0;q2<lw*lh;q2++){ var p=own[q2]; for(var l=LS[p];l<LS[p+1];l++){ if(acs(px[q2]*LX[l]+py[q2]*LY[l]+pz[q2]*LZ[l])<Math.min(1.7,LR[l]*sc)){ land+=wt[q2]; break; } } }
      if(land/tot>o.land) hi2=sc; else lo2=sc; }
    for(i=0;i<LR.length;i++) LR[i]=Math.min(1.7,LR[i]*sc); })();

  function profile(t,sw){ return -0.5+0.44*ss(-2*sw,-sw,t)+0.075*ss(-0.015,0.004,t)+0.16*ss(0,0.5,t); }   // sw: width of the continental shelf
  var dots=new Float64Array(np);
  var sinLo=new Float64Array(W), cosLo=new Float64Array(W);
  for(i=0;i<W;i++){ var lo=((i+0.5)/W-0.5)*2*Math.PI; sinLo[i]=Math.sin(lo); cosLo[i]=Math.cos(lo); }
  var n0=0,n4=0;
  function crustT(p,qx,qy,qz,n1,n2,n3){   // how far inside plate p's continent this point is (radians); negative = ocean
    var best=-9; for(var l=LS[p];l<LS[p+1];l++){ var t=LR[l]*(1+0.9*R*n1)-acs(qx*LX[l]+qy*LY[l]+qz*LZ[l]); if(t>best) best=t; }
    return best>-8?best+0.3*R*n2+0.16*R*n3+0.42*R*n0+0.075*R*n4:best;
  }
  var CS=4, CWd=W/CS+1, cache={};
  function coarse(yc){ var r=cache[yc]; if(r) return r; r=new Float32Array(CWd*6);
    var la=(0.5-(yc*CS+0.5)/H)*Math.PI, cl=Math.cos(la), py=Math.sin(la);
    for(var xc=0;xc<CWd;xc++){ var lo=((xc*CS+0.5)/W-0.5)*2*Math.PI, px=cl*Math.sin(lo), pz=cl*Math.cos(lo), b=xc*6;
      r[b]=fbm(px*1.6+11,py*1.6+3,pz*1.6+7,3); r[b+1]=fbm(px*1.6+31,py*1.6+17,pz*1.6+5,3); r[b+2]=fbm(px*1.6+2,py*1.6+41,pz*1.6+23,3);
      r[b+3]=fbm(px*1.25+61,py*1.25+47,pz*1.25+33,2); r[b+4]=fbm(px*2.3+5,py*2.3+9,pz*2.3+1,3); r[b+5]=fbm(px*6.1+9,py*6.1+4,pz*6.1+8,3); }
    cache[yc]=r; return r; }
  function doRow(y,out,det,base){
    var la=(0.5-(y+0.5)/H)*Math.PI, cl=Math.cos(la), py=Math.sin(la), yc=Math.floor(y/CS), fy=(y-yc*CS)/CS, ra=coarse(yc), rb=coarse(yc+1);
    for(var x=0;x<W;x++){
      var px=cl*sinLo[x], pz=cl*cosLo[x];
      var cb=(x>>2)*6, fx=(x&3)*0.25, w00=(1-fx)*(1-fy), w10=fx*(1-fy), w01=(1-fx)*fy, w11=fx*fy;
      var qx=px+0.24*(ra[cb]*w00+ra[cb+6]*w10+rb[cb]*w01+rb[cb+6]*w11), qy=py+0.2*(ra[cb+1]*w00+ra[cb+7]*w10+rb[cb+1]*w01+rb[cb+7]*w11), qz=pz+0.2*(ra[cb+2]*w00+ra[cb+8]*w10+rb[cb+2]*w01+rb[cb+8]*w11);
      var ql=1/Math.sqrt(qx*qx+qy*qy+qz*qz); qx*=ql; qy*=ql; qz*=ql;
      var b=-2, p1=0, kk; for(kk=0;kk<np;kk++){ var dt=qx*SX[kk]+qy*SY[kk]+qz*SZ[kk]; dots[kk]=dt; if(dt>b){ b=dt; p1=kk; } }
      var d1=acs(b), thr=d1+0.6>Math.PI?-1:Math.cos(d1+0.6);
      var n1=ra[cb+4]*w00+ra[cb+10]*w10+rb[cb+4]*w01+rb[cb+10]*w11, n2=ra[cb+5]*w00+ra[cb+11]*w10+rb[cb+5]*w01+rb[cb+11]*w11, n3=fbm(px*17+2,py*17+6,pz*17+3,2);
      n0=ra[cb+3]*w00+ra[cb+9]*w10+rb[cb+3]*w01+rb[cb+9]*w11; n4=0;
      var t1=FULL?0.5:crustT(p1,qx,qy,qz,n1,n2,n3);
      if(t1>-0.2&&t1<0.2){ n4=fbm(px*41+7,py*41+3,pz*41+9,2); t1+=0.075*R*n4; }
      var x1=ss(-0.03,0.03,t1), T=t1, U=0, arc=0, add=0, cwid=0.6+0.9*ss(-0.2,0.25,n0);
      var vary=0.3+1.15*ss(-0.22,0.28,fbm(px*3.1+70,py*3.1+80,pz*3.1+90,2));                         // ranges swell and fade along their length
      var vax=OY[p1]*pz-OZ[p1]*py, vay=OZ[p1]*px-OX[p1]*pz, vaz=OX[p1]*py-OY[p1]*px;
      var nc=0, sumU=0, sumUY=0, sumUD=0, trench=0, ridge=0;
      for(kk=0;kk<np;kk++){ if(kk===p1||dots[kk]<thr) continue;
        var bd0=(acs(dots[kk])-d1)*0.5; if(bd0>0.3||nc>=8) continue;
        var tk0=crustT(kk,qx,qy,qz,n1,n2,n3), u0=bd0<0.03?1-ss(0,0.03,bd0):0;
        cI[nc]=kk; cB[nc]=bd0; cT[nc]=tk0; cY[nc]=ss(-0.03,0.03,tk0); cU[nc]=u0; sumU+=u0; sumUY+=u0*cY[nc]; sumUD+=u0*DN[kk]; nc++; }
      for(var ci=0;ci<nc;ci++){
        kk=cI[ci]; var bd=cB[ci], tk=cT[ci], yk=cY[ci], wo=1+sumU-cU[ci];
        // "this side" of the pair is blended with any third plate close by, so nothing jumps where three plates meet
        var xs=(x1+sumUY-cU[ci]*yk)/wo, ds=(DN[p1]+sumUD-cU[ci]*DN[kk])/wo, fade=1-ss(0.2,0.3,bd);
        var tx=SX[kk]-SX[p1], ty=SY[kk]-SY[p1], tz=SZ[kk]-SZ[p1], tp=tx*px+ty*py+tz*pz; tx-=tp*px; ty-=tp*py; tz-=tp*pz;
        var tl=Math.sqrt(tx*tx+ty*ty+tz*tz)||1;
        var c=((vax-(OY[kk]*pz-OZ[kk]*py))*tx+(vay-(OZ[kk]*px-OX[kk]*pz))*ty+(vaz-(OX[kk]*py-OY[kk]*px))*tz)/tl/1.1;
        var cp=ss(0.04,0.45,c), cd=ss(0.04,0.45,-c)*fade, g1, tr;
        var spill=tk-bd*(4.5+30*cp), df=T-spill; if(spill>-5) T=0.5*(T+spill+Math.sqrt(df*df+0.0016))-0.02*Math.exp(-df*df*600);   // rounded join, so no crease                                            // a neighbour's continent runs a little way over the plate edge
        cp*=fade;                                                                                    // every effect dies away before the search radius ends
        if(cp>0){ cp*=vary;
          g1=bd/(0.07*cwid); U+=xs*yk*cp*(0.8*Math.exp(-g1*g1)+0.3*Math.exp(-g1*g1*0.18));           // continents collide: broad high range
          g1=(bd-0.04*cwid)/(0.032*cwid); U+=xs*(1-yk)*cp*0.64*ss(0,0.02,bd)*Math.exp(-g1*g1);       // ocean dives under continent: coastal range
          g1=(bd-0.012)/0.012; tr=ss(0,0.006,bd)*Math.exp(-g1*g1);
          trench+=(1-xs)*yk*cp*0.3*tr;                                                               // and a trench offshore
          var oo=(1-xs)*(1-yk)*cp, over=ss(-0.05,0.05,DN[kk]-ds);                                    // ocean meets ocean: the denser plate dives, the other gets the island arc
          g1=(bd-0.05)/0.022; arc+=oo*over*ss(0,0.02,bd)*Math.exp(-g1*g1); trench+=oo*(1-over)*0.26*tr;
        }
        if(cd>0){ g1=bd/0.06; ridge+=(1-xs)*(1-yk)*cd*0.17*Math.exp(-g1*g1);                         // ocean plates part: mid-ocean ridge
          g1=bd/0.03; add-=xs*yk*cd*0.2*Math.exp(-g1*g1); }                                         // continent splits: rift
      }
      var sea0=1-ss(-0.03,0.03,T); add+=sea0*(ridge-trench); arc*=sea0;                              // trenches, ridges and arcs belong to the sea floor only
      var a=ss(-0.03,0.03,T), e, dv=0;
      if(T>-0.06){
        var prov=fbm(qx*1.55+40,qy*1.55+50,qz*1.55+60,5);                                           // broad provinces: basins where low, uplands where high
        T-=0.26*ss(0.1,0.3,-prov)*ss(-0.05,0.02,T); if(FULL) T=0.5; a=ss(-0.03,0.03,T);                             // basins flood into gulfs and inland seas
        e=profile(T,0.05*(0.45+1.3*ss(-0.25,0.25,n1)))+add+a*(0.1*ss(0.02,0.24,prov)+0.006*n3)+(1-a)*0.045*n2;
        if(a>0.01){
          var bl=1-Math.abs(fbm(qx*1.7+140,qy*1.7+150,qz*1.7+160,3))*3.4;                           // old worn ranges: wide low belts, broken into stretches
          if(bl>0.5) U+=a*ss(0.5,0.92,bl)*0.13*ss(0.02,0.2,fbm(px*1.7+90,py*1.7+95,pz*1.7+99,2));
          U+=a*0.05*ss(0.12,0.3,prov);                                                                // uplands are hill country, not smooth tables
          if(U>0.02) dv=(ridged(px*17+11,py*17+17,pz*17+23,3)-0.42)*ss(0.02,0.16,U);                                              // fine ridges and valleys, applied after the height remap
        }
      } else e=profile(T,0.05)+add+0.045*n2;
      if(U>0.002) e+=M*U*(0.22+1.3*ridged(qx*11+3,qy*11+7,qz*11+5,4));
      if(arc>0.002) e+=arc*(0.34+0.55*ss(-0.12,0.3,fbm(px*11+3,py*11+5,pz*11+7,3)));
      out[base+x]=e>1?1:e<-1?-1:e; det[base+x]=dv;
    }
  }
  /* Land heights are remapped so their spread matches Earth's: mostly low plains, a little high ground, very few great peaks.
     Pairs are [share of land below, height as a fraction of 10 km]. */
  var EARTH=[[0,0],[0.1,0.006],[0.25,0.017],[0.5,0.042],[0.7,0.08],[0.8,0.115],[0.9,0.19],[0.95,0.29],[0.98,0.43],[0.99,0.49],[0.999,0.62],[1,0.88]], done=false;
  var EARTHSEA=[[0,0],[0.075,0.02],[0.119,0.1],[0.163,0.2],[0.248,0.3],[0.458,0.4],[0.778,0.5],[0.988,0.6],[0.997,0.75],[1,1]];
  function remapSea(out){   // reshape the sea floor to Earth's spread of depths: wide shallow shelves, most of the floor 3 to 6 km down, rare deep trenches
    if(NONE) return; var samp=[], x,y; for(y=0;y<H;y++){ var cl=Math.cos((0.5-(y+0.5)/H)*Math.PI), st=Math.max(2,Math.round(2/Math.max(cl,0.02))), off=y*W; for(x=(y*7)%st;x<W;x+=st){ var v=out[off+x]; if(v<0) samp.push(-v); } }
    if(samp.length<50) return; var srt=Float32Array.from(samp).sort(), n=srt.length, vmax=srt[n-1], L=4096, lut=new Float32Array(L+1), i2;
    for(i2=0;i2<=L;i2++){ var val=i2/L*vmax, lo=0, hi=n; while(lo<hi){ var mid=(lo+hi)>>1; if(srt[mid]<val) lo=mid+1; else hi=mid; }
      var q=lo/n, e2=EARTHSEA.length-1; for(var j2=1;j2<EARTHSEA.length;j2++) if(q<=EARTHSEA[j2][0]){ e2=j2; break; }
      var A=EARTHSEA[e2-1], B=EARTHSEA[e2]; lut[i2]=A[1]+(B[1]-A[1])*(q-A[0])/(B[0]-A[0]); }
    for(i2=0;i2<N;i2++){ var w=-out[i2]; if(w>0){ var f=Math.min(1,w/vmax)*L, fi=Math.floor(f); if(fi>=L) fi=L-1; var d=lut[fi]+(lut[fi+1]-lut[fi])*(f-fi); out[i2]=-(d>1?1:d<0.0004?0.0004:d); } }
  }
  function remap(out,det){
    if(NONE){ for(var a0=0;a0<N;a0++) if(out[a0]>-0.02) out[a0]=-0.02; return; }   // no land asked for: island arcs stay under water
    if(FULL){ for(var a1=0;a1<N;a1++) if(out[a1]<0.002) out[a1]=0.002; }                // all land asked for: no seas or rift lakes
    var samp=[], x,y; for(y=0;y<H;y++){ var cl=Math.cos((0.5-(y+0.5)/H)*Math.PI), st=Math.max(2,Math.round(2/Math.max(cl,0.02))), off=y*W; for(x=(y*7)%st;x<W;x+=st){ var v=out[off+x]; if(v>0) samp.push(v); } }
    if(samp.length<50) return; var srt=Float32Array.from(samp).sort(), n=srt.length, vmax=srt[n-1], L=4096, lut=new Float32Array(L+1), sc=0.55+0.9*o.mount, i2;
    for(i2=0;i2<=L;i2++){ var val=i2/L*vmax, lo=0, hi=n; while(lo<hi){ var mid=(lo+hi)>>1; if(srt[mid]<val) lo=mid+1; else hi=mid; }
      var q=lo/n, e2=EARTH.length-1; for(var j2=1;j2<EARTH.length;j2++) if(q<=EARTH[j2][0]){ e2=j2; break; }
      var A=EARTH[e2-1], B=EARTH[e2]; lut[i2]=Math.min(0.97,(A[1]+(B[1]-A[1])*(q-A[0])/(B[0]-A[0]))*sc); }
    for(i2=0;i2<N;i2++){ var w=out[i2]; if(w>0){ var f=Math.min(1,w/vmax)*L, fi=Math.floor(f); if(fi>=L) fi=L-1; var m=0.9*(lut[fi]+(lut[fi+1]-lut[fi])*(f-fi))+0.14*(w<0.25?w:0.25), dd=det[i2];
        m=m*(1+0.6*dd); out[i2]=m>0.99?0.99:m<0.0004?0.0004:m; } }   // high ground is rugged, plains nearly smooth   // keep some of each continent's own rise inland, so small continents are not featureless
  }
  return {
    rows:function(y0,y1){ var n=(y1-y0)*W, o2=new Float32Array(n), d2=new Float32Array(n); for(var y=y0;y<y1;y++) doRow(y,o2,d2,(y-y0)*W); return {h:o2,d:d2}; },
    finish:function(out,det){ remap(out,det); remapSea(out); return out; }
  };
}
if(typeof module!=="undefined") module.exports=makeWorld;
