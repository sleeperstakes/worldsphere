/* ---------- Views and legend ---------- */
var VIEWN={elev:0,biome:1,temp:2,rain:3,hab:4,jan:5,jul:5,cur:5,sat:6,outline:7};
function cssCol(c){ return "rgb("+Math.round(c[0]*255)+","+Math.round(c[1]*255)+","+Math.round(c[2]*255)+")"; }
function ss01(a,b,x){ x=(x-a)/(b-a); x=x<0?0:x>1?1:x; return x*x*(3-2*x); }
/* these two mirror the map's own rules, so the figures in the legend match what is drawn */
function biomeId(T,amp,P){ var Tw=T+amp, Tc=T-amp; if(Tw<10) return P<4?6:(Tw<1?0:(P<40?6:1)); var pt=Math.max(60,20*Math.max(T,-7)+140);
  if(P<0.5*pt) return T>17?7:6; if(P<pt*(T>19?1:1.4)) return T>19?8:5; if(T>=20) return P>1800?10:(P>1200?9:8); if(Tc<-3&&T<3) return 2; return P>1800?4:3; }
function habScore(T,amp,P,e,sl,rv,co){
  var t=ss01(-2,10,T)*(1-ss01(27,34,T))*ss01(8,16,T+amp)*(1-ss01(36,48,T+amp))*(0.4+0.6*ss01(-55,-25,T-amp)), w=Math.max(ss01(150,700,P)*(1-0.5*ss01(2500,4500,P)),rv*0.85), g=(1-ss01(0.003,0.015,sl))*(1-ss01(0.2,0.4,e));
  return t*w*(0.35+0.65*g)*(0.8+0.2*co)*(1-0.55*ss01(20,25,T)*ss01(1500,2300,P)); }   // hot, very wet land is marked down: poor soils, disease, dense forest
function legend(){ legendCore(); var nt=$("viewNote"); nt.textContent=(S.view==="hab"&&clim)?Math.round(clim.good*100)+"% of land grades good or excellent":""; nt.hidden=!nt.textContent; if(typeof syncFind==="function") syncFind(); }
function legendCore(){
  var v=S.view, ramp=$("ramp"), L=$("rampL").children, bio=$("bioLegend"), note=$("viewNote"), i;
  var list=(v==="biome"||v==="hab"), text=VIEWN[v]>=5;
  ramp.hidden=list||text; $("rampL").hidden=ramp.hidden; bio.hidden=!list; bio.innerHTML=""; note.hidden=!(text||list); note.textContent="";
  if(v==="elev"){ var parts=[], n=SC.length+LC.length; i=0; SC.slice().reverse().concat(LC).forEach(function(c){ parts.push(cssCol(c)+" "+(i/n*100).toFixed(2)+"% "+((i+1)/n*100).toFixed(2)+"%"); i++; });
    ramp.style.background="linear-gradient(90deg,"+parts.join(",")+")"; L[0].textContent="Deep sea"; L[1].textContent="Sea level"; L[2].textContent="Peaks"; }
  else if(v==="temp"||v==="rain"){ var st=v==="temp"?TEMP:RAIN, lo=st[0][0], hi=st[st.length-1][0];
    ramp.style.background="linear-gradient(90deg,"+st.map(function(s){ return cssCol(s[1])+" "+((s[0]-lo)/(hi-lo)*100).toFixed(1)+"%"; }).join(",")+")";
    L[0].textContent=v==="temp"?"-40 °C":"0 mm a year"; L[1].textContent=v==="temp"?"Average over the year":"Rain and snow"; L[2].textContent=v==="temp"?"35 °C":"4,000 mm"; }
  else if(v==="biome"){
    BIO.forEach(function(b,k){ var el=document.createElement("button"), sw=document.createElement("i"), pc=document.createElement("b"); el.type="button"; sw.style.background=cssCol(b[1]);
      el.setAttribute("aria-pressed",S.hi===k?"true":"false"); el.appendChild(sw); el.appendChild(document.createTextNode(b[0]));
      pc.textContent=clim?(clim.shares[k]*100<0.5&&clim.shares[k]>0?"<1":Math.round(clim.shares[k]*100))+"%":""; el.appendChild(pc);
      el.addEventListener("click",function(){ S.hi=S.hi===k?-1:k; legend(); render(true); }); bio.appendChild(el); });
    note.textContent=S.hi>=0?"Showing only "+BIO[S.hi][0].toLowerCase()+". Click it again to show every biome.":"Click a biome to pick it out on the map. Percentages are shares of all land, painted biomes included."; }
  else if(v==="hab"){
    HAB.forEach(function(b){ var el=document.createElement("span"), sw=document.createElement("i"); sw.style.background=cssCol(b[1]); el.appendChild(sw); el.appendChild(document.createTextNode(b[0])); bio.appendChild(el); });
    note.textContent="How well land could support large settled populations: a mild climate with a warm growing season, enough rain or a river to irrigate from, flat low ground, and some benefit from being near the sea. Hot, very wet land is marked down."+(clim?" About "+Math.round(clim.good*100)+"% of land grades good or excellent.":"")+(hasRivers?"":" Run Erode first if you want river valleys counted."); }
  else if(v==="sat"&&!S.band) note.textContent="Realistic colours: biomes blend into each other, with bare rock and snow on high ground. Change the colours under Satellite colours."+(clim?"":" Until the climate is simulated, the biomes are a rough guess from latitude and height."); else if(v==="sat") note.textContent = clim ? "Biome colours stepped by height: each band up is a shade lighter, and high ground turns to the browns and white of the elevation map." : "Biome colours stepped by height. Until the climate is simulated, the biomes are a rough guess from latitude and height.";
  else note.textContent = v==="cur" ? "Arrows show surface currents. Orange currents carry warm water toward the poles; blue currents carry cold water toward the equator." : "Arrows show the prevailing surface wind for that month.";
}
function setView(v){
  if(v!=="elev"&&v!=="sat"&&!clim){
    if(generating){ say("Wait for the current job to finish, then pick the view again."); v="elev"; }
    else { S.view=v; $("view").value=v; $("viewG").value=v; simulate(); return; }   // the climate is not kept between visits, so work it out now and then show the view
  }
  S.view=v; $("view").value=v; $("viewG").value=v; if(VIEWN[v]===5){ drawOverlay(v); if(gView) gView.setOverlay(ovCan); }
  legend(); render(true);
}
$("viewG").innerHTML=$("view").innerHTML;
$("view").addEventListener("change",function(){ setView(this.value); });
$("viewG").addEventListener("change",function(){ setView(this.value); });
$("riv").addEventListener("change",function(){ S.riv=this.checked; render(true); });

/* ---------- Erosion: rivers carve valleys back from the coast ---------- */
var hasRivers=false, rivData=null;
var eroBase=null, eroRev=-1;   // the land as it was before the last whole-world erosion, for Redo erosion
function syncEro(){ var el=$("eRedo"); if(el) el.disabled=generating||!eroBase||eroRev!==hRev; }
function erode(opts){
  if(generating) return; opts=opts&&opts.mask||opts&&opts.redo?opts:{};
  if(opts.redo&&(!eroBase||eroRev!==hRev)) return;
  var h0, mask=opts.mask||null, riv0=rivData;
  if(opts.redo){ pushUndo({full:h,sea:S.sea,riv:rivData}); h0=eroBase.h; h=new Float32Array(h0); }   // back to the land before the last erosion, then erode afresh
  else { h0=new Float32Array(h); pushUndo({full:h0,sea:S.sea,riv:rivData}); }
  var iters=S.ero.it, sea=S.sea, st0=new Uint8Array(N), st=new Uint8Array(N), heap=new Int32Array(N+1), stack=new Int32Array(N), rec=new Int32Array(N), A=new Float32Array(N), coast=[], jit=new Float32Array(4096), i,x,y, sp=0, t0=performance.now();
  for(i=0;i<4096;i++) jit[i]=0.7+0.6*Math.random();
  for(i=0;i<N;i++) if(h[i]<sea) st0[i]=2;
  for(y=0;y<TH;y++) for(x=0;x<TW;x++){ i=y*TW+x; if(st0[i]!==2) continue;
    if(st0[y*TW+(x+1)%TW]!==2||st0[y*TW+(x+TW-1)%TW]!==2||(y>0&&st0[i-TW]!==2)||(y<TH-1&&st0[i+TW]!==2)) coast.push(i); }
  generating=true; busyUi("eProg",0); say("Eroding. Rivers are cutting valleys.");
  function pass(){
    var hs=0, c, k, eps=2e-5; st.set(st0); sp=0;
    function push(v){ var p=++hs, key=h[v]; while(p>1){ var q=p>>1, w=heap[q]; if(h[w]<=key) break; heap[p]=w; p=q; } heap[p]=v; }
    function pop(){ var top=heap[1], v=heap[hs--], key=h[v], p=1; while(true){ var q=p*2; if(q>hs) break; if(q<hs&&h[heap[q+1]]<h[heap[q]]) q++; if(h[heap[q]]>=key) break; heap[p]=heap[q]; p=q; } heap[p]=v; return top; }
    for(k=0;k<coast.length;k++) push(coast[k]);
    while(hs>0){
      c=pop(); var isLand=st0[c]!==2; if(isLand){ st[c]=2; stack[sp++]=c; }
      var cy=(c/TW)|0, cx=c-cy*TW, cc=cosLat[cy]<0.12?0.12:cosLat[cy], dD=Math.sqrt(1+cc*cc), hc=h[c], best=c, bs=-1;
      for(var dy=-1;dy<=1;dy++){ var yy=cy+dy; if(yy<0||yy>=TH) continue;
        for(var dx=-1;dx<=1;dx++){ if(!dx&&!dy) continue; var xx=cx+dx; if(xx<0) xx+=TW; else if(xx>=TW) xx-=TW;
          var m=yy*TW+xx, s=st[m];
          if(s===2){ if(isLand){ var sl=(hc-h[m])/(dy===0?cc:dx===0?1:dD)*jit[(m*31+c*7)&4095]; if(sl>bs){ bs=sl; best=m; } } }
          else if(s===0){ var lift=hc+eps*jit[(m*13+5)&4095]; if(h[m]<lift) h[m]=lift; st[m]=1; push(m); } } }   // uneven fill, so rivers wander across flat ground
      rec[c]=best;
    }
    var P=clim?clim.P:null;
    for(k=0;k<sp;k++){ c=stack[k]; var ry=(c/TW)|0, w=cosLat[ry]; if(P){ var pr=P[(ry>>2)*CW+((c-ry*TW)>>2)]/780; w*=pr<0.05?0.05:pr>4?4:pr; } A[c]=w; }
    for(k=sp-1;k>=0;k--){ c=stack[k]; var r=rec[c]; if(r!==c&&st0[r]!==2) A[r]+=A[c]; }
    for(k=0;k<sp;k++){ c=stack[k]; r=rec[c]; if(r===c) continue; var y1=(c/TW)|0, y2=(r/TW)|0, same=(r-y2*TW)===(c-y1*TW), c1=cosLat[y1]<0.12?0.12:cosLat[y1];
      var dist=y1===y2?c1:same?1:Math.sqrt(1+c1*c1), hr=h[r]<sea?sea:h[r], f=0.07*Math.pow(A[c],0.5)/dist; h[c]=(h[c]+f*hr)/(1+f); }
  }
  var it=0;
  (function loop(){
    pass(); it++; busyUi("eProg",it/iters);
    if(it<iters){ setTimeout(loop,0); return; }
    var src=new Float32Array(h), riv=new Uint8Array(N), k, la=Math.log(50), lb=Math.log(5000);   // soften single-cell steps, then record the rivers
    for(k=0;k<sp;k++){ var c=stack[k], y=(c/TW)|0, x=c-y*TW; if(y<1||y>TH-2) continue;
      h[c]=0.88*src[c]+0.03*(src[y*TW+(x+1)%TW]+src[y*TW+(x+TW-1)%TW]+src[c-TW]+src[c+TW]); if(h[c]<sea) h[c]=sea+1e-5;
      if(A[c]>50){ var v=(Math.log(A[c])-la)/(lb-la); riv[c]=Math.round(255*(0.3+0.7*(v>1?1:v))); } }
    if(mask){ for(k=0;k<N;k++){ var mk=mask[k]/255; h[k]=h0[k]+(h[k]-h0[k])*mk; riv[k]=mk>0.02?Math.round(riv[k]*Math.min(1,mk*2)):(riv0?riv0[k]:0); } }   // keep the change only where the brush went
    if(gView) gView.setRivers(riv); rivData=riv; hasRivers=true; $("riv").disabled=false; $("riv").checked=true; S.riv=true; idbPut("riv",riv.buffer.slice(0));
    generating=false; busyUi("eProg"); pushHeight(); changed(); if(mask) eroBase=null; else { eroBase={h:h0}; eroRev=hRev; } syncEro(); legend(); render(true);
    say((mask?"Brushed area eroded in ":"Erosion finished in ")+((performance.now()-t0)/1000).toFixed(1)+" s");
  })();
}
function busyUi(id,p){ var el=$(id); el.hidden=p===undefined; if(p!==undefined) el.firstElementChild.style.width=Math.round(p*100)+"%"; $("eGo").disabled=generating; $("cGo").disabled=generating; syncEro(); }
$("eGo").addEventListener("click",function(){ erode(); });
$("eRedo").addEventListener("click",function(){ erode({redo:true}); });
$("eIt").addEventListener("input",function(){ S.ero.it=+this.value; syncSim(); saveSettings(); });

/* ---------- Climate: temperature, winds, currents, rainfall. Worked out on a 512 by 256 grid. ---------- */
var CW=512, CH=256, CN=CW*CH, clim=null, ovCan=null, RAINK=125, RECYC=0.6, THERM=0.012, DRY=0.9, BASE=0.006, DLO=0.2, QEXP=0.065, MIX=0.5, CONV=0.06, BGW=0.45;   // fixed scale from raw moisture to mm a year, so wetter and drier worlds really differ
function blurField(src,r){   // soft blur; r cells north-south, wider east-west toward the poles so it is even on the globe
  var tmp=new Float32Array(CN), out=new Float32Array(src), pass,x,y,k;
  for(pass=0;pass<2;pass++){
    for(y=0;y<CH;y++){ var cl=Math.max(0.05,Math.cos((0.5-(y+0.5)/CH)*Math.PI)), rx=Math.max(1,Math.round(r/cl)), row=y*CW, s=0, n=2*rx+1;
      if(n>=CW){ for(x=0;x<CW;x++) s+=out[row+x]; s/=CW; for(x=0;x<CW;x++) tmp[row+x]=s; continue; }
      for(k=-rx;k<=rx;k++) s+=out[row+((k+CW)%CW)];
      for(x=0;x<CW;x++){ tmp[row+x]=s/n; s+=out[row+((x+rx+1)%CW)]-out[row+((x-rx+CW)%CW)]; } }
    for(x=0;x<CW;x++) for(y=0;y<CH;y++){ var s2=0,c=0; for(k=-r;k<=r;k++){ var yy=y+k; if(yy>=0&&yy<CH){ s2+=tmp[yy*CW+x]; c++; } } out[y*CW+x]=s2/c; }
  }
  return out;
}
/* Sunlight through the year at each latitude for a given tilt: the yearly average, and how much it swings with the seasons. */
function sunTable(tilt){
  var av=new Float32Array(91), sd=new Float32Array(91), e=tilt*RAD, la, k;
  for(la=0;la<=90;la++){ var ph=Math.min(89.9,la)*RAD, s=0, s2=0;
    for(k=0;k<72;k++){ var de=Math.asin(Math.sin(e)*Math.sin((k+0.5)/72*2*Math.PI)), c=-Math.tan(ph)*Math.tan(de), h0=c>=1?0:c<=-1?Math.PI:Math.acos(c);
      var q=(h0*Math.sin(ph)*Math.sin(de)+Math.cos(ph)*Math.cos(de)*Math.sin(h0))/Math.PI; s+=q; s2+=q*q; }
    av[la]=s/72; sd[la]=Math.sqrt(Math.max(0,s2/72-(s/72)*(s/72))); }
  return {av:av,sd:sd};
}
function simulate(){
  if(generating) return;
  var t0=performance.now(), tf=S.clim.tilt/23.5, warm=S.clim.warm, x,y,i,j,k;
  var land=new Float32Array(CN), el=new Float32Array(CN), latD=new Float32Array(CH), cosC=new Float32Array(CH);
  for(y=0;y<CH;y++){ latD[y]=(0.5-(y+0.5)/CH)*180; cosC[y]=Math.max(0.2,Math.cos(latD[y]*RAD));
    for(x=0;x<CW;x++){ var s=0,e=0; for(j=0;j<4;j++) for(i=0;i<4;i++){ var v=h[(y*4+j)*TW+x*4+i]-S.sea; if(v>=0){ s++; e+=v; } } land[y*CW+x]=s/16; el[y*CW+x]=e/16*10; } }
  var cont=blurField(land,10), deep=blurField(land,30), fric=blurField(land,6), seaA=0, allA=0;
  for(y=0;y<CH;y++) for(x=0;x<CW;x++){ i=y*CW+x; deep[i]=deep[i]*deep[i]*deep[i]; allA+=cosC[y]; seaA+=(1-land[i])*cosC[y]; }   // deep: 1 only thousands of km from any sea
  var hb=ss01(30,70,S.clim.tilt), seaShare=seaA/allA, wet=Math.min(1.25,Math.pow(seaShare/0.7,0.8));   // less sea means less water in the air everywhere; none at all means no rain
  /* prevailing winds: three belts in each hemisphere, shifted toward the summer side with the tilt */
  function belt(lat,itcz){ var p=lat-itcz; return p>=0?p*90/(90-itcz):p*90/(90+itcz); }
  function zonal(lat,itcz,o){ var pn=belt(lat,itcz), ap=Math.abs(pn), sn=Math.sin(ap*RAD*6)*(ap>60?0.6:1); o[0]=-sn; o[1]=-(pn<0?-1:1)*0.45*sn; return pn; }
  /* ocean currents: gyres driven by the wind belts and steered by the coasts */
  var psi=new Float32Array(CN), rhs=new Float32Array(CH), wa=[0,0], wb=[0,0];
  for(y=0;y<CH;y++){ zonal(latD[y]+1,0,wa); zonal(latD[y]-1,0,wb); rhs[y]=-(wa[0]-wb[0])*0.5*(180/CH); }
  for(k=0;k<220;k++) for(y=1;y<CH-1;y++){ if(Math.abs(latD[y])>84) continue; var ic=1/(cosC[y]*cosC[y]), row=y*CW, den=1/(2*ic+2);
    for(x=0;x<CW;x++){ i=row+x; if(land[i]>=0.5){ psi[i]=0; continue; }
      psi[i]+=1.7*(((psi[row+(x+1)%CW]+psi[row+(x+CW-1)%CW])*ic+psi[i-CW]+psi[i+CW]-rhs[y])*den-psi[i]); } }
  var cu=new Float32Array(CN), cv=new Float32Array(CN), ca=new Float32Array(CN), mx=1e-9;
  for(y=1;y<CH-1;y++) for(x=0;x<CW;x++){ i=y*CW+x; if(land[i]>=0.5) continue; cu[i]=-(psi[i-CW]-psi[i+CW])*0.5; cv[i]=(psi[y*CW+(x+1)%CW]-psi[y*CW+(x+CW-1)%CW])*0.5/cosC[y]; var sp=Math.hypot(cu[i],cv[i]); if(sp>mx) mx=sp; }
  for(i=0;i<CN;i++){ cu[i]=Math.max(-1,Math.min(1,cu[i]/(0.45*mx))); cv[i]=Math.max(-1,Math.min(1,cv[i]/(0.45*mx))); ca[i]=Math.max(-1,Math.min(1,cv[i]*(latD[(i/CW)|0]>=0?1:-1)*1.6)); }
  var heat=blurField(ca,3);
  /* temperature at sea level, and how far summer and winter swing from it */
  var T=new Float32Array(CN), amp=new Float32Array(CN);
  /* For any tilt, find the Earth latitude with the same yearly sunlight (sets the average temperature) and the same seasonal swing in sunlight
     (sets how far summer and winter differ). Above about 54 degrees of tilt the poles get more sun over the year than the equator. */
  var sunE=sunTable(23.5), sunP=sunTable(S.clim.tilt), latHeat=new Float32Array(91), hotX=new Float32Array(91), latSwing=new Float32Array(91);
  for(k=0;k<=90;k++){ var a1=sunP.av[k], s1=sunP.sd[k], j1;
    if(a1>=sunE.av[0]){ latHeat[k]=0; hotX[k]=(a1-sunE.av[0])*280; } else { for(j1=1;j1<90&&sunE.av[j1]>a1;j1++){} latHeat[k]=Math.min(90,j1-1+(sunE.av[j1-1]-a1)/Math.max(1e-6,sunE.av[j1-1]-sunE.av[j1])); }
    if(s1>=sunE.sd[90]) latSwing[k]=Math.min(165,90*s1/sunE.sd[90]); else { for(j1=1;j1<90&&sunE.sd[j1]<s1;j1++){} latSwing[k]=Math.max(0,j1-1+(s1-sunE.sd[j1-1])/Math.max(1e-6,sunE.sd[j1]-sunE.sd[j1-1])); } }
  function heatMap(mar){   // mar: how much of the air at each place has come off the sea (null on the first pass)
    for(y=0;y<CH;y++){ var al=Math.abs(latD[y]), li=Math.min(90,Math.round(al)), ah=latHeat[li], bb=(ah-60)/14, base=28-50*Math.pow(Math.sin(ah*RAD),2.9)+4.5*Math.exp(-bb*bb)+hotX[li]+warm, ls=latSwing[li], sw=ls<=65?Math.pow(ls/65,1.4):1+1.5*Math.max(0,(ls-90)/90), tb=Math.min(2,tf), plat=2.5*(1-ss01(55,70,al)), east=ss01(25,38,al);
      for(x=0;x<CW;x++){ i=y*CW+x; var oc=land[i]<0.5?1-0.5*cont[i]:(mar?0.15*(1-cont[i])+0.85*mar[i]:1-cont[i])*(1-0.7*(side[i]>0?side[i]:0)*east), ce=1-oc;
        T[i]=base+(land[i]<0.5?8:4*oc)*heat[i]+5.5*ss01(35,60,al)*oc+plat*elB[i]; amp[i]=0.8*tb+sw*(4+19*Math.pow(ce,1.3)+8*deep[i]); } }
  }
  var elB=blurField(el,6);   // broad high plateaus are heated ground, warmer than a lone peak of the same height
  /* which side of a continent a place is on: +1 on east coasts and the sea just off them, -1 on west coasts */
  var side=new Float32Array(CN), broad=blurField(land,20);
  var mon=new Float32Array(CN);   // monsoon exposure: tropical land with open sea on its equator side
  for(y=0;y<CH;y++){ var s8=Math.min(CW>>3,Math.round(8/(360/CW)/cosC[y])), ye=Math.max(0,Math.min(CH-1,y+(latD[y]>=0?1:-1)*Math.round(9/(180/CH)))), a0=Math.abs(latD[y]), fm=ss01(5,11,a0)*(1-ss01(13,27,a0));
    for(x=0;x<CW;x++){ var r0=y*CW, wl=Math.max(cont[r0+(x+CW-s8)%CW],cont[r0+(x+CW-2*s8)%CW],cont[r0+(x+CW-3*s8)%CW]), elx=(cont[r0+(x+s8)%CW]+cont[r0+(x+2*s8)%CW]+cont[r0+(x+3*s8)%CW])/3;
      side[r0+x]=wl-elx; mon[r0+x]=fm*(1-broad[ye*CW+x]); } }
  heatMap(null);

  /* one season: winds, then moisture carried from the sea and rained out */
  function season(sgn){
    var itcz=Math.min(32,9.4*tf)*sgn, u=new Float32Array(CN), v=new Float32Array(CN), an=new Float32Array(CN), w=[0,0], PR=new Float32Array(CN), rate=new Float32Array(CN);
    for(i=0;i<CN;i++) an[i]=sgn*(latD[(i/CW)|0]>=0?1:-1)*amp[i];
    an=blurField(an,5);
    /* air pressure: low along the rain belt near the equator, high near 30 degrees, low near 60, high at the poles.
       Land that is hotter than the sea in this season lowers it; land that is colder raises it. */
    for(y=0;y<CH;y++) for(x=0;x<CW;x++){ i=y*CW+x; var zp=-Math.cos(Math.abs(zonal(latD[y],itcz,w))*RAD*6)*(1-0.8*hb); PR[i]=zp-0.04*an[i]; rate[i]=zp-(THERM+0.02*hb)*an[i]; }
    PR=blurField(PR,2);
    for(y=0;y<CH;y++){ var th=62*RAD*Math.tanh(latD[y]/10), cs=Math.cos(th), sn=Math.sin(th), yn=Math.max(0,y-1), ys=Math.min(CH-1,y+1);
      for(x=0;x<CW;x++){ i=y*CW+x;
        var gx=-(PR[y*CW+(x+1)%CW]-PR[y*CW+(x+CW-1)%CW])*0.5/cosC[y], gy=-(PR[yn*CW+x]-PR[ys*CW+x])*0.5;   // air moves from high pressure to low, and the planet's spin turns it
        var ux=(gx*cs+gy*sn)*13.6, vy=(-gx*sn+gy*cs)*13.6, spd=Math.hypot(ux,vy), slow=(1.35-0.6*fric[i]-0.9*Math.min(0.4,1-seaShare))/(1+0.35*el[i]); if(spd>1.5){ ux*=1.5/spd; vy*=1.5/spd; }
        u[i]=ux*slow; v[i]=vy*slow;
        var pr=rate[i]; rate[i]=(BASE+CONV*ss01(-0.15,-1,pr))*(1-DRY*ss01(DLO,1,pr)); } }                   // rising air under low pressure rains; sinking air under high pressure stays dry
    var q=new Float32Array(CN), q2=new Float32Array(CN), P=new Float32Array(CN), STEPS=110, mq=new Float32Array(CN), mq2=new Float32Array(CN), mt;
    var QS=new Float32Array(CN), RT=new Float32Array(CN), LP=new Float32Array(CN);
    for(y=0;y<CH;y++){ var hm0=(latD[y]>=0?1:-1)*sgn, yn0=Math.max(0,y-1), ys0=Math.min(CH-1,y+1);
      for(x=0;x<CW;x++){ i=y*CW+x; QS[i]=Math.exp(QEXP*(T[i]+hm0*amp[i]-6.5*el[i]));                 // warm air holds more water
        var up0=u[i]*(el[y*CW+(x+1)%CW]-el[y*CW+(x+CW-1)%CW])*0.5/cosC[y]+v[i]*(el[yn0*CW+x]-el[ys0*CW+x])*0.5;   // wind climbing a slope
        var r0=rate[i]+(up0>0?0.3*up0:0); RT[i]=r0>0.6?0.6:r0; } }
    for(k=0;k<STEPS;k++){
      for(y=0;y<CH;y++){ var hm=(latD[y]>=0?1:-1)*sgn, yn2=Math.max(0,y-1), ys2=Math.min(CH-1,y+1);
        for(x=0;x<CW;x++){ i=y*CW+x;
          var sx=x-u[i]*1.5/cosC[y], sy=y+v[i]*1.5; if(sy<0) sy=0; else if(sy>CH-1) sy=CH-1;
          var x0=Math.floor(sx), fx=sx-x0, y0=Math.floor(sy), fy=sy-y0, xa=((x0%CW)+CW)%CW, xb=(xa+1)%CW, yb=Math.min(CH-1,y0+1);
          var m=(q[y0*CW+xa]*(1-fx)+q[y0*CW+xb]*fx)*(1-fy)+(q[yb*CW+xa]*(1-fx)+q[yb*CW+xb]*fx)*fy;
          var mm=(mq[y0*CW+xa]*(1-fx)+mq[y0*CW+xb]*fx)*(1-fy)+(mq[yb*CW+xa]*(1-fx)+mq[yb*CW+xb]*fx)*fy; mq2[i]=land[i]<0.5?mm+0.3*(1-mm):mm*0.985/(1+0.04*el[i]);
          var qs=QS[i];
          if(land[i]<0.5){ if(qs>m) m+=0.1*(qs-m); } else m+=RECYC*LP[i];                            // the sea feeds the air; land can only give back rain that has fallen on it
          var r=RT[i];
          var p=m*r; m-=p; if(m>qs){ var ex=(m-qs)*0.6; p+=ex; m-=ex; }
          q2[i]=m; LP[i]=p; if(k>=STEPS-50) P[i]+=p; } }
      mt=mq; mq=mq2; mq2=mt;
      // weather systems stir the air: each cell shares moisture with cells a few steps away, which carries some rain deep inland
      for(y=0;y<CH;y++){ var ya=Math.max(0,y-3)*CW, yb=Math.min(CH-1,y+3)*CW, off=Math.max(1,Math.min(40,Math.round(3/cosC[y]))), ro=y*CW;
        for(x=0;x<CW;x++) q[ro+x]=q2[ro+x]*(1-MIX)+MIX*0.25*(q2[ro+(x+off)%CW]+q2[ro+(x+CW-off)%CW]+q2[ya+x]+q2[yb+x]); }
    }
    return {u:u,v:v,P:P,mar:mq};
  }
  generating=true; busyUi("cProg",0.1); say("Simulating the climate.");
  setTimeout(function(){
    var jan=season(-1); busyUi("cProg",0.55);
    setTimeout(function(){
      var jul=season(1), P=new Float32Array(CN), sum=0, wsum=0;
      for(i=0;i<CN;i++){ P[i]=jan.P[i]+jul.P[i]; var lw=land[i]*cosC[(i/CW)|0]; sum+=P[i]*lw; wsum+=lw; }
      var sc=RAINK; for(i=0;i<CN;i++) P[i]=Math.min(6000,P[i]*sc);
      /* storm tracks keep the open sea wetter than the steady winds alone would, and rainforest basins recycle their own rain */
      /* the steady winds above cannot carry the passing storms that water real continental interiors, so part of the rain comes from a
         background that follows the planet's rain belts and thins with distance from the sea */
      for(y=0;y<CH;y++){ var al=Math.abs(latD[y]), b1=al/11, b2=(al-50)/15, b3=(al-34)/20, b4=(al-70)/12, b5=al/12, b6=(al-48)/16, belt=2600*Math.exp(-b1*b1)+980*Math.exp(-b2*b2)+60, sea=480*Math.exp(-b3*b3)+150*Math.exp(-b4*b4), inl=0.38+0.45*Math.exp(-b5*b5)+0.14*Math.exp(-b6*b6), eastW=ss01(10,20,al)*(1-ss01(42,55,al)), westD=ss01(8,14,al)*(1-ss01(26,34,al)), b7=al/9, eq=Math.exp(-b7*b7)*(1-hb); belt=belt*(1-hb)+520*hb; eastW*=1-hb; westD*=1-hb;
        for(x=0;x<CW;x++){ i=y*CW+x; var oc=1-cont[i]; var fl=inl*(1-0.8*deep[i]*(1-eq))+0.5*eq, sd=side[i], hi=1/(1+0.12*el[i]*el[i]); P[i]=(((1-BGW)*P[i]+wet*(BGW*belt*(fl+(1-fl)*oc)+(650*eastW*(sd>0?sd:0)+600*(1-hb)*mon[i])*(1-0.6*deep[i])))*hi+wet*sea*oc*oc*oc)*(1-0.7*westD*(1-mon[i])*(sd<0?-sd:0)); } }
      P=blurField(P,1);
      var mar=new Float32Array(CN); for(i=0;i<CN;i++) mar[i]=0.5*(jan.mar[i]+jul.mar[i]); mar=blurField(mar,2); heatMap(mar);
      for(y=0;y<CH;y++){ var al2=Math.abs(latD[y]), hot=4*ss01(8,18,al2)*(1-ss01(36,46,al2)); for(x=0;x<CW;x++){ i=y*CW+x; if(land[i]>=0.5) T[i]+=hot*(1-ss01(150,700,P[i])); } }
      for(i=0;i<CN;i++) if(land[i]>=0.5&&T[i]-6.5*el[i]<-12&&P[i]<6) P[i]=6;   // even a world with no sea keeps a trace of frost at its coldest places, enough for small ice caps
      var data=new Float32Array(CN*4); for(i=0;i<CN;i++){ data[i*4]=T[i]; data[i*4+1]=amp[i]; data[i*4+2]=P[i]; data[i*4+3]=cont[i]; }
      clim={T:T,amp:amp,P0:P,P:new Float32Array(CN),data:data,land:land,el:el,jan:jan,jul:jul,cur:{u:cu,v:cv,a:heat},shares:new Float32Array(BIO.length),good:0,cont:cont};
      applyRain(); calcShares();   // painted rainfall is added on top of the simulated amount
      if(gView){ var wd=new Float32Array(CN*4); for(i=0;i<CN;i++){ wd[i*4]=0.5*(jan.u[i]+jul.u[i]); wd[i*4+1]=0.5*(jan.v[i]+jul.v[i]); } gView.setWind(wd); }
      generating=false; busyUi("cProg"); $("climNote").textContent=""; S.simd=true; saveSettings();
      setView(S.view);
      say("Climate simulated in "+((performance.now()-t0)/1000).toFixed(1)+" s");
    },0);
  },30);
}
$("cGo").addEventListener("click",simulate);
$("cTilt").addEventListener("input",function(){ S.clim.tilt=+this.value; syncSim(); saveSettings(); });
$("cWarm").addEventListener("input",function(){ S.clim.warm=+this.value; syncSim(); saveSettings(); });
function syncSim(){ $("eIt").value=S.ero.it; $("eItV").textContent=S.ero.it; $("cTilt").value=S.clim.tilt; $("cTiltV").textContent=S.clim.tilt+"°"; $("cWarm").value=S.clim.warm; $("cWarmV").textContent=(S.clim.warm>0?"+":"")+S.clim.warm+" °C"; }

/* arrows for winds and currents, drawn once onto a flat sheet that is wrapped over the globe */
function drawOverlay(kind){
  if(!ovCan){ ovCan=document.createElement("canvas"); ovCan.width=TW; ovCan.height=TH; }
  var ctx=ovCan.getContext("2d"), F=kind==="cur"?clim.cur:clim[kind], cur=kind==="cur", sc=TW/CW, px,py,k;
  ctx.clearRect(0,0,TW,TH); ctx.lineCap="round"; ctx.lineJoin="round";
  function at(x,y){ var cx=Math.floor(x/sc)%CW; if(cx<0) cx+=CW; return Math.max(0,Math.min(CH-1,Math.floor(y/sc)))*CW+cx; }
  for(py=36;py<TH-36;py+=32){ var cl=Math.cos((0.5-py/TH)*Math.PI); if(cl<0.22) continue; var stepx=32/cl;
    for(px=((py/32)&1)*stepx/2;px<TW;px+=stepx){
      var i=at(px,py), sp=Math.hypot(F.u[i],F.v[i]); if(sp<0.12||(cur&&clim.land[i]>=0.5)) continue;
      var n=Math.round(4+7*Math.min(1,sp)), pts=[[px,py]], x=px, y=py;
      for(k=0;k<n;k++){ var j=at(x,y), u=F.u[j], v=F.v[j], s2=Math.hypot(u,v); if(s2<0.05||(cur&&clim.land[j]>=0.5)) break;
        x+=u/s2*3.2/Math.max(0.22,Math.cos((0.5-y/TH)*Math.PI)); y-=v/s2*3.2; if(x<2||x>TW-2||y<8||y>TH-8) break; pts.push([x,y]); }
      if(pts.length<3) continue;
      var col=!cur?"#f4f6fb":F.a[i]>0.12?"#ff9b63":F.a[i]<-0.12?"#7fd4ff":"#e6ecf6", a=pts[pts.length-2], b=pts[pts.length-1], dx=b[0]-a[0], dy=b[1]-a[1], dl=Math.hypot(dx,dy)||1; dx/=dl; dy/=dl;
      for(var pass=0;pass<2;pass++){ ctx.strokeStyle=ctx.fillStyle=pass?col:"rgba(8,12,26,0.6)"; ctx.lineWidth=pass?2.2:5;
        ctx.beginPath(); ctx.moveTo(pts[0][0],pts[0][1]); for(k=1;k<pts.length;k++) ctx.lineTo(pts[k][0],pts[k][1]); ctx.stroke();
        var hl=pass?7:8.5, hw=pass?4:5.5; ctx.beginPath(); ctx.moveTo(b[0]+dx*hl,b[1]+dy*hl); ctx.lineTo(b[0]-dy*hw,b[1]+dx*hw); ctx.lineTo(b[0]+dy*hw,b[1]-dx*hw); ctx.closePath(); ctx.fill(); }
    } }
}
