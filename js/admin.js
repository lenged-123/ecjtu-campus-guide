// 每次进入后台均需先通过 ui.js 的 authCheck，每一次写入还要经过 Store.change。
let tab="places", term="", show="all";
function adminPage() {
  $("#main").innerHTML=`<div class="shell">
    <div class="heading"><h1>管理后台</h1><a class="link" href="index.html">${icon("map",16)} 查看前台</a></div>
    <section class="tabs" aria-label="管理模块"></section>
    <section class="panel" id="workspace"></section>
  </div>`;
  $("#main").onclick=adminAction;
  renderTab();
}
function renderTab(){
  const pending=db.comments.filter(c=>c.status==="pending").length;
  const names=[["places","地点管理",db.places.length],["categories","分类管理",db.categories.length],["comments","留言处理",pending]];
  $(".tabs").innerHTML=names.map(([key,title,count])=>`<button data-tab="${key}" aria-pressed="${tab===key}">${title}<small>${count}${key==="comments"?" 待处理":""}</small></button>`).join("");
  const toolbar=tab==="places"?`${searchBox(term)}<button id="add-place" class="primary">${icon("plus",16)}新增地点</button>`:
    tab==="categories"?`<p class="muted">更名后，地图和列表同步更新。</p><button id="add-category" class="primary">${icon("plus",16)}新增分类</button>`:
    `<label>筛选状态　<select id="state"><option value="all">全部留言</option><option value="pending">待处理</option><option value="done">已处理</option></select></label>`;
  $("#workspace").innerHTML=`<div class="heading toolbar">${toolbar}</div><div id="table"></div>`;
  if($("#query"))$("#query").oninput=e=>{term=e.target.value;renderTable();};
  if($("#state")){$("#state").value=show;$("#state").onchange=e=>{show=e.target.value;renderTable();};}
  renderTable();
}
function action(name,key,id,danger=false){
  return `<button class="act ${danger?"red":""}" data-op="${key}" data-id="${id}">${name}</button>`;
}
function renderTable() {
  const heads={places:["地点","分类","坐标 (%)","状态","操作"],categories:["分类","地点数","操作"],comments:["留言","地点","状态","操作"]}[tab];
  let rows=[];
  if(tab==="places"){
    rows=Guide.filterPlaces(db,"","",term,true).map(p=>[
      `<div class="obj">${photo(p)}<div><strong>${esc(p.name)}</strong><small>${p.zone}</small></div></div>`,
      tag(db,p),`${+p.x.toFixed(2)}, ${+p.y.toFixed(2)}`,p.online?"已上架":"已下架",
      action("编辑","edit",p.id)+action(p.online?"下架":"上架","status",p.id)+action("删除","remove",p.id,true)
    ]);
  }else if(tab==="categories") {
    rows=db.categories.map(c=>[`<span class="row" data-cat="${c.id}">${icon(c.icon)}${esc(c.name)}</span>`,
      db.places.filter(p=>p.categoryId===c.id).length,action("编辑","rename",c.id)+action("删除","delcat",c.id,true)]);
  }else{
    rows=db.comments.filter(c=>show==="all"||c.status===show).map(c=>[
      `<strong>${esc(c.name)}</strong><small>${timeText(c.createdAt)}</small><p>${esc(c.text)}</p>`,
      esc(Guide.lookup(db,c.placeId)?.name),c.status==="pending"?"待处理":"已处理",
      (c.status==="pending"?action("标为已处理","done",c.id):"")+action("删除","delmsg",c.id,true)]);
  }
  $("#table").innerHTML=rows.length?`<table class="${tab}"><thead><tr>${heads.map(h=>`<th scope="col">${h}</th>`).join("")}</tr></thead>
   <tbody>${rows.map(row=>`<tr>${row.map((v,i)=>`<td data-label="${heads[i]}">${v}</td>`).join("")}</tr>`).join("")}</tbody></table>`:
     empty(tab==="comments"?"当前没有相关留言":"没有符合条件的记录");
}
function save(action,message) {
  try {
    doChange("admin",action);
    modal.close();renderTab();toast(message);
  }catch(err){
    const msg=modal.open && $("#formError");
    if(msg){msg.textContent=err.message;msg.scrollIntoView({block:"nearest"});}
    else toast(err.message);
  }
}
function confirmDelete(content,fn){
  openDialog("确认删除？",`<p>${esc(content)}</p>${actions("确认删除",true)}`);
  $("#confirm").onclick=()=>save(fn,"已删除");
}
function actions(title,danger=false) {
  return `<div class="end"><p role="alert" id="formError" class="error"></p><button class="secondary" type="button" data-dismiss>取消</button><button type="submit" class="${danger?"danger":"primary"}" id="confirm">${title}</button></div>`;
}
function adminAction(event){
  const b=event.target.closest("button");
  if(!b)return;
  if(b.dataset.tab){tab=b.dataset.tab;term="";show="all";renderTab();return;}
  if(b.id==="add-place")return editPlace();
  if(b.id==="add-category")return editCategory();
  const {op,id}=b.dataset;
  if(!op)return;
  const p=Guide.lookup(db,id);
  if(op==="edit")editPlace(p);
  if(op==="rename")editCategory(Guide.category(db,id));
  if(op==="status")save(next=>{
    const item=Guide.lookup(next,id);
    if(!item)throw Error("该地点已不存在");
    item.online=!item.online;
  },p.online?"已下架":"已上架");
  if(op==="remove"){
    const count=k=>db[k].filter(t=>t.placeId===id).length;
    confirmDelete(`删除「${p.name}」将一并移除 ${count("favorites")} 条收藏和 ${count("comments")} 条留言，此操作无法撤销。`,next=>Guide.removePlace(next,id));
  }
  if(op==="delcat")confirmDelete("确认删除此分类？有地点正在使用的分类不能删除。",next=>Guide.removeCategory(next,id));
  if(op==="done")save(next=>{
    const c=next.comments.find(item=>item.id===id);
    if(!c)throw Error("该留言已删除");
    c.status="done";
  },"留言已处理");
  if(op==="delmsg")confirmDelete("该留言将从详情页和个人记录中删除。",next=>{next.comments=next.comments.filter(c=>c.id!==id);});
}
function editCategory(c){
  const opts=[["book","书本"],["food","餐具"],["leaf","树叶"],["gate","校门"],["sport","球场"],["water","水景"]];
  openDialog(c?"编辑分类":"新增分类",`<form id="catForm">
    <label class="form-label">分类名称<input maxlength="8" name="categoryName" value="${esc(c?.name)}"></label>
    <label class="form-label">默认图标<select name="icon">${opts.map(([id,name])=>`<option value="${id}" ${id===c?.icon?"selected":""}>${name}</option>`).join("")}</select></label>
    ${actions("保存分类")}</form>`);
  $("#catForm").onsubmit=e=>{
    e.preventDefault();
    const f=e.target.elements;
    save(next=>Guide.saveCategory(next,c?.id,f.categoryName.value,f.icon.value),"分类已保存");
  };
}
function editPlace(p){
  const input=(title,key,max=60)=>`<label class="form-label">${title}<input name="${key}" maxlength="${max}" value="${esc(p?.[key])}"></label>`;
  const coord=key=>`<label class="form-label">${key.toUpperCase()} 坐标 (%)<input name="${key}" type="number" min="0" max="100" step="any" value="${p?.[key]??""}"></label>`;
  openDialog(p?"编辑地点":"新增地点",`<form id="placeForm" novalidate>
    <div class="columns"><div class="fields">
      ${input("地点名称","name",30)}
      <div class="pair">
        <label class="form-label">校区<select name="zone"><option>南区</option><option ${p?.zone==="北区"?"selected":""}>北区</option></select></label>
        <label class="form-label">分类<select name="categoryId"><option value="">请选择分类</option>${db.categories.map(c=>`<option value="${c.id}" ${p?.categoryId===c.id?"selected":""}>${esc(c.name)}</option>`).join("")}</select></label>
      </div>
      ${input("一句简介","summary",100)}${input("位置说明","location",80)}
      <label class="form-label">详细介绍（选填）<textarea name="description" rows="2" maxlength="600">${esc(p?.description)}</textarea></label>
      ${input("搜索别名（选填）","alias",100)}
      <div class="pic-field"><div>
        <label class="form-label">地点图片<select id="imageChoice"><option value="">选择校园图片</option>
        ${p?.image.startsWith("data:")?'<option value="own">当前上传图片</option>':""}
        ${CAMPUS_SEED.places.map(t=>`<option value="${t.image}">${t.name}${t.source?" · 实景":" · 位置图"}</option>`).join("")}</select></label>
        <label for="upload" class="link">从本机上传图片</label><input id="upload" type="file" accept="image/png,image/jpeg,image/webp" class="visually-hidden">
      </div><img alt="图片预览" id="imagePreview" hidden></div>
      <label class="check"><input type="checkbox" name="online" ${p?.online!==false?"checked":""}>在前台上架</label>
    </div>
    <div class="picker"><h3>点击原图标定位置</h3><p class="small">按校区选取范围，点击底图后可微调坐标。</p>
      <div class="pair">${coord("x")}${coord("y")}</div>
      <div class="crop"><img id="pickerMap" src="img/plan.webp" alt="校园总平面图" draggable="false"><span id="previewDot" hidden></span></div>
      <button id="showAll" type="button" class="link">查看全图</button>
    </div></div>${actions("保存地点")}</form>`,"wide");
  const form=$("#placeForm"),f=form.elements,map=$("#pickerMap"),dot=$("#previewDot");
  form.oninput=()=>{$("#formError").textContent="";};
  const imageChoice=$("#imageChoice"), upload=$("#upload"), preview=$("#imagePreview");
  let image=p?.image||"", full=false;
  function syncPreview(){preview.hidden=!image;if(image)preview.src=image;}
  imageChoice.value=image.startsWith("data:")?"own":image;
  syncPreview();
  imageChoice.onchange=()=>{image=imageChoice.value==="own"?p.image:imageChoice.value;upload.value="";syncPreview();};
  upload.onchange=async()=>{
    if(!upload.files.length)return;
    $("#confirm").disabled=true;
    try{
      const file=upload.files[0];
      if(!["image/png","image/jpeg","image/webp"].includes(file.type)||file.size>12000000)throw Error("请使用 12 MB 以内的 PNG、JPG 或 WebP 图片");
      const pic=await createImageBitmap(file),scale=Math.min(1,960/pic.width,760/pic.height);
      const canvas=document.createElement("canvas");
      canvas.width=Math.max(1,Math.round(pic.width*scale));canvas.height=Math.max(1,Math.round(pic.height*scale));
      canvas.getContext("2d").drawImage(pic,0,0,canvas.width,canvas.height);pic.close();
      image=canvas.toDataURL("image/jpeg",.8);imageChoice.value="";syncPreview();$("#formError").textContent="";
    }catch(err){$("#formError").textContent=err.message;}
    finally{$("#confirm").disabled=false;}
  };
  function marker(){
    const x=f.x.valueAsNumber,y=f.y.valueAsNumber;
    dot.hidden=!(x>=0 && x<=100 && y>=0 && y<=100);
    if(!dot.hidden){
      dot.style.left=map.offsetLeft+map.clientWidth*x/100+"px";
      dot.style.top=map.offsetTop+map.clientHeight*y/100+"px";
    }
  }
  function setCrop(){
    const area=full?[0,0,100,100]:f.zone.value==="南区"?[21,44,68,55]:[15,2,49,44];
    const [x,y,w,h]=area;
    $(".crop").style.aspectRatio=(2667*w)/(3776*h);
    map.style.width=10000/w+"%";map.style.left=-100*x/w+"%";map.style.top=-100*y/h+"%";
    $("#showAll").textContent=full?"按校区取点":"查看全图";marker();
  }
  map.onload=marker;
  map.onclick=e=>{
    $("#formError").textContent="";
    const rect=map.getBoundingClientRect();
    f.x.value=(100*(e.clientX-rect.left)/rect.width).toFixed(3);
    f.y.value=(100*(e.clientY-rect.top)/rect.height).toFixed(3);
    f.zone.value=Number(f.y.value)<45.3?"北区":"南区";
    setCrop();
  };
  f.zone.onchange=setCrop; f.x.oninput=f.y.oninput=marker;
  $("#showAll").onclick=()=>{full=!full;setCrop();};
  const observer=new ResizeObserver(marker);observer.observe(map);
  modal.addEventListener("close",()=>observer.disconnect(),{once:true});
  setCrop();
  form.onsubmit=e=>{
    e.preventDefault();
    const fields=Object.fromEntries(new FormData(form));
    fields.online=f.online.checked;fields.image=image;
    save(next=>{Guide.savePlace(next,p?.id,fields);term="";},"地点已保存");
  };
}
boot(adminPage);
