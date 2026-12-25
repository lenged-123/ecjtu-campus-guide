// 公共导航、图标、筛选器和收藏。用户输入只作为文本插入。
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = v => String(v ?? "").replaceAll("&","&amp;").replaceAll("<","&lt;")
  .replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;");
const page = document.body.dataset.page;
const params = new URLSearchParams(location.search);
const routes = {
  map:'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3zM9 2v17M15 5v17',
  list:'M9 5h12M9 12h12M9 19h12M3 5h1M3 12h1M3 19h1',
  grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  user:'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21a8 7 0 0 1 16 0',
  search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM16 16l5 5',
  pin:'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  heart:'M12 21 3.7 12.8C-1.9 6.4 6.1-.9 12 5.6 17.9-.9 25.9 6.4 20.3 12.8Z',
  book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5Q17 3 12 6Zm0 0v14',
  food:'M4 3v6a3 3 0 0 0 6 0V3M7 3v18M19 3q-5 3-5 11h5m0-11v18',
  leaf:'M5 18C-2 6 12 5 20 3c1 13-4 20-15 15ZM3 21 15 10',
  cap:'m2 9 10-5 10 5-10 5zM6 12v5q6 5 12 0v-5M22 9v7',
  gate:'M2 20h20M4 20V9h16v11M9 20v-7h6v7M2 8l10-5 10 5',
  sport:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3 12h18M12 3v18M5.6 5.6q6 6.4 0 12.8M18.4 5.6q-6 6.4 0 12.8',
  water:'M2 7q2.5-3 5 0t5 0 5 0 5 0M2 12q2.5-3 5 0t5 0 5 0 5 0M2 17q2.5-3 5 0t5 0 5 0 5 0',
  layer:'m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  close:'m6 6 12 12M6 18 18 6',plus:'M12 4v16M4 12h16',minus:'M4 12h16',
  fit:'M3 9V3h6M15 3h6v6M3 15v6h6M15 21h6v-6',
  arrow:'M4 12h16m-7-7 7 7-7 7',back:'M20 12H4m7-7-7 7 7 7',
  down:'m6 9 6 6 6-6',right:'m9 6 6 6-6 6',left:'m15 6-6 6 6 6',
  info:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 11v5M12 7v.4',
  logout:'M10 4H4v16h6m-1-8h12m-4-4 4 4-4 4',
  admin:'M9 3H3v7h6zM14 3h7v4h-7zM3 15h6v6H3zM14 12h7v9h-7z',
  chat:'M21 11c0 5-4 9-9 9-2 0-3-1-4-1l-5 2 1-5q-2-2-2-5a9.5 8.5 0 1 1 19 0ZM7 10h10M7 14h6',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3',
  target:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM12 1v5m0 12v5M1 12h5m12 0h5M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
  sort:'M4 6h16M4 12h11M4 18h6',check:'M4 12l5 5L20 6',trash:'M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3M10 10v7m4-7v7'
};
function icon(name,n=19) {
  return `<svg aria-hidden="true" width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.85"><path d="${routes[name] || routes.pin}"/></svg>`;
}
function btn(label, name, cls="icon-btn", attrs="") {
  return `<button type="button" class="${cls}" aria-label="${esc(label)}" title="${esc(label)}" ${attrs}>${icon(name)}</button>`;
}
function toast(message) {
  const box=$("#toast");
  box.textContent=message; box.hidden=false;
  clearTimeout(toast.timer); toast.timer=setTimeout(()=>box.hidden=true,2700);
}
const modal = $("#dialog");
function openDialog(title,html,cls="") {
  modal.className=cls;
  modal.innerHTML=`<div class="heading"><h2 id="modalTitle">${esc(title)}</h2>${btn("关闭","close","icon-btn","data-dismiss")}</div>${html}`;
  modal.setAttribute("aria-labelledby","modalTitle");
  if (!modal.open) modal.showModal();
  modal.scrollTop=0;
}
modal.addEventListener("click",e=>{
  if (e.target.closest("[data-dismiss]")) modal.close();
  else if(e.target===modal) {
    const r=modal.getBoundingClientRect();
    if(e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) modal.close();
  }
});
function urlFor(file,options={}) {
  const q = new URLSearchParams();
  for (const [k,v] of Object.entries(options)) if(v) q.set(k,v);
  return file+".html"+(q.size ? "?"+q : "");
}
function loginURL(extra={}) {
  const args=new URLSearchParams(location.search);
  return urlFor("login",{from:page,id:args.get("id"),zone:args.get("zone"),q:args.get("q"),type:args.get("type"),...extra});
}
function header() {
  const u=Store.actor();
  const links=[["index","map","校园地图"],["list","list","地点列表"]];
  if (u?.role==="admin") links.push(["admin","admin","管理后台"]);
  else links.push(["mine","heart","我的收藏"]);
  $("#header").innerHTML=`<a class="brand" href="index.html"><img src="img/mark.svg" alt="" width="40" height="40"><span>华东交通大学<small>校园导览</small></span></a>
    <nav aria-label="主导航">${links.map(([s,i,t])=>`<a id="nav-${s}" href="${s}.html" ${page===s || page==="detail" && s==="list" ? 'aria-current="page"':''}>${icon(i)}${t}</a>`).join("")}</nav>
    <div class="account">${u ? `<a href="${u.role==="admin"?"admin":"mine"}.html">${icon("user")} ${u.name}</a>${btn("退出登录","logout","icon-btn",'id="logout"')}` :
    `<a class="primary" href="${esc(loginURL())}">${icon("user",17)}登录</a>`}</div>`;
  $("#logout")?.addEventListener("click",()=>{Store.logout(); location.replace("index.html");});
  $("#footer").innerHTML=`<span>华东交通大学校园导览</span><button data-about>${icon("info",15)} 地图与图片来源</button>`;
}
function about() {
  openDialog("地图与图片来源",`<div class="prose"><p>原图为华东交通大学设计研究院《华东交通大学总平面图》（2021 年 6 月）。导览图基于这张图简化绘制，校外背景为示意。地点和通行条件请以现场为准。</p>
  <p>实景照片来自<a href="https://www.ecjtu.edu.cn/gyjd/xyfg.htm" target="_blank" rel="noopener">华东交通大学「校园风光」</a>，各地点详情标有原文链接。其余图片为总平面图局部。</p>
  <p>本课程项目使用本地数据，收藏和留言仅在当前浏览器内保存。请勿填写敏感信息。</p>
  <a href="img/plan.webp" target="_blank" rel="noopener">查看完整原图 ${icon("arrow",15)}</a></div>`);
}
function tag(db,p) {
  return `<span class="tag" data-cat="${esc(p.categoryId)}">${esc(Guide.category(db,p.categoryId)?.name)}</span>`;
}
function photo(p,cls="") {
  return `<img class="place-img ${cls}" src="${esc(p.image)}" loading="lazy" alt="${esc(p.name)}${p.source?"":"位置图"}">`;
}
function heart(p,full=false) {
  if (Store.actor()?.role==="admin") return "";
  const isFav=Guide.favorite(db,Store.actor(),p.id);
  const label=isFav?"取消收藏":"收藏";
  return `<button class="heart ${full?"secondary":""}" aria-pressed="${isFav}" title="${label}" aria-label="${label}${esc(p.name)}" data-fav="${p.id}" type="button">${icon("heart",19)}${full?(isFav?"已收藏":"收藏地点"):""}</button>`;
}
function cards(places) {
  return places.map(p=>`<article class="card">
    <a href="${urlFor("detail",{id:p.id})}">${photo(p)}
    <div class="card-body"><div class="row"><span class="zone">${p.zone}</span>${tag(db,p)}</div>
    <h3>${esc(p.name)}</h3><p class="clip">${esc(p.summary)}</p></div></a>${heart(p)}</article>`).join("");
}
function searchBox(value) {
  return `<label class="search">${icon("search",20)}<input type="search" id="query" aria-label="搜索校园地点" maxlength="60" placeholder="搜索地点、楼号或关键词" value="${esc(value)}"></label>`;
}
function categories(active) {
  return [{id:"",name:"全部"},...db.categories].map(c=>`<button type="button" data-type="${c.id}" data-cat="${c.id}" aria-pressed="${active===c.id}">${c.id?'<i class="dot"></i>':""}${esc(c.name)}</button>`).join("");
}
function zones(active) {
  return ["","南区","北区"].map(z=>`<button type="button" data-zone="${z}" aria-pressed="${z===active}">${z||"全校"}</button>`).join("");
}
function empty(msg,action="") {
  return `<div class="empty">${icon("search",32)}<p>${esc(msg)}</p>${action}</div>`;
}
function timeText(iso) {
  return new Date(iso).toLocaleString("zh-CN",{year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hour12:false});
}
function doChange(role, action) {
  db=Store.change(role,action);
}
function authCheck(){
  const u=Store.actor();
  if (page==="admin" && u?.role!=="admin" || page==="mine" && u?.role!=="user") {
    $("#main").replaceChildren();
    location.replace(u ? "index.html" : loginURL());
    return false;
  }
  return true;
}
let db;
function boot(draw) {
  function refresh() {
    if (!authCheck()) return;
    try { db=Store.load(); header(); draw(); }
    catch(e) { $("#main").innerHTML=empty(e.message); console.error(e); }
  }
  document.addEventListener("click",e=>{
    if(e.target.closest("[data-about]")) about();
    const b=e.target.closest("[data-fav]");
    if(!b) return;
    const id=b.dataset.fav;
    if(!Store.actor()) {location.href=loginURL({id,action:"fav"});return;}
    try {
      doChange("user",(data,u)=>Guide.toggleFavorite(data,u,id));
      const saved=Guide.favorite(db,Store.actor(),id);
      if(page==="mine") draw();
      else $$("[data-fav]").filter(el=>el.dataset.fav===id).forEach(el=>{
        el.outerHTML=heart(Guide.lookup(db,id),el.classList.contains("secondary"));
      });
      window.dispatchEvent(new Event("favoritesChanged"));
      toast(saved?"已加入我的收藏":"已取消收藏");
    } catch(err){toast(err.message);}
  });
  document.addEventListener("error",e=>{
    if (e.target instanceof HTMLImageElement && e.target.classList.contains("place-img") && !e.target.dataset.retry) {
      e.target.dataset.retry="1"; e.target.src="img/campus.webp";
    }
  },true);
  window.addEventListener("pageshow",e=>{if(e.persisted)refresh();});
  window.addEventListener("storage",e=>{
    if(e.key===Store.KEY && !modal.open && !document.activeElement.matches("textarea,input"))refresh();
  });
  refresh();
}
