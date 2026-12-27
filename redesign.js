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
  const may = (...p) => () => p.some(can);   // pages the signed-in role may open; the server checks again
  const tools = re => {
    let shown = 0;
    document.querySelectorAll("#tools section").forEach(s => { const h = s.querySelector("h2"), on = !!(h && re.test(h.textContent)); s.classList.toggle("hx", !on); if (on) shown++; });
    document.querySelectorAll("#tools .g2").forEach(g => g.classList.toggle("hx", ![...g.children].some(c => !c.classList.contains("hx"))));
    document.querySelectorAll("#tools>.ph,#tools>.ph+.sub").forEach(x => x.classList.toggle("hx", !re.test("Global search")));
    $("tools").classList.toggle("hx", !shown);
  };
  const gps = k => $("gps").classList.toggle("history-only", k === "history"); // the trip records sit inside the trip panel
  const suite = (k, id, l, fn, only) => ({k, l, base: id, only, after: arg => SUITE[fn](arg)});
  const T = {
    today: {t: "Today", segs: [{k: "home", base: "ov"}]},
    plan: {t: "Work", segs: [
      {k: "cal", l: "Calendar", base: "cal"}, {k: "list", l: "Schedule", base: "mysch"},
      suite("daily", "daily", "Daily report", "daily", signedIn), suite("approvals", "approvals", "Approvals", "approvals", signedIn)]},
    travel: {t: "Travel", segs: [
      {k: "trip", l: "Trip", base: "gps", after: () => gps("trip")}, {k: "history", l: "Trip history", base: "gps", after: () => gps("history")},
      {k: "claims", l: "Claims", base: "tools", after: () => tools(/Travel cost claims/)}]},
    progress: {t: "Programs and schools", segs: [
      {k: "prog", l: "Programs", base: "pr"}, {k: "status", l: "Status", base: "pi"}, {k: "detail", l: "Program detail", base: "dt"},
      {k: "schools", l: "Schools", base: "sl", after: arg => school(arg, "o")}, {k: "targets", l: "Target dates", base: "sl", after: arg => school(arg, "t")}]},
    manage: {t: "Management", segs: [
      suite("overview", "manage", "Management dashboard", "manage", may("report.view")), suite("staff", "staff", "Staff scorecards", "staff", signedIn), suite("reports", "mreports", "Reports", "reports", signedIn)]},
    admin: {t: "Admin", segs: [
      {k: "users", l: "Users and roles", base: "usr", only: may("users.manage")}, {k: "lists", l: "Lists and distances", base: "lists", only: may("directory.edit", "distance.edit")},
      suite("security", "security", "Audit and security", "security", may("audit.view"))]},
    hub: {t: "You", segs: [
      {k: "inbox", l: "Notifications", base: "tools", after: () => tools(/^Notifications/)}, {k: "account", l: "Account", base: "tools", after: () => tools(/$^/)}]}
  };
  function signedIn() { return typeof ME !== "undefined" && !!ME; }
  const MAP = {ov: ["today"], cal: ["plan", "cal"], mysch: ["plan", "list"], approvals: ["plan", "approvals"], pr: ["progress", "prog"], pi: ["progress", "status"], targets: ["progress", "targets"],
    dt: ["progress", "detail"], sl: ["progress", "schools"], gps: ["travel", "trip"], tools: ["hub", "inbox"], inbox: ["hub", "inbox"], usr: ["admin", "users"]};
  // Addresses from earlier versions still open the right page.
  const OLD = {"plan/targets": ["progress", "targets"], "hub/insights": ["manage", "overview"], "hub/reports": ["manage", "reports"], "hub/admin": ["admin", "users"]};
  let cur = {tab: "today", seg: "home", arg: ""};
  window.pageNow = () => ({...cur});
  const label = seg => seg.k === "staff" && !can("report.view") ? "My scorecard" : seg.l;
  function title() {
    const h = q(".top h1"), n = signedIn() ? String(ME.name || ME.email || "").split(" ")[0] : "", seg = T[cur.tab].segs.find(s => s.k === cur.seg), text = cur.tab === "today" ? "Hello" + (n ? ", " + n : "") + " 👋" : label(seg);
    if (h.textContent !== text) h.textContent = text;
    const t = (cur.arg && ["schools", "targets", "staff"].includes(cur.seg) ? cur.arg + " · " : "") + (cur.tab === "today" ? "Today" : label(seg)) + " · EIMCTA Operations Suite"; if (document.title !== t) document.title = t;
  }
  // The school page and the target dates page share one section, so a chosen school keeps the same look in both.
  function school(name, first) {
    $("sl").dataset.mode = first; $("slTitle").textContent = first === "t" ? "Target dates" : "Schools";
    const same = schoolKey($("ss").value) === schoolKey(name), was = tab; $("ss").value = name || "";
    setTab(first === "t" ? "t" : name ? (same && was !== "t" ? was : "o") : "p"); schoolView();
  }
  pickSchool = name => go("progress", cur.seg === "targets" ? "targets" : "schools", name);
  const hash = (t, s, a) => "#" + (t === "today" ? "today" : t + "/" + s + (a ? "/" + encodeURIComponent(a) : ""));
  function go(tab, seg, arg, how) {
    const old = OLD[tab + "/" + seg]; if (old) [tab, seg] = old;
    let tb = T[tab] || T.today, S = tb.segs.find(s => s.k === seg && (!s.only || s.only())) || tb.segs.find(s => !s.only || s.only());
    if (!S) { tab = "today"; tb = T.today; S = tb.segs[0]; }
    if (tb === T.today) tab = "today"; if (seg && S.k !== seg) arg = "";
    const next = {tab, seg: S.k, arg: arg || ""}, moved = next.tab !== cur.tab || next.seg !== cur.seg || next.arg !== cur.arg, y = window.scrollY; cur = next;
    ORIG(S.base); if (S.after) S.after(cur.arg);
    title(); $("hubAcct").style.display = tab === "hub" && S.k === "account" ? "" : "none";
    $("fab").style.display = tab === "today" || (tab === "plan" && ["cal", "list"].includes(S.k)) ? "" : "none";
    const sb = $("segbar"), list = tb.segs.filter(s => s.l && (!s.only || s.only()));
    sb.style.display = list.length > 1 ? "" : "none";
    sb.innerHTML = list.map(s => `<button type="button" data-seg="${s.k}" class="${s.k === S.k ? "on" : ""}"${s.k === S.k ? ' aria-current="page"' : ""}>${label(s)}</button>`).join("");
    const onSeg = sb.querySelector(".on"); if (onSeg) sb.scrollLeft = onSeg.offsetLeft - (sb.clientWidth - onSeg.offsetWidth) / 2;
    const at = hash(cur.tab, cur.seg, cur.arg);
    if ((how !== "same" || old) && location.hash !== at) try { history[how === "replace" || how === "same" || !signedIn() ? "replaceState" : "pushState"](null, "", at); } catch (e) {}
    window.scrollTo(0, how === "same" && !moved ? y : 0); syncDrawer(); markDrawer(); branchLabel();
  }
  // Read the address: #plan/list, #progress/schools/ABM%20School, #admin/security/backups. Used on start, on Back and after sign-in.
  function route(how, text) {
    const p = (text === undefined ? location.hash : text).replace(/^#/, "").split("/"); let arg = p.slice(2).join("/"); try { arg = decodeURIComponent(arg); } catch (e) {}
    const m = !T[p[0]] && MAP[p[0]]; m ? go(m[0], m[1], "", how) : go(T[p[0]] ? p[0] : "today", p[1], arg, how);
  }
  window.goPage = (tab, seg, ...arg) => go(tab, seg, arg.join("/"));
  window.addEventListener("popstate", () => { if (!signedIn()) return; const d = document.querySelector("dialog[open]");
    if (d && d.dataset.was !== undefined && !closeForm(d)) { history.pushState(null, "", hash(cur.tab, cur.seg, cur.arg)); return; }   // stay on the form that is being filled in
    if (d && d.open) d.close(); route("same"); });
  window.show = id => { const m = MAP[id] || ["today"]; go(m[0], m[1]); };
  // elements
  const ic = {
    today: '<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    plan: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18"/>',
    travel: '<path d="M12 21s7-6.2 7-11a7 7 0 0 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>',
    progress: '<path d="M5 20V10M12 20V4M19 20v-7"/>',
    hub: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>'};
  const BN = [["today", "home", "Today", ic.today], ["plan", "", "Work", ic.plan], ["travel", "", "Travel", ic.travel], ["progress", "schools", "Schools", '<path d="M3 10l9-6 9 6-9 6z"/><path d="M7 12.500V17c0 1.200 2.200 2.500 5 2.500s5-1.300 5-2.500v-4.500"/>'], ["", "", "More", ic.hub]];
  const bn = document.createElement("nav"); bn.id = "bnav"; bn.setAttribute("aria-label", "Main pages");
  bn.innerHTML = BN.map(b => `<button type="button" data-tab="${b[0]}" data-to="${b[1]}"${b[0] ? "" : ' aria-haspopup="true"'}><svg viewBox="0 0 24 24" aria-hidden="true">${b[3]}</svg><span>${b[2]}</span></button>`).join("");
  document.body.appendChild(bn);
  bn.onclick = e => { const b = e.target.closest("button"); if (b) b.dataset.tab ? go(b.dataset.tab, b.dataset.to) : drawerOpen(b); };
  const sb = document.createElement("div"); sb.id = "segbar"; sb.setAttribute("role", "navigation"); sb.setAttribute("aria-label", "Pages in this group"); q(".top").after(sb);
  sb.onclick = e => { const b = e.target.closest("[data-seg]"); if (b) go(cur.tab, b.dataset.seg); };
  const fab = document.createElement("button"); fab.id = "fab"; fab.textContent = "+"; fab.setAttribute("aria-label", "Book a schedule");
  fab.onclick = () => $("newbk").click(); document.body.appendChild(fab);
  const hdr = document.createElement("div"); hdr.className = "hdr";
  hdr.innerHTML = '<button class="iconbtn" id="rfBtn" aria-label="Refresh" title="Refresh dashboard"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 7v5h-5M20 12a8 8 0 1 1-2.35-5.66L20 9"/></svg></button><button class="iconbtn" id="bellBtn" aria-label="Notifications" title="Open notifications"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg><span id="bellN" style="display:none"></span></button>';
  q(".top .acts2").appendChild(hdr);

  // Branch of the signed-in user, shown as a label (it does not filter anything).
  const bp = document.createElement("span"); bp.id = "branchPill"; bp.hidden = true; q(".top .acts2").prepend(bp);
  const branchLabel = () => { const t = typeof ME !== "undefined" && ME ? ME.branch || (ME.role === "admin" ? "All branches" : "") : "";
    if (bp.dataset.t === t) return; bp.dataset.t = t; bp.hidden = !t; bp.title = "Your branch";
    bp.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + ic.travel + '</svg><span></span>'; bp.lastChild.textContent = t; };

  // Give the dashboard action row consistent, legible icon-led controls.
  const printAction = q(".top .acts2 button[onclick*='print']");
  if (printAction) printAction.innerHTML = '<svg class="actionIcon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 8V3h10v5M7 17H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M7 14h10v7H7z"/><path d="M17 11h.01"/></svg><span>Print / PDF</span>';
  $("rf").innerHTML = '<svg class="actionIcon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 7v5h-5M20 12a8 8 0 1 1-2.35-5.66L20 9"/></svg><span>Refresh</span>';
  $("newbk").innerHTML = '<svg class="actionIcon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><span>Book a schedule</span>';

  $("rfBtn").onclick = () => $("rf").click(); $("bellBtn").onclick = () => go("hub", "inbox");
  const acct = document.createElement("section"); acct.id = "hubAcct"; acct.style.display = "none";
  acct.innerHTML = "<h2>Account</h2>"; const accountControls = $("me"); acct.appendChild(accountControls); acct.insertAdjacentHTML("beforeend", '<p class="sub">Used a shared computer or lost a phone? This signs you out on every device, this one too.</p><button type="button" class="ghost" id="outAll">Sign out on all devices</button>'); q("main").appendChild(acct);
  $("outAll").onclick = async () => { if (!confirm("Sign out on every device?")) return; const j = await post({action: "signOut", everywhere: true}); if (!j.ok) return alert(j.error || "Could not sign out everywhere."); signOut("You are signed out on every device."); };
  document.querySelectorAll("button").forEach(b => { if (b !== $("signout") && /^(sign out|log out|logout)$/i.test((b.textContent || "").trim())) b.remove(); });
  const DI = {check:'<circle cx="12" cy="12" r="9"/><path d="M8 12.500l3 3 5-6"/>',shield:'<path d="M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',layers:'<path d="M12 3l9 5-9 5-9-5zM3 12.500l9 5 9-5M3 17l9 5 9-5"/>',trophy:'<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 5H3c0 4 1.500 5.500 4.300 5.800M17 5h4c0 4-1.500 5.500-4.300 5.800M12 14v4M8 21h8M9.500 18h5"/>',search:'<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',home:'<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',cal:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18"/>',list:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18M7 14h10M7 17.500h6"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',pin:'<path d="M12 21s7-6.2 7-11a7 7 0 0 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>',route:'<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h7a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h7"/>',coin:'<circle cx="12" cy="12" r="9"/><path d="M9 8h6M9 11h6M9 8c4 0 4 5 0 5l4 3"/>',bars:'<path d="M5 20V10M12 20V4M19 20v-7"/>',pie:'<path d="M21 12A9 9 0 1 1 12 3v9z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15z"/>',rows:'<path d="M4 6h16M4 12h16M4 18h10"/>',school:'<path d="M3 10l9-6 9 6-9 6z"/><path d="M7 12.5V17c0 1.2 2.2 2.5 5 2.5s5-1.300 5-2.500v-4.500"/>',bell:'<path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21h4"/>',pulse:'<path d="M3 12h4l3-8 4 16 3-8h4"/>',doc:'<path d="M7 3h8l4 4v14H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>',gear:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.100 2.100M17 17l2.100 2.100M19.100 4.900L17 7M7 17l-2.100 2.100"/>',user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>'};
  // Icon beside each page heading, chosen from its title. Styling only: the title text is not changed.
  const HI = [[/^what needs you/i, "pulse"], [/^overall performance|^by branch|^all staff|^work in this/i, "bars"], [/decision|own requests|approval|reviewer/i, "check"], [/daily report|reports from staff/i, "doc"], [/signed in|sign-in|role may|access/i, "user"], [/activity log|recovery/i, "doc"], [/^at a glance|tracker|completion by program|program detail/i, "layers"], [/overall progress|status breakdown|branch comparison|planned vs/i, "bars"], [/ranking|leaderboard/i, "trophy", "#D98200"],
    [/closing soon|target/i, "clock"], [/calendar|jobs|^schedule/i, "cal"], [/lookup|branches, schools/i, "school"], [/trip|travel|distance|visit/i, "pin"], [/claim|cost/i, "coin"], [/user|account|workload/i, "user"],
    [/notification/i, "bell"], [/report|review|audit/i, "doc"], [/search/i, "search"], [/attention/i, "pulse"], [/backup|admin/i, "gear"]];
  const headIcons = () => document.querySelectorAll("main h2:not([data-ic])").forEach(h => {
    const t = h.textContent.trim(), m = HI.find(x => x[0].test(t)); if (!m) return;
    h.dataset.ic = m[1]; if (m[2]) h.style.setProperty("--icc", m[2]);
    h.style.setProperty("--ic", 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + DI[m[1]] + '</svg>') + '")');
  });
  // tables to cards
  let raf; const card = () => document.querySelectorAll("table:not(.tt):not(.diff table)").forEach(t => {
    const rows = [...t.rows], hr = rows.find(r => r.querySelector("th")); if (!hr) return;
    const hs = [...hr.cells].map(c => c.textContent.trim()); t.classList.add("cardify");
    rows.forEach(r => { if (r !== hr) [...r.cells].forEach((c, i) => { if (!c.dataset.l && hs[i]) c.dataset.l = hs[i]; }); });
  });
  new MutationObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { card(); headIcons(); }); }).observe(document.body, {childList: true, subtree: true});
  card(); headIcons();
  setInterval(() => {
    const n = (typeof TOOL_NOTIFICATIONS !== "undefined" ? TOOL_NOTIFICATIONS : []).filter(x => !x.readAt).length, b = $("bellN");
    b.textContent = n > 9 ? "9+" : n; b.style.display = n ? "" : "none"; syncDrawer(); title(); branchLabel();
  }, 3000);
  // Right-side feature drawer (ChatGPT-style navigation).
  const segOf = x => T[x.tab].segs.find(s => s.k === x.seg);
  // Pages inside a group that have no line of their own light up the closest one.
  const NEAR = {"travel/history": "travel/trip", "progress/status": "progress/prog", "progress/detail": "progress/prog"};
  const drawerItems = [
    {head:"WORK"},
    {label:"Today",tab:"today",seg:"home",icon:"home"},
    {label:"Calendar",tab:"plan",seg:"cal",icon:"cal"},
    {label:"Schedule",tab:"plan",seg:"list",icon:"list"},
    {label:"Daily report",tab:"plan",seg:"daily",icon:"doc"},
    {label:"Approvals",tab:"plan",seg:"approvals",icon:"check"},
    {head:"TRAVEL"},
    {label:"Trips",tab:"travel",seg:"trip",icon:"pin"},
    {label:"Claims",tab:"travel",seg:"claims",icon:"coin"},
    {head:"SCHOOL PROGRAMS"},
    {label:"Programs",tab:"progress",seg:"prog",icon:"layers"},
    {label:"Schools",tab:"progress",seg:"schools",icon:"school"},
    {label:"Target dates",tab:"progress",seg:"targets",icon:"clock"},
    {head:"MANAGEMENT"},
    {label:"Management dashboard",tab:"manage",seg:"overview",icon:"bars"},
    {label:"Staff scorecards",tab:"manage",seg:"staff",icon:"pie"},
    {label:"Reports",tab:"manage",seg:"reports",icon:"rows"},
    {head:"ADMIN"},
    {label:"Users and roles",tab:"admin",seg:"users",icon:"user"},
    {label:"Lists and distances",tab:"admin",seg:"lists",icon:"gear"},
    {label:"Audit and security",tab:"admin",seg:"security",icon:"shield"}
  ];
  const shade = document.createElement("div"); shade.id = "featureShade";
  const panel = document.createElement("aside"); panel.id = "featureDrawer"; panel.setAttribute("aria-label","Dashboard features");
  panel.innerHTML = '<div class="drawerHead"><div class="drawerBrand"><img src="./logo.jpg" alt="EIMCTA company logo"><div><b>EIMCTA Operations Suite</b><small>by EIMCTA</small></div></div><button type="button" id="drawerClose" aria-label="Close menu">×</button></div><button type="button" class="drawerUser" id="drawerUser" data-dtab="hub" data-dseg="account" title="Open account"></button><nav id="drawerLinks"></nav><div class="drawerFoot">EIMCTA · Dashboard</div>';
  function markDrawer(){
    const at = cur.tab + "/" + cur.seg, line = NEAR[at] || at;
    document.querySelectorAll("#drawerLinks .drawerLink").forEach(b => {
      const on = b.dataset.dtab + "/" + b.dataset.dseg === line; b.classList.toggle("on", on); if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); if (!on) return;
      const g = b.closest(".dgroup"); if (g.classList.contains("collapsed")) { g.classList.remove("collapsed"); g.querySelector(".dgHead").setAttribute("aria-expanded", "true"); }
      const box = b.closest("#drawerLinks"), top = b.getBoundingClientRect().top - box.getBoundingClientRect().top; if (top < 0 || top > box.clientHeight - b.offsetHeight) box.scrollTop += top - box.clientHeight / 2;
    });
    document.querySelectorAll("#bnav button").forEach(b => { const on = b.dataset.tab === cur.tab || (!b.dataset.tab && ["manage", "admin", "hub"].includes(cur.tab)); b.classList.toggle("on", on); if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
  }
  function renderDrawer(){
    const host = panel.querySelector("#drawerLinks");
    const items = drawerItems.filter(x => x.head || !segOf(x).only || segOf(x).only()), groups = [];
    items.forEach(x => { if (x.head) groups.push({head: x.head, rows: []}); else (groups[groups.length - 1] || groups[groups.push({head: "", rows: []}) - 1]).rows.push(x); });
    groups.splice(0, groups.length, ...groups.filter(g => g.rows.length));
    let saved = {}; try { saved = JSON.parse(localStorage.getItem("eimcta_nav_closed") || "{}"); } catch(e) {}
    const chev = '<svg class="dgChev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
    host.innerHTML = groups.map(g => {
      const closed = !!saved[g.head];
      return '<div class="dgroup'+(closed?' collapsed':'')+'" data-g="'+g.head+'"><button type="button" class="dgHead" aria-expanded="'+(!closed)+'"><span>'+g.head+'</span>'+chev+'</button><div class="dgItems"><div class="dgIn">'+g.rows.map(x => '<button type="button" class="drawerLink" data-dtab="'+x.tab+'" data-dseg="'+x.seg+'" title="'+label({...segOf(x), l: x.label})+'"><span class="drawerIcon"><svg viewBox="0 0 24 24">'+DI[x.icon]+'</svg></span><span>'+label({...segOf(x), l: x.label})+'</span></button>').join("")+'</div></div></div>';
    }).join("");
    const me = typeof ME !== "undefined" && ME ? (ME.name || ME.email || "Signed in") : "Your workspace";
    const rl = signedIn() && ME.role ? ROLE_LBL[ME.role] || ME.role : "Staff";
    panel.querySelector("#drawerUser").innerHTML = '<span class="av"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.500" r="4"/><path d="M4 21c0-4.500 3.600-7 8-7s8 2.500 8 7z"/></svg></span><span class="un"><span>'+me.replace(/[<>&]/g,"")+'</span><small>'+rl+'</small></span><svg class="uc" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
    markDrawer();
  }
  // The desktop sidebar is visible by default, so populate it immediately.
  // Refresh only when the signed-in identity or role changes after login.
  let renderedDrawerIdentity = null;
  function syncDrawer(){
    const user = typeof ME !== "undefined" && ME ? (ME.name || ME.email || "Signed in") : "Your workspace";
    const role = typeof ME !== "undefined" && ME ? ME.role || "" : "";
    const identity = user + "|" + role + "|" + (signedIn() && ME.permissions || []).length;
    if (identity !== renderedDrawerIdentity) {
      renderedDrawerIdentity = identity;
      renderDrawer();
    }
  }
  syncDrawer();
  let opener = null;
  function drawerOpen(from){syncDrawer();opener=from&&from.focus?from:menuBtn;shade.classList.add("open");panel.classList.add("open");document.body.classList.add("drawer-open");menuBtn.setAttribute("aria-expanded","true");$("drawerClose").focus();}
  function drawerClose(){if(!panel.classList.contains("open"))return;shade.classList.remove("open");panel.classList.remove("open");document.body.classList.remove("drawer-open");menuBtn.setAttribute("aria-expanded","false");if(opener&&opener.offsetParent)opener.focus();}
  // Keep the keyboard inside the menu while it covers the page.
  panel.addEventListener("keydown",e=>{if(e.key!=="Tab"||!panel.classList.contains("open"))return;const f=[...panel.querySelectorAll("button")].filter(x=>x.offsetParent),a=f[0],z=f[f.length-1];if(e.shiftKey&&document.activeElement===a){e.preventDefault();z.focus();}else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus();}});
  document.body.append(shade,panel);
  const menuBtn = document.createElement("button"); menuBtn.type="button"; menuBtn.id="featureMenuBtn"; menuBtn.className="iconbtn"; menuBtn.setAttribute("aria-label","Open menu"); menuBtn.innerHTML='<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg>';
  q(".topbar").appendChild(menuBtn); menuBtn.setAttribute("aria-expanded","false"); menuBtn.addEventListener("click",()=>drawerOpen(menuBtn));
  shade.addEventListener("click",drawerClose); panel.querySelector("#drawerClose").addEventListener("click",drawerClose);
  panel.addEventListener("click",e=>{const h=e.target.closest(".dgHead");if(h){const g=h.parentNode,c=g.classList.toggle("collapsed");h.setAttribute("aria-expanded",!c);let s={};try{s=JSON.parse(localStorage.getItem("eimcta_nav_closed")||"{}");}catch(x){}s[g.dataset.g]=c;try{localStorage.setItem("eimcta_nav_closed",JSON.stringify(s));}catch(x){}return;}
    const b=e.target.closest("[data-dtab]");if(!b)return;go(b.dataset.dtab,b.dataset.dseg);drawerClose();});
  document.addEventListener("keydown",e=>{if(e.key==="Escape")drawerClose();});
  // After the first load of a sign-in the role is known, so open the page in the address. Later loads redraw the page that is open.
  const LOAD = window.load; let routed = null;
  const afterLoad = () => {
    if (!signedIn()) { routed = null; return; }
    if (routed !== TOK) { routed = TOK; route("replace", location.hash.length > 1 ? undefined : START_HASH); }
    else if (["daily", "approvals", "manage", "staff", "mreports", "security"].includes((T[cur.tab].segs.find(s => s.k === cur.seg) || {}).base)) go(cur.tab, cur.seg, cur.arg, "same");
  };
  window.load = async function () { await LOAD(); afterLoad(); };
  if (firstLoad) firstLoad.then(afterLoad);   // already signed in: this load started before this file was read
  $("rf").onclick = window.load;
  renderDrawer(); if (!signedIn()) { ORIG("ov"); title(); markDrawer(); $("segbar").style.display = "none"; }
})();