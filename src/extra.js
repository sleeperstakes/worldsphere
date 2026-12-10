/* ---------- Painted layers: biomes and rainfall drawn by hand, sitting on top of the simulation ---------- */
var bioOv=new Uint8Array(N), dP=new Float32Array(CN), bioDirty=false, rainDirty=false, lastLayerFlush=0, layerTimer=0;
function fixBio(){ for(var i=0;i<N;i++) if(bioOv[i]>BIO.length) bioOv[i]=BIO.length; }   // worlds saved when there were three wastelands
var MW=1024, MH=512, mistP=new Uint8Array(MW*MH*2).fill(128), mistDirty=false, mSin=new Float32Array(MW), mCos=new Float32Array(MW);
(function(){ for(var i=0;i<MW;i++){ var a=((i+0.5)/MW-0.5)*2*Math.PI; mSin[i]=Math.sin(a); mCos[i]=Math.cos(a); } })();
function setMistBytes(b){ if(!b) return; if(b.length===MW*MH*2) mistP.set(b); else if(b.length===MW*MH) for(var i=0;i<b.length;i++) mistP[i*2]=b[i]; }   // older saves hold the mist only
var unkP=new Uint8Array(MW*MH), unkAny=false, unkDirty=false;   // painted "unknown": 255 where the world is to be kept hidden on a published page
var ltgP=new Uint8Array(MW*MH), ltgAny=false, ltgDirty=false;   // painted lightning: how readily flashes happen at each spot
function ltgPainted(){ for(var i=0;i<ltgP.length;i++) if(ltgP[i]>20){ ltgAny=true; return true; } ltgAny=false; return false; }
function syncWx(){ if(!/^#[0-9a-f]{6}$/i.test(S.mistCol||"")) S.mistCol="#ffffff"; if(!/^#[0-9a-f]{6}$/i.test(S.ltgCol||"")) S.ltgCol="#d9ebff"; $("mCol").value=S.mistCol; $("lCol").value=S.ltgCol; }
var unkB=new Uint8Array(MW*MH), unkT=new Uint16Array(MW*MH);   // a softened copy of the painted shape: this is what the globe draws from, so the edge can be smooth and then roughened
function pushUnk(){ if(!gView) return; var R=6, D=2*R+1, x,y,k,s,row;
  for(y=0;y<MH;y++){ row=y*MW; s=0; for(k=-R;k<=R;k++) s+=unkP[row+((k+MW)%MW)]; for(x=0;x<MW;x++){ unkT[row+x]=s; s+=unkP[row+((x+R+1)%MW)]-unkP[row+((x-R+MW)%MW)]; } }
  for(x=0;x<MW;x++){ s=0; for(k=-R;k<=R;k++) s+=unkT[Math.min(MH-1,Math.max(0,k))*MW+x]; for(y=0;y<MH;y++){ unkB[y*MW+x]=s/(D*D)+0.5|0; s+=unkT[Math.min(MH-1,y+R+1)*MW+x]-unkT[Math.max(0,y-R)*MW+x]; } }
  gView.setUnk(unkB); }
function unkPainted(){ for(var i=0;i<unkP.length;i++) if(unkP[i]>20){ unkAny=true; return true; } unkAny=false; return false; }
function unkAt(lat,lon){ if(!unkAny) return false; var ux=Math.min(MW-1,Math.max(0,Math.floor((lon/360+0.5)*MW))), uy=Math.min(MH-1,Math.max(0,Math.floor((0.5-lat/180)*MH))); return unkP[uy*MW+ux]>127; }
var mistAny=false;
function mistPainted(){ for(var i=0;i<mistP.length;i++) if(mistP[i]!==128){ mistAny=true; return true; } mistAny=false; return false; }
var cSin=new Float32Array(CW), cCos=new Float32Array(CW);
(function(){ for(var i=0;i<CW;i++){ var a=((i+0.5)/CW-0.5)*2*Math.PI; cSin[i]=Math.sin(a); cCos[i]=Math.cos(a); } })();
function forBrush(c,GW,GH,sinT,cosT,cb){   // calls cb for every cell under the brush on a grid of any size; cb(-1,..,y) marks the start of a row
  var size=S.brush.size, r=size*RAD, cr=Math.cos(r), sr=Math.sin(r), invC=1/(1-cr);
  var lat=Math.asin(Math.max(-1,Math.min(1,c[1])))/RAD, lon=Math.atan2(c[0],c[2])/RAD;
  var y0=Math.max(0,Math.floor((0.5-(lat+size)/180)*GH)), y1=Math.min(GH-1,Math.ceil((0.5-(lat-size)/180)*GH)), xc=Math.floor((lon/360+0.5)*GW);
  for(var y=y0;y<=y1;y++){ var la=(0.5-(y+0.5)/GH)*Math.PI, cl=Math.cos(la), sl=Math.sin(la), full=cl<=sr*1.05, half=full?GW:Math.ceil(Math.asin(Math.min(1,sr/cl))/(2*Math.PI)*GW)+1;
    if(half*2+1>=GW) full=true; var from=full?0:xc-half, to=full?GW-1:xc+half; cb(-1,0,0,y);
    for(var k=from;k<=to;k++){ var x=((k%GW)+GW)%GW, dot=cl*sinT[x]*c[0]+sl*c[1]+cl*cosT[x]*c[2]; if(dot<cr) continue; var f=1-(1-dot)*invC; if(f>0) cb(y*GW+x,f*f,x,y); } }
}
function stampLayer(c,pressure){
  if(S.pmode==="biome"){ var val=S.pbio;
    forBrush(c,TW,TH,sinLon,cosLon,function(i,f,x,y){ if(i<0){ if(stroke&&!stroke.rows.has(y)) stroke.rows.set(y,bioOv.slice(y*TW,y*TW+TW)); return; } bioOv[i]=val; }); bioDirty=true; }
  else if(S.pmode==="lightning"){ var ladd=S.pltg!=="remove";
    forBrush(c,MW,MH,mSin,mCos,function(i,f,x,y){ if(i<0){ if(stroke&&!stroke.rows.has(y)) stroke.rows.set(y,ltgP.slice(y*MW,y*MW+MW)); return; }
      var a=Math.min(255,Math.round(f*520)), v=ltgP[i]; ltgP[i]=ladd?(a>v?a:v):(255-a<v?255-a:v); }); ltgDirty=true; ltgAny=true; }
  else if(S.pmode==="unknown"){ var hide=S.punk!=="show";
    forBrush(c,MW,MH,mSin,mCos,function(i,f,x,y){ if(i<0){ if(stroke&&!stroke.rows.has(y)) stroke.rows.set(y,unkP.slice(y*MW,y*MW+MW)); return; }
      unkP[i]=hide?255:0; /* no soft edge: a spot is either unknown or it is not */ }); unkDirty=true; unkAny=true; }
  else if(S.pmode==="mist"){ var ma=S.brush.str/100*36*pressure, mw=Math.min(1,S.brush.str/100*1.5), mt=S.pmist;
    forBrush(c,MW,MH,mSin,mCos,function(i,f,x,y){ if(i<0){ if(stroke&&!stroke.rows.has(y)) stroke.rows.set(y,mistP.slice(y*MW*2,y*MW*2+MW*2)); return; }
      var k=i*2, v=mistP[k], s=mistP[k+1];
      if(mt==="add") v+=ma*f; else if(mt==="remove") v-=ma*f; else if(mt==="storm") s+=ma*f; else if(mt==="calm") s-=ma*f; else { v+=(128-v)*mw*f; s+=(128-s)*mw*f; }
      mistP[k]=v>255?255:v<0?0:Math.round(v); mistP[k+1]=s>255?255:s<0?0:Math.round(s); }); mistDirty=true; mistAny=true; }
  else { var amt=S.brush.str/100*350*pressure, wipe=Math.min(1,S.brush.str/100*1.5), tool=S.prain;
    forBrush(c,CW,CH,cSin,cCos,function(i,f,x,y){ if(i<0){ if(stroke&&!stroke.rows.has(y)) stroke.rows.set(y,dP.slice(y*CW,y*CW+CW)); return; }
      var v=dP[i]; if(tool==="wet") v+=amt*f; else if(tool==="dry") v-=amt*f; else v*=(1-wipe*f); dP[i]=v>8000?8000:v<-8000?-8000:v; }); rainDirty=true; }
  flushLayers(false);
}
function applyRain(){ if(!clim) return; var P0=clim.P0, P=clim.P, d=clim.data; for(var i=0;i<CN;i++){ var v=P0[i]+dP[i]; v=v<0?0:v>8000?8000:v; P[i]=v; d[i*4+2]=v; } if(gView) gView.setClimate(d); }
function flushLayers(now){   // send painted changes to the map; while a stroke is in progress, at most about ten times a second
  var t=performance.now(); if(!now&&t-lastLayerFlush<90){ clearTimeout(layerTimer); layerTimer=setTimeout(function(){ flushLayers(true); render(true); },100); return; }
  lastLayerFlush=t; if(bioDirty){ if(gView) gView.setBio(bioOv); bioDirty=false; } if(rainDirty){ applyRain(); rainDirty=false; } if(mistDirty){ if(gView) gView.setMist(mistP); mistDirty=false; } if(ltgDirty){ if(gView) gView.setLtg(ltgP); ltgDirty=false; } if(unkDirty){ pushUnk(); unkDirty=false; }
}
function bioAt(i,T,amp,P){ var o=bioOv[i]; return o?o-1:biomeId(T,amp,P); }
function calcShares(){   // shares of land, measured on the same pixels and with the same rules the map is drawn with, weighted by true area on the sphere
  if(!clim) return; var sh=clim.shares, lt=0, good=0, x,y,i; sh.fill(0);
  for(y=1;y<TH-1;y+=2){ var wq=cosLat[y], row=y*TW, crow=(y>>2)*CW; for(x=0;x<TW;x+=2){ i=row+x; var e=h[i]-S.sea; if(e<0){ if(S.dry){ sh[11]+=wq; lt+=wq; } continue; } var ci=crow+(x>>2), Te=clim.T[ci]-65*e, am=clim.amp[ci], P=clim.P[ci]; lt+=wq;
    var bid=bioAt(i,Te,am,P); sh[bid]+=wq; if(bid>=NATURAL) continue;
    var slp=Math.hypot(h[row+(x+1)%TW]-h[row+(x+TW-1)%TW],h[i-TW]-h[i+TW])/2, rv=rivData?rivData[i]/255:0;
    if(habScore(Te,am,P,e,slp,rv,1-clim.cont[ci])>=0.55) good+=wq; } }
  for(i=0;i<sh.length;i++) sh[i]/=lt||1; clim.good=good/(lt||1);
}
var layerSave=0;
function saveLayersSoon(){ clearTimeout(layerSave); layerSave=setTimeout(function(){ idbPut("bio",bioOv.buffer.slice(0)); idbPut("dp",dP.buffer.slice(0)); idbPut("mistp",mistP.buffer.slice(0)); idbPut("unk",unkP.buffer.slice(0)); idbPut("ltgp",ltgP.buffer.slice(0)); },5000); }
var layerStash=null;   // what clearLayers wiped, kept for Undo
function clearLayers(all){   // all: a new world is coming, so the unknown areas go too
  layerStash=(anySet(bioOv)||anySet(dP)||mistPainted()||ltgAny||(all&&unkAny))?{bio:new Uint8Array(bioOv),dp:new Float32Array(dP),mist:new Uint8Array(mistP),ltg:new Uint8Array(ltgP),unk:all?new Uint8Array(unkP):null}:null; mistAny=false;
  ltgP.fill(0); ltgAny=false; if(gView) gView.setLtg(ltgP);
  if(all){ unkP.fill(0); unkAny=false; pushUnk(); } bioOv.fill(0); dP.fill(0); mistP.fill(128); if(gView) gView.setMist(mistP); if(gView) gView.setBio(bioOv); applyRain(); calcShares(); saveLayersSoon(); }
function undoLayer(u){
  if(u.kind==="lightning"){ u.rows.forEach(function(r,y){ ltgP.set(r,y*MW); }); ltgPainted(); if(gView) gView.setLtg(ltgP); saveLayersSoon(); render(true); return; }
  if(u.kind==="unknown"){ u.rows.forEach(function(r,y){ unkP.set(r,y*MW); }); unkPainted(); pushUnk(); saveLayersSoon(); render(true); return; }
  if(u.kind==="mist"){ u.rows.forEach(function(r,y){ mistP.set(r,y*MW*2); }); if(gView) gView.setMist(mistP); saveLayersSoon(); render(true); return; }
  if(u.kind==="biome"){ u.rows.forEach(function(r,y){ bioOv.set(r,y*TW); }); if(gView) gView.setBio(bioOv); }
  else { u.rows.forEach(function(r,y){ dP.set(r,y*CW); }); applyRain(); }
  calcShares(); legend(); saveLayersSoon(); render(true);
}
function seaName(t){ return S.dry?BIO[11][0]:(t<-7.75?"Sea ice":"Sea"); }
function guessClimate(latDeg,e){ var ay=Math.abs(Math.sin(latDeg*RAD)), g0=(Math.abs(latDeg)-24)/9; return [28-48*Math.pow(ay,2.2)-65*Math.max(e,0),0.8+Math.min(1,Math.abs(latDeg)/65)*15,950-650*Math.exp(-g0*g0)]; }

/* paint toolbar: what to paint */
(function(){ var s=$("pBio"), o=document.createElement("option"); o.value="0"; o.textContent="Back to simulated"; s.appendChild(o);
  BIO.forEach(function(b,k){ o=document.createElement("option"); o.value=String(k+1); o.textContent=b[0]; s.appendChild(o); }); })();
function syncPaint(){
  $("toolbar").dataset.mode=S.pmode; $("pMode").value=S.pmode; $("pBio").value=String(S.pbio);
  ["rWet","rDry","rReset"].forEach(function(id){ var el=$(id); el.setAttribute("aria-pressed",el.dataset.rtool===S.prain?"true":"false"); });
  ["mAdd","mRemove","mStorm","mCalm","mReset"].forEach(function(id){ var el=$(id); el.setAttribute("aria-pressed",el.dataset.mtool===S.pmist?"true":"false"); });
  ["uHide","uShow"].forEach(function(id){ var el=$(id); el.setAttribute("aria-pressed",el.dataset.utool===(S.punk||"hide")?"true":"false"); });
  ["lAdd","lRemove"].forEach(function(id){ var el=$(id); el.setAttribute("aria-pressed",el.dataset.ltool===(S.pltg||"add")?"true":"false"); });
  $("layerNote").textContent="";
}
["uHide","uShow"].forEach(function(id){ $(id).addEventListener("click",function(){ S.punk=this.dataset.utool; syncPaint(); }); });
["lAdd","lRemove"].forEach(function(id){ $(id).addEventListener("click",function(){ S.pltg=this.dataset.ltool; syncPaint(); }); });
syncWx();
$("mCol").addEventListener("input",function(){ S.mistCol=this.value; saveSettings(); render(true); });
$("lCol").addEventListener("input",function(){ S.ltgCol=this.value; saveSettings(); render(true); });
$("mPaintB").addEventListener("click",function(){ pickTool("mist"); });
$("lPaintB").addEventListener("click",function(){ pickTool("lightning"); });
var unkPrev=false;
function unkFog(){ return unkAny&&(VIEWER||unkPrev)&&(S.unkStyle===3||S.unkStyle===1); }   // unknown areas are being shown under the world's mist, which has to be kept drawn
function drawUnkText(){ if(!gView) return; var cv=document.createElement("canvas"), c2=cv.getContext("2d"), t=String(S.unkText||"").trim(), fs=50; cv.width=512; cv.height=192;   // the label, drawn once and handed to the globe to repeat across unknown areas
  if(t){ c2.fillStyle="#fff"; c2.textAlign="center"; c2.textBaseline="middle"; try{ c2.letterSpacing="6px"; }catch(e){}
    do{ c2.font="600 "+fs+"px 'IBM Plex Sans',system-ui,sans-serif"; fs-=3; }while(fs>12&&c2.measureText(t).width>460); c2.fillText(t,256,96); }
  gView.setUnkText(cv); }
function syncUnk(){ if(S.unkStyle==null) S.unkStyle=3; if(typeof S.unkText!=="string") S.unkText="UNKNOWN"; if(!(S.unkSize>0)) S.unkSize=1; if(S.unkOp==null) S.unkOp=85;
  $("uStyle").value=String(S.unkStyle); $("uText").value=S.unkText; $("uSize").value=S.unkSize; $("uSizeV").textContent=(+S.unkSize).toFixed(1)+"\u00d7"; $("uOp").value=S.unkOp; $("uOpV").textContent=S.unkOp+"%"; drawUnkText(); }
$("uSize").addEventListener("input",function(){ S.unkSize=+this.value; syncUnk(); saveSettings(); render(true); });
$("uOp").addEventListener("input",function(){ S.unkOp=+this.value; syncUnk(); saveSettings(); render(true); });
syncUnk(); if(document.fonts&&document.fonts.ready) document.fonts.ready.then(function(){ drawUnkText(); render(true); });
$("uStyle").addEventListener("change",function(){ S.unkStyle=+this.value; syncUnk(); saveSettings(); render(true); });
$("uText").addEventListener("input",function(){ S.unkText=this.value; drawUnkText(); saveSettings(); render(true); });
$("uPrev").addEventListener("change",function(){ unkPrev=this.checked; render(true); });
$("uPaint").addEventListener("click",function(){ pickTool("unknown"); });
$("uClear").addEventListener("click",function(){ if(!unkPainted()) return; pushUndo({layers:{bio:new Uint8Array(bioOv),dp:new Float32Array(dP),mist:new Uint8Array(mistP),unk:new Uint8Array(unkP)}}); unkP.fill(0); unkAny=false; pushUnk(); saveLayersSoon(); render(true); say("Everything revealed"); });
$("pMode").addEventListener("change",function(){ S.pmode=this.value; syncPaint();
  if(S.pmode==="mist"||S.pmode==="lightning"){ if(S.view!=="elev"&&S.view!=="sat"&&S.view!=="biome") setView("sat"); }
  else if(S.pmode!=="terrain"&&S.pmode!=="unknown"&&S.pmode!=="lightning"){ if(!clim) say("Simulate the climate first. Painted biomes and rainfall sit on top of it."); else setView(S.pmode==="biome"?"biome":"rain"); } });
["mAdd","mRemove","mStorm","mCalm","mReset"].forEach(function(id){ $(id).addEventListener("click",function(){ S.pmist=this.dataset.mtool; syncPaint(); }); });
$("pBio").addEventListener("change",function(){ S.pbio=+this.value; syncPaint(); });
["rWet","rDry","rReset"].forEach(function(id){ $(id).addEventListener("click",function(){ S.prain=this.dataset.rtool; syncPaint(); }); });
$("clearPaint").addEventListener("click",function(){ clearLayers(); if(layerStash){ pushUndo({layers:layerStash}); layerStash=null; } legend(); render(true); say("Painted biomes, rainfall and mist removed"); });

/* ---------- Pins ---------- */
var pinSel=-1, pinMode="", gPinEls=[], fPinEls=[];
function proj(lat,lon,g){
  var f=lat*RAD,l=lon*RAD,f0=view.lat*RAD,l0=view.lon*RAD, x=Math.cos(f)*Math.sin(l), y=Math.sin(f), z=Math.cos(f)*Math.cos(l);
  var x1=x*Math.cos(l0)-z*Math.sin(l0), z1=x*Math.sin(l0)+z*Math.cos(l0), y2=y*Math.cos(f0)-z1*Math.sin(f0), z2=y*Math.sin(f0)+z1*Math.cos(f0);
  var cr=Math.cos(g.roll||0), sr=Math.sin(g.roll||0);
  return {x:g.cx+(x1*cr+y2*sr)*g.R, y:g.cy-(-x1*sr+y2*cr)*g.R, vis:z2>0.04};
}
function fmtLL(p){ return Math.abs(p.lat).toFixed(1)+"°"+(p.lat>=0?"N":"S")+", "+Math.abs(p.lon).toFixed(1)+"°"+(p.lon>=0?"E":"W"); }
function buildPins(){
  var gp=$("gPins"), fp=$("fPins"), ul=$("pinList"); gp.innerHTML=""; fp.innerHTML=""; ul.innerHTML=""; gPinEls=[]; fPinEls=[];
  S.pins.forEach(function(p,i){
    [gp,fp].forEach(function(layer,k){ var b=document.createElement("button"); b.type="button"; b.className="pin"+(i===pinSel?" sel":""); b.setAttribute("aria-label",p.name); if(p.color) b.style.setProperty("--pc",p.color); b.style.setProperty("--ps",p.size||1);
      var d=document.createElement("span"); d.className="dot"; b.appendChild(d); var t=document.createElement("span"); t.className="lbl"; t.textContent=p.name; b.appendChild(t);
      b.addEventListener("click",function(ev){ ev.stopPropagation(); if(mvOn()&&k===0) return; if(!pinMode) selectPin(i,k===1); }); if(k===0&&!VIEWER) b.addEventListener("pointerdown",function(ev){ if(!mvOn()) return; mvPin=i; gCan.dispatchEvent(new PointerEvent("pointerdown",ev)); ev.preventDefault(); }); layer.appendChild(b); (k?fPinEls:gPinEls).push(b); });
    var li=document.createElement("li"), lb=document.createElement("button"); lb.type="button"; lb.className=i===pinSel?"sel":""; lb.textContent=p.name; lb.addEventListener("click",function(){ selectPin(i,true); }); li.appendChild(lb); ul.appendChild(li);
  });
  if(!S.pins.length){ var e=document.createElement("li"); e.className="small"; e.textContent=VIEWER?"This world has no locations marked.":"No pins yet. Press Add pin, then click the globe or the flat map."; ul.appendChild(e); }
}
/* Zoom levels for pins. Pulled back, only the bigger pins show; closing in brings the smaller ones out. Where two would sit on top of each other, the bigger one is shown and the other waits until there is room. The selected pin, and any marked to always show, are never dropped. */
function placePins(){
  if(!gPinEls.length) return; var g=geom(), fw=fWrap.clientWidth, fh=fWrap.clientHeight, need=1/Math.pow(Math.max(0.2,view.zoom),0.9), shown=[], order=[];
  S.pins.forEach(function(p,i){ var q=proj(p.lat,p.lon,g), ge=gPinEls[i], fe=fPinEls[i]; if(!ge) return; ge.style.display="none";
    fe.style.transform="translate("+((p.lon/360+.5)*fw).toFixed(1)+"px,"+((.5-p.lat/180)*fh).toFixed(1)+"px)";
    if(q.vis) order.push({i:i,q:q,sz:p.size||1,keep:i===pinSel||!!p.always}); });
  order.sort(function(a,b){ return (b.keep-a.keep)||(b.sz-a.sz)||(a.i-b.i); });
  order.forEach(function(o){ if(!o.keep){ if(o.sz<need-0.001) return; for(var k=0;k<shown.length;k++){ var s=shown[k], dx=s.q.x-o.q.x, dy=s.q.y-o.q.y, gap=14+6*(s.sz+o.sz); if(dx*dx+dy*dy<gap*gap) return; } }
    shown.push(o); var ge=gPinEls[o.i]; ge.style.display=""; ge.style.transform="translate("+o.q.x.toFixed(1)+"px,"+o.q.y.toFixed(1)+"px)"; });
}
function showPin(){
  var p=S.pins[pinSel]; $("pinBox").hidden=!p; if(!p) return;
  $("pnName").value=p.name; $("pnNote").value=p.note||""; $("pnFile").value=p.file||""; $("pnPos").textContent=fmtLL(p);
  $("pnCol").value=p.color||"#e9b949"; $("pnSize").value=p.size||1; $("pnSizeV").textContent=(+(p.size||1)).toFixed(1)+"×"; $("pnInfo").checked=p.info!==false; $("pnAlways").checked=!!p.always;
  $("pnNote").readOnly=VIEWER||!!p.synced; $("pnNote").title=p.synced?"Filled from the Obsidian note. Edit the note to change it.":"";
  var a=$("pnLink"); a.href=obsUrl(p.file||p.name); $("pnUrl").textContent=a.href;
}
function selectPin(i,centre){ pinSel=i; var p=S.pins[i]; if(p&&centre){ view.lon=p.lon; view.lat=Math.max(-89,Math.min(89,p.lat)); } buildPins(); showPin(); render(); if(p) showInfo({lat:p.lat,lon:p.lon},i); }
function setPinMode(m){ pinMode=m; if(m&&lbMode) setLbMode(""); setTimeout(syncTools,0); $("pinAdd").setAttribute("aria-pressed",m==="add"?"true":"false"); $("pnMove").setAttribute("aria-pressed",m==="move"?"true":"false");
  if(m&&dragPaint){ dragPaint=false; applyDrag(); }
  if(m) say(m==="add"?"Click the globe or the flat map to place the new pin.":"Click the globe or the flat map to move this pin."); }
function pinAt(ll){
  if(lbMode){ labelAt(ll); return; }
  if(pinMode==="add"){ setSnap(""); showTab("Editing"); S.pins.push({name:"New location",note:"",file:"",lat:ll.lat,lon:ll.lon}); setPinMode(""); saveSettings(); selectPin(S.pins.length-1,false); $("pnName").focus(); $("pnName").select(); say("Pin placed"); }
  else if(pinMode==="move"&&S.pins[pinSel]){ setSnap(""); S.pins[pinSel].lat=ll.lat; S.pins[pinSel].lon=ll.lon; setPinMode(""); saveSettings(); showPin(); render(); say("Pin moved"); }
}
$("pinAdd").addEventListener("click",function(){ setPinMode(pinMode==="add"?"":"add"); });
$("pnMove").addEventListener("click",function(){ setPinMode(pinMode==="move"?"":"move"); });
$("pnDel").addEventListener("click",function(){ if(!S.pins[pinSel]) return; hideInfo(); S.pins.splice(pinSel,1); pinSel=-1; setPinMode(""); saveSettings(); buildPins(); showPin(); render(); });
["pnName","pnNote","pnFile"].forEach(function(id){ $(id).addEventListener("input",function(){ var p=S.pins[pinSel]; if(!p) return; p.name=$("pnName").value; if(!p.synced) p.note=$("pnNote").value; p.file=$("pnFile").value; saveSettings(); buildPins(); showPin(); render(); if(infoPin===pinSel) showInfo(infoLL,pinSel); if(id==="pnFile") syncSoon(); }); });
$("pnCol").addEventListener("input",function(){ var p=S.pins[pinSel]; if(!p) return; p.color=this.value; saveSettings(); buildPins(); render(); });
$("pnSize").addEventListener("input",function(){ var p=S.pins[pinSel]; if(!p) return; p.size=+this.value; $("pnSizeV").textContent=p.size.toFixed(1)+"×"; saveSettings(); buildPins(); render(); });
$("pnAlways").addEventListener("change",function(){ var p=S.pins[pinSel]; if(!p) return; p.always=this.checked; saveSettings(); render(); });
$("pnInfo").addEventListener("change",function(){ var p=S.pins[pinSel]; if(!p) return; p.info=this.checked; saveSettings(); if(infoPin===pinSel) showInfo(infoLL,pinSel); });
$("vault").addEventListener("input",function(){ S.vault=this.value; saveSettings(); showPin(); });

/* ---------- Labels: words written on the surface of the world, not tied to any pin ----------
   Each is an ordinary piece of text, squeezed and turned every frame so that it lies flat on the globe where it was put: it shrinks towards the edge and vanishes round the back. */
var lbSel=-1, lbMode="", lbEls=[], lbHit=-1;
var LBFONTS=[["Marcellus","'Marcellus',Georgia,serif"],["Sans","'IBM Plex Sans',system-ui,sans-serif"],["Serif","Georgia,'Times New Roman',serif"],["Typewriter","'Courier New',Courier,monospace"],["Script","'Segoe Script','Brush Script MT','Snell Roundhand',cursive"],["Heavy","Impact,'Arial Black',sans-serif"]];
(function(){ var sel=$("lbFont"); LBFONTS.forEach(function(f,i){ var o=document.createElement("option"); o.value=String(i); o.textContent=f[0]; sel.appendChild(o); }); })();
function lbPt(L){ return L.pt||(L.size?L.size*3:12); }   // sizes are in points, like a font: 12 pt stands 4 degrees tall on the globe
var lbCv=document.createElement("canvas").getContext("2d");
function buildLabels(){ var box=$("gLabels"), ul=$("lbList"); box.innerHTML=""; ul.innerHTML=""; lbEls=[];
  S.labels.forEach(function(L,i){ var el=document.createElement("div"), fam=(LBFONTS[L.font|0]||LBFONTS[0])[1], ga=L.glowA==null?60:L.glowA, gc=L.glow||"#000000", rec={el:el,sp:[],w:[],tot:0}; el.className="wlabel";
    el.style.fontFamily=fam; el.style.color=L.color||"#ffffff"; el.style.textShadow=ga>0?("0 0 "+(1+ga/50).toFixed(1)+"px "+gc+",0 0 "+(ga/10).toFixed(1)+"px "+gc):"none";
    lbCv.font="20px "+fam; Array.from(L.text||"").forEach(function(ch){ var w=lbCv.measureText(ch).width+2.8, sp=null;   // each letter is its own piece, so the word can bend with the globe
      if(ch.trim()){ sp=document.createElement("span"); sp.textContent=ch; if(!VIEWER) sp.addEventListener("pointerdown",function(ev){ lbHit=i; gCan.dispatchEvent(new PointerEvent("pointerdown",ev)); ev.preventDefault(); }); el.appendChild(sp); }
      rec.sp.push(sp); rec.w.push(w); rec.tot+=w; });
    box.appendChild(el); lbEls.push(rec);
    var li=document.createElement("li"), b=document.createElement("button"); b.type="button"; b.className=i===lbSel?"sel":""; b.textContent=L.text||"(empty)"; b.addEventListener("click",function(){ selectLabel(i,true); }); li.appendChild(b); ul.appendChild(li); });
  if(!S.labels.length){ var e=document.createElement("li"); e.className="small"; e.textContent="No labels yet. Press Add label, then click the globe."; ul.appendChild(e); } }
gCan.addEventListener("pointerup",function(){ var i=lbHit; lbHit=-1; if(i<0||moved>=5||dragPaint||pinMode||lbMode||selMode||mvOn()||!S.labels[i]) return; hideInfo(); showTab("Editing"); selectLabel(i,false); var bx=$("lbBox"); if(bx&&!bx.hidden) bx.scrollIntoView({block:"center",behavior:"smooth"}); });
function lbLine(L,tot){   // the line a label is written along: k is how much of the globe one unit of the letters covers, at(a) gives where a letter sits and the way it reads
    var la=L.lat*RAD, lo=L.lon*RAD, c1=Math.cos(la), s1=Math.sin(la), co=Math.cos(lo), so=Math.sin(lo), th=(L.rot||0)*RAD, ct=Math.cos(th), st=Math.sin(th);
    var P=[c1*so,s1,c1*co], T=[co*ct-s1*so*st, c1*st, -so*ct-s1*co*st], k=lbPt(L)/3*RAD/20;
    var cv=Math.max(-100,Math.min(100,L.curve||0)), Y0=[T[1]*P[2]-T[2]*P[1],T[2]*P[0]-T[0]*P[2],T[0]*P[1]-T[1]*P[0]], bend=cv/100*5.6, len=Math.max(1e-4,tot*k), rho=Math.atan2(len,Math.abs(bend)), sg=cv<0?-1:1, sr2=Math.sin(rho), cr2=Math.cos(rho), C=[cr2*P[0]+sg*sr2*Y0[0],cr2*P[1]+sg*sr2*Y0[1],cr2*P[2]+sg*sr2*Y0[2]];
    function at(a){ if(!cv){ var ca=Math.cos(a), sa=Math.sin(a); return [[P[0]*ca+T[0]*sa,P[1]*ca+T[1]*sa,P[2]*ca+T[2]*sa],[-P[0]*sa+T[0]*ca,-P[1]*sa+T[1]*ca,-P[2]*sa+T[2]*ca]]; }   // where a letter sits (first) and the way it reads (second), a given distance along the line. With no curve the line is the straightest one across the globe; with a curve it is a circle drawn round a point off to one side, tighter the more curve is asked for
      var t=-sg*a/sr2, c=Math.cos(t), s=Math.sin(t), CxP=[C[1]*P[2]-C[2]*P[1],C[2]*P[0]-C[0]*P[2],C[0]*P[1]-C[1]*P[0]], d=cr2*(1-c), Q=[P[0]*c+CxP[0]*s+C[0]*d,P[1]*c+CxP[1]*s+C[1]*d,P[2]*c+CxP[2]*s+C[2]*d], f=-sg/sr2;
      return [Q,[(C[1]*Q[2]-C[2]*Q[1])*f,(C[2]*Q[0]-C[0]*Q[2])*f,(C[0]*Q[1]-C[1]*Q[0])*f]]; }
    return {k:k,at:at}; }
function placeLabels(){ if(!lbEls.length) return; var g=geom(), f0=view.lat*RAD, l0=view.lon*RAD, cf=Math.cos(f0), sf=Math.sin(f0), cl=Math.cos(l0), sl=Math.sin(l0), cr=Math.cos(g.roll||0), sr=Math.sin(g.roll||0);
  function scr(v){ var x1=v[0]*cl-v[2]*sl, z1=v[0]*sl+v[2]*cl, y2=v[1]*cf-z1*sf; return [(x1*cr+y2*sr)*g.R, -(-x1*sr+y2*cr)*g.R, v[1]*sf+z1*cf]; }   // where a direction from the planet's centre lands on screen; the third number is how squarely it faces the viewer
  $("gLabels").style.clipPath="circle("+g.R.toFixed(1)+"px at "+g.cx.toFixed(1)+"px "+g.cy.toFixed(1)+"px)";   /* nothing may hang off the edge of the globe */
  S.labels.forEach(function(L,i){ var rec=lbEls[i]; if(!rec) return;
    var ln=lbLine(L,rec.tot), k=ln.k, at=ln.at, acc=0, op=(L.op==null?85:L.op)/100;
    if(!L.always&&!(i===lbSel&&!VIEWER)){ var hpx=k*20*g.R, vp=2*Math.min(g.cx,g.cy);   // zoom levels: a label shows while its letters are between readable and overwhelming. Small ones wait until you close in; big ones fade away once they would fill the view
      op*=Math.max(0,Math.min(1,(hpx-7)/3))*Math.max(0,Math.min(1,(0.26*vp-hpx)/(0.08*vp))); }
    if(op>0.004&&!L.always&&!(i===lbSel&&!VIEWER)){ var sum=0, cnt=0, a2=0, mg=Math.max(28,k*45*g.R), W2=2*g.cx, H2=2*g.cy;   // a label that is not wholly in view fades: each letter counts for less as it nears the edge of the screen or turns over the rim of the globe
      for(var m=0;m<rec.sp.length;m++){ var w2=rec.w[m], aa=(a2+w2/2-rec.tot/2)*k; a2+=w2; if(!rec.sp[m]) continue; var q2=scr(at(aa)[0]), px=g.cx+q2[0], py=g.cy+q2[1];
        cnt++; sum+=Math.max(0,Math.min(1,(q2[2]-0.12)/0.4))*Math.max(0,Math.min(1,Math.min(px,W2-px,py,H2-py)/mg)); }
      if(cnt){ var fr=sum/cnt; op*=Math.max(0,Math.min(1,(fr-0.72)/0.26)); } }
    if(op<=0.004){ rec.el.style.display="none"; return; } rec.el.style.display="";   // P: the spot. T: the way the writing runs across the surface from it. k: how much of the globe one unit of the letters covers
    for(var n=0;n<rec.sp.length;n++){ var w=rec.w[n], sp=rec.sp[n], a=(acc+w/2-rec.tot/2)*k; acc+=w; if(!sp) continue;
      var qx=at(a), Q=qx[0], X=qx[1], Y=[X[1]*Q[2]-X[2]*Q[1],X[2]*Q[0]-X[0]*Q[2],X[0]*Q[1]-X[1]*Q[0]];   // each letter rides the curve: Q where it sits, X the way it reads, Y down its height
      var q=scr(Q); if(q[2]<0.04){ sp.style.display="none"; continue; }
      var ex=scr(X), ey=scr(Y); sp.style.display=""; sp.style.opacity=(op*Math.min(1,(q[2]-0.04)/0.25)).toFixed(3);
      sp.style.transform="matrix("+(ex[0]*k).toFixed(4)+","+(ex[1]*k).toFixed(4)+","+(ey[0]*k).toFixed(4)+","+(ey[1]*k).toFixed(4)+","+(g.cx+q[0]).toFixed(1)+","+(g.cy+q[1]).toFixed(1)+") translate(-50%,-50%)"; } }); }
function showLabel(){ var L=S.labels[lbSel]; $("lbBox").hidden=!L; if(!L) return;
  $("lbText").value=L.text; $("lbFont").value=String(L.font|0); $("lbSize").value=lbPt(L); $("lbSizeV").textContent=Math.round(lbPt(L))+" pt"; $("lbRot").value=L.rot||0; $("lbRotV").textContent=(L.rot||0)+"\u00b0"; $("lbCurve").value=L.curve||0; $("lbCurveV").textContent=String(L.curve||0);
  $("lbOp").value=L.op==null?85:L.op; $("lbOpV").textContent=(L.op==null?85:L.op)+"%"; $("lbCol").value=L.color||"#ffffff"; $("lbGlow").value=L.glow||"#000000"; $("lbGlowA").value=L.glowA==null?60:L.glowA; $("lbGlowAV").textContent=(L.glowA==null?60:L.glowA)+"%"; $("lbAlways").checked=!!L.always; }
function selectLabel(i,centre){ lbSel=i; var L=S.labels[i]; if(L&&centre){ view.lon=L.lon; view.lat=Math.max(-89,Math.min(89,L.lat)); } buildLabels(); showLabel(); render(); }
function setLbMode(m){ lbMode=m; $("lbAdd").setAttribute("aria-pressed",m==="add"?"true":"false"); $("lbMove").setAttribute("aria-pressed",m==="move"?"true":"false"); setTimeout(syncTools,0);
  if(m&&dragPaint){ dragPaint=false; applyDrag(); } if(m&&pinMode) setPinMode("");
  if(m) say(m==="add"?"Click the globe to place the label.":"Click the globe to move this label."); }
function labelAt(ll){
  if(lbMode==="add"){ setSnap(""); showTab("Editing"); S.labels.push({text:"New label",lat:ll.lat,lon:ll.lon,pt:12,font:0,rot:0,op:85,color:"#ffffff",glow:"#000000",glowA:60}); setLbMode(""); saveSettings(); selectLabel(S.labels.length-1,false); $("lbText").focus(); $("lbText").select(); say("Label placed"); }
  else if(lbMode==="move"&&S.labels[lbSel]){ setSnap(""); S.labels[lbSel].lat=ll.lat; S.labels[lbSel].lon=ll.lon; setLbMode(""); saveSettings(); render(); say("Label moved"); }
}
$("lbAdd").addEventListener("click",function(){ setLbMode(lbMode==="add"?"":"add"); });
$("lbMove").addEventListener("click",function(){ setLbMode(lbMode==="move"?"":"move"); });
$("lbDel").addEventListener("click",function(){ if(!S.labels[lbSel]) return; S.labels.splice(lbSel,1); lbSel=-1; setLbMode(""); saveSettings(); buildLabels(); showLabel(); render(); });
["lbText","lbSize","lbRot","lbCurve","lbOp","lbCol","lbFont","lbGlow","lbGlowA"].forEach(function(id){ $(id).addEventListener(id==="lbFont"?"change":"input",function(){ var L=S.labels[lbSel]; if(!L) return; L.text=$("lbText").value; L.pt=+$("lbSize").value; delete L.size; L.rot=+$("lbRot").value; L.curve=+$("lbCurve").value; L.op=+$("lbOp").value; L.color=$("lbCol").value; L.font=+$("lbFont").value; L.glow=$("lbGlow").value; L.glowA=+$("lbGlowA").value;
  saveSettings(); if(id!=="lbSize"&&id!=="lbRot"&&id!=="lbCurve"&&id!=="lbOp") buildLabels(); showLabel(); render(); }); });
$("lbAlways").addEventListener("change",function(){ var L=S.labels[lbSel]; if(!L) return; L.always=this.checked; saveSettings(); render(); });
if(document.fonts&&document.fonts.ready) document.fonts.ready.then(function(){ buildLabels(); render(); });
window.addEventListener("keydown",function(ev){ if(ev.key==="Escape"&&lbMode) setLbMode(""); });

/* ---------- Descriptions kept in step with the Obsidian notes the pins name ----------
   The vault's folder is chosen once. Where the browser lets the page keep hold of the folder, the notes are read again every time the window is returned to and a few times a minute; otherwise they are read once each time the folder is chosen. */
var vaultDir=null, vaultMap=null, syncT=0;
function noteText(md){   // the note as written, less the parts that are not for reading: its properties block, hidden comments, and its own title line (the pin already shows its name)
  md=md.replace(/^\uFEFF?---\r?\n[\s\S]*?\r?\n---\r?\n?/,"").replace(/%%[\s\S]*?%%/g,"").replace(/\r/g,"").replace(/^\s*#\s+[^\n]*\n+/,"").replace(/\n{3,}/g,"\n\n").trim();
  return md.length>6000?md.slice(0,6000).replace(/\s+\S*$/,"")+"\n\n…":md; }
/* ---------- A small Markdown reader, covering what Obsidian notes commonly use ----------
   Everything is made safe first (no tag in the note can become a real one), then headings, lists, quotes, callouts, tables, code, and the marks inside a line are turned into markup. */
function mdInline(t){
  var keep=[]; t=t.replace(/`([^`\n]+)`/g,function(m,c){ keep.push("<code>"+c+"</code>"); return "\u0001"+(keep.length-1)+"\u0001"; });
  t=t.replace(/!\[\[[^\]]*\]\]/g,"").replace(/!\[[^\]]*\]\([^)]*\)/g,"");
  t=t.replace(/\[\[([^\]|#]*)(#[^\]|]*)?(?:\|([^\]]*))?\]\]/g,function(m,n,h,al){ var txt=al||(n+(h||"")).trim(); return '<a class="wl" data-note="'+n.trim().replace(/"/g,"&quot;")+'">'+txt+'</a>'; });
  t=t.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,'<a href="$2" target="_blank" rel="noopener">$1</a>').replace(/\[([^\]]+)\]\([^)]*\)/g,"$1");
  t=t.replace(/\*\*([^*\n]+)\*\*/g,"<strong>$1</strong>").replace(/__([^_\n]+)__/g,"<strong>$1</strong>").replace(/(^|[^*\w])\*([^*\s][^*\n]*)\*(?!\w)/g,"$1<em>$2</em>").replace(/(^|[^_\w])_([^_\s][^_\n]*)_(?!\w)/g,"$1<em>$2</em>");
  t=t.replace(/~~([^~\n]+)~~/g,"<del>$1</del>").replace(/==([^=\n]+)==/g,"<mark>$1</mark>").replace(/(^|\s)#([A-Za-z][\w\/-]*)/g,'$1<span class="tag">#$2</span>');
  return t.replace(/\u0001(\d+)\u0001/g,function(m,i){ return keep[+i]; }); }
function mdHtml(src){
  var L=String(src||"").replace(/\r/g,"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").split("\n"), out=[], i=0, para=[], m;
  function flush(){ if(para.length){ out.push("<p>"+mdInline(para.join("<br>"))+"</p>"); para=[]; } }
  while(i<L.length){ var ln=L[i];
    if(/^\s*```/.test(ln)){ flush(); var code=[]; i++; while(i<L.length&&!/^\s*```/.test(L[i])) code.push(L[i++]); i++; out.push("<pre><code>"+code.join("\n")+"</code></pre>"); continue; }
    if(!ln.trim()){ flush(); i++; continue; }
    if((m=/^(#{1,6})\s+(.*)$/.exec(ln))){ flush(); out.push("<h"+m[1].length+">"+mdInline(m[2].replace(/\s+#+\s*$/,""))+"</h"+m[1].length+">"); i++; continue; }
    if(/^\s*([-*_])(\s*\1){2,}\s*$/.test(ln)){ flush(); out.push("<hr>"); i++; continue; }
    if(/^\s*&gt;/.test(ln)){ flush(); var q=[]; while(i<L.length&&/^\s*&gt;/.test(L[i])) q.push(L[i++].replace(/^\s*&gt;\s?/,"")); var c=/^\[!(\w+)\][+-]?\s*(.*)$/.exec(q[0]||"");
      if(c){ q.shift(); out.push('<blockquote class="callout"><strong>'+mdInline(c[2]||(c[1].charAt(0).toUpperCase()+c[1].slice(1)))+"</strong>"+(q.length?"<br>"+mdInline(q.join("<br>")):"")+"</blockquote>"); } else out.push("<blockquote>"+mdInline(q.join("<br>"))+"</blockquote>"); continue; }
    if(/^\s*\|.*\|\s*$/.test(ln)&&i+1<L.length&&/^\s*\|?[\s:|-]+\|[\s:|-]*$/.test(L[i+1])){ flush(); var row=function(r){ return r.trim().replace(/^\||\|$/g,"").split("|").map(function(c){ return mdInline(c.trim()); }); }, hd=row(ln), tb="<table><tr>"+hd.map(function(c){ return "<th>"+c+"</th>"; }).join("")+"</tr>"; i+=2;
      while(i<L.length&&/^\s*\|.*\|\s*$/.test(L[i])) tb+="<tr>"+row(L[i++]).map(function(c){ return "<td>"+c+"</td>"; }).join("")+"</tr>"; out.push(tb+"</table>"); continue; }
    if((m=/^(\s*)([-*+]|\d+[.)])\s+(.*)$/.exec(ln))){ flush(); var ord=/\d/.test(m[2]), items=[];
      while(i<L.length&&(m=/^(\s*)([-*+]|\d+[.)])\s+(.*)$/.exec(L[i]))){ var tk=/^\[( |x|X)\]\s+(.*)$/.exec(m[3]); items.push(tk?'<li class="task"><input type="checkbox" disabled'+(tk[1]===" "?"":" checked")+"> "+mdInline(tk[2])+"</li>":'<li style="margin-left:'+(Math.min(4,Math.floor(m[1].replace(/\t/g,"  ").length/2))*1.1)+'em">'+mdInline(m[3])+"</li>"); i++; }
      out.push((ord?"<ol>":"<ul>")+items.join("")+(ord?"</ol>":"</ul>")); continue; }
    para.push(ln); i++; }
  flush(); return out.join(""); }
/* Opening Obsidian: a web page can only ask the browser to hand the link over. Each way of asking is tried in turn; where the page is shut in a frame that forbids it, the link can still be copied. */
function obsUrl(note){ return "obsidian://open?vault="+encodeURIComponent(S.vault)+"&file="+encodeURIComponent(note); }
function openObs(url){ if(desk){ desk.openExternal(url); return; } var w=null; try{ w=window.open(url,"_blank"); }catch(e){}
  if(!w){ try{ var a=document.createElement("a"); a.href=url; a.target="_top"; document.body.appendChild(a); a.click(); a.remove(); }catch(e2){} }
  say("If Obsidian did not open, use Copy link and paste it into the address bar"); }
function copyText(t){ var done=function(){ say("Link copied"); }, old=function(){ var ta=document.createElement("textarea"); ta.value=t; ta.style.position="fixed"; ta.style.opacity="0"; document.body.appendChild(ta); ta.select(); try{ document.execCommand("copy"); done(); }catch(e){ say(t); } ta.remove(); };
  if(navigator.clipboard&&navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done,old); else old(); }
function noteKey(t){ return String(t||"").replace(/\\/g,"/").split("/").pop().replace(/\.md$/i,"").trim().toLowerCase(); }
function walkVault(dir,map,depth){ var it=dir.entries();
  function step(){ return it.next().then(function(r){ if(r.done) return; var name=r.value[0], hd=r.value[1], next;
    if(hd.kind==="directory"){ next=(name.charAt(0)==="."||depth>8)?null:walkVault(hd,map,depth+1); } else if(/\.md$/i.test(name)){ var k=noteKey(name); if(!map[k]) map[k]=hd; }
    return Promise.resolve(next).then(step); }); }
  return step(); }
function vaultSay(t){ var el=$("vaultNote"); el.hidden=!t; el.textContent=t||""; }
function syncNotes(quiet){
  if(!vaultMap) return Promise.resolve(); var want=S.pins.filter(function(p){ return vaultMap[noteKey(p.file||p.name)]; }), hit=0, changed=false;
  return Promise.all(S.pins.map(function(p){ var f=vaultMap[noteKey(p.file||p.name)]; if(!f){ if(p.synced){ p.synced=false; changed=true; } return null; }
    return Promise.resolve(f.getFile?f.getFile():f).then(function(file){ return file.text(); }).then(function(md){ var t=noteText(md); hit++; if(p.note!==t||!p.synced){ if(!changed&&!quiet) setSnap(""); p.note=t; p.synced=true; changed=true; } },function(){}); })).then(function(){
    if(changed){ saveSettings(); showPin(); if(infoPin>=0) showInfo(infoLL,infoPin); }
    if(!quiet||changed) vaultSay(hit+" of "+S.pins.length+" pin"+(S.pins.length===1?"":"s")+" matched a note"+(vaultDir?"; kept up to date while this page is open":"; press again to refresh")); });
}
function syncSoon(){ clearTimeout(syncT); syncT=setTimeout(function(){ if(vaultDir) rewalk(true); else syncNotes(true); },700); }
function rewalk(quiet){ if(!vaultDir) return Promise.resolve(); var m={}; return walkVault(vaultDir,m,0).then(function(){ vaultMap=m; return syncNotes(quiet); }).catch(function(){ vaultDir=null; vaultSay("The vault folder can no longer be read. Choose it again."); }); }
$("vaultLink").addEventListener("click",function(){
  if(window.showDirectoryPicker){ var pr; try{ pr=window.showDirectoryPicker({id:"worldsphere-vault",mode:"read"}); }catch(e){ pr=null; }
    if(pr){ pr.then(function(dir){ vaultDir=dir; if(!S.vault||S.vault==="Erda"){ S.vault=dir.name; $("vault").value=S.vault; saveSettings(); } return rewalk(false); },function(e){ if(e&&e.name==="AbortError") return; $("vaultPick").click(); }); return; } }
  $("vaultPick").click(); });
$("vaultPick").addEventListener("change",function(){ var m={}, fl=this.files||[]; for(var i=0;i<fl.length;i++){ var f=fl[i], rel=f.webkitRelativePath||f.name; if(!/\.md$/i.test(f.name)||/(^|\/)\.[^\/]+\//.test(rel)) continue; var k=noteKey(f.name); if(!m[k]) m[k]=f; }
  this.value=""; vaultDir=null; vaultMap=m; syncNotes(false); });
window.addEventListener("focus",function(){ if(vaultDir) rewalk(true); });
setInterval(function(){ if(vaultDir&&document.visibilityState==="visible") syncNotes(true); },20000);

/* ---------- Click a point: everything known about it ---------- */
var infoLL=null, infoPin=-1;
function infoRows(ll){
  var x=Math.min(TW-1,Math.max(0,Math.floor((ll.lon/360+0.5)*TW))), y=Math.min(TH-1,Math.max(0,Math.floor((0.5-ll.lat/180)*TH))), i=y*TW+x, e=h[i]-S.sea, land=e>=0, rows=[];
  rows.push(["Position",fmtLL(ll)]);
  rows.push([land?"Height":"Depth",Math.round(Math.abs(e)*METRES).toLocaleString()+" m "+(land?"above":"below")+(S.dry?" the old sea level":" sea level")]);
  var sl=Math.hypot(h[y*TW+(x+1)%TW]-h[y*TW+(x+TW-1)%TW],h[Math.max(0,y-1)*TW+x]-h[Math.min(TH-1,y+1)*TW+x])/2;
  if(land) rows.push(["Terrain",sl<0.003?"Flat":sl<0.008?"Rolling":sl<0.02?"Hilly":"Steep"]);
  var waste=bioOv[i]-1>=NATURAL;
  if(clim){
    var ci=(y>>2)*CW+(x>>2), T=clim.T[ci]-(land?65*e:0), amp=clim.amp[ci], P=clim.P[ci], d=dP[ci];
    rows.push(["Biome",land?BIO[bioAt(i,T,amp,P)][0]+(bioOv[i]?" (painted; the climate alone would give "+BIO[biomeId(T,amp,P)][0].toLowerCase()+")":""):seaName(clim.T[ci]-6*clim.cont[ci]+2.5*ss01(0.02,0.3,-e))]);
    rows.push(["Temperature",Math.round(T)+" °C on average, "+Math.round(T-amp)+" to "+Math.round(T+amp)+" °C over the year"]);
    rows.push(["Rainfall",(Math.round(P/10)*10).toLocaleString()+" mm a year"+(Math.abs(d)>=5?" ("+(d>0?"+":"−")+(Math.round(Math.abs(P-clim.P0[ci])/10)*10).toLocaleString()+" painted)":"")]);
    if(land){ var rv=0; if(rivData) rv=Math.max(rivData[i],rivData[y*TW+(x+2)%TW],rivData[y*TW+(x+TW-2)%TW],rivData[Math.max(0,y-2)*TW+x],rivData[Math.min(TH-1,y+2)*TW+x])/255;
      var sc=waste?0:habScore(T,amp,P,e,sl,rv,1-clim.cont[ci]); rows.push(["Settlement",HAB[sc>=0.75?4:sc>=0.55?3:sc>=0.35?2:sc>=0.15?1:0][0]+(waste?" (wasteland)":"")]);
      if(rivData) rows.push(["Rivers",rv>0.55?"On a major river":rv>0.25?"On a river":rv>0.08?"Streams nearby":"None nearby"]);
      rows.push(["Sea influence",clim.cont[ci]<0.25?"Coastal":clim.cont[ci]<0.6?"Some way inland":"Deep inland"]); }
    ["jan","jul"].forEach(function(k){ var u=clim[k].u[ci], w=clim[k].v[ci], sp=Math.hypot(u,w); rows.push([k==="jan"?"Wind, January":"Wind, July",sp<0.08?"Calm":(sp<0.3?"Light":sp<0.7?"Moderate":sp<1.1?"Strong":"Gale-force")+", from the "+compass(-u,-w)]); });
    if(!land){ var cu=clim.cur.u[ci], cv=clim.cur.v[ci], a=clim.cur.a[ci]; rows.push(["Current",Math.hypot(cu,cv)<0.08?"Still water":(a>0.12?"Warm":a<-0.12?"Cold":"Neutral")+", flowing "+compass(cu,cv)]); }
  } else {
    var gc=guessClimate(ll.lat,e); rows.push(["Biome",land?BIO[bioAt(i,gc[0],gc[1],gc[2])][0]+(bioOv[i]?" (painted)":" (a guess)"):seaName(gc[0])]);
    rows.push(["Climate","Not simulated yet. Simulate the climate for temperature, rainfall, winds and settlement."]);
  }
  return rows;
}
function showInfo(ll,pi){   // pi: the pin this pop-up is for, if any
  infoLL=ll; var el=$("info"), dl=$("infoRows"), p=typeof pi==="number"?S.pins[pi]:null; dl.innerHTML=""; infoPin=p?pi:-1;
  $("infoHead").hidden=!p; $("infoPin").hidden=!!p||VIEWER; $("infoEdit").hidden=!p||VIEWER; $("infoDet").hidden=!p||VIEWER; if(p) $("infoDet").textContent=p.info===false?"Show details":"Hide details";
  if(p){ $("infoName").textContent=p.name; $("infoNote").innerHTML=mdHtml(p.note||""); var a=$("infoLink"), on=!VIEWER&&!!(S.vault&&(p.file||p.name)); a.parentNode.style.display=on?"":"none"; a.href=obsUrl(p.file||p.name); }
  var rows=(VIEWER&&unkAt(ll.lat,ll.lon))?[["Position",fmtLL(ll)],["Unknown","This part of the world has not been revealed"]]:infoRows(ll);
  if(p&&p.info===false) rows=[];
  rows.forEach(function(r){ var dt=document.createElement("dt"), dd=document.createElement("dd"); dt.textContent=r[0]; dd.textContent=r[1]; dl.appendChild(dt); dl.appendChild(dd); });
  el.hidden=false; $("infoDot").hidden=!!p; placeInfo();
}
function hideInfo(){ infoPin=-1; infoLL=null; $("info").hidden=true; $("infoDot").hidden=true; }
function placeInfo(){
  if(!infoLL) return; var q=proj(infoLL.lat,infoLL.lon,geom()), el=$("info"), dot=$("infoDot"), W=gWrap.clientWidth, H=gWrap.clientHeight;
  dot.style.display=q.vis?"":"none"; dot.style.transform="translate("+q.x.toFixed(1)+"px,"+q.y.toFixed(1)+"px)";
  var w=el.offsetWidth, hh=el.offsetHeight, px=q.vis?q.x+16:W-w-14, py=q.vis?q.y-hh/2:70; if(px+w>W-10) px=q.x-w-16; if(px<10) px=10; py=Math.max(10,Math.min(H-hh-10,py));
  el.style.transform="translate("+px.toFixed(0)+"px,"+py.toFixed(0)+"px)";
}
$("infoClose").addEventListener("click",hideInfo);
$("pnLink").addEventListener("click",function(ev){ ev.preventDefault(); openObs(this.href); });
$("infoDet").addEventListener("click",function(){ var p=S.pins[infoPin]; if(!p) return; setSnap(""); p.info=p.info===false; saveSettings(); if(pinSel===infoPin) showPin(); showInfo(infoLL,infoPin); });
$("infoEdit").addEventListener("click",function(){ showTab("Editing"); var b=$("pinBox"); if(b&&!b.hidden){ b.scrollIntoView({block:"center",behavior:"smooth"}); $("pnName").focus(); } });
$("infoLink").addEventListener("click",function(ev){ ev.preventDefault(); openObs(this.href); });
$("infoCopy").addEventListener("click",function(){ copyText($("infoLink").href); });
$("infoNote").addEventListener("click",function(ev){ var a=ev.target.closest?ev.target.closest("a.wl"):null; if(!a) return; ev.preventDefault(); var n=a.dataset.note, k=noteKey(n), hit=-1;   // a [[link]] goes to the pin for that note if the world has one, otherwise to the note itself
  S.pins.forEach(function(p,i){ if(hit<0&&(noteKey(p.file)===k||noteKey(p.name)===k)) hit=i; });
  if(hit>=0) selectPin(hit,true); else if(!VIEWER&&S.vault) openObs(obsUrl(n)); });
$("infoPin").addEventListener("click",function(){ if(!infoLL) return; var ll=infoLL; hideInfo(); pinMode="add"; pinAt(ll); });
window.addEventListener("keydown",function(ev){ if(ev.key==="Escape"){ if(pinMode) setPinMode(""); else if(infoLL){ hideInfo(); } } });

/* ---------- Satellite colours: a stylised and a realistic palette, both open to re-colouring ---------- */
var REAL=[[.93,.95,.97],[.52,.50,.42],[.20,.29,.21],[.26,.37,.20],[.18,.32,.19],[.50,.52,.31],[.64,.59,.50],[.77,.70,.56],[.55,.52,.32],[.30,.40,.20],[.15,.31,.15],[.36,.34,.36]];
var GROUPS=[["forest","Forests",[2,3,4,9,10]],["grass","Grass and savanna",[5,8]],["desert","Deserts",[6,7]],["cold","Ice and tundra",[0,1]],["waste","Wasteland",[11]]];
var satCache=null;
function hex2rgb(s){ return [parseInt(s.slice(1,3),16)/255,parseInt(s.slice(3,5),16)/255,parseInt(s.slice(5,7),16)/255]; }
function rgb2hex(c){ return "#"+c.map(function(v){ return ("0"+Math.round(Math.max(0,Math.min(1,v))*255).toString(16)).slice(-2); }).join(""); }
function hueTurn(c,deg){   // turn a colour round the colour wheel, keeping how light and how strong it is
  if(!deg) return c; var r=c[0],g=c[1],b=c[2], mx=Math.max(r,g,b), mn=Math.min(r,g,b), l=(mx+mn)/2, d=mx-mn; if(d<1e-4) return c;
  var s=d/(1-Math.abs(2*l-1)), hh=mx===r?((g-b)/d)%6:mx===g?(b-r)/d+2:(r-g)/d+4; hh=((hh*60+deg)%360+360)%360;
  var ch=(1-Math.abs(2*l-1))*s, x=ch*(1-Math.abs((hh/60)%2-1)), m0=l-ch/2, o=hh<60?[ch,x,0]:hh<120?[x,ch,0]:hh<180?[0,ch,x]:hh<240?[0,x,ch]:hh<300?[x,0,ch]:[ch,0,x];
  return [o[0]+m0,o[1]+m0,o[2]+m0];
}
function satColour(k,band){ var c=S.pal.custom[k]?hex2rgb(S.pal.custom[k]):(band?BIO[k][1]:REAL[k]), deg=0; GROUPS.forEach(function(g){ if(g[2].indexOf(k)>=0) deg=S.pal.hue[g[0]]||0; }); return hueTurn(c,deg); }
function satPalette(){ if(!satCache||satCache.band!==S.band){ var a=new Float32Array(BIO.length*3); for(var k=0;k<BIO.length;k++){ var c=satColour(k,S.band); a[k*3]=c[0]; a[k*3+1]=c[1]; a[k*3+2]=c[2]; } satCache={band:S.band,a:a}; } return satCache.a; }
function palChanged(){ satCache=null; saveSettings(); syncPal(); render(true); }
function syncPal(){
  GROUPS.forEach(function(g){ $("hue_"+g[0]).value=S.pal.hue[g[0]]||0; $("hueV_"+g[0]).textContent=(S.pal.hue[g[0]]||0)+"°"; });
  for(var k=0;k<BIO.length;k++){ $("pc_"+k).value=rgb2hex(S.pal.custom[k]?hex2rgb(S.pal.custom[k]):(S.band?BIO[k][1]:REAL[k])); $("pcr_"+k).hidden=!S.pal.custom[k]; $("pcs_"+k).style.background=rgb2hex(satColour(k,S.band)); }
}
(function(){
  var hb=$("hueBox"), pb=$("palBox");
  GROUPS.forEach(function(g){ var row=document.createElement("div"); row.className="row";
    row.innerHTML='<label for="hue_'+g[0]+'">'+g[1]+'</label><input id="hue_'+g[0]+'" type="range" min="-180" max="180" step="5"><span class="val" id="hueV_'+g[0]+'"></span>'; hb.appendChild(row);
    $("hue_"+g[0]).addEventListener("input",function(){ S.pal.hue[g[0]]=+this.value; palChanged(); }); });
  BIO.forEach(function(b,k){ var row=document.createElement("div"); row.className="prow";
    row.innerHTML='<i class="sw" id="pcs_'+k+'"></i><label for="pc_'+k+'"></label><input id="pc_'+k+'" type="color"><button id="pcr_'+k+'" type="button" hidden>Reset</button>'; row.querySelector("label").textContent=b[0]; pb.appendChild(row);
    $("pc_"+k).addEventListener("input",function(){ S.pal.custom[k]=this.value; palChanged(); });
    $("pcr_"+k).addEventListener("click",function(){ delete S.pal.custom[k]; palChanged(); }); });
  $("palReset").addEventListener("click",function(){ S.pal={custom:{},hue:{}}; palChanged(); });
  syncPal();
})();

/* ---------- Find the lowest and highest value of the current view ---------- */
var FINDL={elev:["Deepest","Highest"],temp:["Coldest","Hottest"],rain:["Driest","Wettest"],hab:["Worst","Best"],jan:["Calmest","Windiest"],jul:["Calmest","Windiest"],cur:["Stillest","Fastest"]};
function syncFind(){ var L=FINDL[S.view], ok=!!L&&(S.view==="elev"||!!clim); $("findRow").hidden=!ok; if(ok){ $("findMin").textContent=L[0]; $("findMax").textContent=L[1]; } }
function findExtreme(mx){
  var v=S.view, best=mx?-1e30:1e30, bx=-1, by=-1, x,y,i, val, anyLand=false, txt="";
  if(v!=="elev"&&!clim) return;
  if(v==="jan"||v==="jul"||v==="cur"){
    for(y=2;y<CH-2;y++) for(x=0;x<CW;x++){ i=y*CW+x; if(v==="cur"){ if(clim.land[i]>=0.5) continue; val=Math.hypot(clim.cur.u[i],clim.cur.v[i]); } else val=Math.hypot(clim[v].u[i],clim[v].v[i]);
      if(VIEWER&&unkAny&&unkP[(y*2+1)*MW+x*2+1]>127) continue;
      if(mx?val>best:val<best){ best=val; bx=x*4+2; by=y*4+2; } }
    txt=v==="cur"?(best<0.08?"still water":"strength "+best.toFixed(2)):(best<0.08?"calm":best<0.3?"light wind":best<0.7?"moderate wind":best<1.1?"strong wind":"gale-force wind");
  } else {
    if(v!=="elev") for(i=0;i<N;i+=97) if(h[i]>=S.sea){ anyLand=true; break; }
    for(y=2;y<TH-2;y+=2){ var row=y*TW, crow=(y>>2)*CW; for(x=0;x<TW;x+=2){ i=row+x; var e=h[i]-S.sea; if(VIEWER&&unkAny&&unkP[(y>>1)*MW+(x>>1)]>127) continue;
      if(v==="elev") val=e; else { if(anyLand&&e<0) continue; var ci=crow+(x>>2), T=clim.T[ci]-65*Math.max(e,0);
        if(v==="temp") val=T; else if(v==="rain") val=clim.P[ci]; else { if(e<0) continue; var sl=Math.hypot(h[row+(x+1)%TW]-h[row+(x+TW-1)%TW],h[i-TW]-h[i+TW])/2; val=bioOv[i]-1>=NATURAL?0:habScore(T,clim.amp[ci],clim.P[ci],e,sl,rivData?rivData[i]/255:0,1-clim.cont[ci]); } }
      if(mx?val>best:val<best){ best=val; bx=x; by=y; } } }
    txt=v==="elev"?Math.round(Math.abs(best)*METRES).toLocaleString()+" m"+(best<0?" deep":""):v==="temp"?Math.round(best)+" °C average":v==="rain"?(Math.round(best/10)*10).toLocaleString()+" mm a year":HAB[best>=0.75?4:best>=0.55?3:best>=0.35?2:best>=0.15?1:0][0].toLowerCase();
  }
  if(bx<0) return;
  var ll={lon:((bx+0.5)/TW-0.5)*360, lat:(0.5-(by+0.5)/TH)*180};
  view.lon=ll.lon; view.lat=Math.max(-89,Math.min(89,ll.lat)); render(); showInfo(ll); say(FINDL[v][mx?1:0]+": "+txt);
}
$("findMin").addEventListener("click",function(){ findExtreme(false); });
$("findMax").addEventListener("click",function(){ findExtreme(true); });
syncFind();

/* ---------- Viewer build: the same globe, read-only ---------- */
if(VIEWER){ (function(){
  document.title="Worldsphere Viewer"; var h1=document.querySelector("h1"); if(h1) h1.textContent="Worldsphere Viewer"; var tg=document.querySelector(".tag"); if(tg) tg.textContent="";
  var hide={"Generate a world":1,"Sea level":1,"Erode":1,"Climate":1,"Edit by hand":1,"Satellite colours":1,"Unknown areas":1,"Mist and lightning":1,"Labels":1}, off=false, side=$("saveH").closest("aside");
  Array.prototype.forEach.call(side.children,function(el){ if(el.tagName==="H2") off=!!hide[el.textContent.trim()]; if(off) el.hidden=true; if(off) el.style.display="none"; });
  ["saveH","expH","blank","infoPin","pnMove","pnDel","pinAdd","pubH","pubBox","vaultRow","vaultNote","pinBox"].forEach(function(id){ var el=$(id); if(el) el.style.display="none"; });
  var dsw=document.querySelector(".dragsw"); dsw.querySelector("span").style.display="none"; dsw.querySelector(".segc").style.display="none";
  $("vault").closest(".row").style.display="none"; $("pnFile").closest(".f").style.display="none"; $("pnName").readOnly=true; $("pnNote").readOnly=true;
  var lb=$("loadH").parentNode; lb.firstChild.textContent="Open world file";
  var h2s=side.querySelectorAll("h2"); Array.prototype.forEach.call(h2s,function(el){ if(el.textContent.trim()==="Pins") el.textContent="Locations"; });
})(); }

/* ---------- Desktop app: files opened from Windows, links handed to the system ---------- */
if(desk){ (function(){
  function openWhenFree(d){ if(generating){ setTimeout(function(){ openWhenFree(d); },300); return; } openWorldBlob(new Blob([d.bytes])); }
  desk.onOpenFile(openWhenFree);

  $("loadH").setAttribute("accept",".worldsphere,.zip,.png,.jpg,.jpeg");
  desk.ready();
})(); }

/* ---------- Pins and labels on exported maps ----------
   Drawn over the picture after the map itself, following the same projection. Which ones show follows the zoom rules, reckoned as if the picture filled a screen. */
function mapXY(pj,lon0,area,lat,lon,w,h){ var la=lat*RAD, lo, q0, q1, PI=Math.PI;
  if(area){ var u=(((lon-sel.lonW)%360)+360)%360/Math.max(1e-6,sel.dLon); if(u>1.5) u-=360/Math.max(1e-6,sel.dLon); return [u*w,(sel.latS+sel.dLat-lat)/Math.max(1e-6,sel.dLat)*h]; }
  lo=((((lon-(pj?lon0:0))%360)+540)%360-180)*RAD;
  if(pj===0){ q0=lo/(2*PI); q1=la/PI; }
  else if(pj===1){ q0=lo/(2*PI); q1=Math.log(Math.tan(PI/4+Math.max(-1.55,Math.min(1.55,la))/2))/(2*PI); if(Math.abs(q1)>0.5) return null; }
  else if(pj===2){ var th=la; for(var i=0;i<12;i++){ var f=2*th+Math.sin(2*th)-PI*Math.sin(la), d=2+2*Math.cos(2*th); if(Math.abs(d)<1e-6) break; th-=f/d; } q1=Math.sin(th)/2; q0=lo*Math.cos(th)/(2*PI); }
  else if(pj===3){ var t=Math.asin(0.8660254*Math.sin(la)), a=t*t, b=a*a*a; q0=2*lo*Math.cos(t)/(1.7320508*(1.340264-0.243318*a+b*(0.006251+0.034164*a)))/5.41326; q1=t*(1.340264-0.081106*a+b*(0.000893+0.003796*a))/2.63474; }
  else if(pj===4){ var sx=lo<0?-1:1, lr=lo-sx*PI/2; q0=sx*(Math.cos(la)*Math.sin(lr)*sx/4+0.25); q1=Math.sin(la)/2; }
  else { var sp=la>=0?-1:1, rr=1-Math.abs(la)/(PI/2), cx=rr*Math.sin(lo), cy=(sp<0?-1:1)*rr*Math.cos(lo); q0=sp*(cx*sp/4+0.25); q1=cy/2; }
  return [(q0+0.5)*w,(0.5-q1)*h]; }
function drawMarks(ctx,w,h,pj,lon0,area){
  if(!S.pins.length&&!S.labels.length) return;
  var Wr=area?sel.dLat*RAD*w/h:2*Math.PI, ppr=w/Wr, s=Math.max(w/1800,h/900), zoomEq=ppr/s/280, vp=Math.min(w,h), cl=function(v){ return Math.max(0,Math.min(1,v)); };
  ctx.save(); ctx.textAlign="center"; ctx.textBaseline="middle";
  S.labels.forEach(function(L){ var chars=Array.from(L.text||""), fam=(LBFONTS[L.font|0]||LBFONTS[0])[1], ws=[], tot=0; lbCv.font="20px "+fam; chars.forEach(function(ch){ var cw=lbCv.measureText(ch).width+2.8; ws.push(cw); tot+=cw; });
    var ln=lbLine(L,tot), k=ln.k, op=(L.op==null?85:L.op)/100, hpx=k*20*ppr, acc=0, ga=L.glowA==null?60:L.glowA; if(!L.always) op*=cl((hpx/s-7)/3)*cl((0.26*vp-hpx)/(0.08*vp)); if(op<=0.004) return;
    ctx.globalAlpha=op; ctx.fillStyle=L.color||"#ffffff";
    chars.forEach(function(ch,n){ var a=(acc+ws[n]/2-tot/2)*k; acc+=ws[n]; if(!ch.trim()) return;
      var qx=ln.at(a), Q=qx[0], X=qx[1], ep=0.004, Q2=[Q[0]+X[0]*ep,Q[1]+X[1]*ep,Q[2]+X[2]*ep], ll=function(v){ var m=Math.hypot(v[0],v[1],v[2]); return [Math.asin(Math.max(-1,Math.min(1,v[1]/m)))/RAD,Math.atan2(v[0],v[2])/RAD]; }, g1=ll(Q), g2=ll(Q2), p1=mapXY(pj,lon0,area,g1[0],g1[1],w,h), p2=mapXY(pj,lon0,area,g2[0],g2[1],w,h);
      if(!p1||!p2) return; var dx=p2[0]-p1[0], dy=p2[1]-p1[1], dd=Math.hypot(dx,dy), sc=dd/(ep*ppr); if(sc>4||sc<0.2) return;   // a letter split across the edge of the map is left out
      var fs=20*k*ppr*Math.max(0.6,Math.min(2.2,sc)); ctx.save(); ctx.translate(p1[0],p1[1]); ctx.rotate(Math.atan2(dy,dx)); ctx.font=fs.toFixed(1)+"px "+fam;
      if(ga>0){ ctx.shadowColor=L.glow||"#000000"; ctx.shadowBlur=ga/10*fs/20+1; ctx.fillText(ch,0,0); } ctx.fillText(ch,0,0); ctx.restore(); }); });
  var need=1/Math.pow(Math.max(0.2,zoomEq),0.9), shown=[], order=[], sol=(getComputedStyle(document.documentElement).getPropertyValue("--sol")||"").trim()||"#f2b84b";
  S.pins.forEach(function(p,i){ var q=mapXY(pj,lon0,area,p.lat,p.lon,w,h); if(q&&q[0]>=0&&q[0]<=w&&q[1]>=0&&q[1]<=h) order.push({p:p,i:i,q:q,sz:p.size||1,keep:!!p.always}); });
  order.sort(function(a,b){ return (b.keep-a.keep)||(b.sz-a.sz)||(a.i-b.i); });
  ctx.textAlign="left"; ctx.globalAlpha=1;
  order.forEach(function(o){ if(!o.keep){ if(o.sz<need-0.001) return; for(var j=0;j<shown.length;j++){ var t=shown[j], gap=(14+6*(t.sz+o.sz))*s, dx=t.q[0]-o.q[0], dy=t.q[1]-o.q[1]; if(dx*dx+dy*dy<gap*gap) return; } }
    shown.push(o); var r=5.5*o.sz*s, fs=12*(0.72+0.28*o.sz)*s; ctx.save();
    ctx.beginPath(); ctx.arc(o.q[0],o.q[1],r+1.5*s,0,7); ctx.fillStyle="rgba(255,255,255,.4)"; ctx.fill(); ctx.beginPath(); ctx.arc(o.q[0],o.q[1],r+0.5*s,0,7); ctx.fillStyle="#0b0b14"; ctx.fill(); ctx.beginPath(); ctx.arc(o.q[0],o.q[1],Math.max(0.5,r-1.5*s),0,7); ctx.fillStyle=o.p.color||sol; ctx.fill();
    ctx.font="500 "+fs.toFixed(1)+"px 'IBM Plex Sans',system-ui,sans-serif"; ctx.shadowColor="#000"; ctx.shadowBlur=4*s; ctx.fillStyle="#fff"; ctx.fillText(o.p.name||"",o.q[0]+r+5*s,o.q[1]); ctx.fillText(o.p.name||"",o.q[0]+r+5*s,o.q[1]); ctx.restore(); });
  ctx.restore(); }
