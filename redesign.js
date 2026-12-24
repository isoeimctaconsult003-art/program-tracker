/* Third Eye redesign layer. Load AFTER the main <script>. It reuses every existing section, ID and function. */
(function () {
  // EIMCTA branded startup animation. Uses the company logo asset, never an eye illustration.
  const splash = document.createElement("div"); splash.id = "eimctaSplash";
  splash.innerHTML = '<div class="splashAura"></div><div class="splashMark"><img src="./logo.jpg" alt="EIMCTA company logo"></div><div class="splashName">EIMCTA</div><div class="splashProduct">OPERATIONS PLATFORM</div><div class="splashLine"><i></i></div>';
  document.body.appendChild(splash);
  const dismissSplash = () => { splash.classList.add("splashOut"); setTimeout(() => splash.remove(), 700); };
  window.addEventListener("load", () => setTimeout(dismissSplash, 1450), {once:true});
  setTimeout(dismissSplash, 2600);
  const ORIG = window.show, q = s => document.querySelector(s);
  const adm = () => typeof ME !== "undefined" && ME && ["admin", "branch_admin"].includes(ME.role);
  const tools = re => document.querySelectorAll("#tools section").forEach(s => { const h = s.querySelector("h2"); s.classList.toggle("hx", !(h && re.test(h.textContent))); });
  const gps = k => {
    const g = $("gps");
    [...g.children].forEach(el => { const t = el.dataset.grp; if (!t) return;
      el.classList.toggle("hx", t === "map" ? !["trip", "history", "places"].includes(k) : t !== k); });
    const l = q("#gps .trl"); if (l) l.classList.toggle("hx", k !== "trip");
    setTimeout(() => { try { if (kmap) kmap.invalidateSize(); } catch (e) {} }, 120);
  };
  let grp = "trip";
  [...$("gps").children].forEach(el => {
    if (el.tagName === "H3") grp = /verification/i.test(el.textContent) ? "visits" : /Tracked/i.test(el.textContent) ? "history" : /Places visited/i.test(el.textContent) ? "places" : grp;
    if (el.tagName !== "H2" && el.id !== "g_banner") el.dataset.grp = el.classList.contains("trgrid") ? "map" : grp;
  });
  const T = {
    today: {t: "Today", segs: [{k: "home", base: "ov"}]},
    plan: {t: "Plan", segs: [
      {k: "cal", l: "Calendar", base: "cal"}, {k: "list", l: "Schedule", base: "mysch"},
      {k: "targets", l: "Target dates", base: "sl", after: () => setTab("t")}]},
    travel: {t: "Travel", segs: [
      {k: "trip", l: "Trip", base: "gps", after: () => gps("trip")}, {k: "history", l: "History", base: "gps", after: () => gps("history")},
      {k: "claims", l: "Claims", base: "tools", after: () => tools(/Travel cost claims/)}]},
    progress: {t: "Progress", segs: [
      {k: "prog", l: "Programs", base: "pr"}, {k: "status", l: "Status", base: "pi"},
      {k: "detail", l: "Detail", base: "dt"}, {k: "schools", l: "Schools", base: "sl", after: () => setTab("p")}]},
    hub: {t: "Hub", segs: [
      {k: "inbox", l: "Inbox", base: "tools", after: () => tools(/Notifications/)},
      {k: "insights", l: "Insights", base: "tools", after: () => tools(/Global search|Needs attention|Workload|Branch comparison|Planned vs actual/)},
      {k: "reports", l: "Reports", base: "tools", after: () => tools(/Monthly reports/)},
      {k: "admin", l: "Admin", base: "usr", only: adm, extra: ["tools"], after: () => { tools(/Audit log|Backup/); loadToolsData(); }},
      {k: "account", l: "Account", base: "tools", after: () => { tools(/$^/); }}]}
  };
  const MAP = {ov: ["today"], cal: ["plan", "cal"], mysch: ["plan", "list"], pr: ["progress", "prog"], pi: ["progress", "status"],
    dt: ["progress", "detail"], sl: ["progress", "schools"], gps: ["travel", "trip"], tools: ["hub", "inbox"], usr: ["hub", "admin"]};
  let cur = {tab: "today", seg: "home"};
  function title() {
    const h = q(".top h1"), n = (typeof ME !== "undefined" && ME && (ME.name || ME.email) || "").split(" ")[0];
    h.textContent = cur.tab === "today" ? "Hello" + (n ? ", " + n : "") + " 👋" : T[cur.tab].t;
  }
  function go(tab, seg) {
    const tb = T[tab] || T.today, S = tb.segs.find(s => s.k === seg) || tb.segs[0];
    ORIG(S.base);
    (S.extra || []).forEach(id => { $(id).style.display = ""; });
    if (S.after) S.after();
    cur = {tab, seg: S.k}; title();
    $("hubAcct").style.display = tab === "hub" && S.k === "account" ? "" : "none";
    $("fab").style.display = tab === "today" || tab === "plan" ? "" : "none";
    const sb = $("segbar"), list = tab === "travel" ? [] : tb.segs.filter(s => s.l && (!s.only || s.only()));
    sb.style.display = list.length > 1 ? "" : "none";
    sb.innerHTML = list.map(s => `<button data-seg="${s.k}" class="${s.k === S.k ? "on" : ""}">${s.l}</button>`).join("");
    document.querySelectorAll("#bnav button").forEach(b => b.classList.toggle("on", b.dataset.tab === tab));
    try { history.replaceState(null, "", "#" + tab); } catch (e) {}
    window.scrollTo(0, 0); markDrawer();
  }
  window.show = id => { const m = MAP[id] || ["today"]; go(m[0], m[1]); };
  // elements
  const ic = {
    today: '<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    plan: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18"/>',
    travel: '<path d="M12 21s7-6.2 7-11a7 7 0 0 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>',
    progress: '<path d="M5 20V10M12 20V4M19 20v-7"/>',
    hub: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>'};
  const bn = document.createElement("div"); bn.id = "bnav";
  bn.innerHTML = Object.keys(T).map(k => `<button data-tab="${k}" class="${k === "travel" ? "mid" : ""}" aria-label="${T[k].t}"><svg viewBox="0 0 24 24">${ic[k]}</svg><span>${T[k].t}</span></button>`).join("");
  document.body.appendChild(bn);
  bn.onclick = e => { const b = e.target.closest("[data-tab]"); if (b) go(b.dataset.tab); };
  const sb = document.createElement("div"); sb.id = "segbar"; q(".top").after(sb);
  sb.onclick = e => { const b = e.target.closest("[data-seg]"); if (b) go(cur.tab, b.dataset.seg); };
  const fab = document.createElement("button"); fab.id = "fab"; fab.textContent = "+"; fab.setAttribute("aria-label", "Book a schedule");
  fab.onclick = () => $("newbk").click(); document.body.appendChild(fab);
  const hdr = document.createElement("div"); hdr.className = "hdr";
  hdr.innerHTML = '<button class="iconbtn" id="rfBtn" aria-label="Refresh" title="Refresh dashboard"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 7v5h-5M20 12a8 8 0 1 1-2.35-5.66L20 9"/></svg></button><button class="iconbtn" id="bellBtn" aria-label="Notifications" title="Open notifications"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg><span id="bellN" style="display:none"></span></button>';
  q(".top .acts2").appendChild(hdr);

  // Give the dashboard action row consistent, legible icon-led controls.
  const printAction = q(".top .acts2 button[onclick*='print']");
  if (printAction) printAction.innerHTML = '<svg class="actionIcon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 8V3h10v5M7 17H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M7 14h10v7H7z"/><path d="M17 11h.01"/></svg><span>Print / PDF</span>';
  $("rf").innerHTML = '<svg class="actionIcon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 7v5h-5M20 12a8 8 0 1 1-2.35-5.66L20 9"/></svg><span>Refresh</span>';
  $("newbk").innerHTML = '<svg class="actionIcon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><span>Book a schedule</span>';

  $("rfBtn").onclick = () => $("rf").click(); $("bellBtn").onclick = () => go("hub", "inbox");
  const acct = document.createElement("section"); acct.id = "hubAcct"; acct.style.display = "none";
  acct.innerHTML = "<h2>Account</h2>"; const accountControls = $("me"); acct.appendChild(accountControls); q("main").appendChild(acct); document.querySelectorAll("button").forEach(b => { if (b !== $("signout") && /^(sign out|log out|logout)$/i.test((b.textContent || "").trim())) b.remove(); });
  // tables to cards
  let raf; const card = () => document.querySelectorAll("table:not(.tt)").forEach(t => {
    const rows = [...t.rows], hr = rows.find(r => r.querySelector("th")); if (!hr) return;
    const hs = [...hr.cells].map(c => c.textContent.trim()); t.classList.add("cardify");
    rows.forEach(r => { if (r !== hr) [...r.cells].forEach((c, i) => { if (!c.dataset.l && hs[i]) c.dataset.l = hs[i]; }); });
  });
  new MutationObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(card); }).observe(document.body, {childList: true, subtree: true});
  card();
  setInterval(() => {
    const n = (typeof TOOL_NOTIFICATIONS !== "undefined" ? TOOL_NOTIFICATIONS : []).filter(x => !x.readAt).length, b = $("bellN");
    b.textContent = n > 9 ? "9+" : n; b.style.display = n ? "" : "none"; syncDrawer(); title();
  }, 3000);
  // Right-side feature drawer (ChatGPT-style navigation).
  const drawerItems = [
    {head:"WORKSPACE"},
    {label:"Today",tab:"today",seg:"home",icon:"home"},
    {label:"Calendar",tab:"plan",seg:"cal",icon:"cal"},
    {label:"Schedule",tab:"plan",seg:"list",icon:"list"},
    {label:"Target dates",tab:"plan",seg:"targets",icon:"clock"},
    {head:"FIELD WORK"},
    {label:"Trip",tab:"travel",seg:"trip",icon:"pin"},
    {label:"Travel history",tab:"travel",seg:"history",icon:"route"},
    {label:"Travel cost claims",tab:"travel",seg:"claims",icon:"coin"},
    {head:"PERFORMANCE"},
    {label:"Programs",tab:"progress",seg:"prog",icon:"bars"},
    {label:"Status",tab:"progress",seg:"status",icon:"pie"},
    {label:"Detail",tab:"progress",seg:"detail",icon:"rows"},
    {label:"Schools",tab:"progress",seg:"schools",icon:"school"},
    {head:"INSIGHTS & TOOLS"},
    {label:"Account",tab:"hub",seg:"account",icon:"user"},
    {label:"Notifications inbox",tab:"hub",seg:"inbox",icon:"bell"},
    {label:"Insights & analysis",tab:"hub",seg:"insights",icon:"pulse"},
    {label:"Monthly reports",tab:"hub",seg:"reports",icon:"doc"},
    {label:"Admin tools",tab:"hub",seg:"admin",icon:"gear",admin:true}
  ];
  const DI = {home:'<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',cal:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18"/>',list:'<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',pin:'<path d="M12 21s7-6.2 7-11a7 7 0 0 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>',route:'<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h7a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h7"/>',coin:'<circle cx="12" cy="12" r="9"/><path d="M9 8h6M9 11h6M9 8c4 0 4 5 0 5l4 3"/>',bars:'<path d="M5 20V10M12 20V4M19 20v-7"/>',pie:'<path d="M21 12A9 9 0 1 1 12 3v9z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15z"/>',rows:'<path d="M4 6h16M4 12h16M4 18h10"/>',school:'<path d="M3 10l9-6 9 6-9 6z"/><path d="M7 12.5V17c0 1.2 2.2 2.5 5 2.5s5-1.300 5-2.500v-4.500"/>',bell:'<path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21h4"/>',pulse:'<path d="M3 12h4l3-8 4 16 3-8h4"/>',doc:'<path d="M7 3h8l4 4v14H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>',gear:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.100 2.100M17 17l2.100 2.100M19.100 4.900L17 7M7 17l-2.100 2.100"/>',user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>'};
  const shade = document.createElement("div"); shade.id = "featureShade";
  const panel = document.createElement("aside"); panel.id = "featureDrawer"; panel.setAttribute("aria-label","Dashboard features");
  panel.innerHTML = '<div class="drawerHead"><div class="drawerBrand"><img src="./logo.jpg" alt="EIMCTA company logo"><div><b>EIMCTA Operations Suite</b><small>by EIMCTA</small></div></div><button type="button" id="drawerClose" aria-label="Close menu">×</button></div><div class="drawerUser" id="drawerUser"></div><nav id="drawerLinks"></nav><div class="drawerFoot">EIMCTA · Dashboard</div>';
  function markDrawer(){ document.querySelectorAll("#drawerLinks .drawerLink").forEach(b => { const on = b.dataset.dtab === cur.tab && b.dataset.dseg === cur.seg; b.classList.toggle("on", on); if (on) { const g = b.closest(".dgroup"); if (g && g.classList.contains("collapsed")) { g.classList.remove("collapsed"); g.querySelector(".dgHead").setAttribute("aria-expanded", "true"); } } }); }
  function renderDrawer(){
    const host = panel.querySelector("#drawerLinks");
    const items = drawerItems.filter(x => !x.admin || adm()), groups = [];
    items.forEach(x => { if (x.head) groups.push({head: x.head, rows: []}); else (groups[groups.length - 1] || groups[groups.push({head: "", rows: []}) - 1]).rows.push(x); });
    let saved = {}; try { saved = JSON.parse(localStorage.getItem("eimcta_nav_closed") || "{}"); } catch(e) {}
    const chev = '<svg class="dgChev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
    host.innerHTML = groups.map(g => {
      const closed = !!saved[g.head];
      return '<div class="dgroup'+(closed?' collapsed':'')+'" data-g="'+g.head+'"><button type="button" class="dgHead" aria-expanded="'+(!closed)+'"><span>'+g.head+'</span>'+chev+'</button><div class="dgItems"><div class="dgIn">'+g.rows.map(x => '<button type="button" class="drawerLink" data-dtab="'+x.tab+'" data-dseg="'+x.seg+'" title="'+x.label+'"><span class="drawerIcon"><svg viewBox="0 0 24 24">'+DI[x.icon]+'</svg></span><span>'+x.label+'</span></button>').join("")+'</div></div></div>';
    }).join("");
    const me = typeof ME !== "undefined" && ME ? (ME.name || ME.email || "Signed in") : "Your workspace";
    const ini = me.split(/[\s@.]+/).filter(Boolean).slice(0,2).map(s => s[0].toUpperCase()).join("") || "E";
    const rl = typeof ME !== "undefined" && ME && ME.role ? String(ME.role).replace(/_/g, " ") : "Staff";
    panel.querySelector("#drawerUser").innerHTML = '<span class="av">'+ini+'</span><span class="un"><span>'+me.replace(/[<>&]/g,"")+'</span><small>'+rl+'</small></span>';
    markDrawer();
  }
  // The desktop sidebar is visible by default, so populate it immediately.
  // Refresh only when the signed-in identity or role changes after login.
  let renderedDrawerIdentity = null;
  function syncDrawer(){
    const user = typeof ME !== "undefined" && ME ? (ME.name || ME.email || "Signed in") : "Your workspace";
    const role = typeof ME !== "undefined" && ME ? ME.role || "" : "";
    const identity = user + "|" + role;
    if (identity !== renderedDrawerIdentity) {
      renderedDrawerIdentity = identity;
      renderDrawer();
    }
  }
  syncDrawer();
  function drawerOpen(){syncDrawer();shade.classList.add("open");panel.classList.add("open");document.body.classList.add("drawer-open");}
  function drawerClose(){shade.classList.remove("open");panel.classList.remove("open");document.body.classList.remove("drawer-open");}
  document.body.append(shade,panel);
  const menuBtn = document.createElement("button"); menuBtn.type="button"; menuBtn.id="featureMenuBtn"; menuBtn.className="iconbtn"; menuBtn.setAttribute("aria-label","Open dashboard features"); menuBtn.innerHTML='<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg>';
  q(".topbar").appendChild(menuBtn); menuBtn.addEventListener("click",drawerOpen);
  shade.addEventListener("click",drawerClose); panel.querySelector("#drawerClose").addEventListener("click",drawerClose);
  panel.addEventListener("click",e=>{const h=e.target.closest(".dgHead");if(h){const g=h.parentNode,c=g.classList.toggle("collapsed");h.setAttribute("aria-expanded",!c);let s={};try{s=JSON.parse(localStorage.getItem("eimcta_nav_closed")||"{}");}catch(x){}s[g.dataset.g]=c;try{localStorage.setItem("eimcta_nav_closed",JSON.stringify(s));}catch(x){}return;}
    const b=e.target.closest("[data-dtab]");if(!b)return;go(b.dataset.dtab,b.dataset.dseg);drawerClose();});
  document.addEventListener("keydown",e=>{if(e.key==="Escape")drawerClose();});
  bn.style.display="none";
  const h = location.hash.slice(1); go(T[h] ? h : "today");
})();