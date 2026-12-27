/* Daily report, Approvals, School profile, Management dashboard, Staff scorecards, Reports, Audit and security.
   Load AFTER the main script and BEFORE redesign.js. Every number here comes from the server's one reporting engine;
   nothing is counted or filled in on this page. */
const SUITE = (() => {
  const plural = (n, one, many) => n + " " + (n === 1 ? one : many || one + "s");
  const E = esc, same = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();
  const table = (heads, rows, none, cls) => rows.length ? `<div class="scroll"><table${cls ? ` class="${cls}"` : ""}><thead><tr>${heads.map(h => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td${c === "–" || /^<span class="nodata"/.test(c) ? ' class="none"' : ""}>${c}</td>`)   /* on phones an empty value takes no line */.join("")}</tr>`).join("")}</tbody></table></div>` : `<p class="sub">${none}</p>`;
  const meter = (v, note) => v === null || v === undefined ? '<span class="nodata" title="Nothing to count in this period">–</span>' : `<span class="meter" title="${E(note || v + "%")}"><i style="width:${Math.max(0, Math.min(100, v))}%"></i></span><b class="mval">${v}%</b>`;
  const of = (a, b) => b ? `${a} of ${b}` : "none";
  const tile = (label, value, note, act) => `<${act ? "button type=\"button\"" : "div"} class="num-tile"${act ? " " + act : ""}><span>${label}</span><b>${value === null || value === undefined ? "–" : value}</b><small>${note || "&nbsp;"}</small></${act ? "button" : "div"}>`;
  const STATE = {completed: ["Completed", "ok"], running: ["In progress", "pa"], waiting: ["Not started", ""], delayed: ["Delayed", "bad"]};
  const stateChip = s => `<span class="chip ${(STATE[s] || ["", ""])[1]}">${E((STATE[s] || [s])[0])}</span>`;
  const shift = (d, n) => { const x = new Date(d + "T00:00:00"); x.setDate(x.getDate() + n); return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0"); };
  const go = (tab, seg, arg) => window.goPage(tab, seg, arg);

  /* ---------- loading with a clear message when it fails ---------- */
  let cache = new Map(), cacheFor = null;
  async function ask(payload, fresh) {
    if (cacheFor !== DATA) { cache = new Map(); cacheFor = DATA; }   // new data was loaded, so old answers are dropped
    const k = JSON.stringify(payload), store = cache;
    if (!fresh && store.has(k)) return store.get(k);
    const j = await post(payload); if (j && j.ok) store.set(k, j); return j || {ok: false, error: "No answer from the server."};
  }
  const turn = {};
  async function fill(id, payload, draw, fresh) {
    const box = $(id), n = turn[id] = (turn[id] || 0) + 1; if (!box) return;
    if (!box.children.length || box.dataset.failed) box.innerHTML = '<p class="sub" role="status">Loading…</p>';
    box.setAttribute("aria-busy", "true");
    const j = await ask(payload, fresh); if (turn[id] !== n) return;   // a newer request took over
    box.removeAttribute("aria-busy"); delete box.dataset.failed;
    if (!j.ok) { box.dataset.failed = "1"; box.innerHTML = `<div class="load-error" role="alert"><p>${E(j.error || "This could not be loaded.")}</p><button type="button" class="ghost sm">Try again</button></div>`; box.querySelector("button").onclick = () => fill(id, payload, draw, true); return; }
    try { draw(j, box); } catch (e) { console.error(e); box.dataset.failed = "1"; box.innerHTML = '<div class="load-error" role="alert"><p>This page could not be shown. Refresh the page and try again.</p></div>'; }
  }
  // A small form in a window. fields: html; send(form) returns the server's answer.
  function formBox(id, title, intro, fields, label, send, after) {
    let d = $(id); if (!d) { d = document.createElement("dialog"); d.id = id; d.className = "visit-report-dialog"; d.setAttribute("aria-labelledby", id + "T"); document.body.appendChild(d); }
    d.innerHTML = `<form novalidate><h2 id="${id}T">${E(title)}</h2>${intro ? `<p class="sub">${intro}</p>` : ""}${fields}<p class="sub form-msg" role="alert"></p><div class="acts"><button type="submit">${E(label)}</button><button type="button" class="ghost" data-x>Cancel</button></div></form>`;
    d.querySelector("[data-x]").onclick = () => closeForm(d);
    d.querySelector("form").onsubmit = async e => {
      e.preventDefault(); const b = d.querySelector("[type=submit]"), msg = d.querySelector(".form-msg"), miss = [...d.querySelectorAll("[required]")].find(x => !x.disabled && !x.value.trim());
      if (miss) { msg.textContent = "Fill in “" + (d.querySelector(`label[for="${miss.id}"]`) || {textContent: "the marked field"}).textContent.replace(/\s*\*\s*$/, "").trim() + "”."; miss.focus(); return; }
      b.disabled = true; msg.textContent = "Saving…"; const j = await send(d); b.disabled = false;
      if (!j || !j.ok) { msg.textContent = j && j.error || "This could not be saved. Try again."; return; }
      d.close(); if (after) await after(j);
    };
    openForm(d); return d;
  }
  const field = (id, label, control, need) => `<div class="fl"><span><label for="${id}">${label}${need ? ' <i class="req" aria-hidden="true">*</i>' : ""}</label></span>${control}</div>`;

  /* ---------- period and branch, shared by dashboard and scorecards ---------- */
  const today = () => isoToday(), monthStart = d => d.slice(0, 7) + "-01";
  const RANGES = {
    month: ["This month", () => [monthStart(today()), today()]], last: ["Last month", () => { const e = shift(monthStart(today()), -1); return [monthStart(e), e]; }],
    d30: ["Last 30 days", () => [shift(today(), -29), today()]], d90: ["Last 90 days", () => [shift(today(), -89), today()]], year: ["This calendar year", () => [today().slice(0, 4) + "-01-01", today()]], own: ["Choose dates", () => null]
  };
  const period = {range: "month", from: "", to: "", branch: ""};
  const range = () => { const r = RANGES[period.range][1](); if (r) [period.from, period.to] = r; return {from: period.from, to: period.to, branch: period.branch}; };
  const periodText = (a, b) => dual(a) + " to " + dual(b);
  function periodBar(host, redraw) {
    const q = range();
    host.innerHTML = `<div class="filters"><label>Period<select data-p="range">${Object.keys(RANGES).map(k => `<option value="${k}"${k === period.range ? " selected" : ""}>${RANGES[k][0]}</option>`).join("")}</select></label>` +
      (period.range === "own" ? `<label>From<input type="date" data-p="from" value="${q.from}" max="${today()}"></label><label>To<input type="date" data-p="to" value="${q.to}"></label>` : "") +
      (ME.role === "admin" ? `<label>Branch<select data-p="branch"><option value="">All branches</option>${Object.keys(BRANCH).map(b => `<option${b === period.branch ? " selected" : ""}>${E(b)}</option>`).join("")}</select></label>` : "") + `</div><p class="sub">${E(periodText(q.from, q.to))}</p>`;
    host.onchange = e => { const k = e.target.dataset.p; if (!k) return; period[k] = e.target.value; periodBar(host, redraw); const s = host.querySelector(`[data-p="${k}"]`); if (s) s.focus(); if (period.from && period.to) redraw(); };
  }

  /* ---------- Daily report ---------- */
  const DAYS = ["Office", "Field", "Office and field", "On leave"];
  const dailyShow = {who: "", date: "", page: 0};
  function daily() {
    const host = $("daily");
    if (!$("dailyMine")) host.innerHTML = '<section><h2>Your daily report</h2><p class="sub">One short report for each working day, in the office, in the field or on leave.</p><div id="dailyMine"></div></section><section id="dailyTeam"><h2>Reports from staff</h2><div id="dailyRows"></div></section>';
    $("dailyTeam").style.display = can("report.view") ? "" : "none";
    fill("dailyMine", {action: "getDataSection", section: "dailyReports"}, (j, box) => {
      const d = j.data, now = today(), mine = d.rows.filter(r => same(r.email, ME.email)), byDay = Object.fromEntries(mine.map(r => [r.date, r])), list = [];
      for (let i = 0; i < 14; i++) { const x = shift(now, -i); if (d.start && x < d.start && !byDay[x]) break; list.push(x); }
      const open = x => ME.role === "admin" || x >= shift(now, -d.editDays), off = x => d.off.includes(new Date(x + "T00:00:00").getDay()), t = byDay[now];
      const staffRole = ME.role !== "admin";   // Super admin is not asked for daily reports, but may write them
      box.innerHTML = `<div class="daily-top"><div><b>${!staffRole ? "Daily reports are for staff." : t ? "Today’s report is sent." : off(now) ? "Today is a day off." : "Today’s report is not sent yet."}</b><p class="sub">${staffRole ? `Send it the same day, or before 10 AM the next morning, to count as on time. You can send or change the last ${d.editDays} days.` : "Your account is not counted, but you can keep one too."}</p></div><button type="button" data-day="${now}">${t ? "Change today’s report" : "Write today’s report"}</button></div>` +
        table(["Date", "Day", "What you did", "Status", ""], list.filter(x => staffRole || byDay[x]).map(x => { const r = byDay[x]; return [dateCell(x), E(r ? r.day : off(x) ? "Day off" : "–"), `<span class="clip">${E(r ? r.work || "–" : "–")}</span>`,
          r ? `<span class="chip ${r.day === "On leave" ? "" : r.onTime ? "ok" : "pa"}">${r.day === "On leave" ? "On leave" : r.onTime ? "On time" : "Sent late"}</span>` : off(x) ? "–" : x === now ? '<span class="chip">Due today</span>' : '<span class="chip bad">Not sent</span>',
          open(x) && x !== now && (r || !off(x)) ? `<button type="button" class="ghost sm" data-day="${x}">${r ? "Change" : "Write"}</button>` : r ? `<button type="button" class="ghost sm" data-read="${E(r.id)}">Read</button>` : ""]; }), staffRole ? "Daily reports have not started yet." : "You have not written one in the last 14 days.");
      box.onclick = e => { const b = e.target.closest("[data-day]"), v = e.target.closest("[data-read]"); if (b) writeDaily(b.dataset.day, byDay[b.dataset.day]); if (v) readDaily(d.rows.find(r => r.id === v.dataset.read)); };
      if (can("report.view")) teamDaily(d);
    });
  }
  function teamDaily(d) {
    const box = $("dailyRows"), rows = d.rows.filter(r => !same(r.email, ME.email)), names = [...new Set(rows.map(r => r.name))].sort((a, b) => a.localeCompare(b));
    const hit = rows.filter(r => (!dailyShow.who || r.name === dailyShow.who) && (!dailyShow.date || r.date === dailyShow.date)), pages = Math.max(1, Math.ceil(hit.length / 25)); dailyShow.page = Math.min(dailyShow.page, pages - 1);
    const part = hit.slice(dailyShow.page * 25, dailyShow.page * 25 + 25);
    box.innerHTML = `<div class="filters"><label>Staff<select data-f="who"><option value="">Everyone</option>${names.map(n => `<option${n === dailyShow.who ? " selected" : ""}>${E(n)}</option>`).join("")}</select></label><label>Date<input type="date" data-f="date" value="${dailyShow.date}" max="${today()}"></label></div>` +
      table(["Date", "Staff", "Day", "What was done", "Problems", "Sent", ""], part.map(r => [dateCell(r.date), E(r.name), E(r.day), `<span class="clip">${E(r.work || "–")}</span>`, `<span class="clip">${E(r.problems || "–")}</span>`, `<span class="chip ${r.onTime ? "ok" : "pa"}">${r.onTime ? "On time" : "Late"}</span>`, `<button type="button" class="ghost sm" data-read="${E(r.id)}">Read</button>`]), rows.length ? "No reports match this filter." : "No daily reports from staff yet.") + pager(dailyShow.page, pages, hit.length);
    box.onchange = e => { const k = e.target.dataset.f; if (k) { dailyShow[k] = e.target.value; dailyShow.page = 0; teamDaily(d); } };
    box.onclick = e => { const v = e.target.closest("[data-read]"), p = e.target.closest("[data-pg]"); if (v) readDaily(rows.find(r => r.id === v.dataset.read)); if (p) { dailyShow.page += +p.dataset.pg; teamDaily(d); } };
  }
  const pager = (page, pages, total, size = 25) => total ? `<div class="pager"><span class="sub">${page * size + 1} to ${Math.min(total, (page + 1) * size)} of ${total}</span>${pages > 1 ? `<button type="button" class="ghost sm" data-pg="-1"${page ? "" : " disabled"}>Previous</button><button type="button" class="ghost sm" data-pg="1"${page < pages - 1 ? "" : " disabled"}>Next</button>` : ""}</div>` : "";
  const para = (h, t) => t ? `<h3>${h}</h3><p class="keep">${E(t)}</p>` : "";
  function reader(title, sub, html) {
    let d = $("readBox"); if (!d) { d = document.createElement("dialog"); d.id = "readBox"; d.className = "visit-report-dialog"; d.setAttribute("aria-labelledby", "readT"); document.body.appendChild(d); d.addEventListener("click", e => { if (e.target.closest("[data-x]")) d.close(); }); }
    d.innerHTML = `<h2 id="readT">${E(title)}</h2><p class="sub">${E(sub)}</p>${html}<div class="acts"><button type="button" class="ghost" data-x>Close</button></div>`; d.showModal(); return d;
  }
  const readDaily = r => r && reader("Daily report of " + r.name, dual(r.date) + ", " + r.day, (para("What was done", r.work) || "<p>No text was written.</p>") + para("Problems", r.problems) + para("Plan for the next day", r.next) + `<p class="sub">Sent ${E(whenText(r.at))}${r.updatedAt && r.updatedAt !== r.at ? ", changed " + E(whenText(r.updatedAt)) : ""}.</p>`);
  function writeDaily(date, old) {
    const v = old || {}, visits = (DATA.__schedules || []).filter(b => b.date === date && (b.assigneeEmail ? same(b.assigneeEmail, ME.email) : same(b.assigneeName || b.consultant, ME.name)) && !/cancel/i.test(b.status || ""));
    const d = formBox("dailyForm", old ? "Change daily report" : "Daily report", E(dual(date)) + (visits.length ? "<br>Visits on your schedule: " + E(visits.map(b => b.school).join(", ")) + ". A visit report is still written separately." : ""),
      field("dr_day", "Where did you work?", `<select id="dr_day">${DAYS.map(x => `<option${x === (v.day || (visits.length ? "Field" : "Office")) ? " selected" : ""}>${x}</option>`).join("")}</select>`, 1) +
      field("dr_work", "What did you do?", `<textarea id="dr_work" rows="5" maxlength="5000" required>${E(v.work || "")}</textarea>`, 1) + field("dr_prob", "Problems (optional)", `<textarea id="dr_prob" rows="2" maxlength="3000">${E(v.problems || "")}</textarea>`) + field("dr_next", "Plan for the next day (optional)", `<textarea id="dr_next" rows="2" maxlength="3000">${E(v.next || "")}</textarea>`),
      old ? "Save changes" : "Send report", () => post({action: "saveDailyReport", date, day: $("dr_day").value, work: $("dr_work").value, problems: $("dr_prob").value, next: $("dr_next").value}), () => { cache.clear(); daily(); });
    const leave = () => { $("dr_work").required = $("dr_day").value !== "On leave"; }; $("dr_day").onchange = leave; leave(); if (visits.length || old) $("dr_work").focus(); return d;
  }

  /* ---------- Approvals ---------- */
  const inDates = t => E(String(t || "").replace(/\d{4}-\d{2}-\d{2}/g, dual).replace(/^\d{4}-\d{2}(?= )/, monthName));
  const STEP = {Approved: "Approve", Rejected: "Reject", Paid: "Mark as paid"}, NOW = {"Waiting for Approval": "Waiting for approval", Submitted: "Waiting for approval", Approved: "Approved, waiting for payment"};
  const statusChip = s => `<span class="chip ${s === "Rejected" ? "bad" : /Approved|Paid/.test(s) ? "ok" : "pa"}">${E(NOW[s] || s)}</span>`;
  const apprShow = {kind: "", page: 0};
  function approvals() {
    if (!$("apprBody")) $("approvals").innerHTML = '<div id="apprBody"></div>';
    fill("apprBody", {action: "getDataSection", section: "approvals"}, (j, box) => {
      const {waiting, history: all} = j.data, history = all.filter(h => ["Approved", "Rejected", "Paid"].includes(h.to)), mine = waiting.filter(x => x.mine), todo = waiting.filter(x => !x.mine && x.next.length), others = waiting.filter(x => !x.mine && !x.next.length), reviewer = can("travelRequest.review") || can("claim.review");
      const past = x => { const h = history.filter(y => y.recordId === x.id).reverse(); return h.length ? `<ol class="steps">${h.map(y => `<li>${E(y.to)} by ${E(y.by)}, ${E(whenText(y.at))}${y.reason ? ". Reason: " + E(y.reason) : ""}</li>`).join("")}</ol>` : ""; };
      const card = x => `<article class="appr"><div class="appr-head"><span class="tag">${E(x.label)}</span>${statusChip(x.status)}</div><h3>${inDates(x.subject)}</h3><dl><div><dt>From</dt><dd>${E(x.name)}${x.branch ? ", " + E(x.branch) : ""}</dd></div><div><dt>Sent</dt><dd>${E(whenText(x.at))}</dd></div>${x.note ? `<div><dt>Purpose</dt><dd>${E(x.note)}</dd></div>` : ""}</dl>${past(x)}<div class="btn-row">${x.next.map(s => `<button type="button" class="${s === "Rejected" ? "ghost" : ""}" data-step="${s}" data-kind="${E(x.kind)}" data-id="${E(x.id)}">${STEP[s] || E(s)}</button>`).join("")}</div></article>`;
      const hist = history.filter(h => !apprShow.kind || h.label === apprShow.kind), pages = Math.max(1, Math.ceil(hist.length / 25)); apprShow.page = Math.min(apprShow.page, pages - 1);
      box.innerHTML = (reviewer ? `<section><h2>Waiting for your decision</h2>${todo.length ? `<p class="sub">${plural(todo.length, "item")}, oldest first.</p><div class="appr-grid">${todo.map(card).join("")}</div>` : '<p class="sub">Nothing is waiting for you.</p>'}</section>` : "") +
        `<section><h2>Your own requests</h2>${mine.length ? `<div class="appr-grid">${mine.map(card).join("")}</div><p class="sub">Somebody else must decide on your own requests.</p>` : '<p class="sub">You have no open requests.</p>'}</section>` +
        (others.length ? `<section><h2>With another reviewer</h2>${table(["Type", "Request", "From", "Sent", "Status"], others.map(x => [E(x.label), `<span class="wrap">${inDates(x.subject)}</span>`, E(x.name), E(whenText(x.at)), statusChip(x.status)]), "")}</section>` : "") +
        `<section><h2>Decisions made</h2><div class="filters"><label>Type<select data-k><option value="">All types</option>${[...new Set(history.map(h => h.label))].map(l => `<option${l === apprShow.kind ? " selected" : ""}>${E(l)}</option>`).join("")}</select></label></div>` +
        table(["When", "Type", "Request", "From", "Decision", "By", "Reason"], hist.slice(apprShow.page * 25, apprShow.page * 25 + 25).map(h => [E(whenText(h.at)), E(h.label), `<span class="wrap">${inDates(h.subject)}</span>`, E(h.name), `<span class="chip ${h.to === "Rejected" ? "bad" : "ok"}">${E(h.to)}</span>`, E(h.by), `<span class="wrap">${E(h.reason || "–")}</span>`]), "No decisions are recorded yet. They are listed here from the day this version is installed.") + pager(apprShow.page, pages, hist.length) + "</section>";
      box.onchange = e => { if (e.target.matches("[data-k]")) { apprShow.kind = e.target.value; apprShow.page = 0; approvals(); } };
      box.onclick = async e => {
        const p = e.target.closest("[data-pg]"), b = e.target.closest("[data-step]"); if (p) { apprShow.page += +p.dataset.pg; approvals(); return; } if (!b) return;
        const x = waiting.find(y => y.id === b.dataset.id && y.kind === b.dataset.kind), step = b.dataset.step, send = reason => post({action: "decideApproval", kind: x.kind, id: x.id, status: step, reason});
        const done = async () => { cache.clear(); approvals(); try { await Promise.all([loadTravelWorkflow(), loadToolsData()]); renderTravelWorkflow(); } catch (err) { console.warn("After a decision:", err); } };
        if (step === "Rejected") { formBox("rejectForm", "Reject this " + x.label.toLowerCase(), inDates(x.subject) + "<br>From " + E(x.name), field("rj_why", "Reason", '<textarea id="rj_why" rows="3" maxlength="2000" required></textarea>', 1) + '<p class="sub">The person sees this reason.</p>', "Reject", () => send($("rj_why").value), done); return; }
        if (step === "Paid" && !confirm("Mark as paid? " + x.subject + ", " + x.name)) return;
        b.disabled = true; const j2 = await send(""); if (!j2.ok) { b.disabled = false; alert(j2.error || "The decision could not be saved."); return; } done();
      };
    });
  }

  /* ---------- Management dashboard and saved reports (one layout) ---------- */
  function split(m) {
    const l = [["completed", m.completed], ["running", m.running], ["waiting", m.waiting], ["delayed", m.delayed]], n = m.programs;
    return n ? `<div class="split" role="img" aria-label="${l.map(x => x[1] + " " + STATE[x[0]][0].toLowerCase()).join(", ")}">${l.filter(x => x[1]).map(x => `<i class="s-${x[0]}" style="flex:${x[1]}" title="${STATE[x[0]][0]}: ${x[1]} of ${n}"></i>`).join("")}</div><ul class="split-key">${l.map(x => `<li><i class="s-${x[0]}"></i>${STATE[x[0]][0]} <b>${x[1]}</b></li>`).join("")}</ul>` : '<p class="sub">No programs are recorded for this selection.</p>';
  }
  const schoolLink = (n, live) => live ? `<button type="button" class="link" data-open-school="${E(n)}">${E(n)}</button>` : E(n), staffLink = (n, live) => live ? `<button type="button" class="link" data-staff="${E(n)}">${E(n)}</button>` : E(n);
  function reportHtml(r, live) {
    const m = r.total, a = x => live ? x : "";
    return `<section><h2>Overall performance</h2><p class="sub">${E(r.scope)}. A program at one school counts as one program.</p><div class="num-tiles">` +
      tile("Overall progress", m.progress === null ? null : m.progress + "%", "average of all programs", a('data-go="pr"')) + tile("Programs completed", m.completed, "of " + m.programs, a('data-go="pi"')) + tile("Programs delayed", m.delayed, "closing date passed", a('data-jump="mdDelayed"')) + tile("Programs in progress", m.running, m.waiting + " not started", a('data-go="pi"')) +
      `</div>${split(m)}</section>` +
      `<section><h2>Work in this period</h2><div class="num-tiles">` + tile("Visits done", m.rates.visitsDone === null ? null : m.rates.visitsDone + "%", of(m.past - m.missed, m.past) + " past visits", a('data-go="mysch"')) + tile("Visit reports sent", m.rates.visitReports === null ? null : m.rates.visitReports + "%", of(m.reports, m.past) + " past visits", a('data-go="mysch"')) +
      tile("Daily reports sent", m.rates.dailyReports === null ? null : m.rates.dailyReports + "%", of(m.dailySent, m.dailyDue) + " working days", a('data-page="plan/daily"')) + tile("Targets met on time", m.rates.targetsMet === null ? null : m.rates.targetsMet + "%", of(m.targetsMet, m.targets) + " closed", a('data-go="targets"')) +
      tile("Steps moved to done", m.tracking ? m.stepsMoved : null, m.tracking ? "counted once a day" : "tracking has not started") + tile("Schools visited", m.schoolsVisited, plural(m.participants, "participant")) + tile("Claim waiting time", m.claimWaitDays === null ? null : m.claimWaitDays + " days", plural(m.claimsPaid, "paid claim"), a(can("claim.review") ? 'data-go="approvals"' : "")) + tile("Open at schools", r.openRequirements + r.openComplaints, plural(r.openRequirements, "requirement") + ", " + plural(r.openComplaints, "complaint"), a('data-page="progress/schools"')) + "</div></section>" +
      `<section><h2>By branch</h2>${table(["Branch", "Programs", "Completed", "Delayed", "Progress", "Visits done", "Visit reports", "Daily reports"], r.branches.map(b => [E(b.branch), b.m.programs, b.m.completed, b.m.delayed, meter(b.m.progress), meter(b.m.rates.visitsDone, of(b.m.past - b.m.missed, b.m.past)), meter(b.m.rates.visitReports, of(b.m.reports, b.m.past)), meter(b.m.rates.dailyReports, of(b.m.dailySent, b.m.dailyDue))]), "No branches are set up yet.")}</section>` +
      `<section><h2>By staff member</h2><p class="sub">In alphabetical order. ${live ? "Open a name for the full scorecard. " : ""}A dash means there was nothing to count.</p>${table(["Name", "Branch", "Programs", "Planned visits", "Visits done", "Missed", "Visit reports", "Daily reports", "Coming up"], r.people.map(p => [staffLink(p.name, live), E(p.branch || "–"), p.m.programs, p.m.planned, meter(p.m.rates.visitsDone, of(p.m.past - p.m.missed, p.m.past)), p.m.missed, meter(p.m.rates.visitReports, of(p.m.reports, p.m.past)), meter(p.m.rates.dailyReports, of(p.m.dailySent, p.m.dailyDue)), p.m.upcoming]), "No staff are set up yet.")}</section>` +
      `<section id="${live ? "mdDelayed" : ""}"><h2>Delayed programs</h2><p class="sub">The last target date has passed and steps are still open. Oldest first.</p>${table(["Closed on", "School", "Program", "Consultant", "Steps done"], r.delayed.map(d => [dateCell(d.close), schoolLink(d.school, live), `<span class="wrap">${E(d.program)}</span>`, E(d.consultant || "–"), d.done + " of " + d.total]), "No program is delayed.")}</section>`;
  }
  function reportCsv(r) {
    const cols = m => [m.programs, m.completed, m.delayed, m.running, m.waiting, m.progress ?? "", m.planned, m.past - m.missed, m.missed, m.reports, m.reportsOnTime, m.dailyDue, m.dailySent, m.dailyOnTime, m.targets, m.targetsMet, m.cardSteps, m.stepsDone], head = ["Programs", "Completed", "Delayed", "In progress", "Not started", "Progress %", "Planned visits", "Visits done", "Visits missed", "Visit reports", "Visit reports on time", "Daily reports due", "Daily reports sent", "Daily reports on time", "Targets closed", "Targets met", "Done steps with job card", "Steps done"];
    saveCsv("eimcta-management-" + r.from + "-to-" + r.to + ".csv", [["Management report", r.scope, r.from, r.to], [], ["Level", "Name", "Branch", ...head], ["Total", r.scope, "", ...cols(r.total)], ...r.branches.map(b => ["Branch", b.branch, b.branch, ...cols(b.m)]), ...r.people.map(p => ["Staff", p.name, p.branch, ...cols(p.m)]), [], ["Delayed programs"], ["Closed on", "School", "Program", "Consultant", "Steps done", "Steps"], ...r.delayed.map(d => [d.close, d.school, d.program, d.consultant, d.done, d.total])]);
  }
  const printReport = r => printDoc("Management report", r.scope + ", " + periodText(r.from, r.to), reportHtml(r, false));
  document.addEventListener("click", e => {
    const s = e.target.closest("[data-open-school]"), p = e.target.closest("[data-staff]"), g = e.target.closest("[data-page]"), u = e.target.closest("[data-jump]");
    if (s) go("progress", "schools", s.dataset.openSchool); else if (p) go("manage", "staff", p.dataset.staff); else if (g) go(...g.dataset.page.split("/")); else if (u && $(u.dataset.jump)) $(u.dataset.jump).scrollIntoView({block: "start"});
  });
  function manage() {
    const host = $("manage"); if (!$("mdBody")) host.innerHTML = '<section class="bar"><div id="mdBar"></div><div class="btn-row"><button type="button" class="ghost sm" data-a="print">Print / save PDF</button><button type="button" class="ghost sm" data-a="csv">Export CSV</button><button type="button" class="sm" data-a="save">Save this report</button><span class="sub" id="mdMsg" role="status"></span></div></section><div id="mdBody"></div>';
    const draw = () => fill("mdBody", Object.assign({action: "runReport", kind: "management"}, range()), (j, box) => { box.innerHTML = reportHtml(j.report, true); });
    periodBar($("mdBar"), () => { $("mdMsg").textContent = ""; draw(); }); draw();
    host.querySelector(".btn-row").onclick = async e => {
      const b = e.target.closest("[data-a]"); if (!b) return; const q = range(), j = await ask(Object.assign({action: "runReport", kind: "management"}, q)); if (!j.ok) { $("mdMsg").textContent = j.error; return; }
      if (b.dataset.a === "print") printReport(j.report); else if (b.dataset.a === "csv") reportCsv(j.report);
      else { b.disabled = true; $("mdMsg").textContent = "Saving…"; const s = await post(Object.assign({action: "createReport"}, q)); b.disabled = false; cache.delete(JSON.stringify(SAVED)); $("mdMsg").innerHTML = s.ok ? 'Saved. <button type="button" class="link" data-page="manage/reports">Open saved reports</button>' : E(s.error || "Could not save."); }
    };
  }
  const SAVED = {action: "getDataSection", section: "savedReports"};
  function reports(id) {
    const host = $("reportHost"); host.style.display = can("report.view") ? "" : "none"; if (!can("report.view")) return;
    if (!$("rpBody")) host.innerHTML = '<div id="rpBody"></div>';
    $("mreports").lastElementChild.style.display = id ? "none" : "";
    if (id) return fill("rpBody", {action: "getSavedReport", id}, (j, box) => {
      const r = j.report; box.innerHTML = `<section class="bar"><button type="button" class="link" data-page="manage/reports">‹ All saved reports</button><h2>${E(r.scope)}</h2><p class="sub">${E(periodText(r.from, r.to))}. Saved ${E(whenText(j.createdAt))} by ${E(j.createdBy)}. The numbers are as they were on that day.</p><div class="btn-row"><button type="button" class="ghost sm" data-a="print">Print / save PDF</button><button type="button" class="ghost sm" data-a="csv">Export CSV</button></div></section>` + reportHtml(r, false);
      box.onclick = e => { const b = e.target.closest("[data-a]"); if (b) b.dataset.a === "print" ? printReport(r) : reportCsv(r); };
    });
    fill("rpBody", SAVED, (j, box) => {
      box.onclick = null;
      box.innerHTML = `<section><h2>Management reports</h2><p class="sub">A report for the month before is made and emailed by itself on the first morning of each month. You can also save one from the Management dashboard.</p>${table(["Period", "Covers", "Made", "By", ""], j.data.map(r => [`<span class="wrap">${E(adText(r.from) + " to " + adText(r.to))}</span>`, E(r.scope), E(whenText(r.createdAt)), E(r.createdBy), `<button type="button" class="ghost sm" data-page="manage/reports/${E(r.id)}">Open</button>`]), "No reports are saved yet.")}</section>`;
    });
  }

  /* ---------- Staff scorecards ---------- */
  const RATES = [["visitsDone", "Visits done", "Past visits that were done or reported", m => of(m.past - m.missed, m.past)], ["visitReports", "Visit reports sent", "Past visits with a visit report", m => of(m.reports, m.past)], ["dailyReports", "Daily reports sent", "Working days with a daily report, leave days left out", m => of(m.dailySent, m.dailyDue)],
    ["dailyOnTime", "Daily reports on time", "Sent the same day or before 10 AM the next morning", m => of(m.dailyOnTime, m.dailyDue)], ["targetsMet", "Targets met on time", "Programs completed before their target date closed", m => of(m.targetsMet, m.targets)], ["jobCards", "Job cards attached", "Done steps with a job-card photo, all time", m => of(m.cardSteps, m.stepsDone)]];
  const HOW = '<details class="how-counted"><summary>How is the score counted?</summary><p>The score is the plain average of the measures that have something to count. No measure weighs more than another. With fewer than two measures, no score is shown. The score describes recorded work only: a missing record lowers it even when the work was done, so talk to the person before you act on it.</p></details>';
  const score = m => m.score === null ? '<span class="nodata" title="Fewer than two measures have something to count">–</span>' : `<b>${m.score}</b> <small class="sub">from ${plural(m.scoreParts, "measure")}</small>`;
  function staff(name) {
    const host = $("staff"), all = can("report.view");
    if (!$("scBody")) host.innerHTML = '<section class="bar"><div id="scBar"></div></section><div id="scBody"></div>';
    const draw = () => fill("scBody", Object.assign({action: "runReport", kind: "scorecard"}, range()), (j, box) => {
      const one = !all ? j.people[0] : name ? j.people.find(p => same(p.name, name)) : null;
      if (!all && !one) { box.innerHTML = '<section><p class="sub">No scorecard is available for your account.</p></section>'; return; }
      if (name && all && !one) { box.innerHTML = `<section><button type="button" class="link" data-page="manage/staff">‹ All staff</button><p class="sub">No scorecard was found for “${E(name)}” in this selection.</p></section>`; return; }
      box.innerHTML = one ? cardHtml(one, j, all, true) : `<section><h2>All staff</h2><p class="sub">In alphabetical order, not a ranking. Open a name to see what is behind the numbers. A dash means there was nothing to count.</p>${table(["Name", "Role", "Programs", "Visits done", "Visit reports", "Daily reports", "Job cards", "Score"], j.people.map(p => [staffLink(p.name, true), E(ROLE_LBL[p.role] || p.role), p.m.programs, meter(p.m.rates.visitsDone, of(p.m.past - p.m.missed, p.m.past)), meter(p.m.rates.visitReports, of(p.m.reports, p.m.past)), meter(p.m.rates.dailyReports, of(p.m.dailySent, p.m.dailyDue)), meter(p.m.rates.jobCards, of(p.m.cardSteps, p.m.stepsDone)), score(p.m)]), "No staff are set up yet.")}${HOW}</section>`;
      const b = box.querySelector("[data-print]"); if (b) b.onclick = () => printDoc("Staff scorecard: " + one.name, periodText(j.from, j.to), cardHtml(one, j, false, false));
    });
    periodBar($("scBar"), draw); draw();
  }
  function cardHtml(p, j, back, live) {
    const m = p.m;
    return `<section>${back ? '<button type="button" class="link" data-page="manage/staff">‹ All staff</button>' : ""}<div class="hd"><h2>${E(p.name)}</h2>${live ? '<button type="button" class="ghost sm" data-print>Print / save PDF</button>' : ""}</div><p class="sub">${E(ROLE_LBL[p.role] || p.role)}${p.branch ? ", " + E(p.branch) : ""}. ${E(periodText(j.from, j.to))}.</p>
      <div class="score-row"><div class="score"><span>Score</span>${m.score === null ? "<b>–</b><small>Not enough records in this period</small>" : `<b>${m.score}<i>/100</i></b><small>average of ${plural(m.scoreParts, "measure")}</small>`}</div>
      <ul class="rates">${RATES.map(([k, l, d, n]) => `<li><div><b>${l}</b><small>${d}</small></div><div class="rate">${meter(m.rates[k])}<small>${m.rates[k] === null ? "" : n(m)}</small></div></li>`).join("")}</ul></div>${live ? HOW : ""}</section>
      <section><h2>Work in this period</h2><div class="num-tiles">${tile("Programs handled", m.programs, m.completed + " completed, " + m.delayed + " delayed")}${tile("Schools visited", m.schoolsVisited, plural(m.participants, "participant"))}${tile("Visit reports on time", m.reportsOnTime, "of " + m.reports + ", within " + j.lateHours + " hours")}${tile("Visits coming up", m.upcoming, "to the end of the period")}${tile("Job cards sent", m.cardsSent, "in this period")}${tile("Steps moved to done", m.tracking ? m.stepsMoved : null, m.tracking ? "in their programs" : "tracking has not started")}${tile("Visits missed", m.missed, "no report, not marked done")}${tile("Leave days", m.leaveDays, "from daily reports")}</div></section>
      <section><h2>Programs handled</h2>${table(["School", "Program", "Steps done", "Status", "Target date"], p.programs.map(x => [live ? schoolLink(x.school, true) : E(x.school), `<span class="wrap">${E(x.program)}</span>`, x.done + " of " + x.total, stateChip(x.state), x.close ? dateCell(x.close) : "–"]), "No programs are assigned to this name.")}</section>
      <section><h2>Daily reports</h2>${table(["Date", "Day", "What was done", "Sent"], p.days.map(d => [dateCell(d.date), E(d.day), `<span class="wrap">${E(d.work || "–")}</span>`, `<span class="chip ${d.onTime ? "ok" : "pa"}">${d.onTime ? "On time" : "Late"}</span>`]), "No daily reports in this period.")}</section>`;
  }

  /* ---------- Schools: list and 360 degree profile ---------- */
  const listShow = {q: "", branch: "", need: ""};
  function schoolList() {
    fill("schoolList", {action: "runReport", kind: "schools"}, (j, box) => {
      const pick = () => j.schools.filter(s => (!listShow.q || s.name.toLowerCase().includes(listShow.q.trim().toLowerCase())) && (!listShow.branch || s.branch === listShow.branch) && (!listShow.need || (listShow.need === "late" ? s.delayed : listShow.need === "open" ? s.open : listShow.need === "visit" ? !s.nextVisit : !s.contact)));
      const rows = l => table(["School", "Branch", "Progress", "Programs", "Delayed", "Last visit", "Next visit", "Open items", "Contact"], l.map(s => [schoolLink(s.name, true) + (s.active ? "" : ' <span class="chip">Inactive</span>'), E(s.branch || "–"), meter(s.progress), s.programs ? s.completed + " of " + s.programs + " completed" : "–", s.delayed ? `<span class="chip bad">${s.delayed}</span>` : "–", s.lastVisit ? dateCell(s.lastVisit) : "–", s.nextVisit ? dateCell(s.nextVisit) : "–", s.open ? `<span class="chip pa">${s.open}</span>` : "–", s.contact ? "Saved" : "Missing"]), "No schools match.");
      const branches = [...new Set(j.schools.map(s => s.branch).filter(Boolean))].sort();
      box.innerHTML = `<div class="filters"><label>Find a school<input type="search" data-l="q" value="${E(listShow.q)}"></label>${branches.length > 1 ? `<label>Branch<select data-l="branch"><option value="">All branches</option>${branches.map(b => `<option${b === listShow.branch ? " selected" : ""}>${E(b)}</option>`).join("")}</select></label>` : ""}<label>Show<select data-l="need">${[["", "All schools"], ["late", "With delayed programs"], ["open", "With open requirements or complaints"], ["visit", "With no visit booked"], ["contact", "With no contact details"]].map(o => `<option value="${o[0]}"${o[0] === listShow.need ? " selected" : ""}>${o[1]}</option>`).join("")}</select></label></div><div data-rows>${rows(pick())}</div>` +
        (can("directory.edit") && j.unlinked.length ? `<details class="how-counted"><summary>${plural(j.unlinked.length, "name")} in the records ${j.unlinked.length === 1 ? "does" : "do"} not match a school in the list</summary><p>These records are not counted in a school profile. Add the other spelling under “Also known as” on the right school, or add the school under Lists and distances.</p><ul>${j.unlinked.slice(0, 60).map(u => `<li>${E(u.name)} (${plural(u.records, "record")})</li>`).join("")}</ul></details>` : "");
      const redo = e => { const k = e.target.dataset.l; if (k) { listShow[k] = e.target.value; box.querySelector("[data-rows]").innerHTML = rows(pick()); } }; box.oninput = redo; box.onchange = redo;
    });
  }
  let shown = "";
  function school() {
    const page = window.pageNow ? window.pageNow() : {}, onProfile = page.seg === "schools", name = curSchool;
    const listing = onProfile && !name && !$("ss").value.trim(); $("schoolList").style.display = listing ? "" : "none"; $("sl").classList.toggle("listing", listing);
    $("schoolTabs").hidden = $("schoolHead").hidden = !(onProfile && name);
    $("spsearch").style.display = onProfile && name && tab === "p" ? "" : "none";
    if ($("sl").style.display === "none" || !ME) return;
    if (!onProfile) { setTab("t"); return; }
    if (!name) { shown = ""; setTab("p"); if (!$("ss").value.trim()) schoolList(); return; }
    if (shown !== name) { shown = name; ["schoolHead", "sover", "svis", "sreq"].forEach(i => { $(i).innerHTML = ""; }); }
    fill("sover", {action: "runReport", kind: "school", school: name}, drawSchool);
  }
  function drawSchool(j) {
    const s = j.school, open = j.requests.filter(r => r.status === "Open"), last = j.visits.find(v => v.status === "Done" || v.report), next = j.visits.filter(v => v.status === "Booked" && v.date >= today()).pop(), prog = j.programs.length ? Math.round(j.programs.reduce((a, p) => a + p.progress, 0) / j.programs.length) : null;
    $("schoolHead").innerHTML = `<button type="button" class="link" data-page="progress/schools">‹ All schools</button><div class="hd"><div><h3>${E(s.name)}</h3><p class="sub">${E(s.branch || "No branch")}${s.active ? "" : ", inactive"}${s.km === null || s.km === undefined ? "" : ", " + s.km + " km from the office"}</p></div><div class="btn-row"><button type="button" class="ghost sm" data-s-print>Print / save PDF</button><button type="button" class="sm" data-s-book>Book a visit</button></div></div>`;
    $("schoolHead").querySelector("[data-s-book]").onclick = () => { openBook(isoToday()); const o = [...$("f_school").options].find(x => schoolKey(x.value) === schoolKey(s.name)); if (o) { $("f_school").value = o.value; $("bk").dataset.was = formState($("bk")); } };
    const line = (l, v) => `<div><dt>${l}</dt><dd>${v || '<span class="nodata">Not recorded yet</span>'}</dd></div>`, tel = s.phone.replace(/[^0-9+]/g, "");
    const contact = `<dl class="facts">${line("Contact person", E(s.person) + (s.position ? ", " + E(s.position) : ""))}${line("Phone", s.phone && (/,|\//.test(s.phone) ? E(s.phone) : `<a href="tel:${E(tel)}">${E(s.phone)}</a>`))}${line("Email", s.email && `<a href="mailto:${E(s.email)}">${E(s.email)}</a>`)}${line("Address", E(s.address))}${s.aliases ? line("Also known as", E(s.aliases)) : ""}${s.notes ? line("Notes", `<span class="keep">${E(s.notes)}</span>`) : ""}</dl>`;
    const people = table(["Consultant", "Programs", "Visits done", "Last visit"], j.consultants.map(c => [E(c.name), `<span class="wrap">${E(c.programs.join(", ") || "–")}</span>`, c.visits, c.lastVisit ? dateCell(c.lastVisit) : "–"]), "No consultant is assigned yet.");
    const progs = table(["Program", "Consultant", "Steps done", "Progress", "Status", "Target date"], j.programs.map(p => [`<span class="wrap">${E(p.program)}</span>`, E(p.consultant || "–"), p.done + " of " + p.total, meter(p.progress), stateChip(p.state), p.close ? dateCell(p.close) : "–"]), "This school is in no program yet.");
    $("sover").innerHTML = `<div class="num-tiles">${tile("Average progress", prog === null ? null : prog + "%", plural(j.programs.length, "program"), 'data-tab="p"')}${tile("Programs completed", j.programs.filter(p => p.state === "completed").length, j.programs.filter(p => p.state === "delayed").length + " delayed", 'data-tab="p"')}${tile("Last visit", last ? adText(last.date) : null, last ? E(last.who) : "no visit recorded", 'data-tab="v"')}${tile("Next visit", next ? adText(next.date) : null, next ? E(next.who) : "nothing booked", 'data-tab="v"')}${tile("Open items", open.length, plural(open.filter(r => r.type === "Complaint").length, "complaint"), 'data-tab="r"')}</div>
      <div class="two-col"><div><div class="hd"><h3>Contact</h3>${can("school.edit") ? '<button type="button" class="ghost sm" data-edit>Edit</button>' : ""}</div>${contact}</div><div><h3>Assigned consultants</h3>${people}</div></div>
      <h3>Pending steps</h3>${j.programs.some(p => p.pending.length) ? `<ul class="pending">${j.programs.filter(p => p.pending.length).map(p => `<li><b>${E(p.program)}</b><span>${E(p.pending.slice(0, 4).map(x => x.name).join(", "))}${p.pending.length > 4 ? " and " + (p.pending.length - 4) + " more" : ""}</span></li>`).join("")}</ul>` : `<p class="sub">${j.programs.length ? "Every step is done." : "This school is in no program yet."}</p>`}`;
    $("sover").onclick = e => { const t = e.target.closest("[data-tab]"); if (t) { setTab(t.dataset.tab); syncTab(); } if (e.target.closest("[data-edit]")) editContact(s); };
    const visitRows = (list, live) => table(["Date", "Consultant", "Programs", "Status", "What was done"], list.map(v => [dateCell(v.date), E(v.who || "–"), `<span class="wrap">${E((v.programs || []).join(", ") || "–")}</span>`, `<span class="chip ${/Done|Reported/.test(v.status) ? "ok" : v.status === "Missed" ? "bad" : v.status === "Booked" ? "pa" : ""}">${E(v.status)}</span>`, v.report ? `<span class="${live ? "clip" : "wrap"}">${E(v.report.what || "–")}</span>${live ? ` <button type="button" class="ghost sm" data-v="${E(v.id)}">Read</button>` : ""}` : "–"]), "No visits are recorded for this school.");
    $("svis").innerHTML = (j.onlyMine ? '<p class="sub">You see the visits assigned to you.</p>' : "") + visitRows(j.visits, true) + (j.visitCount > j.visits.length ? `<p class="sub">Showing the latest ${j.visits.length} of ${j.visitCount} visits.</p>` : "");
    $("svis").onclick = e => { const b = e.target.closest("[data-v]"), v = b && j.visits.find(x => x.id === b.dataset.v); if (v) reader("Visit to " + s.name, dual(v.date) + ", " + (v.who || ""), para("What was done", v.report.what) + `<p>Participants: ${E(v.report.people)}</p>` + para("Issues", v.report.issues) + para("Next action", v.report.next)); };
    const reqRow = (r, live) => [E(r.type), `<span class="wrap">${E(r.details)}</span>`, `${E(r.by)}<br><small class="sub">${E(adText(r.at))}</small>`, r.due ? dateCell(r.due) : "–", r.status === "Open" ? `<span class="chip ${r.due && r.due < today() ? "bad" : "pa"}">${r.due && r.due < today() ? "Overdue" : "Open"}</span>${live && can("schoolRequest.close") ? ` <button type="button" class="ghost sm" data-close="${E(r.id)}">Close</button>` : ""}` : `<span class="chip ok">Closed</span><br><small class="sub">${E(r.closedBy)}, ${E(adText(r.closedAt))}</small><span class="wrap">${E(r.outcome)}</span>`];
    const reqTable = live => table(["Type", "Details", "Recorded by", "Due", "Status"], [...open, ...j.requests.filter(r => r.status !== "Open")].map(r => reqRow(r, live)), "No requirements or complaints are recorded.");
    $("sreq").innerHTML = (can("schoolRequest.add") ? '<div class="btn-row"><button type="button" class="sm" data-add="Requirement">Add a requirement</button><button type="button" class="ghost sm" data-add="Complaint">Record a complaint</button></div>' : "") + reqTable(true);
    $("sreq").onclick = e => { const a = e.target.closest("[data-add]"), c = e.target.closest("[data-close]"), again = () => { cache.clear(); school(); };
      if (a) formBox("reqForm", a.dataset.add === "Complaint" ? "Record a complaint" : "Add a requirement", E(s.name), field("rq_d", "Details", '<textarea id="rq_d" rows="4" maxlength="3000" required></textarea>', 1) + field("rq_due", "To be done by (optional)", '<input id="rq_due" type="date">'), "Save", () => post({action: "saveSchoolRequest", school: s.name, type: a.dataset.add, details: $("rq_d").value, due: $("rq_due").value}), again);
      if (c) { const r = j.requests.find(x => x.id === c.dataset.close); formBox("closeForm", "Close this " + r.type.toLowerCase(), E(r.details), field("rq_o", "What was done?", '<textarea id="rq_o" rows="3" maxlength="2000" required></textarea>', 1), "Close it", () => post({action: "resolveSchoolRequest", id: r.id, outcome: $("rq_o").value}), again); } };
    $("schoolHead").querySelector("[data-s-print]").onclick = () => printDoc("School profile: " + s.name, s.branch || "", "<h2>Contact</h2>" + contact + "<h2>Programs</h2>" + progs + "<h2>Assigned consultants</h2>" + people + "<h2>Visits</h2>" + visitRows(j.visits, false) + "<h2>Requirements and complaints</h2>" + reqTable(false));
    const n = document.querySelector('#schoolTabs [data-t="r"]'); n.textContent = "Requirements and complaints" + (open.length ? " (" + open.length + ")" : "");
  }
  function editContact(s) {
    const i = (id, l, k, x) => field(id, l, `<input id="${id}" value="${E(s[k])}" ${x || ""}>`);
    formBox("contactForm", "Contact details", E(s.name), i("sc_p", "Contact person", "person", 'maxlength="120"') + i("sc_r", "Position", "position", 'maxlength="80"') + i("sc_t", "Phone", "phone", 'type="tel" maxlength="60"') + i("sc_e", "Email", "email", 'type="email" maxlength="120"') + i("sc_a", "Address", "address", 'maxlength="300"') + i("sc_k", "Also known as (other spellings, separated by ;)", "aliases", 'maxlength="600"') + field("sc_n", "Notes", `<textarea id="sc_n" rows="3" maxlength="2000">${E(s.notes)}</textarea>`), "Save details",
      () => post({action: "saveSchoolContact", school: s.name, person: $("sc_p").value, position: $("sc_r").value, phone: $("sc_t").value, email: $("sc_e").value, address: $("sc_a").value, aliases: $("sc_k").value, notes: $("sc_n").value}), async () => { cache.clear(); if ($("sc_k").value.trim() !== s.aliases) await load(); else school(); });
  }
  const syncTab = () => { $("spsearch").style.display = tab === "p" && curSchool && window.pageNow().seg === "schools" ? "" : "none"; };
  $("schoolTabs").addEventListener("click", () => setTimeout(syncTab));

  /* ---------- Audit and security ---------- */
  const LABEL = {accessDenied: "Was refused access", accessChangedInSheet: "Role or status changed in the sheet", accountAddedInSheet: "Account added in the sheet", accountRemovedInSheet: "Account removed in the sheet", signOutEverywhere: "Signed out on every device", endSession: "Ended a session", setKV: "Changed a setting", saveTrack: "Saved a trip", deleteTrack: "Deleted a trip", setUserRole: "Changed a role", setUserStatus: "Enabled or disabled an account", serverError: "Server error", nightlyBackup: "Nightly backup", backupFailed: "Backup failed", submitProgramProof: "Submitted a job card", replaceProgramProofPhoto: "Replaced a job-card photo", deleteCompletionProof: "Deleted a job-card photo", replaceCompletionProofPhoto: "Replaced a job-card photo", updateProgramStep: "Updated a program step", reviewCostClaim: "Decided on a travel claim", reviewTravelRequest: "Decided on a travel request", submitCostClaim: "Sent a travel claim", addSchoolRequest: "Recorded a school requirement or complaint", closeSchoolRequest: "Closed a school requirement or complaint"};
  const PAST = {save: "Saved", update: "Updated", set: "Set", add: "Added", create: "Created", submit: "Submitted", delete: "Deleted", replace: "Replaced", send: "Sent", make: "Made", reset: "Reset", restore: "Restored", change: "Changed", close: "Closed", review: "Reviewed"};
  const actText = a => LABEL[a] || (() => { const w = String(a).replace(/([A-Z])/g, " $1").trim().toLowerCase().split(" "); return PAST[w[0]] ? PAST[w[0]] + (w.length > 1 ? " " + w.slice(1).join(" ") : "") : w.join(" "); })();
  const parse = v => { try { const o = JSON.parse(v); return o && typeof o === "object" ? o : v ? {value: v} : null; } catch (e) { return v ? {value: v} : null; } };
  const show1 = v => v === undefined || v === null || v === "" ? "empty" : typeof v === "object" ? JSON.stringify(v) : String(v);
  function changes(r) {
    let why = ""; const about = parse(r.details), more = about && (typeof about.details === "string" ? parse(about.details) : about.details); if (more && more.reason) why = `<p class="wrap sub">Reason: ${E(more.reason)}</p>`;
    const a = parse(r.before), b = parse(r.after), keys = [...new Set([...Object.keys(a || {}), ...Object.keys(b || {})])].filter(k => !a || !b || show1(a[k]) !== show1(b[k])).filter(k => (a && a[k]) || (b && b[k]));
    if (keys.length) return `<details class="diff"><summary>${a && b ? plural(keys.length, "field") + " changed" : a ? "What was deleted" : "What was added"}</summary><table><thead><tr><th>Field</th>${a ? "<th>Before</th>" : ""}${b ? "<th>After</th>" : ""}</tr></thead><tbody>${keys.map(k => `<tr><th scope="row">${E(k)}</th>${a ? `<td>${E(show1(a[k]))}</td>` : ""}${b ? `<td>${E(show1(b[k]))}</td>` : ""}</tr>`).join("")}</tbody></table></details>` + why;
    let d = parse(r.details); if (d) { const inner = d.details && typeof d.details === "string" ? parse(d.details) : d.details; d = inner && typeof inner === "object" ? inner : d; delete d.id; }
    return d && Object.keys(d).length ? `<span class="wrap sub">${E(Object.entries(d).filter(x => show1(x[1]) !== "empty").map(([k, v]) => k.replace(/([A-Z])/g, " $1").toLowerCase() + ": " + (Array.isArray(v) ? v.join(", ") : show1(v))).join("; "))}</span>` : "–";
  }
  const logRows = l => l.map(r => [E(whenText(r.at)), `${E(r.name || r.email)}<br><small class="sub">${E(ROLE_LBL[r.role] || r.role || "")}</small>`, E(actText(r.action)), `${E(r.entity)}`, changes(r)]);
  const LOGH = ["When", "Who", "What", "Record", "Change"], logShow = {from: "", to: "", user: "", kind: "", q: "", offset: 0}, SECS = [["log", "Activity log"], ["signins", "Sign-ins"], ["access", "Permissions and accounts"], ["backups", "Backups"]];
  function security(part) {
    const full = can("security.view"), tabs = SECS.filter(s => full || ["log", "signins"].includes(s[0])), at = tabs.some(s => s[0] === part) ? part : "log";
    $("security").innerHTML = `<div class="tabs sec-tabs">${tabs.map(s => `<button type="button" class="tb${s[0] === at ? " on" : ""}" data-page="admin/security/${s[0]}"${s[0] === at ? ' aria-current="page"' : ""}>${s[1]}</button>`).join("")}</div><div id="secBody_${at}"></div>`;
    ({log: auditLog, signins, access, backups})[at]("secBody_" + at);
  }
  function auditLog(id) {
    const host = $(id); host.innerHTML = '<section><h2>Activity log</h2><p class="sub">Who changed what, and when. Nobody can edit this list from the website.</p><div id="logBar"></div><div id="logRows"></div></section>';
    const kinds = [["", "Everything"], ["edited", "Added or edited"], ["deleted", "Deleted"], ["approval", "Requests and approvals"], ["security", "Accounts and access"], ["backup", "Backups"]];
    const draw = () => fill("logRows", Object.assign({action: "getAuditLog"}, logShow), (j, box) => {
      const sel = $("logBar").querySelector('[data-g="user"]'); if (sel) sel.innerHTML = '<option value="">Everyone</option>' + j.people.map(p => `<option value="${E(p.email)}"${p.email === logShow.user ? " selected" : ""}>${E(p.name)}</option>`).join("");
      box.innerHTML = table(LOGH, logRows(j.rows), "Nothing in the log matches.", "log") + pager(logShow.offset / 50, Math.ceil(j.total / 50), j.total, 50);
      box.onclick = e => { const p = e.target.closest("[data-pg]"); if (p) { logShow.offset += 50 * p.dataset.pg; draw(); $("logBar").scrollIntoView({block: "start"}); } };
    });
    $("logBar").innerHTML = `<div class="filters"><label>From<input type="date" data-g="from" value="${logShow.from}"></label><label>To<input type="date" data-g="to" value="${logShow.to}"></label><label>Person<select data-g="user"><option value="">Everyone</option></select></label><label>Kind<select data-g="kind">${kinds.map(k => `<option value="${k[0]}"${k[0] === logShow.kind ? " selected" : ""}>${k[1]}</option>`).join("")}</select></label><label>Find<input type="search" data-g="q" value="${E(logShow.q)}" placeholder="School, name or value"></label></div>`;
    $("logBar").onchange = e => { const k = e.target.dataset.g; if (k) { logShow[k] = e.target.value; logShow.offset = 0; draw(); } }; draw();
  }
  const SEC = {action: "getSecurity"};
  function signins(id) {
    fill(id, SEC, (j, box) => {
      const open = j.sessions.filter(s => s.open), bad = j.sessions.filter(s => s.result !== "Signed in"), role = s => E(ROLE_LBL[s.role] || s.role || "–");
      box.innerHTML = `<section><h2>Signed in now</h2><p class="sub">${j.full ? "Ending a session signs that device out at once." : "Your branch only."}</p>${table(["Name", "Role", "Device", "Signed in", "Last seen", ""], open.map(s => [E(s.name || s.email), role(s), E(s.device || "–"), E(whenText(s.at)), s.seen ? E(whenText(s.seen)) : "–", s.current ? '<span class="chip ok">This device</span>' : s.id ? `<button type="button" class="ghost sm" data-end="${E(s.id)}" data-n="${E(s.name || s.email)}">End session</button>` : ""]), "No open sessions are recorded. Sign-ins are listed from the day this version is installed.")}</section>
        <section><h2>Sign-in history</h2><p class="sub">The latest ${j.sessions.length} sign-ins${bad.length ? ", " + bad.length + " of them not successful" : ""}.</p>${table(["When", "Name", "Result", "Device", "Ended"], j.sessions.map(s => [E(whenText(s.at)), E(s.name || s.email), `<span class="chip ${s.result === "Signed in" ? "ok" : "bad"}">${E(s.result)}</span>`, E(s.device || "–"), s.ended ? E(whenText(s.ended)) + (s.reason ? `<br><small class="sub">${E(s.reason)}</small>` : "") : s.open ? "Still open" : "–"]), "No sign-ins are recorded yet.")}</section>`;
      box.onclick = async e => { const b = e.target.closest("[data-end]"); if (!b || !confirm("End the session of " + b.dataset.n + "? They must sign in again on that device.")) return; b.disabled = true; const r = await post({action: "endSession", id: b.dataset.end}); if (!r.ok) { b.disabled = false; return alert(r.error || "Could not end the session."); } cache.clear(); signins(id); };
    });
  }
  function access(id) {
    fill(id, SEC, (j, box) => {
      box.innerHTML = `<section><h2>Accounts</h2><p class="sub">Roles are changed under Users and roles.</p>${table(["Name", "Email", "Role", "Branch", "Status", "Last sign-in"], j.accounts.map(a => [E(a.name), E(a.email), E(ROLE_LBL[a.role] || a.role), E(a.branch || "–"), `<span class="chip ${a.status === "Active" ? "ok" : ""}">${E(a.status)}</span>`, a.lastSignIn ? E(whenText(a.lastSignIn)) : "Not recorded yet"]), "No accounts.")}</section>
        <section><h2>What each role may do</h2><p class="sub">The server checks this list on every request.</p>${table(["Permission", ...j.roles.map(r => E(ROLE_LBL[r] || r))], j.permissions.map(p => [`<span class="wrap">${E(p.label)}</span>`, ...j.roles.map(r => p.roles.includes(r) ? '<span class="yes">Yes</span>' : '<span class="no">No</span>')]), "")}</section>
        <section><h2>Role and access changes</h2>${table(LOGH, logRows(j.changes), "No role or access changes are recorded yet.", "log")}</section>`;
    });
  }
  const size = n => n > 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB";
  function backups(id) {
    fill(id, SEC, (j, box) => {
      const latest = j.backups[0], old = !latest || Date.now() - Date.parse(latest.at) > 2 * 864e5;
      box.innerHTML = `<section><h2>Backups</h2><p class="sub">A backup is made every night in a private Drive folder and kept for 30 days. Passwords are never included.</p>${j.backupError ? `<p role="alert">${E(j.backupError)}</p>` : ""}${old ? `<p class="load-error" role="alert">${latest ? "The latest backup is from " + E(whenText(latest.at)) + ". Nightly backups may have stopped." : "No backup was found yet."}</p>` : ""}<div class="btn-row"><button type="button" class="sm" id="toolBackup">Create a backup now</button><span class="sub" id="toolBackupMsg" role="status"></span></div>${table(["Made", "Name", "Size", ""], j.backups.map(b => [E(whenText(b.at)), `<span class="wrap">${E(b.name)}</span>`, size(b.size), `<button type="button" class="ghost sm" data-bk="${E(b.id)}">Check and restore</button>`]), "No backups are stored yet.")}</section><section><h2>Backup and recovery log</h2>${table(LOGH, logRows(j.backupLog), "No backup activity is recorded yet.", "log")}</section>`;
      box.onclick = async e => {
        if (e.target.id === "toolBackup") { e.target.disabled = true; $("toolBackupMsg").textContent = "Creating the backup…"; const r = await post({action: "createBackup"}); cache.clear(); if (!r.ok) { e.target.disabled = false; $("toolBackupMsg").textContent = r.error || "The backup failed."; return; } await fillAgain(id); $("toolBackupMsg").textContent = "Backup created: " + r.name; return; }
        const b = e.target.closest("[data-bk]"); if (!b) return; b.disabled = true; b.textContent = "Reading…"; const p = await post({action: "previewBackup", fileId: b.dataset.bk}); b.disabled = false; b.textContent = "Check and restore"; if (!p.ok) return alert(p.error || "This backup could not be read.");
        const d = formBox("restoreForm", "Restore this backup?", E(whenText(p.createdAt)) + ", " + E(p.name), table(["Tab", "Rows now", "Rows in backup"], p.tabs.map(t => [E(t.name), t.missing ? "Tab is missing" : t.now, t.then]), "This backup is empty.") + '<p class="sub">Restoring replaces the values in these tabs. A safety backup is made first. Passwords, today’s roles and the logs stay as they are. Formulas are not rebuilt.</p>' + field("rs_ok", "Type RESTORE to continue", '<input id="rs_ok" autocomplete="off" required>', 1), "Restore",
          async () => $("rs_ok").value.trim().toUpperCase() === "RESTORE" ? post({action: "restoreBackup", fileId: b.dataset.bk}) : {ok: false, error: "Type RESTORE to continue."}, async r => { reader("Backup restored", plural(r.restored, "tab") + " restored.", (r.failed && r.failed.length ? `<p role="alert">Not restored: ${E(r.failed.map(f => f.name || f).join(", "))}</p>` : "") + "<p>A safety backup of the records from before is in the list of backups.</p>"); cache.clear(); await load(); }); d.classList.add("wide");
      };
    });
  }
  const fillAgain = async id => { backups(id); const n = Date.now(); while ($(id).getAttribute("aria-busy") && Date.now() - n < 20000) await new Promise(r => setTimeout(r, 60)); };

  schoolChanged = school;
  return {daily, approvals, manage, staff, reports, security, school, setRange: r => Object.assign(period, r)};
})();
