// 列表、详情、登录和个人页，按 body 的 data-page 分派入口。
function listPage(){
  const current=new URLSearchParams(location.search);
  let zone=current.get("zone")||"", type=Guide.category(db,current.get("type"))?.id||"";
  if(!["南区","北区"].includes(zone))zone="";
  $("#main").innerHTML=`<div class="shell">
    <div class="heading page-title"><h1>地点列表</h1>${searchBox(current.get("q")||"")}</div>
    <section class="list-filter">
      <div class="zones" aria-label="选择校区"></div>
      <div class="filters" aria-label="选择分类"></div>
    </section>
    <div class="heading list-info"><span id="list-count" aria-live="polite"></span>
      <label>${icon("sort",17)}<select id="sort" aria-label="列表排序"><option value="default">默认顺序</option><option value="popular">按收藏数排序</option></select></label>
    </div>
    <section class="cards" id="results" aria-label="地点"></section>
  </div>`;
  if(current.get("sort")==="popular")$("#sort").value="popular";
  function update(){
    const q=$("#query").value;
    const found=Guide.filterPlaces(db,zone,type,q);
    const popular=$("#sort").value==="popular";
    $(".zones").innerHTML=zones(zone);
    $(".filters").innerHTML=categories(type);
    $("#list-count").textContent="共 "+found.length+" 个地点";
    const ordered=popular?Guide.byPopularity(db,found):found;
    $("#results").innerHTML=found.length?cards(ordered):
      empty("未找到匹配的地点",'<button class="link" id="clear">清除筛选</button>');
    if(popular)$$(".card-body").forEach((body,i)=>{
      const p=ordered[i];
      const n=db.favorites.filter(f=>f.placeId===p.id).length;
      body.querySelector(".row").insertAdjacentHTML("beforeend",`<span class="small">${n} 人收藏</span>`);
    });
    $("#nav-index").href=urlFor("index",{zone:zone||"全校",type,q});
    const next={zone,type,q,sort:popular?"popular":""};
    // 本地文件只变更查询参数，返回列表可恢复搜索。
    try { history.replaceState(null,"",urlFor("list",next)); } catch { /* 保留当前页状态 */ }
  }
  $("#main").onclick=e=>{
    const b=e.target.closest("button"); if(!b)return;
    if(b.hasAttribute("data-zone"))zone=b.dataset.zone;
    else if(b.hasAttribute("data-type"))type=b.dataset.type;
    else if(b.id==="clear"){zone=type=$("#query").value="";}
    else return;
    update();
  };
  $("#query").oninput=$("#sort").onchange=update;
  window.addEventListener("favoritesChanged",update,{signal:pageSignal.signal});
  update();
}
function detailPage(){
  const p=Guide.lookup(db,params.get("id"));
  if(!p?.online){
    $("#main").innerHTML=empty("该地点不存在或已下架",'<a class="primary" href="list.html">返回地点列表</a>');
    return;
  }
  document.title=p.name+" - 华东交通大学校园导览";
  const u=Store.actor(),related=Guide.relatedPlaces(db,p);
  const source=p.source?`<a href="${esc(p.source)}" rel="noopener" target="_blank">华东交通大学《${esc(p.credit)}》</a>`:
    p.image.startsWith("data:")?"管理员上传图片":"校园总平面图局部 · 2021.06";
  const login=esc(loginURL({action:"comment"}));
  $("#main").innerHTML=`<div class="shell">
   <a class="back" href="list.html">${icon("back",16)} 地点列表</a>
   <article class="detail panel">
     <figure><button class="zoom-img" aria-label="放大地点图片">${photo(p)}<span>${icon("fit",18)}</span></button><figcaption>${source}</figcaption></figure>
     <section class="place-copy"><div class="row">${tag(db,p)}<span class="zone">${p.zone}</span></div>
     <h1>${esc(p.name)}</h1><p>${esc(p.summary)}</p>
     <h3>${icon("pin",18)} ${esc(p.location)}</h3><p>${esc(p.description)}</p>
     <div class="row"><a class="primary" href="${urlFor("index",{id:p.id})}">${icon("target",18)}在地图中定位</a>${heart(p,true)}</div></section>
   </article>
   <section class="panel comments" id="comments"><h2>打卡留言 <small id="num"></small></h2>
     ${u?.role==="user"?`<form id="post"><label class="form-label"><textarea id="body" maxlength="200" rows="3" placeholder="分享你的到访体验或找路提示…" aria-label="留言"></textarea></label>
     <div class="heading"><span class="small" id="length">0 / 200</span><span id="warning" class="error" role="alert"></span><button class="primary">发布留言</button></div></form>`:
     !u?`<p class="login-hint"><a href="${login}" class="link">登录后留言 ${icon("arrow",15)}</a></p>`:
     '<p class="muted">管理员可在管理后台处理留言。</p>'}
     <div id="discussion"></div>
   </section>
   <section class="related"><h2>同类地点推荐</h2><div class="cards">${related.length?cards(related):empty("暂无同类地点")}</div></section>
  </div>`;
  $(".zoom-img").onclick=()=>openDialog(p.name,photo(p),"large-photo");
  const renderComments=()=>{
    const notes=db.comments.filter(c=>c.placeId===p.id);
    $("#num").textContent=notes.length;
    $("#discussion").innerHTML=notes.map(c=>`<article class="comment"><div class="row"><strong>${esc(c.name)}</strong><time>${timeText(c.createdAt)}</time>${c.status==="done"?'<span class="badge">已处理</span>':""}</div><p>${esc(c.text)}</p></article>`).join("")||'<p class="muted">这里还没有留言。</p>';
  };
  if($("#post")){
    $("#body").oninput=e=>{$("#length").textContent=e.target.value.length+" / 200";$("#warning").textContent="";};
    $("#post").onsubmit=e=>{
      e.preventDefault();
      try{
        doChange("user",(next,actor)=>Guide.comment(next,actor,p.id,$("#body").value));
        $("#body").value="";$("#body").oninput({target:$("#body")});renderComments();toast("留言已发布");
      }catch(err){$("#warning").textContent=err.message;}
    };
    if(params.get("action")==="comment")$("#body").focus();
    if(params.get("action")==="fav")toast("已登录，点击收藏地点即可保存");
  }
  renderComments();
}
function loginPage(){
  $("#main").innerHTML=`<div class="auth panel">
   <div class="auth-pic"><div>华东交通大学<span>孔目湖畔</span></div></div>
   <section><h1>登录校园导览</h1><p class="muted">收藏常去的地点，记录你的校园足迹。</p>
    <form id="loginForm" novalidate>
      <label class="form-label">账号<input name="account" required autocomplete="username" maxlength="18" placeholder="请输入账号"></label>
      <label class="form-label">密码<input name="password" type="password" autocomplete="current-password" maxlength="24" placeholder="请输入密码"></label>
      <p role="alert" class="error" id="loginError"></p>
      <button class="primary">登录</button>
    </form>
    <div class="demo"><strong>演示账号</strong>　点击填入，密码均为 123456
      <div class="row"><button data-account="student">同学甲 · student</button><button data-account="student2">同学乙 · student2</button><button data-account="admin">管理员 · admin</button></div>
    </div><a class="back" href="index.html">${icon("back",16)} 返回校园地图</a>
   </section></div>`;
  const f=$("#loginForm");
  $$("[data-account]").forEach(b=>b.onclick=()=>{
    f.elements.account.value=b.dataset.account;f.elements.password.value="123456";
    $("#loginError").textContent="";f.querySelector("button").focus();
  });
  f.onsubmit=e=>{
    e.preventDefault();
    try {
      const user=Store.login(f.elements.account.value,f.elements.password.value);
      const id=params.get("id"), action=params.get("action");
      const dest=user.role==="admin"?"admin.html":
        id && Guide.lookup(db,id)?.online ? urlFor("detail",{id,action}) :
        params.get("from")==="list"?urlFor("list",{zone:params.get("zone"),q:params.get("q"),type:params.get("type")}):"mine.html";
      location.replace(dest);
    } catch(err) {$("#loginError").textContent=err.message;}
  };
}
function minePage(){
  const u=Store.actor();
  const favorites=db.favorites.filter(f=>f.userId===u.id).map(f=>Guide.lookup(db,f.placeId)).filter(Boolean);
  const comments=db.comments.filter(c=>c.userId===u.id);
  $("#main").innerHTML=`<div class="shell mine">
    <div class="heading page-title"><h1>我的收藏与留言</h1><a class="link" href="index.html">继续探索 ${icon("arrow",17)}</a></div>
    <section><h2>我的收藏 <small>${favorites.length}</small></h2><div class="cards">
      ${cards(favorites.filter(p=>p.online))}
      ${favorites.filter(p=>!p.online).map(p=>`<article class="offline panel"><p>${esc(p.name)}（已下架）</p>${heart(p,true)}</article>`).join("")}
      ${!favorites.length?empty("还没有收藏的地点",'<a class="primary" href="list.html">浏览地点</a>'):""}
    </div></section>
    <section class="panel history"><h2>我的留言 <small>${comments.length}</small></h2>
     ${comments.map(c=>{
       const p=Guide.lookup(db,c.placeId);
       return `<article class="comment"><div class="row">${p?.online?`<a class="link" href="${urlFor('detail',{id:p.id})}">${esc(p.name)}</a>`:'地点已下架'}
       <time>${timeText(c.createdAt)}</time><span class="badge">${c.status==="done"?"已处理":"待处理"}</span></div><p>${esc(c.text)}</p></article>`;
     }).join("")||'<p class="muted">在地点详情页发布留言后，可以在这里查看。</p>'}
    </section></div>`;
}
let pageSignal;
boot(()=>{
  pageSignal?.abort();
  pageSignal=new AbortController();
  ({list:listPage,detail:detailPage,mine:minePage,login:loginPage})[page]();
});
