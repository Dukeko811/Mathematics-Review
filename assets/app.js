/* Ôn luyện Toán — ứng dụng tĩnh chạy trên GitHub Pages */
(() => {
"use strict";
const CFG = Object.assign({ siteTitle:"Ôn luyện Toán", subtitle:"", loginMode:"roster", resultEndpoint:"",
  mixRatio:{biet:.4,hieu:.3,vandung:.3}, secondsPerQuestion:{biet:60,hieu:90,vandung:150}, defaultCount:10 }, window.APP_CONFIG||{});
const LV = { biet:"Biết", hieu:"Hiểu", vandung:"Vận dụng", mix:"Tổng hợp" };
const LV_COLOR = { biet:"var(--biet)", hieu:"var(--hieu)", vandung:"var(--vandung)", mix:"var(--mix)" };
const LEVELS = ["biet","hieu","vandung"];
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const store = {
  get(k, d){ try{ const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; }catch(e){ return d; } },
  set(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} }
};
const S = { user:null, courses:[], bank:null, quiz:null, lastSetup:null, timerId:null };

/* ---------- dữ liệu ---------- */
const EMB = window.EMBEDDED_DATA || null;
async function getJSON(path){
  if (EMB && EMB[path]) return EMB[path];
  const r = await fetch(path + "?v=" + Date.now());
  if (!r.ok) throw new Error("Không tải được " + path);
  return r.json();
}
async function sha256(t){
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2,"0")).join("");
}
function shuffle(a){ a = a.slice(); for (let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }
function typeset(el){ if (window.renderMathInElement) renderMathInElement(el,{delimiters:[{left:"$$",right:"$$",display:true},{left:"$",right:"$",display:false},{left:"\\(",right:"\\)",display:false}],throwOnError:false}); }
function show(v){ $$(".view").forEach(x => x.hidden = x.id !== "view-"+v); window.scrollTo(0,0); }

/* ---------- đăng nhập ---------- */
function initLogin(){
  if (CFG.loginMode === "open"){ $("#lblPass").hidden = true; $("#lblName").hidden = false; $("#inName").required = true;
    $("#loginHint").textContent = "Nhập MSSV và họ tên để bắt đầu."; }
  $("#loginForm").onsubmit = async e => {
    e.preventDefault(); $("#loginErr").textContent = "";
    const id = $("#inId").value.trim().toUpperCase();
    try{
      let user;
      if (CFG.loginMode === "open"){ user = { id, name: $("#inName").value.trim(), class:"" }; }
      else {
        const list = await getJSON("data/students.json");
        const st = list.find(s => s.id.toUpperCase() === id);
        const h = await sha256(id + ":" + $("#inPass").value);
        if (!st || st.hash !== h){ $("#loginErr").textContent = "MSSV hoặc mật khẩu không đúng."; return; }
        user = { id: st.id, name: st.name, class: st.class||"" };
      }
      sessionStorage.setItem("olt_user", JSON.stringify(user)); enter(user);
    }catch(err){ $("#loginErr").textContent = err.message; }
  };
  $("#btnLogout").onclick = () => { sessionStorage.removeItem("olt_user"); stopTimer(); location.reload(); };
}
async function enter(user){
  S.user = user; $("#userBox").hidden = false; $("#userName").textContent = `${user.name} · ${user.id}`;
  S.courses = await getJSON("data/courses.json");
  $("#selCourse").innerHTML = S.courses.map(c => `<option value="${esc(c.code)}">${esc(c.code)} — ${esc(c.vi||c.title)}</option>`).join("");
  $("#selCourse").onchange = () => loadCourse($("#selCourse").value);
  await loadCourse(S.courses[0].code); show("setup");
}

/* ---------- chọn đề ---------- */
async function loadCourse(code){
  const c = S.courses.find(x => x.code === code);
  S.bank = await getJSON(c.file);
  const cnt = {}; S.bank.questions.forEach(q => { cnt[q.chapter] ??= {biet:0,hieu:0,vandung:0}; cnt[q.chapter][q.level]++; });
  $("#chapterList").innerHTML = S.bank.chapters.map(ch => { const k = cnt[ch.id]||{biet:0,hieu:0,vandung:0};
    return `<label class="ch"><input type="checkbox" value="${esc(ch.id)}" checked>
      <span class="ch-title"><b>Chương ${esc(ch.id)}</b>${esc(ch.vi||ch.title)}${ch.vi&&ch.title&&ch.title!==ch.vi?` <span class="muted">· ${esc(ch.title)}</span>`:""}</span>
      <span class="cnt" title="Biết / Hiểu / Vận dụng"><span class="c-biet">${k.biet}</span><span class="c-hieu">${k.hieu}</span><span class="c-vandung">${k.vandung}</span></span></label>`; }).join("");
  renderHistory(); updateAvail();
}
function setupState(){
  return { course: S.bank.course, chapters: $$("#chapterList input:checked").map(i => i.value),
    level: ($$("input[name=lv]").find(i => i.checked)||{}).value || "mix",
    count: +$("#numCount").value, timer: $("#chkTimer").checked };
}
function pool(st){ return S.bank.questions.filter(q => st.chapters.includes(q.chapter) && (st.level === "mix" || q.level === st.level)); }
function updateAvail(){
  const st = setupState(), n = pool(st).length;
  $("#rngCount").max = Math.max(1,n); $("#numCount").max = Math.max(1,n);
  if (+$("#numCount").value > n) $("#numCount").value = n || 1;
  if (+$("#numCount").value < 1) $("#numCount").value = Math.min(CFG.defaultCount, n) || 1;
  $("#rngCount").value = $("#numCount").value;
  $("#availInfo").textContent = `/ ${n} câu có sẵn`;
  $("#btnStart").disabled = n === 0;
  $("#timeInfo").textContent = n ? `khoảng ${Math.ceil(estimateSecs(st.level, +$("#numCount").value)/60)} phút` : "—";
}
function estimateSecs(level, n){
  const s = CFG.secondsPerQuestion;
  if (level !== "mix") return s[level]*n;
  return Math.round(n*(CFG.mixRatio.biet*s.biet + CFG.mixRatio.hieu*s.hieu + CFG.mixRatio.vandung*s.vandung));
}
function pickQuestions(st){
  const P = pool(st);
  if (st.level !== "mix") return shuffle(P).slice(0, st.count);
  // Tổng hợp: chia theo tỉ lệ, thiếu thì bù từ mức khác
  const by = {}; LEVELS.forEach(l => by[l] = shuffle(P.filter(q => q.level === l)));
  const want = {}; let tot = 0;
  LEVELS.forEach(l => { want[l] = Math.round(st.count*CFG.mixRatio[l]); tot += want[l]; });
  want.biet += st.count - tot;
  let out = [];
  LEVELS.forEach(l => out.push(...by[l].splice(0, want[l])));
  const rest = shuffle(LEVELS.flatMap(l => by[l]));
  while (out.length < st.count && rest.length) out.push(rest.pop());
  const order = {biet:0,hieu:1,vandung:2};
  return out.sort((a,b) => order[a.level]-order[b.level]);   // dễ → khó
}
function initSetup(){
  $("#chapterList").addEventListener("change", updateAvail);
  $("#levelBox").addEventListener("change", updateAvail);
  $("#rngCount").oninput = () => { $("#numCount").value = $("#rngCount").value; updateAvail(); };
  $("#numCount").oninput = updateAvail;
  $("#btnAllCh").onclick = () => { const all = $$("#chapterList input"); const on = all.some(i => !i.checked); all.forEach(i => i.checked = on); updateAvail(); };
  $("#btnStart").onclick = () => {
    const st = setupState();
    if (!st.chapters.length){ $("#setupErr").textContent = "Hãy chọn ít nhất một chương."; return; }
    $("#setupErr").textContent = ""; S.lastSetup = st; startQuiz(pickQuestions(st), st);
  };
}

/* ---------- làm bài ---------- */
function prepare(q){
  const letters = "abcdef";
  let opts = q.options.map((t,i) => ({ t, orig: letters[i] }));
  if (q.mix !== false) opts = shuffle(opts);
  return { ...q, opts, correctIdx: opts.findIndex(o => o.orig === q.answer) };
}
function startQuiz(qs, st, label){
  S.quiz = { items: qs.map(prepare), ans: {}, flag: {}, cur: 0, start: Date.now(), setup: st,
    label: label || `${LV[st.level]} · ${st.chapters.length > 1 ? st.chapters.length+" chương" : "Chương "+st.chapters[0]}` };
  $("#quizTitle").textContent = `${S.bank.course} — ${S.quiz.label}`;
  $("#quizMeta").textContent = `${qs.length} câu · đã làm 0/${qs.length}`;
  stopTimer();
  if (st.timer){ S.quiz.limit = estimateSecs(st.level, qs.length); $("#timer").hidden = false; tick(); S.timerId = setInterval(tick, 1000); }
  else $("#timer").hidden = true;
  renderPalette(); renderQ(); show("quiz");
}
function tick(){
  const left = S.quiz.limit - Math.floor((Date.now()-S.quiz.start)/1000);
  const t = Math.max(0,left); $("#timer").textContent = `${String(Math.floor(t/60)).padStart(2,"0")}:${String(t%60).padStart(2,"0")}`;
  $("#timer").classList.toggle("low", t <= 60);
  if (left <= 0){ stopTimer(); finish(true); }
}
function stopTimer(){ if (S.timerId) clearInterval(S.timerId); S.timerId = null; }
function renderQ(){
  const Z = S.quiz, q = Z.items[Z.cur];
  $("#qNum").textContent = `Câu ${Z.cur+1}/${Z.items.length}`;
  $("#qTag").textContent = LV[q.level]; $("#qTag").style.background = LV_COLOR[q.level];
  $("#qText").innerHTML = esc(q.question);
  $("#qOpts").innerHTML = q.opts.map((o,i) => `<label class="opt ${Z.ans[Z.cur]===i?"sel":""}" data-i="${i}">
    <span class="key">${"ABCDEF"[i]}</span><span>${esc(o.t)}</span></label>`).join("");
  $("#btnFlag").classList.toggle("flagged", !!Z.flag[Z.cur]);
  $("#btnPrev").disabled = Z.cur === 0;
  $("#btnNext").textContent = Z.cur === Z.items.length-1 ? "Nộp bài ✓" : "Câu sau →";
  typeset($("#qText")); typeset($("#qOpts")); renderPalette();
}
function renderPalette(){
  const Z = S.quiz;
  $("#pal").innerHTML = Z.items.map((_,i) => `<button class="${Z.ans[i]!==undefined?"done":""} ${Z.flag[i]?"flag":""} ${i===Z.cur?"cur":""}" data-i="${i}">${i+1}</button>`).join("");
  $("#quizMeta").textContent = `${Z.items.length} câu · đã làm ${Object.keys(Z.ans).length}/${Z.items.length}`;
}
function initQuiz(){
  $("#qOpts").onclick = e => { const el = e.target.closest(".opt"); if (!el) return;
    S.quiz.ans[S.quiz.cur] = +el.dataset.i; renderQ(); };
  $("#pal").onclick = e => { const b = e.target.closest("button"); if (!b) return; S.quiz.cur = +b.dataset.i; renderQ(); };
  $("#btnPrev").onclick = () => { if (S.quiz.cur > 0){ S.quiz.cur--; renderQ(); } };
  $("#btnNext").onclick = () => { if (S.quiz.cur < S.quiz.items.length-1){ S.quiz.cur++; renderQ(); } else askSubmit(); };
  $("#btnFlag").onclick = () => { S.quiz.flag[S.quiz.cur] = !S.quiz.flag[S.quiz.cur]; renderQ(); };
  $("#btnSubmit").onclick = askSubmit;
  $("#modalNo").onclick = () => $("#modal").hidden = true;
  $("#modalYes").onclick = () => { $("#modal").hidden = true; finish(false); };
  document.addEventListener("keydown", e => {
    if ($("#view-quiz").hidden || !$("#modal").hidden || /INPUT|SELECT/.test(document.activeElement.tagName)) return;
    const k = e.key.toLowerCase(), q = S.quiz.items[S.quiz.cur];
    const i = "abcdef".indexOf(k); if (i >= 0 && i < q.opts.length){ S.quiz.ans[S.quiz.cur] = i; renderQ(); }
    if (e.key === "ArrowRight") $("#btnNext").click(); if (e.key === "ArrowLeft") $("#btnPrev").click();
  });
}
function askSubmit(){
  const Z = S.quiz, left = Z.items.length - Object.keys(Z.ans).length, fl = Object.values(Z.flag).filter(Boolean).length;
  $("#modalText").innerHTML = left ? `Bạn còn <b>${left}</b> câu chưa trả lời${fl?` và ${fl} câu đánh dấu`:""}. Vẫn nộp bài?`
    : fl ? `Bạn còn <b>${fl}</b> câu đã đánh dấu để xem lại. Nộp bài ngay?` : "Bạn chắc chắn muốn nộp bài?";
  $("#modal").hidden = false;
}

/* ---------- chấm điểm & nhận xét ---------- */
function finish(timeout){
  stopTimer();
  const Z = S.quiz, secs = Math.round((Date.now()-Z.start)/1000);
  const rows = Z.items.map((q,i) => ({ q, picked: Z.ans[i], ok: Z.ans[i] === q.correctIdx, skip: Z.ans[i] === undefined }));
  const right = rows.filter(r => r.ok).length, n = rows.length;
  const score = Math.round(right/n*100)/10;
  const byLv = {}, byCh = {};
  rows.forEach(r => { (byLv[r.q.level] ??= {n:0,ok:0}).n++; if (r.ok) byLv[r.q.level].ok++;
    (byCh[r.q.chapter] ??= {n:0,ok:0}).n++; if (r.ok) byCh[r.q.chapter].ok++; });
  const res = { user:S.user.id, name:S.user.name, cls:S.user.class, course:S.bank.course, label:Z.label, level:Z.setup.level,
    chapters:Z.setup.chapters, n, right, skip: rows.filter(r=>r.skip).length, score, secs, timeout, byLv, byCh, at: new Date().toISOString(),
    wrongIds: rows.filter(r => !r.ok).map(r => r.q.id) };
  const hk = "olt_hist_" + S.user.id, hist = store.get(hk, []);
  const prev = hist.find(h => h.course === res.course && h.level === res.level && h.chapters.join() === res.chapters.join());
  hist.unshift(res); store.set(hk, hist.slice(0, 100));
  S.lastResult = { res, rows };
  sendResult(res);
  renderResult(res, rows, prev);
}
function grade(s){ return s >= 9 ? ["Xuất sắc","var(--ok)"] : s >= 8 ? ["Giỏi","var(--ok)"] : s >= 6.5 ? ["Khá","var(--hieu)"] : s >= 5 ? ["Trung bình","var(--warn)"] : ["Chưa đạt","var(--bad)"]; }
const pct = o => o.n ? Math.round(o.ok/o.n*100) : 0;
function buildFeedback(res, rows, prev){
  const out = [], add = (cls, ic, html) => out.push(`<div class="fb-item ${cls}"><span class="ic">${ic}</span><div>${html}</div></div>`);
  const [g] = grade(res.score);
  const intro = { "Xuất sắc":"Bài làm rất tốt — bạn nắm chắc kiến thức ở phạm vi đã chọn.",
    "Giỏi":"Bài làm tốt, chỉ còn vài chỗ cần cẩn thận hơn.",
    "Khá":"Bạn đã nắm được phần lớn kiến thức, nhưng vẫn còn lỗ hổng ở một số dạng bài.",
    "Trung bình":"Bạn mới nắm được kiến thức cơ bản; cần ôn lại có hệ thống.",
    "Chưa đạt":"Kết quả chưa đạt. Đừng nản — hãy xem lại các câu sai cùng đáp án đúng bên dưới và ôn lại lý thuyết trước khi làm tiếp." }[g];
  add(res.score >= 8 ? "fb-good" : res.score >= 5 ? "fb-mid" : "fb-bad", res.score >= 8 ? "🌟" : res.score >= 5 ? "📘" : "⚠️",
      `<b>Xếp loại: ${g} (${res.score}/10).</b> ${intro}`);
  const LVTXT = {
    biet: { bad:"Bạn còn nhầm ở các câu <b>Biết</b> — đây là phần định nghĩa và công thức nền tảng. Hãy học lại công thức (ghi ra giấy, tự kiểm tra) trước khi làm bài khó hơn.",
            mid:"Phần <b>Biết</b> tương đối ổn nhưng còn nhầm vài công thức. Lập bảng tóm tắt công thức để ôn nhanh.",
            good:"Phần <b>Biết</b> rất chắc — bạn nhớ đúng định nghĩa và công thức." },
    hieu: { bad:"Phần <b>Hiểu</b> còn yếu: bạn biết công thức nhưng chưa nhận ra khi nào dùng công thức nào. Hãy tự giải lại các câu sai để tìm ra vì sao đáp án đúng là như vậy.",
            mid:"Phần <b>Hiểu</b> khá, còn nhầm ở một số dạng. Chú ý đọc kỹ đề: đề hỏi biến cố nào, có điều kiện hay không.",
            good:"Phần <b>Hiểu</b> tốt — bạn nhận diện đúng dạng bài và áp dụng đúng công thức." },
    vandung: { bad:"Phần <b>Vận dụng</b> còn khó khăn. Nên tách bài thành từng bước (đặt tên biến cố → viết dữ kiện bằng ký hiệu → chọn công thức → tính), vẽ sơ đồ cây khi cần.",
            mid:"Phần <b>Vận dụng</b> đạt mức khá. Luyện thêm bài nhiều bước và kiểm tra lại kết quả (xác suất phải nằm trong [0;1], các nhánh cộng lại bằng 1).",
            good:"Phần <b>Vận dụng</b> rất tốt — bạn xử lý được bài nhiều bước." } };
  LEVELS.forEach(l => { const o = res.byLv[l]; if (!o) return; const p = pct(o);
    const k = p >= 80 ? "good" : p >= 50 ? "mid" : "bad";
    add(k === "good" ? "fb-good" : k === "mid" ? "fb-mid" : "fb-bad", k === "good" ? "✅" : k === "mid" ? "🟡" : "❌",
      `${LVTXT[l][k]} <span class="muted">(${o.ok}/${o.n} câu đúng, ${p}%)</span>`); });
  const weak = Object.entries(res.byCh).filter(([,o]) => o.n >= 2 && pct(o) < 60);
  if (weak.length){ const names = weak.map(([id]) => { const c = S.bank.chapters.find(x => x.id === id); return `<b>Chương ${id}</b> (${esc(c?(c.vi||c.title):"")})`; });
    add("fb-bad","📌",`Nên ôn lại: ${names.join(", ")} — tỉ lệ đúng dưới 60%.`); }
  if (res.skip) add("fb-info","✍️",`Bạn bỏ trống <b>${res.skip}</b> câu. Khi luyện tập hãy thử trả lời mọi câu — loại trừ đáp án vô lý cũng là một kỹ năng.`);
  const avg = res.secs / res.n;
  if (avg < 25 && res.score < 7) add("fb-info","⏱️",`Trung bình bạn chỉ dùng ${Math.round(avg)} giây/câu. Có thể bạn làm quá nhanh — hãy đọc kỹ đề và kiểm tra lại phép tính.`);
  if (res.timeout) add("fb-info","⏰","Hết giờ, bài được nộp tự động. Lần sau thử làm câu dễ trước, đánh dấu câu khó để quay lại.");
  if (prev){ const d = Math.round((res.score - prev.score)*10)/10;
    add("fb-info", d > 0 ? "📈" : d < 0 ? "📉" : "➖", d > 0 ? `Tiến bộ <b>+${d}</b> điểm so với lần trước cùng cấu hình (${prev.score}). Tiếp tục phát huy!`
      : d < 0 ? `Giảm ${-d} điểm so với lần trước (${prev.score}). Xem lại các câu sai để tìm nguyên nhân.` : `Bằng điểm lần trước (${prev.score}).`); }
  const pb = res.byLv.biet ? pct(res.byLv.biet) : null, ph = res.byLv.hieu ? pct(res.byLv.hieu) : null;
  let next;
  if (res.level === "biet") next = res.score >= 8 ? "Chuyển sang mức <b>Hiểu</b> cho các chương này." : "Làm lại mức <b>Biết</b> sau khi ôn công thức.";
  else if (res.level === "hieu") next = res.score >= 8 ? "Thử sức với mức <b>Vận dụng</b>." : "Ôn lại mức <b>Biết</b> rồi làm lại mức <b>Hiểu</b>.";
  else if (res.level === "vandung") next = res.score >= 8 ? "Bạn đã sẵn sàng — làm đề <b>Tổng hợp</b> nhiều chương để luyện tốc độ." : "Luyện thêm mức <b>Hiểu</b> rồi quay lại <b>Vận dụng</b>.";
  else next = (pb !== null && pb < 80) ? "Bắt đầu lại từ mức <b>Biết</b> để củng cố nền tảng." : (ph !== null && ph < 80) ? "Tập trung luyện mức <b>Hiểu</b>." : "Luyện thêm mức <b>Vận dụng</b> để nâng điểm.";
  add("fb-info","👉",`<b>Gợi ý bước tiếp theo:</b> ${next} Dùng nút “Làm lại các câu sai” để luyện đúng chỗ còn yếu.`);
  return out.join("");
}
function renderResult(res, rows, prev){
  const [g, col] = grade(res.score);
  $("#scoreVal").textContent = res.score;
  $("#scoreRing").style.setProperty("--p", res.score*10); $("#scoreRing").style.setProperty("--c", col);
  $("#resTitle").textContent = `${g} — ${res.right}/${res.n} câu đúng`;
  $("#resLine").textContent = `${res.course} · ${res.label} · thời gian ${Math.floor(res.secs/60)} phút ${res.secs%60} giây${res.skip?` · bỏ trống ${res.skip}`:""}`;
  $("#levelBars").innerHTML = LEVELS.filter(l => res.byLv[l]).map(l => { const o = res.byLv[l], p = pct(o);
    return `<div class="bar"><span>${LV[l]}</span><div class="track"><div class="fill" style="width:${p}%;background:${LV_COLOR[l]}"></div></div><span>${o.ok}/${o.n} (${p}%)</span></div>`; }).join("");
  $("#feedback").innerHTML = buildFeedback(res, rows, prev);
  $("#review").innerHTML = rows.map((r,i) => {
    const st = r.skip ? "skip" : r.ok ? "right" : "wrong";
    return `<div class="rv ${st === "right" ? "" : st}" data-st="${st}">
      <div class="rv-head">Câu ${i+1} <span class="tag" style="background:${LV_COLOR[r.q.level]}">${LV[r.q.level]}</span>
        <span class="muted" style="font-weight:400">Chương ${esc(r.q.chapter)}</span>
        <span class="rv-status" style="color:${r.ok?"var(--ok)":r.skip?"var(--muted)":"var(--bad)"}">${r.ok?"✔ Đúng":r.skip?"— Bỏ trống":"✘ Sai"}</span></div>
      <div>${esc(r.q.question)}</div>
      ${r.q.opts.map((o,j) => `<div class="rv-opt ${j===r.q.correctIdx?"correct":""} ${j===r.picked&&!r.ok?"picked-wrong":""}">
        <b>${"ABCDEF"[j]}.</b><span>${esc(o.t)}</span>${j===r.q.correctIdx?" ✔":""}${j===r.picked?" <span class='muted'>(bạn chọn)</span>":""}</div>`).join("")}
      </div>`; }).join("");
  $$(".filters .chip").forEach(c => c.classList.toggle("on", c.dataset.f === "all"));
  typeset($("#review")); show("result"); renderHistory();
  $("#btnRetryWrong").disabled = !res.wrongIds.length;
}
function initResult(){
  $(".filters").onclick = e => { const c = e.target.closest(".chip"); if (!c) return;
    $$(".filters .chip").forEach(x => x.classList.toggle("on", x === c));
    $$("#review .rv").forEach(el => el.hidden = c.dataset.f === "all" ? false : c.dataset.f === "right" ? el.dataset.st !== "right" : el.dataset.st === "right"); };
  $("#btnHome").onclick = () => { updateAvail(); show("setup"); };
  $("#btnSame").onclick = () => startQuiz(pickQuestions(S.lastSetup), S.lastSetup);
  $("#btnRetryWrong").onclick = () => { const ids = S.lastResult.res.wrongIds;
    const qs = S.bank.questions.filter(q => ids.includes(q.id));
    startQuiz(shuffle(qs), { ...S.lastSetup, timer:false }, "Làm lại câu sai"); };
}
function renderHistory(){
  if (!S.user) return;
  const hist = store.get("olt_hist_" + S.user.id, []).filter(h => !S.bank || h.course === S.bank.course);
  $("#historyBox").innerHTML = hist.length ? hist.slice(0,30).map(h => { const [g,c] = grade(h.score); const d = new Date(h.at);
    return `<div class="h-item"><div><b>${esc(h.label)}</b><div class="muted">${d.toLocaleDateString("vi-VN")} ${d.toLocaleTimeString("vi-VN",{hour:"2-digit",minute:"2-digit"})} · ${h.right}/${h.n} câu</div></div>
      <div style="text-align:right"><div class="h-score" style="color:${c}">${h.score}</div><div class="muted" style="font-size:.75rem">${g}</div></div></div>`; }).join("")
    : `<p class="muted">Chưa có bài làm nào. Hãy chọn chương, mức độ và bắt đầu!</p>`;
}
function sendResult(res){
  if (!CFG.resultEndpoint) return;
  const body = JSON.stringify({ ...res, byLv: LEVELS.map(l => res.byLv[l] ? `${LV[l]} ${res.byLv[l].ok}/${res.byLv[l].n}` : "").filter(Boolean).join("; ") });
  fetch(CFG.resultEndpoint, { method:"POST", mode:"no-cors", headers:{"Content-Type":"text/plain;charset=utf-8"}, body }).catch(()=>{});
}

/* ---------- khởi động ---------- */
document.addEventListener("DOMContentLoaded", () => {
  document.title = CFG.siteTitle; $("#siteTitle").textContent = CFG.siteTitle; $("#siteSub").textContent = CFG.subtitle;
  $("#numCount").value = CFG.defaultCount;
  initLogin(); initSetup(); initQuiz(); initResult();
  const saved = sessionStorage.getItem("olt_user");
  if (saved) enter(JSON.parse(saved)).catch(e => { $("#loginErr").textContent = e.message; show("login"); });
  else show("login");
});
})();
