// 普通外部脚本兼容 file://，所有页面只通过 Store 读写同一个数据对象。
const Store = (() => {
  const KEY = "ecjtu.guide.v1";
  const SESSION = "ecjtu.guide.actor";
  // 课程演示账号，切勿使用真实口令。纯前端角色判断不用于生产认证。
  const accounts = [
    { id: "u1", name: "同学甲", role: "user", account: "student", pass: "123456" },
    { id: "u2", name: "同学乙", role: "user", account: "student2", pass: "123456" },
    { id: "a1", name: "管理员", role: "admin", account: "admin", pass: "123456" }
  ];
  function actor() {
    try { return accounts.find(u => u.id === sessionStorage.getItem(SESSION)) || null; }
    catch { return null; }
  }
  function login(id, password) {
    const account = id.trim();
    if (!/^[a-zA-Z0-9_]{4,18}$/.test(account)) throw Error("账号需要 4 至 18 位字母、数字或下划线");
    if (!/^\S{6,24}$/.test(password)) throw Error("密码需要 6 至 24 位，不能有空格");
    const match = accounts.find(a => a.account === account && a.pass === password);
    if (!match) throw Error("账号或密码有误，请核对后重试");
    try { sessionStorage.setItem(SESSION, match.id); }
    catch { throw Error("无法保留登录状态，请允许浏览器使用本地存储"); }
    return match;
  }
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw === null) return structuredClone(CAMPUS_SEED);
      const db = JSON.parse(raw);
      if (!["places","categories","favorites","comments"].every(k => Array.isArray(db[k]))) throw Error();
      return db;
    } catch { throw Error("无法读取校园数据，请检查浏览器存储设置或更换浏览器。"); }
  }
  // 在副本上验证和更新，写入异常时不向用户报告成功。
  function change(role, action) {
    const user = actor();
    if (user?.role !== role) throw Error("当前身份不能执行此操作，请重新登录");
    const next = load();
    action(next, user);
    try { localStorage.setItem(KEY, JSON.stringify(next)); }
    catch { throw Error("保存失败，请减小图片或检查本地存储空间"); }
    return next;
  }
  function logout() { sessionStorage.removeItem(SESSION); }
  return { KEY, load, change, actor, login, logout };
})();
