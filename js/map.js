// 相机使用原始平面图的归一化像素，数据层只保留百分比。
const W=2667, H=3776;
let mapObserver, camera, results, chosen, type, zone, query, raw=false, visiblePins=true;
let zoneChosen=false;
const xy=p=>({x:p.x*W/100,y:p.y*H/100});
const limit=(v,a,b)=>Math.max(a,Math.min(v,b));
function initMap() {
  mapObserver?.disconnect();
  const params=new URLSearchParams(location.search);
  chosen=Guide.lookup(db,params.get("id"));
  if(!chosen?.online)chosen=null;
  zoneChosen=params.has("zone") && !chosen;
  type=Guide.category(db,params.get("type"))?.id || "";
  query=params.get("q")||"";
  zone=chosen?.zone || (params.has("zone")?params.get("zone"):query?"":"南区");
  if(!["南区","北区",""].includes(zone))zone="";
  if(chosen){type="";query="";}
  $("#main").innerHTML=`<aside id="sidebar">
    <section class="find">${searchBox(query)}<div class="filters" aria-label="地点分类"></div></section>
    <div class="result-head"><h1>探索校园 <span id="total" aria-live="polite"></span></h1>
      <button id="toggle-list" type="button" aria-expanded="false">展开列表 ${icon("down",15)}</button></div>
    <div id="places"></div>
  </aside>
  <section id="viewer" aria-label="校园交互地图">
    <div id="mapView" role="group" aria-label="按方向键平移，按加减键缩放地图" tabindex="0">
      <div id="canvas"><img id="basemap" draggable="false" src="img/${raw?'plan':'campus'}.webp" alt="华东交通大学校园地图，北区在上，南区在下"><div id="pins"></div></div>
    </div>
    <div id="zones" class="zones" aria-label="校区"></div>
    <div class="layers"><button id="switch" type="button" aria-pressed="${raw}">${icon("layer",18)}<span>${raw?'导览图':'原图'}</span></button></div>
    <div id="compass" aria-label="上北下南"><b>N</b><svg viewBox="0 0 28 34" width="23" height="26" aria-hidden="true"><path d="M14 1 24 29 14 23Z" fill="#eb734c"/><path d="M14 1 4 29 14 23Z" fill="#24413e"/></svg></div>
    <div class="map-tools">${btn("显示或隐藏点位","pin","icon-btn",'id="hide-pins" aria-pressed="true"')}
      <div>${btn("放大","plus","icon-btn",'id="in"')}${btn("缩小","minus","icon-btn",'id="out"')}</div>
      ${btn("恢复视野","fit","icon-btn",'id="fit"')}</div>
    <button data-about class="credit">${icon("info",14)} 华东交通大学设计研究院　2021.06</button>
    <button id="fold" aria-label="收起侧栏">${icon("left",15)}</button>
    <div id="mapcard" hidden></div>
    <div id="noresult" hidden></div>
  </section>`;
  const view=$("#mapView");
  camera={x:1310,y:2390,k:.6};
  const fit=()=>{fitArea(); paint();};
  mapObserver=new ResizeObserver(()=>{if(chosen)focusPoint(chosen);else fit();});
  mapObserver.observe(view);
  bindGestures(view);
  $("#query").addEventListener("input",e=>{
    if(!zoneChosen && !query && e.target.value)zone="";
    query=e.target.value;filterMap();
  });
  $("#query").addEventListener("keydown",e=>{
    if(e.key==="Enter"&&results[0])choose(results[0].id);
  });
  $("#main").onclick=e=>{
    const b=e.target.closest("button");
    if(!b)return;
    if(b.hasAttribute("data-type")){type=b.dataset.type;filterMap();}
    if(b.hasAttribute("data-zone")){zoneChosen=true;zone=b.dataset.zone;filterMap();}
    if(b.hasAttribute("data-clear")){zone=type=query=$("#query").value="";filterMap();}
    if(b.dataset.choose) choose(b.dataset.choose);
    if(b.dataset.members)showCluster(b.dataset.members.split(","));
    if(b.dataset.close!==undefined)closeCard();
    if(b.id==="fit"){closeCard();fit();}
    if(b.id==="in"||b.id==="out") zoomAt(b.id==="in"?1.35:1/1.35);
    if(b.id==="switch"){
      raw=!raw;$("#basemap").src=raw?"img/plan.webp":"img/campus.webp";
      view.classList.toggle("original",raw);
      b.querySelector("span").textContent=raw?"导览图":"原图";
      b.setAttribute("aria-pressed",raw);
    }
    if(b.id==="hide-pins"){
      visiblePins=!visiblePins;$("#pins").hidden=!visiblePins;
      b.setAttribute("aria-pressed",visiblePins);closeCard();
    }
    if(b.id==="fold"){
      const hidden=$("#main").classList.toggle("folded");
      b.innerHTML=icon(hidden?"right":"left",15);
      b.setAttribute("aria-label",hidden?"展开侧栏":"收起侧栏");
    }
    if(b.id==="toggle-list")setExpanded(!$("#sidebar").classList.contains("expanded"));
  };
  $("#main").onkeydown=e=>{if(e.key==="Escape"){closeCard();setExpanded(false);}};
  $("#pins").hidden=!visiblePins;
  $("#hide-pins").setAttribute("aria-pressed",visiblePins);
  renderResults();
  if(chosen) choose(chosen.id); else fit();
  if(params.get("id") && !chosen)toast("该地点不存在或已下架");
}
function setExpanded(value){
  $("#sidebar").classList.toggle("expanded",value);
  const b=$("#toggle-list");b.setAttribute("aria-expanded",value);
  b.innerHTML=(value?"收起列表":"展开列表")+icon("down",15);
}
function filterMap(){
  closeCard();
  visiblePins=true;$("#pins").hidden=false;$("#hide-pins").setAttribute("aria-pressed",true);
  renderResults();fitArea();paint();
  $("#places").scrollTop=0;
}
function renderResults() {
  results=Guide.filterPlaces(db,zone,type,query);
  $(".filters").innerHTML=categories(type);
  $("#zones").innerHTML=zones(zone);
  $("#total").textContent=results.length+" 个地点";
  $("#places").innerHTML=results.map(p=>`<article class="result" data-row="${p.id}">
    <button class="pick" data-choose="${p.id}">${photo(p)}
    <span class="info"><strong>${esc(p.name)}</strong><span class="brief">${icon("pin",14)}${p.zone} · ${esc(p.location)}</span>
    ${tag(db,p)}</span></button>${heart(p)}</article>`).join("") || empty("没有符合条件的地点",'<button class="link" data-clear>清除筛选</button>');
  $("#noresult").hidden=!!results.length;
  $("#noresult").innerHTML=`没有找到地点 <button class="link" data-clear>清除筛选</button>`;
  $("#nav-list").href=urlFor("list",{zone,type,q:query});
  if(!chosen && (params.has("id")||params.has("zone")||type||query))rememberMap();
}
// 根据当前选区和数据范围取景，滚轮缩放始终围绕指针所在的图纸坐标。
function fitArea(){
  const {clientWidth:w,clientHeight:h}=$("#mapView");
  const small=w<610;
  let rect=zone==="南区"?[722,1690,1965,3110]:zone==="北区"?[542,381,1515,1730]:[520,335,1995,3210];
  if((query||type) && results.length) {
    const xx=results.map(p=>xy(p).x), yy=results.map(p=>xy(p).y);
    rect=[Math.min(...xx)-82,Math.min(...yy)-85,Math.max(...xx)+82,Math.max(...yy)+85];
  }
  if(!query && !type && results.length){
    for(const p of results){const a=xy(p);rect[0]=Math.min(rect[0],a.x-32);rect[1]=Math.min(rect[1],a.y-38);rect[2]=Math.max(rect[2],a.x+32);rect[3]=Math.max(rect[3],a.y+42);}
  }
  const [x1,y1,x2,y2]=rect;
  const k=Math.min((w-(small?80:130))/(x2-x1),(h-(small?95:102))/(y2-y1),1.4);
  camera={x:(x1+x2)/2+(small?12/Math.max(.1,k):0),y:(y1+y2)/2-29/Math.max(.1,k),k:Math.max(.066,k)};
}
function zoomAt(factor,x,y) {
  const view=$("#mapView");
  const dx=(x??view.clientWidth/2)-view.clientWidth/2,dy=(y??view.clientHeight/2)-view.clientHeight/2;
  const old=camera.k;
  camera.k=limit(old*factor,Math.min(.25,view.clientHeight/H*.75),3.7);
  camera.x+=dx*(1/old-1/camera.k); camera.y+=dy*(1/old-1/camera.k);
  paint();
}
function paint(moving=false) {
  const v=$("#mapView"), c=$("#canvas"), {k}=camera;
  const w=v.clientWidth,h=v.clientHeight;
  camera.x=limit(camera.x,-160/k,W+160/k);camera.y=limit(camera.y,-90/k,H+90/k);
  c.style.width=W*k+"px"; c.style.height=H*k+"px";
  c.style.transform=`translate3d(${w/2-camera.x*k}px,${h/2-camera.y*k}px,0)`;
  v.classList.toggle("original",raw);
  if(!moving)renderPins();
}
function glyph(p){
  if(p.name.includes("湖"))return "water";
  if(p.name.includes("门"))return "gate";
  if(/田径|体育/.test(p.name))return "sport";
  const c=Guide.category(db,p.categoryId);
  if(c?.icon==="book" && !p.name.includes("图书馆"))return "cap";
  return c?.icon||"pin";
}
// 以屏幕像素合并近邻。先为图标保留范围，再决定文字放在哪一侧。
function renderPins(){
  const groups=[], k=camera.k;
  const ordered=results.slice().sort((a,b)=>Number(b.id===chosen?.id)-Number(a.id===chosen?.id));
  for(const p of ordered){
    const pos=xy(p),x=pos.x*k,y=pos.y*k;
    const hit=groups.find(g=>Math.abs(x-g.x)<42 && Math.abs(y-g.y)<44);
    if(hit)hit.members.push(p);
    else groups.push({p,x,y,members:[p]});
  }
  const boxes=groups.map(g=>[g.x-20,g.y-43,g.x+20,g.y+2]);
  const layer=$("#pins");
  layer.innerHTML=groups.map(({p,members})=>{
    const multi=members.length>1 && chosen?.id!==p.id;
    const attrs=multi?`data-members="${members.map(m=>m.id).join(",")}"`:`data-choose="${p.id}"`;
    return `<button class="marker${chosen?.id===p.id?' current':''}${multi?' cluster':''}" data-cat="${p.categoryId}" ${attrs} aria-label="${esc(members.map(m=>m.name).join('、'))}">
     <span class="pin-shape">${multi?members.length:icon(glyph(p),19)}</span>
     ${multi?"":`<span class="pin-label">${esc(p.name)}</span>`}</button>`;
  }).join("");
  [...layer.children].forEach((el,i)=>{
    const {p}=groups[i];el.style.left=p.x+"%";el.style.top=p.y+"%";
  });
  const children=[...layer.children];
  const widths=children.map(el=>el.lastElementChild.offsetWidth);
  children.forEach((el,i)=>{
    const {x,y}=groups[i], label=el.querySelector(".pin-label");
    if(!label)return;
    const width=widths[i];
    const screenX=x-camera.x*k+$("#mapView").clientWidth/2;
    const spots=screenX>$("#mapView").clientWidth-100
      ? [[x-width-22,y-36],[x-width/2,y+5],[x-width/2,y-72]]
      : [[x-width/2,y+5],[x+22,y-36],[x-width-22,y-36],[x-width/2,y-72]];
    const pos=spots.find(([a,b])=>a-x+screenX>4 && a-x+screenX+width<$("#mapView").clientWidth-5 && !boxes.some(([l,t,r,d])=>a<r+2&&a+width>l-2&&b<d+2&&b+25>t-2));
    if(!pos){label.hidden=true;return;}
    const [a,b]=pos;
    label.style.left=a-x+21+"px";label.style.top=b-y+44+"px";
    boxes.push([a,b,a+width,b+25]);
  });
}
function showCluster(ids){
  openDialog("选择附近地点",ids.map(id=>{
    const p=Guide.lookup(db,id);
    return `<button class="option" data-locate="${p.id}">${photo(p)}<span>${esc(p.name)}<small>${p.zone} · ${esc(p.location)}</small></span>${icon("right")}</button>`;
  }).join(""));
  $$("[data-locate]").forEach(b=>b.onclick=()=>{modal.close();choose(b.dataset.locate);});
}
function focusPoint(p) {
  const pos=xy(p),v=$("#mapView");
  const k=Math.max(camera.k,Math.min(1.15,v.clientWidth/540));
  const small=window.innerWidth<=970;
  camera={x:pos.x+(small?0:132/k),y:pos.y+(small?50/k:-16/k),k};
  paint();
}
function rememberMap(){
  const url=urlFor("index",{zone:zone==="南区"&&!zoneChosen?"":zone||"全校",type,q:query,id:chosen?.id});
  try{ history.replaceState(null,"",url); }catch{ /* 旧版浏览器不支持本地查询串更新 */ }
}
function closeCard(){
  chosen=null;
  rememberMap();
  $("#mapcard").hidden=true;
  $$(".result.active").forEach(e=>e.classList.remove("active"));
  renderPins();
}
function choose(id){
  const p=Guide.lookup(db,id);
  if(!p?.online)return;
  chosen=p;
  rememberMap();
  setExpanded(false);
  visiblePins=true;$("#pins").hidden=false;$("#hide-pins").setAttribute("aria-pressed",true);
  const card=$("#mapcard");
  card.innerHTML=`${btn("关闭地点卡片","close","icon-btn close-card","data-close")}
    ${photo(p)}<div class="preview"><div class="row">${tag(db,p)}<span class="zone">${p.zone}</span></div>
    <h2>${esc(p.name)}</h2><p class="clip">${esc(p.summary)}</p>
    <div class="row"><a class="primary" href="${urlFor('detail',{id})}">查看详情 ${icon("arrow",16)}</a>${heart(p)}</div></div>`;
  card.hidden=false;
  for(const el of $$(".result")) {
    el.classList.toggle("active",el.dataset.row===id);
    if(el.dataset.row===id)el.scrollIntoView({block:"nearest"});
  }
  focusPoint(p);
}
function bindGestures(view){
  let last,dragged=false,dist=0;
  const pointers=new Map();
  const distance=()=>{const [a,b]=[...pointers.values()];return Math.hypot(a.x-b.x,a.y-b.y);};
  view.addEventListener("wheel",e=>{
    e.preventDefault();
    const r=view.getBoundingClientRect();
    zoomAt(Math.exp(-limit(e.deltaY,-140,140)*.0023),e.clientX-r.left,e.clientY-r.top);
  },{passive:false});
  view.onpointerdown=e=>{
    if(e.button!==0 || e.target.closest("button"))return;
    view.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e);
    last=e;dragged=false;if(pointers.size===2)dist=distance();
  };
  view.onpointermove=e=>{
    if(!pointers.has(e.pointerId))return;
    pointers.set(e.pointerId,e);
    if(pointers.size===2){
      const next=distance();if(dist>2)zoomAt(next/dist);dist=next;dragged=true;return;
    }
    if(!last)return;
    const dx=e.x-last.x,dy=e.y-last.y;
    if(!dragged && Math.hypot(dx,dy)<4)return;
    dragged=true;camera.x-=dx/camera.k;camera.y-=dy/camera.k;last=e;paint(true);
  };
  view.onpointerup=view.onpointercancel=e=>{
    if(!pointers.delete(e.pointerId))return;
    if(!dragged && !pointers.size && chosen)closeCard();
    last=[...pointers.values()][0];if(last)dragged=true;else if(dragged)renderPins();
  };
  view.onkeydown=e=>{
    if(e.key==="+"||e.key==="=")zoomAt(1.35);
    if(e.key==="-")zoomAt(1/1.35);
    if(!e.key.startsWith("Arrow"))return;
    e.preventDefault();
    const step=60/camera.k;
    camera.x+=({ArrowLeft:-step,ArrowRight:step}[e.key]||0);
    camera.y+=({ArrowUp:-step,ArrowDown:step}[e.key]||0);paint(true);
  };
}
boot(initMap);
