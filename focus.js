/* "What needs you now" and the search box. Load AFTER redesign.js.
   Read-only: it looks at records the page may already see and opens the existing pages and forms.
   Nothing is saved, approved or sent from here. The rules are fixed and listed in the panel itself. */
(function () {
  const $id = id => document.getElementById(id), DAY = 864e5, first = () => matchMedia("(max-width:767px)").matches ? 2 : 3;
  const signedIn = () => typeof ME !== "undefined" && !!ME && !!TOK;
  const low = v => String(v || "").trim().toLowerCase();
  const plural = (n, one, many) => n + " " + (n === 1 ? one : many || one + "s");
  const at = d => new Date(d + "T00:00:00");
  const daysTo = d => Math.round((at(d) - at(isoToday())) / DAY);
  const nice = d => at(d).toLocaleDateString("en-GB", {weekday: "short", day: "numeric", month: "short"});
  const day = d => daysTo(d) === 0 ? "today" : daysTo(d) === 1 ? "tomorrow" : nice(d);
  const ago = d => { const n = -daysTo(d); return n === 1 ? "yesterday" : n + " days ago"; };
  const store = {
    get(k, or) { try { return JSON.parse(localStorage.getItem(k)) || or; } catch (e) { return or; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  const mine = () => low(ME.email);
  const svg = p => '<svg viewBox="0 0 24 24" aria-hidden="true">' + p + "</svg>";
  const ICON = {
    report: '<path d="M7 3h8l4 4v14H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>', target: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="M8 12.500l3 3 5-6"/>', money: '<rect x="3" y="6" width="18" height="12" rx="3"/><circle cx="12" cy="12" r="2.500"/>',
    trip: '<path d="M12 21s7-6.200 7-11a7 7 0 0 0-14 0c0 4.800 7 11 7 11z"/><circle cx="12" cy="10" r="2.500"/>', team: '<circle cx="9" cy="8" r="3.500"/><path d="M2.500 20c0-3.600 3-5.500 6.500-5.500s6.500 1.900 6.500 5.500M16 5a3.500 3.500 0 0 1 0 6.500M18 14.800c2.200.700 3.500 2.300 3.500 5.200"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>'
  };

  /* ---------- opening existing pages ---------- */
  const page = (tab, seg, arg) => goPage(tab, seg, arg || "");
  const openSchool = name => { $id("spsearch").value = ""; page("progress", "schools", name); };
  const openProgram = i => { page("progress", "detail"); $id("sel").value = String(i); detail(); };
  const book = school => { show("cal"); openBook(isoToday()); const s = $id("f_school"); if (school && s) { const o = [...s.options].find(x => schoolKey(x.value) === schoolKey(school)); if (o) { s.value = o.value; s.dispatchEvent(new Event("change", {bubbles: true})); $id("bk").dataset.was = formState($id("bk")); } } };
  const openApprovals = () => page("plan", "approvals");

  /* ---------- extra records the panel needs, read once for each data load ---------- */
  let seen = null, extra = {};
  function readExtra() {
    if (!signedIn() || seen === DATA) return;
    const forData = seen = DATA; extra = {tracks: "wait", claims: "wait"};
    const done = (k, v) => { if (seen === forData) { extra[k] = v; queue(); } };
    loadDataSectionIntoDATA("tracks").then(() => done("tracks", "ok"), () => done("tracks", "failed"));
    // Super admin is not asked for daily reports, so nothing is checked for that role.
    if (ME.role !== "admin") post({action: "getDataSection", section: "dailyReports"}).then(r => { if (seen === forData && r && r.ok) { DATA.__daily = r.data; done("daily", "ok"); } });
    post({action: "getDataSection", section: "costClaims"}).then(r => {
      if (seen !== forData) return;
      if (!r || !r.ok) return done("claims", "failed");
      TOOL_CLAIMS = r.data || []; done("claims", "ok");
    }, () => done("claims", "failed"));
    setTimeout(() => { if (seen === forData) { extra.late = true; queue(); } }, 15000);
  }

  /* ---------- the rules ---------- */
  const stepsLeft = t => {
    const p = programs.find(x => low(x.name) === low(t.program)), s = p && p.schools.find(x => schoolKey(x.name) === schoolKey(t.school));
    return s ? s.vals.filter(v => score(v) !== 1).length : null;
  };
  function collect() {
    const out = [], today = isoToday(), me = mine(), role = ME.role, isMe = b => b.assigneeEmail ? low(b.assigneeEmail) === me : low(b.assigneeName || b.consultant) === low(ME.name);
    const live = (DATA.__schedules || []).filter(b => b.date && !/cancel/i.test(b.status || ""));
    if (Array.isArray(DATA.__visitReports) && Array.isArray(DATA.__missedReasons)) {
      const has = new Set(DATA.__visitReports.map(r => r.scheduleId)), gap = live.filter(b => b.date < today && !has.has(b.id) && !missedReason(b.id));
      gap.filter(isMe).sort((a, b) => a.date.localeCompare(b.date)).forEach(b => out.push({id: "report:" + b.id, rank: 100 - daysTo(b.date) / 1000, tone: "red", icon: "report", title: "Write the visit report for " + b.school,
        why: "Your visit was " + ago(b.date) + " (" + nice(b.date) + ") and no report is saved.", act: "Write report", run: () => openVisitReport(b.id)}));
      const team = gap.filter(b => !isMe(b));
      if (team.length && role !== "consultant") { const who = [...new Set(team.map(b => b.assigneeName || b.consultant || "Unassigned"))];
        out.push({id: "team:" + team.length + ":" + today, rank: 60, tone: "amber", icon: "team", title: plural(team.length, "team visit") + (team.length === 1 ? " has" : " have") + " no report",
          why: "Assigned to " + who.slice(0, 2).join(" and ") + (who.length > 2 ? " and " + plural(who.length - 2, "other") : "") + ". The visit date has passed.", act: "See schedule", run: () => page("plan", "list")}); }
    }
    if (extra.daily === "ok") {
      const d = DATA.__daily, sent = new Set(d.rows.filter(r => low(r.email) === me).map(r => r.date)), back = n => { const x = at(today); x.setDate(x.getDate() - n); return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0"); };
      const gaps = []; for (let i = 1; i <= d.editDays; i++) { const x = back(i); if (d.start && x >= d.start && !d.off.includes(at(x).getDay()) && !sent.has(x)) gaps.push(x); }
      if (gaps.length) out.push({id: "daily:" + gaps.join(), rank: 70, tone: "amber", icon: "report", title: gaps.length === 1 ? "Daily report not sent for " + nice(gaps[0]) : plural(gaps.length, "daily report") + " not sent", why: "Reports can be sent for the last " + d.editDays + " days only.", act: "Open daily report", run: () => page("plan", "daily")});
    }
    if (Array.isArray(DATA.__travelRequests)) {
      if (["admin", "cro"].includes(role)) {
        const q = DATA.__travelRequests.filter(x => x.status === "Waiting for Approval" && (role === "admin" || low(x.email) !== me)), soon = q.map(x => x.date).filter(Boolean).sort()[0];
        if (q.length) out.push({id: "travel:" + q.map(x => x.id).join(), rank: soon && soon <= today ? 95 : 85, tone: "blue", icon: "check", title: plural(q.length, "travel request") + (q.length === 1 ? " is" : " are") + " waiting for you",
          why: "Staff cannot save a trip until it is approved." + (soon ? " The earliest trip " + (soon < today ? "was " : "is ") + day(soon) + "." : ""), act: "Review requests", run: openApprovals});
      }
      DATA.__travelRequests.filter(x => low(x.email) === me && x.status === "Approved" && !x.tripId && x.date && x.date <= today && daysTo(x.date) > -31).forEach(x => out.push({id: "trip:" + x.id, rank: 50, tone: "green", icon: "trip",
        title: "Save your trip to " + ((x.clients || []).join(", ") || "the client"), why: "It was approved for " + nice(x.date) + " and is not saved yet, so it cannot be claimed.", act: "Open Trip", run: () => page("travel", "trip")}));
    }
    if (extra.claims === "ok") {
      if (["admin", "branch_admin"].includes(role)) {
        const c = TOOL_CLAIMS.filter(r => !mineClaim(r)), sub = c.filter(r => r[9] === "Submitted"), pay = c.filter(r => r[9] === "Approved");
        const names = l => { const n = [...new Set(l.map(r => String(r[2] || "")).filter(Boolean))]; return n.slice(0, 2).join(" and ") + (n.length > 2 ? " and " + plural(n.length - 2, "other") : ""); };
        const sum = l => "Rs. " + l.reduce((a, r) => a + (Number(String(r[8]).replace(/[^\d.]/g, "")) || 0), 0).toLocaleString("en-IN");
        if (sub.length) out.push({id: "claims:" + sub.map(r => r[0]).join(), rank: 80, tone: "blue", icon: "money", title: plural(sub.length, "travel claim") + " to review", why: "From " + names(sub) + ", " + sum(sub) + " in total. Nothing is paid until you decide.", act: "Review claims", run: openApprovals});
        if (pay.length) out.push({id: "pay:" + pay.map(r => r[0]).join(), rank: 65, tone: "blue", icon: "money", title: plural(pay.length, "approved claim") + " not marked paid", why: "For " + names(pay) + ", " + sum(pay) + " in total.", act: "Open approvals", run: openApprovals});
      }
      if (extra.tracks === "ok") {
        const used = new Set(TOOL_CLAIMS.filter(r => r[9] !== "Rejected").flatMap(r => String(r[5] || "").split(",").map(x => x.trim()))), t = (DATA.__tracks || []).filter(x => low(x.email) === me && !used.has(String(x.id)));
        if (t.length) out.push({id: "claim:" + t.map(x => x.id).join(), rank: 40, tone: "green", icon: "money", title: plural(t.length, "trip") + " you can claim", why: "Saved but not claimed: " + t.reduce((a, x) => a + (Number(x.km) || 0), 0).toFixed(1) + " km.", act: "Open claims", run: () => page("travel", "claims")});
      }
    }
    (DATA.__targets || []).filter(t => t.close && daysTo(t.close) <= 14 && daysTo(t.close) >= -30).forEach(t => {
      const n = daysTo(t.close), left = stepsLeft(t); if (left === 0 || (left === null && n < 0)) return;
      const next = live.filter(b => schoolKey(b.school) === schoolKey(t.school) && b.date >= today && !/done/i.test(b.status || "") && (n < 0 || b.date <= t.close)).sort((a, b) => a.date.localeCompare(b.date))[0];
      const when = n < 0 ? "closed " + ago(t.close) : n === 0 ? "closes today" : "closes in " + plural(n, "day");
      out.push({id: "target:" + (t.id || t.school + t.program) + ":" + t.close, rank: n < 0 ? 88 : n <= 3 ? 90 - n : 75 - n, tone: n <= 3 ? "red" : "amber", icon: "target", title: t.program + " at " + t.school + " " + when,
        why: (left === null ? "" : plural(left, "step") + (left === 1 ? " is" : " are") + " not done. ") + (next ? "The next visit is " + day(next.date) + "." : n < 0 ? "No visit is booked." : "No visit is booked before it closes."),
        act: next ? "Open school" : "Book a visit", run: () => next ? openSchool(t.school) : book(t.school)});
    });
    return out.sort((a, b) => b.rank - a.rank || a.title.localeCompare(b.title));
  }

  /* ---------- the panel ---------- */
  const panel = document.createElement("section"); panel.id = "focusPanel"; panel.className = "focus-panel"; panel.setAttribute("aria-labelledby", "focusTitle");
  panel.innerHTML = '<div class="focus-head"><h2 id="focusTitle">What needs you now</h2><span class="focus-note" id="focusNote" role="status"></span></div><div class="focus-list" id="focusList"></div><div class="focus-foot"><button type="button" class="ghost sm" id="focusMore" hidden></button><button type="button" class="ghost sm" id="focusBack" hidden></button>' +
    '<details class="how-counted"><summary>How is this chosen?</summary><p>Fixed rules sort your own records; no AI is used and nothing is sent or changed for you. The order is: your missing visit reports, approvals others are waiting for, targets that closed in the last 30 days or close in the next 14 with steps not done, claims, daily reports you have not sent, team reports, then your own trips. Something urgent, such as a target closing within 3 days, moves up. “Later” hides an item until tomorrow on this device only.</p></details></div>';
  $id("ov").prepend(panel);
  let all = false, items = [], timer;
  const laterKey = () => "eimcta_later_" + mine();
  const hidden = () => { const l = store.get(laterKey(), {}), t = isoToday(); return Object.fromEntries(Object.entries(l).filter(([, d]) => d === t)); };
  function draw() {
    if (!signedIn()) { panel.hidden = true; items = []; return; }
    panel.hidden = false; readExtra();
    const later = hidden(), found = collect(); items = found.filter(x => !later[x.id]);
    const put = found.length - items.length, ready = Array.isArray(DATA.__visitReports) && Array.isArray(DATA.__missedReasons) && Array.isArray(DATA.__travelRequests), busy = !extra.late && (!ready || extra.claims === "wait" || extra.tracks === "wait");
    const missing = [(!Array.isArray(DATA.__visitReports) || !Array.isArray(DATA.__missedReasons)) && "visit reports", !Array.isArray(DATA.__travelRequests) && "travel requests", extra.claims !== "ok" && "claims", extra.tracks !== "ok" && "trips"].filter(Boolean);
    const failed = !busy && missing.length ? "Could not check: " + missing.join(", ") + ". " : "";
    const list = all ? items : items.slice(0, first()), sig = JSON.stringify([list.map(x => [x.id, x.title, x.why]), items.length, put, busy, failed, all]);
    if (panel.dataset.sig === sig) return; panel.dataset.sig = sig;
    $id("focusNote").textContent = busy ? "Still checking your records…" : failed + (items.length > list.length ? "Showing the first " + list.length + " of " + items.length : items.length ? plural(items.length, "item") : "");
    const keep = panel.contains(document.activeElement) && document.activeElement.dataset.fid ? [document.activeElement.dataset.fid, document.activeElement.dataset.kind] : null;
    $id("focusList").innerHTML = list.map(x => `<article class="focus-item ${x.tone}"><span class="focus-ic">${svg(ICON[x.icon])}</span><div class="focus-tx"><b>${esc(x.title)}</b><p>${esc(x.why)}</p></div><div class="focus-do"><button type="button" data-kind="do" data-fid="${esc(x.id)}">${esc(x.act)}</button><button type="button" class="ghost" data-kind="later" data-fid="${esc(x.id)}" aria-label="${esc("Later: " + x.title)}">Later</button></div></article>`).join("") ||
      (busy ? "" : `<p class="focus-clear">${svg(ICON.check)}<span>${failed ? "Nothing found in the records that could be checked." : put ? "Nothing else needs you today." : "Nothing needs you right now."}</span></p>`);
    const more = $id("focusMore"), back = $id("focusBack");
    more.hidden = items.length <= first(); more.textContent = all ? "Show fewer" : "Show all " + items.length; more.setAttribute("aria-expanded", String(all));
    back.hidden = !put; back.textContent = "Bring back " + plural(put, "hidden item");
    if (keep) { const b = [...panel.querySelectorAll("[data-fid]")].find(e => e.dataset.fid === keep[0] && e.dataset.kind === keep[1]); if (b) b.focus(); }
  }
  const queue = () => { clearTimeout(timer); timer = setTimeout(() => { try { draw(); } catch (e) { panel.hidden = true; console.warn("Focus panel:", e); } }, 60); };
  panel.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.id === "focusMore") { all = !all; return draw(); }
    if (b.id === "focusBack") { store.set(laterKey(), {}); draw(); $id("focusTitle").scrollIntoView({block: "nearest"}); return; }
    const x = items.find(i => i.id === b.dataset.fid); if (!x) return;
    if (b.dataset.kind === "later") { store.set(laterKey(), Object.assign(hidden(), {[x.id]: isoToday()})); draw(); const n = panel.querySelector("#focusList button") || $id("focusBack"); if (n) n.focus(); }
    else x.run();
  });
  // Redraw whenever the page redraws the records the rules use.
  ["render", "renderTools", "renderTravelWorkflow", "renderVisitReportFeed", "renderMySchedulePage", "meUi"].forEach(n => { const f = window[n]; if (typeof f === "function") window[n] = function () { const r = f.apply(this, arguments); queue(); return r; }; });

  /* ---------- one search box ---------- */
  const mac = /Mac|iPhone|iPad/.test(navigator.platform || ""), openers = [];
  const opener = (cls, inner) => { const b = document.createElement("button"); b.type = "button"; b.className = cls; b.setAttribute("aria-label", "Search or jump to a page, school or action"); b.title = "Search or jump to"; b.innerHTML = svg(ICON.search) + inner; b.onclick = () => openFind(); openers.push(b); return b; };
  $id("drawerUser").after(opener("find-open", "<span>Search or jump to</span><kbd>" + (mac ? "⌘K" : "Ctrl K") + "</kbd>"));
  $id("featureMenuBtn").before(opener("iconbtn find-top", ""));
  const dlg = document.createElement("dialog"); dlg.id = "findDialog"; dlg.setAttribute("aria-label", "Search or jump to");
  dlg.innerHTML = '<div class="find-bar">' + svg(ICON.search) + '<input id="findInput" type="text" role="combobox" aria-expanded="true" aria-controls="findList" aria-autocomplete="list" autocomplete="off" spellcheck="false" placeholder="Page, school, person or visit…" aria-label="Search"><button type="button" class="ghost sm" id="findClose">Close</button></div><div id="findList" role="listbox" aria-label="Results"></div><p id="findNone" class="sub" role="status"></p>';
  document.body.appendChild(dlg);
  const input = $id("findInput"), list = $id("findList"); let rows = [], pos = 0;
  const WORDS = {"plan/cal": "book visit date", "plan/list": "jobs visits missing report", "plan/daily": "dpr work today leave", "plan/approvals": "approve reject travel request claim decision", "progress/targets": "closing deadline overdue", "travel/trip": "request approval distance history records", "travel/claims": "money fare payment", "progress/prog": "completion leaderboard status detail steps", "progress/schools": "lookup proof update step contact profile requirement complaint", "manage/overview": "insights workload branch performance delayed", "manage/staff": "employee performance score", "manage/reports": "export excel csv print monthly", "admin/users": "accounts password role", "admin/lists": "branches schools staff distance km", "admin/security": "log history sign-in session permission backup restore"};
  const extraPages = () => [["travel", "history", "Trip history", "trips records"], ["progress", "status", "Status by school", "progress breakdown"], ["progress", "detail", "Program detail", "steps table"], ["hub", "inbox", "Notifications", "messages inbox"], ["hub", "account", "Account", "password sign out profile"]].map(x => ({id: "page:" + x[0] + "/" + x[1], group: "Pages", label: x[2], words: x[3], run: () => page(x[0], x[1])}));
  const recentKey = () => "eimcta_recent_" + mine();
  const pages = () => [...document.querySelectorAll("#drawerLinks .drawerLink")].map(b => ({id: "page:" + b.dataset.dtab + "/" + b.dataset.dseg, group: "Pages", label: b.title, words: WORDS[b.dataset.dtab + "/" + b.dataset.dseg] || "", run: () => page(b.dataset.dtab, b.dataset.dseg)})).concat(extraPages());
  const actions = () => [{id: "act:book", group: "Actions", label: "Book a schedule", words: "new visit", run: () => book()}, {id: "act:refresh", group: "Actions", label: "Refresh the data", words: "reload update", run: () => $id("rf").click()}, {id: "act:print", group: "Actions", label: "Print or save as PDF", words: "", run: () => window.print()}];
  const schools = () => { const m = new Map(); [...(DATA.__branchSchools || []), ...programs.flatMap(p => p.schools.map(s => s.name))].forEach(n => { const k = schoolKey(n); if (k && !m.has(k)) m.set(k, String(n)); }); return [...m.values()].sort((a, b) => a.localeCompare(b)).map(n => ({id: "school:" + n, group: "Schools", label: n, words: "", run: () => openSchool(n)})); };
  const staffNames = () => can("report.view") ? [...new Set(Object.values(BRANCH).flat())].sort((a, b) => a.localeCompare(b)).map(n => ({id: "staff:" + n, group: "Staff", label: n, words: "scorecard", run: () => page("manage", "staff", n)})) : [];
  const visits = () => (DATA.__schedules || []).slice().sort((a, b) => String(b.date).localeCompare(String(a.date))).map(b => ({id: "visit:" + b.id, group: "Visits", label: b.school + ", " + adText(b.date), words: [b.assigneeName || b.consultant, b.date, bsText(b.date), ...(b.programs || [])].join(" "), note: b.assigneeName || b.consultant, run: () => { page("plan", "cal"); const bs = isoToBs(b.date); calY = bs.year; calM = bs.month; calSel = b.date; calendarView(); $id("cday").scrollIntoView({block: "start"}); }}));
  const reports = () => (DATA.__visitReports || []).map(r => ({id: "report:" + r.scheduleId, group: "Visit reports", label: r.school + ", " + adText(r.visitDate), words: [r.consultant, r.whatWasDone, r.issues].join(" "), note: r.consultant, run: () => openVisitReport(r.scheduleId)}));
  const progs = () => programs.map((p, i) => ({id: "prog:" + p.name, group: "Programs", label: p.name, words: "", note: pct(p.pct), run: () => openProgram(i)}));
  function search() {
    const q = low(input.value).split(/\s+/).filter(Boolean);
    if (!q.length) {
      const every = [...pages(), ...schools(), ...progs()], rec = store.get(recentKey(), []).map(id => every.find(x => x.id === id)).filter(Boolean).slice(0, 4);
      rows = [...items.slice(0, first()).map(x => ({id: x.id, group: "Needs you now", label: x.title, note: x.act, run: x.run})), ...rec.map(x => Object.assign({}, x, {group: "Opened recently on this device"})), ...actions()];
    } else {
      const hit = x => q.every(w => low(x.label + " " + x.words).includes(w)), rank = x => low(x.label).startsWith(q[0]) ? 0 : 1;
      rows = [actions(), pages(), schools(), staffNames(), progs(), visits(), reports()].flatMap(g => g.filter(hit).sort((a, b) => rank(a) - rank(b)).slice(0, 6));
    }
    pos = 0; paint();
  }
  function paint() {
    let g = "";
    list.innerHTML = rows.map((x, i) => (x.group !== g ? `<div class="find-group" role="presentation">${esc(g = x.group)}</div>` : "") + `<div class="find-row" role="option" id="find${i}" data-i="${i}" aria-selected="${i === pos}"><span>${esc(x.label)}</span>${x.note ? `<small>${esc(x.note)}</small>` : ""}</div>`).join("");
    $id("findNone").textContent = rows.length ? "" : "Nothing matches. Try part of a school, program or page name."; select();
  }
  function select() { list.querySelectorAll(".find-row").forEach((e, i) => e.setAttribute("aria-selected", String(i === pos))); const c = $id("find" + pos); if (c) { input.setAttribute("aria-activedescendant", c.id); c.scrollIntoView({block: "nearest"}); } else input.removeAttribute("aria-activedescendant"); }
  function choose(i) { const x = rows[i]; if (!x) return; dlg.close(); if (/^(page|school|prog):/.test(x.id)) store.set(recentKey(), [x.id, ...store.get(recentKey(), []).filter(k => k !== x.id)].slice(0, 6)); x.run(); }
  function openFind() { if (!signedIn() || document.querySelector("dialog[open]")) return; const c = $id("drawerClose"); if (c && $id("featureDrawer").classList.contains("open")) c.click(); input.value = ""; search(); dlg.showModal(); input.focus(); }
  input.addEventListener("input", search);
  dlg.addEventListener("keydown", e => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (rows.length) { pos = (pos + (e.key === "ArrowDown" ? 1 : -1) + rows.length) % rows.length; select(); } }
    else if (e.key === "Enter" && e.target === input) { e.preventDefault(); choose(pos); }
  });
  list.addEventListener("click", e => { const r = e.target.closest(".find-row"); if (r) choose(+r.dataset.i); });
  dlg.addEventListener("click", e => { if (e.target === dlg || e.target.id === "findClose") dlg.close(); });
  document.addEventListener("keydown", e => { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && low(e.key) === "k" && signedIn()) { e.preventDefault(); dlg.open ? dlg.close() : openFind(); } });
  matchMedia("(max-width:767px)").addEventListener("change", queue);
  queue();
})();
