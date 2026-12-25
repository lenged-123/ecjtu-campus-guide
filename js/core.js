// 组合筛选、收藏与后台校验。此文件不操作页面元素。
const Guide = (() => {
  const uid = () => crypto.randomUUID();
  const favorite = (db, u, id) => db.favorites.some(f => f.userId === u?.id && f.placeId === id);
  const lookup = (db, id) => db.places.find(p => p.id === id);
  const category = (db, id) => db.categories.find(c => c.id === id);
  function filterPlaces(db, zone, type, keyword, includeOffline = false) {
    const q = keyword.trim().toLowerCase();
    const scope = db.places.filter(p => (includeOffline || p.online) &&
      (!zone || zone === p.zone) && (!type || p.categoryId === type));
    if (!q) return scope;
    // 优先地名和别名，避免把“图书馆南侧”的礼堂误当成图书馆。
    const direct = scope.filter(p => [p.name, p.alias].join(" ").toLowerCase().includes(q));
    if (direct.length) return direct;
    return scope.filter(p => [p.summary, p.zone, p.location, category(db,p.categoryId)?.name]
      .join(" ").toLowerCase().includes(q));
  }
  function byPopularity(db, places) {
    const counts = new Map();
    for (const f of db.favorites) counts.set(f.placeId, (counts.get(f.placeId) || 0) + 1);
    return [...places].sort((a,b) => (counts.get(b.id) || 0) - (counts.get(a.id) || 0));
  }
  function relatedPlaces(db, current) {
    return db.places.filter(p => p.online && p.id !== current.id && p.categoryId === current.categoryId)
      .sort((a,b) => Number(b.zone === current.zone) - Number(a.zone === current.zone)).slice(0, 3);
  }
  function toggleFavorite(db, user, id) {
    if (favorite(db, user, id)) {
      db.favorites = db.favorites.filter(f => !(f.userId === user.id && f.placeId === id));
    } else {
      if (!lookup(db,id)?.online) throw Error("地点已下架或不存在");
      db.favorites.unshift({userId:user.id, placeId:id});
    }
  }
  function comment(db, user, placeId, raw) {
    const text = raw.trim();
    if (!lookup(db, placeId)?.online) throw Error("地点已下架或不存在");
    if (!text || text.length > 200) throw Error("请填写 1 至 200 个字符，不能全为空格");
    if (db.comments.some(c => c.userId === user.id && c.placeId === placeId && c.text === text))
      throw Error("你已经在这里留过相同内容");
    db.comments.unshift({ id: uid(), userId: user.id, name: user.name, placeId,
      text, createdAt:new Date().toISOString(), status:"pending" });
  }
  function coord(raw, axis) {
    const n = Number(raw);
    if (!String(raw ?? "").trim() || !Number.isFinite(n) || n < 0 || n > 100)
      throw Error(axis + " 坐标请填写 0 到 100 之间的数字");
    return n;
  }
  function savePlace(db, id, fields) {
    const old = lookup(db,id);
    if (id && !old) throw Error("地点已删除，请刷新");
    const name = fields.name.trim();
    if (!name) throw Error("请填写地点名称");
    if (!category(db,fields.categoryId)) throw Error("请选择有效分类");
    if (!["南区","北区"].includes(fields.zone)) throw Error("请选择校区");
    if (db.places.some(p=>p.id !== id && p.zone === fields.zone && p.name === name))
      throw Error("该校区已存在同名地点");
    const x = coord(fields.x,"X"), y = coord(fields.y,"Y");
    if (!fields.summary.trim() || !fields.location.trim()) throw Error("请补全一句简介和位置说明");
    if (!fields.image) throw Error("请选择图片");
    const from = CAMPUS_SEED.places.find(p => p.image === fields.image);
    const record = {id: id || uid(), name, zone: fields.zone, categoryId: fields.categoryId,
      x, y, online: fields.online, summary: fields.summary.trim(), location: fields.location.trim(),
      description: fields.description.trim() || fields.summary.trim(), image: fields.image,
      alias:fields.alias.trim(), source:from?.source, credit:from?.credit};
    if (old) Object.assign(old,record);
    else db.places.unshift(record);
  }
  function removePlace(db,id) {
    db.places = db.places.filter(p => p.id !== id);
    for (const k of ["favorites","comments"]) db[k] = db[k].filter(r => r.placeId !== id);
  }
  function saveCategory(db,id,raw,icon) {
    const name = raw.trim();
    if (!name || name.length>8) throw Error("分类名称需要 1 至 8 个字符");
    if (db.categories.some(c => c.id !== id && c.name === name)) throw Error("分类名称已存在");
    if (id) {
      const item = category(db,id);
      if (!item) throw Error("该分类已删除");
      Object.assign(item,{name,icon});
    } else db.categories.push({id:uid(),name,icon});
  }
  function removeCategory(db,id) {
    if (db.places.some(p => p.categoryId === id)) throw Error("该分类下仍有地点，请先将地点移到其他分类");
    if (db.categories.length <= 2) throw Error("请保留至少两个分类");
    db.categories = db.categories.filter(c => c.id !== id);
  }
  return {uid, favorite, lookup, category, filterPlaces, byPopularity, relatedPlaces,
    toggleFavorite, comment, savePlace, removePlace, saveCategory, removeCategory};
})();
