/* 서대문형무소에서 만난 사람들 — 앱 로직 */
{
const C = window.APP_CONFIG;
const S = window.SCENARIOS;
const CORE = S.filter((s) => !s.bonus);
const BONUS = S.filter((s) => s.bonus);
const KEY = "sdm_state_v1";
const QKEY = "sdm_queue_v1";
const DEMO = !C.GAS_URL;
const ADMIN_PW = "3927";            // 관리자 모드 비밀번호
const isAdmin = () => !!(state && state.admin);
const offline = () => DEMO || isAdmin();   // 관리자 모드에서는 서버로 보내지 않음
const $ = (s, r = document) => r.querySelector(s);
const view = $("#view");

/* ---------- 저장 ---------- */
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
let state = read(KEY, { student: null, stations: {} });
let queue = read(QKEY, []).filter((q) => q.type === "album");   // 장소별 전송은 없앴어요. 마지막 앨범 제출만 보냄
const saveState = () => write(KEY, state);
const saveQueue = () => {
  if (!write(QKEY, queue)) toast("휴대폰 저장 공간이 부족해요. 전송이 끝날 때까지 이 화면을 닫지 마세요.");
};
const runtime = {};   // 장소별 진행 중 상태 (다른 장소에 다녀와도 유지)

/* ---------- 도우미 ---------- */
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const nameOf = () => state.student ? state.student.name : "";
const COMPOUND = ["남궁", "제갈", "선우", "황보", "독고", "사공", "서문", "동방", "황목", "망절"];
function callName(full) {
  const n = String(full || "").trim();
  if (n.length < 2 || !/^[가-힣]+$/.test(n)) return n;   // 한글 이름이 아니면 그대로
  const given = n.length >= 4 && COMPOUND.includes(n.slice(0, 2)) ? n.slice(2) : n.slice(1);
  const code = given.charCodeAt(given.length - 1) - 0xac00;
  if (code < 0 || code > 11171) return given;       // 한글이 아니면 이름만
  return given + (code % 28 ? "아" : "야");          // 받침 있으면 '아', 없으면 '야'
}
const fill = (t, s) => esc(t).replaceAll("{name}", esc(s && s.friendly ? callName(nameOf()) : nameOf()));
const byId = (id) => S.find((s) => s.id === id);
const doneCount = () => CORE.filter((s) => state.stations[s.id]?.done).length;
const bonusDone = () => BONUS.some((s) => state.stations[s.id]?.done);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const nowText = () => { const d = new Date(); const p = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`; };
const sealText = (s) => { const t = s.seal || s.place; return t.length > 3 ? t.slice(0, 2) + "<br>" + t.slice(2) : t; };

let toastTimer;
function toast(msg) {
  const t = $("#toast"); t.textContent = msg; t.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), 2600);
}
function ask(title, text, yes) {
  const m = $("#modal"); $("#modalTitle").textContent = title; $("#modalText").textContent = text;
  m.hidden = false;
  const close = () => { m.hidden = true; $("#modalYes").onclick = $("#modalNo").onclick = null; };
  $("#modalNo").onclick = close;
  $("#modalYes").onclick = () => { close(); yes(); };
}

const SIL = `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="36" r="19" fill="currentColor"/><path d="M14 100c0-22 16-38 36-38s36 16 36 38z" fill="currentColor"/></svg>`;
const CAM = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9 4 7.2 6H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-3.2L15 4zm3 4.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9m0 2a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5"/></svg>`;
function slot(src, label) {
  return src
    ? `<div class="ph"><img src="${esc(src)}" alt="${esc(label)}"></div>`
    : `<div class="ph">${SIL}<span class="ph-lab">${esc(label)}</span></div>`;
}

/* ---------- 라우팅 ---------- */
function go(hash) { if (location.hash === "#" + hash || (!hash && !location.hash)) render(); else location.hash = hash; }
window.addEventListener("hashchange", render);

function render() {
  const h = location.hash.slice(1);
  const top = $("#top");
  $("#credit").textContent = C.CREDIT ? `만든 사람 · ${C.CREDIT}` : "";
  if (!state.student) { top.hidden = true; $("#resetBtn").hidden = true; renderLogin(); return; }
  top.hidden = false; $("#resetBtn").hidden = false;
  $("#meName").textContent = isAdmin() ? "관리자 모드" : `${state.student.cls}반 ${state.student.num}번 ${state.student.name}`;
  $("#adminBar").hidden = !isAdmin();
  $("#meDone").textContent = doneCount();
  $("#meTotal").textContent = CORE.length;
  renderMap(h);
  if (h === "result") renderResult();
  else if (byId(h)) renderStation(byId(h));
  else renderHome();
  window.scrollTo(0, 0);
}

function renderMap(active) {
  const bar = $("#mapBar");
  bar.innerHTML = S.map((s) => {
    const cls = ["chip", s.bonus ? "bonus" : "", s.id === active ? "on" : "", state.stations[s.id]?.done ? "done" : ""].join(" ");
    return `<button type="button" class="${cls}" data-go="${s.id}" ${s.id === active ? 'aria-current="page"' : ""}>${esc(s.place)}</button>`;
  }).join("");
  const on = bar.querySelector(".on");
  if (on) on.scrollIntoView({ inline: "center", block: "nearest" });
}

/* ---------- 시작 화면 ---------- */
function renderLogin() {
  const opts = Array.from({ length: C.CLASS_COUNT }, (_, i) => `<option value="${i + 1}">${i + 1}반</option>`).join("");
  view.innerHTML = `
    <section class="hero">
      <h1>서대문형무소에서<br>만난 사람들</h1>
      <p>이곳을 거쳐 간 독립운동가들이 여러분에게 말을 걸어요. 장소를 골라 그들을 만나고, 퀴즈를 풀고, 인증샷과 한마디를 남겨 주세요.</p>
    </section>
    <div class="goal">
      <div style="grid-column:1/-1"><b>${CORE.length}곳 모두 완료하면</b><span class="small muted">미션 성공</span></div>
    </div>
    ${BONUS.length ? `<p class="small muted" style="text-align:center;margin:8px 0 0">보너스 장소도 있어요. 성공·퍼펙트 개수와는 별개로 특별 도장을 받을 수 있어요.</p>` : ""}
    <form class="card form" id="loginForm" style="margin-top:14px" novalidate>
      <div class="row2">
        <label>반<select id="fCls" required><option value="">선택</option>${opts}</select></label>
        <label>번호<input id="fNum" type="number" inputmode="numeric" min="1" max="40" required placeholder="예: 12"></label>
      </div>
      <label>이름<input id="fName" type="text" maxlength="10" autocomplete="off" required placeholder="이름을 입력하세요"></label>
      <label>참여코드<input id="fCode" type="password" inputmode="numeric" maxlength="10" autocomplete="off" required placeholder="선생님이 알려 준 코드"></label>
      <button class="btn" type="submit">시작하기</button>
    </form>
    <ul class="rules card" style="margin-top:14px">
      <li>순서는 자유예요. 위쪽 장소 버튼을 눌러 원하는 곳부터 시작하세요.</li>
      <li class="must"><b>8곳을 모두 마치면 마지막 '나의 기록 앨범' 화면에서 꼭 「선생님께 앨범 제출하기」 버튼을 눌러 제출하세요.</b> 제출해야 활동이 끝나요.</li>
      <li>이곳은 많은 분이 고통받고 목숨을 잃은 곳이에요. 큰 소리, 뛰기, 장난스러운 사진은 삼가요.</li>
      <li>인증샷은 장소만 찍어도 되고, 내 얼굴이 나와도 괜찮아요. 다만 장난스러운 사진이 아니라 엄숙한 마음으로 찍어요.</li>
      <li>다른 관람객의 얼굴이 크게 나오지 않게 찍어 주세요.</li>
    </ul>
    <p style="text-align:center;margin:18px 0 0"><button type="button" class="link" id="adminBtn">관리자 모드</button></p>`;
  $("#adminBtn").onclick = () => {
    const m = $("#adminModal"); m.hidden = false; $("#adminPw").value = ""; $("#adminPw").focus();
  };
  $("#loginForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const cls = $("#fCls").value, num = parseInt($("#fNum").value, 10), name = $("#fName").value.trim();
    if (!cls || !num || num < 1 || num > 40 || !name) { toast("반, 번호, 이름을 모두 정확히 입력해 주세요."); return; }
    if ($("#fCode").value.trim() !== String(C.JOIN_CODE || "2026")) { toast("참여코드가 맞지 않아요. 선생님께 확인해 주세요."); $("#fCode").value = ""; $("#fCode").focus(); return; }
    ask("이대로 시작할까요?", `${C.GRADE}학년 ${cls}반 ${num}번 ${name}`, () => {
      state.student = { cls: Number(cls), num, name };
      saveState(); go("");
    });
  });
}

/* ---------- 홈 ---------- */
function renderHome() {
  const n = doneCount();
  const pend = queue.length;
  const msg = n >= C.SUCCESS_COUNT ? "미션 성공! 모든 분을 만났어요." : `${C.SUCCESS_COUNT - n}곳 더 완료하면 미션 성공이에요.`;
  view.innerHTML = `
    ${DEMO ? `<div class="demo">테스트 모드예요. 서버 주소가 없어서 기록과 사진이 이 휴대폰에만 남아요.</div>` : ""}
    <div class="home-head">
      <div><p class="small muted" style="margin:0">${esc(nameOf())} 학생의 기록</p><h1>${msg}</h1></div>
    </div>
    <div class="meter" role="progressbar" aria-valuemin="0" aria-valuemax="${CORE.length}" aria-valuenow="${n}"><i style="width:${(n / CORE.length) * 100}%"></i></div>
    <div class="meter-legend"><span>${n}/${CORE.length}곳</span><span>${C.SUCCESS_COUNT}곳 모두 완료하면 미션 성공</span></div>
    ${pend ? `<div class="pending"><span>아직 선생님께 제출되지 않은 앨범이 있어요.${lastSendError ? `<br><small class="muted">원인: ${esc(lastSendError)}</small>` : ""}</span><button class="btn" type="button" id="retryBtn">다시 보내기</button></div>` : ""}
    <div class="grid">
      ${S.map((s, i) => {
        const d = state.stations[s.id]?.done;
        return `<button type="button" class="tile ${d ? "done" : ""} ${s.bonus ? "bonus" : ""}" data-go="${s.id}">
          <span class="tile-img">${s.building ? `<img src="${esc(s.building)}" alt="${esc(s.place)} 건물 사진" loading="lazy">` : `<span class="tile-ph">건물 사진</span>`}</span>
          <span class="num">${s.bonus ? "보너스 · " + esc(s.placeSub.split(" · ")[0]) : i + 1}</span>
          <span class="pl">${s.bonus ? "해방 이후의 서대문" : esc(s.place.split("(")[0])}${!s.bonus && s.place.includes("(") ? `<small>(${esc(s.place.split("(")[1])}</small>` : ""}</span>
          <span class="pe">${d ? esc(s.person) : "누구를 만나게 될까요?"}</span>
          ${d ? `<span class="seal">${sealText(s)}</span>` : ""}
        </button>`;
      }).join("")}
    </div>
    <button class="btn ghost" type="button" data-go="result" style="margin-top:14px">나의 기록증 보기</button>`;
  const r = $("#retryBtn"); if (r) r.onclick = () => flush(true);
}

/* ---------- 장소 ---------- */
const STEP_NAMES = ["만남", "퀴즈", "인증샷", "한마디"];
const STEP_INDEX = { intro: 0, talk: 0, quiz: 1, mission: 2, letter: 3, done: 4 };

function rtOf(s) {
  if (!runtime[s.id]) runtime[s.id] = { step: state.stations[s.id]?.done ? "done" : "intro", dlg: 0, log: [], qi: 0, qWrong: [], qSolved: false, firstRight: 0, photo: null, msg: "", fresh: false };
  return runtime[s.id];
}
function stepBar(step) {
  const k = STEP_INDEX[step];
  return `<div class="steps">${STEP_NAMES.map((_, i) => `<span class="${i < k || (i === k && step !== "intro") ? "on" : ""}"></span>`).join("")}</div>
  <div class="steps-lab">${STEP_NAMES.map((n, i) => `<span class="${i === k ? "on" : ""}">${n}</span>`).join("")}</div>`;
}
function head(s) {
  return `<div class="place-h"><h1>${esc(s.place)}</h1><span class="small muted">${esc(s.placeSub)}</span></div>`;
}

function renderStation(s) {
  const rt = rtOf(s);
  const fn = { intro: vIntro, talk: vTalk, quiz: vQuiz, mission: vMission, letter: vLetter, done: vDone }[rt.step];
  fn(s, rt);
}
function setStep(s, rt, step) { rt.step = step; renderStation(s); window.scrollTo(0, 0); }

function vIntro(s, rt) {
  view.innerHTML = `${stepBar("intro")}${head(s)}
    <div class="person">
      ${slot(s.portrait, "일러스트")}
      <div>
        <span class="badge ${s.real ? "real" : "fic"}">${s.real ? "실존 인물" : "기록을 바탕으로 만든 가상 인물"}</span>
        <h2 style="margin-top:6px">${esc(s.person)}</h2>
        <p class="muted">${esc(s.personSub)}</p>
        <p class="muted small">${esc(s.years)}</p>
      </div>
    </div>
    <p class="intro-text">${esc(s.intro)}</p>
    <button class="btn" type="button" id="meetBtn">${esc(s.person)} 만나기</button>`;
  $("#meetBtn").onclick = () => setStep(s, rt, "talk");
  rt.newFrom = rt.log.length;
}

function vTalk(s, rt) {
  const d = s.dialogue;
  if (!rt.log.length) { rt.newFrom = 0; pushSay(s, rt); }
  const next = d[rt.dlg];
  let ctl;
  if (!next) ctl = `<button class="btn" type="button" id="toQuiz">퀴즈 풀러 가기</button>`;
  else if (next.say) ctl = `<button class="btn" type="button" id="nextBtn">다음</button>`;
  else ctl = next.choices.map((c, i) => `<button class="choice" type="button" data-c="${i}">${fill(c.q, s)}</button>`).join("");
  view.innerHTML = `${stepBar("talk")}${head(s)}
    <div class="stage">
      ${slot(s.portrait, "일러스트")}
      <div class="chat" id="chat">${rt.log.map((m, i) => { const nw = i >= (rt.newFrom ?? 0) ? " new" : ""; return m.me
        ? `<div class="msg me${nw}">${fill(m.t, s)}</div>`
        : `<div class="msg${nw}${/^'.*'$/.test(m.t) ? " poem" : ""}"><span class="who">${esc(s.person)}</span>${fill(m.t, s)}${(m.popup || (m.popupNext && m.popShown)) ? `<button type="button" class="zoom msg-pic" data-zoom="${esc(m.popup || m.popupNext)}" data-cap="${esc(m.popupCap || "")}" aria-label="사진 크게 보기"><img src="${esc(m.popup || m.popupNext)}" alt="${esc(m.popupCap || "사진")}"><span>눌러서 크게 보기</span></button>` : ""}${m.audio ? `<button type="button" class="song-btn" data-song="${rt.log.indexOf(m)}"><span class="song-ico" aria-hidden="true">▶</span><span><b>${esc(m.audioLabel || "노래 듣기")}</b><small>눌러서 영상과 가사 보기</small></span></button>` : ""}</div>`; }).join("")}</div>
    </div>
    <div class="chat-ctl">${ctl}</div>
    <p class="recon">${s.real ? "대화는 역사 기록을 바탕으로 재구성했어요." : "기록을 바탕으로 만든 가상 인물과의 대화예요."}</p>`;
  const last = view.querySelector(".msg:last-child");
  if (last && rt.log.length > 1) last.scrollIntoView({ block: "center" });
  // 사진이 붙은 대사가 처음 나오면 사진을 크게 띄움
  const lastMsg = rt.log[rt.log.length - 1];
  if (lastMsg && lastMsg.popup && !lastMsg.popShown) { lastMsg.popShown = true; setTimeout(() => { if ($("#chat")) openLightbox(lastMsg.popup, lastMsg.popupCap); }, 400); }
  view.querySelectorAll("[data-song]").forEach((b) => b.onclick = () => openSong(rt.log[+b.dataset.song]));
  if (lastMsg && lastMsg.audio && !lastMsg.songShown) { lastMsg.songShown = true; setTimeout(() => { if ($("#chat")) openSong(lastMsg); }, 400); }
  // 학생이 대사를 읽도록, 새 대사가 나온 뒤 1초 동안은 다음으로 넘어갈 수 없게
  const ctlBtns = view.querySelectorAll(".chat-ctl button");
  ctlBtns.forEach((b) => { b.disabled = true; b.classList.add("wait"); });
  clearTimeout(rt.waitTimer);
  rt.waitTimer = setTimeout(() => ctlBtns.forEach((b) => { b.disabled = false; b.classList.remove("wait"); }), isAdmin() ? 0 : (C.READ_DELAY ?? 1000));
  // '다음'을 눌렀을 때 사진을 띄우는 대사 (popupNext)
  const popAfter = () => { const lm = rt.log[rt.log.length - 1]; if (lm && lm.popupNext && !lm.popShown) { lm.popShown = true; setTimeout(() => openLightbox(lm.popupNext, lm.popupCap), 300); } };
  const nb = $("#nextBtn"); if (nb) nb.onclick = () => { popAfter(); rt.newFrom = rt.log.length; pushSay(s, rt); vTalk(s, rt); };
  view.querySelectorAll("[data-c]").forEach((b) => b.onclick = () => {
    popAfter();
    const c = next.choices[+b.dataset.c];
    rt.newFrom = rt.log.length; rt.log.push({ me: true, t: c.q }, { t: c.a }); rt.dlg++;
    vTalk(s, rt);
  });
  const tq = $("#toQuiz"); if (tq) tq.onclick = () => setStep(s, rt, "quiz");
}
function pushSay(s, rt) {
  const it = s.dialogue[rt.dlg];
  if (it && it.say) { rt.log.push({ t: it.say, audio: it.video ? true : undefined, video: it.video, audioLabel: it.audioLabel, lyrics: it.lyrics, popup: it.popup, popupNext: it.popupNext, popupCap: it.popupCap }); rt.dlg++; }
}

function vQuiz(s, rt) {
  const q = s.quiz[rt.qi];
  const last = rt.qi === s.quiz.length - 1;
  view.innerHTML = `${stepBar("quiz")}${head(s)}
    <div class="card">
      <div class="q-num">${s.quiz.length > 1 ? `퀴즈 ${rt.qi + 1} / ${s.quiz.length}` : "퀴즈"}</div>
      <div class="q-text">${esc(q.q)}</div>
      <div class="opts">${q.options.map((o, i) => {
        const cls = rt.qSolved && i === q.answer ? "right" : rt.qWrong.includes(i) ? "wrong" : "";
        return `<button type="button" class="opt ${cls}" data-o="${i}" ${rt.qSolved || rt.qWrong.includes(i) ? "disabled" : ""}><i>${i + 1}</i><span>${esc(o)}</span></button>`;
      }).join("")}</div>
      ${rt.qSolved ? `<div class="explain">${esc(q.explain)}</div>` : ""}
    </div>
    ${rt.qSolved || isAdmin() ? `<button class="btn" type="button" id="qNext" style="margin-top:14px">${isAdmin() && !rt.qSolved ? "[관리자] 건너뛰기" : last ? "인증샷 미션으로" : "다음 문제"}</button>` : ""}`;
  view.querySelectorAll("[data-o]").forEach((b) => b.onclick = () => {
    const i = +b.dataset.o;
    if (i === q.answer) { if (!rt.qWrong.length) rt.firstRight++; rt.qSolved = true; }
    else { rt.qWrong.push(i); toast("다시 골라 보세요."); }
    vQuiz(s, rt);
  });
  const n = $("#qNext");
  if (n) n.onclick = () => {
    rt.qWrong = []; rt.qSolved = false;
    if (last) setStep(s, rt, "mission"); else { rt.qi++; vQuiz(s, rt); }
  };
}

function vMission(s, rt) {
  const m = s.mission, f = m.find;
  const needQuiz = f && f.q;
  const textAns = f && f.answerText;
  const shots = m.shots && m.shots.length ? m.shots : [{}];
  if (!rt.photos) rt.photos = [];
  const allShot = shots.every((_, n) => rt.photos[n]);
  const unlocked = !needQuiz || rt.findSolved || isAdmin();
  const findCard = f ? `
    <div class="card find">
      ${f.photo ? `<button type="button" class="zoom" data-zoom="${esc(f.photo)}" aria-label="사진 크게 보기"><img class="find-img" src="${esc(f.photo)}" alt="찾아야 할 전시물"></button>` : ""}
      <p class="find-hint"><b>힌트</b> · ${esc(f.hint)}</p>
      ${needQuiz ? `
        <div class="q-text" style="font-size:17px;margin:12px 0 10px">${esc(f.q)}</div>
        ${textAns ? `
        <div class="ans-row">
          <input type="text" id="ansIn" placeholder="정답을 직접 써 보세요" autocomplete="off" ${rt.findSolved ? `value="${esc(f.answerText)}" disabled` : ""}>
          <button type="button" class="btn" id="ansBtn" ${rt.findSolved ? "disabled" : ""}>확인</button>
        </div>
        ${rt.findSolved ? `<p class="ans-ok">정답이에요!</p>` : ""}` : `
        <div class="opts">${f.options.map((o, i) => {
          const cls = rt.findSolved && i === f.answer ? "right" : (rt.findWrong || []).includes(i) ? "wrong" : "";
          return `<button type="button" class="opt ${cls}" data-f="${i}" ${rt.findSolved || (rt.findWrong || []).includes(i) ? "disabled" : ""}><i>${i + 1}</i><span>${esc(o)}</span></button>`;
        }).join("")}</div>`}
        ${rt.findSolved ? `<div class="explain">${esc(f.explain)}</div>` : ""}` : ""}
    </div>` : "";
  view.innerHTML = `${stepBar("mission")}${head(s)}
    <div class="card mission">
      <span class="small muted">현장 미션</span>
      <h2>${esc(m.title)}</h2>
      <p style="margin:0">${esc(m.text)}</p>
      ${m.example ? `<div class="example"><button type="button" class="zoom ex-thumb" data-zoom="${esc(m.example)}" aria-label="예시 사진 크게 보기"><img src="${esc(m.example)}" alt="이렇게 찍어 보세요 예시 사진"></button><span class="small muted">이렇게 찍어 보세요<br>사진을 누르면 크게 볼 수 있어요</span></div>` : ""}
    </div>
    ${findCard}
    <div class="card mission" style="margin-top:12px">
      ${unlocked ? `
      <span class="small muted">인증샷 찍기</span>
      ${m.shootThis ? `<div class="shoot-this"><b>이걸 찍으세요</b><span>${esc(m.shootThis)}</span></div>` : ""}
      ${m.tip ? `<p class="small muted" style="margin:6px 0 0"><b>도움말</b> · ${esc(m.tip)}</p>` : ""}
      <div class="photo-rule${s.solemn ? " strong" : ""}">
        <b>인증샷 안내</b>
        <ul>
          <li>장소만 찍어도 충분해요. ${s.solemn ? "이곳에서는 얼굴 없이 장소만 찍어 주세요." : "내 얼굴은 나와도 되고, 안 나와도 괜찮아요."}</li>
          <li>이곳은 실제로 많은 분들이 고통받은 곳이에요. 웃긴 표정, 브이(V) 포즈, 장난스러운 사진 대신 엄숙한 마음으로 찍어 주세요.</li>
          <li>다른 관람객의 얼굴이 크게 나오지 않게 해 주세요.</li>
        </ul>
      </div>
      ${shots.map((sh, n) => `
      <div class="shot">
        ${sh.label ? `<div class="shot-head">${shots.length > 1 ? `<b class="shot-no">${n + 1}</b>` : ""}<span>${esc(sh.label)}</span></div>` : ""}
        ${sh.example ? `<div class="example"><button type="button" class="zoom ex-thumb" data-zoom="${esc(sh.example)}" aria-label="예시 사진 크게 보기"><img src="${esc(sh.example)}" alt="${esc(sh.label || "예시")} 예시 사진"></button><span class="small muted">이곳을 찾아 찍어 주세요<br>사진을 누르면 크게 볼 수 있어요</span></div>` : ""}
        <label class="pick">
          <input type="file" accept="image/*" data-shot="${n}">
          ${rt.photos[n]
            ? `<div class="ph"><img src="${rt.photos[n].data}" alt="내가 찍은 인증샷"></div>`
            : `<div class="ph">${CAM}<span class="ph-lab">눌러서 사진 찍기 · 고르기</span></div>`}
        </label>
        ${rt.photos[n] ? `<p class="small muted" style="text-align:center;margin:8px 0 0">사진을 다시 누르면 바꿀 수 있어요.</p>` : ""}
      </div>`).join("")}`
      : `<p class="locked">위 퀴즈를 맞히면 인증샷을 올릴 수 있어요.</p>`}
    </div>
    <button class="btn" type="button" id="mNext" style="margin-top:14px" ${(allShot && unlocked) || isAdmin() ? "" : "disabled"}>${isAdmin() && !allShot ? "[관리자] 사진 없이 다음으로" : "한마디 쓰러 가기"}</button>`;
  view.querySelectorAll("[data-f]").forEach((b) => b.onclick = () => {
    const i = +b.dataset.f;
    if (i === f.answer) rt.findSolved = true;
    else { rt.findWrong = [...(rt.findWrong || []), i]; toast("다시 골라 보세요."); }
    const y = window.scrollY; vMission(s, rt); window.scrollTo(0, y);
  });
  const ab = $("#ansBtn");
  if (ab) {
    const check = () => {
      const v = $("#ansIn").value.replace(/\s/g, "");
      if (!v) { toast("정답을 써 주세요."); return; }
      if (v === String(f.answerText).replace(/\s/g, "")) { rt.findSolved = true; const y = window.scrollY; vMission(s, rt); window.scrollTo(0, y); }
      else toast("다시 생각해 보세요.");
    };
    ab.onclick = check;
    $("#ansIn").onkeydown = (e) => { if (e.key === "Enter") check(); };
  }
  view.querySelectorAll("[data-shot]").forEach((pin) => pin.onchange = async (e) => {
    const file = e.target.files && e.target.files[0]; if (!file) return;
    try { toast("사진을 준비하고 있어요…"); rt.photos[+pin.dataset.shot] = await compress(file); $("#toast").classList.remove("show"); const y = window.scrollY; vMission(s, rt); window.scrollTo(0, y); }
    catch (err) { toast("이 사진은 열 수 없어요. 카메라로 다시 찍어 주세요."); }
  });
  $("#mNext").onclick = async () => {
    try { if (isAdmin()) for (let n = 0; n < shots.length; n++) if (!rt.photos[n]) rt.photos[n] = await samplePhoto(s, n); }
    catch (e) { toast("샘플 사진을 만들지 못했어요."); return; }
    setStep(s, rt, "letter");
  };
}

function vLetter(s, rt) {
  view.innerHTML = `${stepBar("letter")}${head(s)}
    <div class="card">
      <div class="letter-to">${esc(s.messageTo)}</div>
      <textarea id="msgIn" maxlength="${C.MESSAGE_MAX}" placeholder="오늘 ${esc(s.person)}을(를) 만나고 하고 싶은 말을 써 보세요.">${esc(rt.msg)}</textarea>
      <div class="count"><span id="cnt">0</span> / ${C.MESSAGE_MAX}자 (최소 ${C.MESSAGE_MIN}자)</div>
    </div>
    <button class="btn" type="button" id="sendBtn" style="margin-top:14px">제출하고 도장 받기</button>`;
  const ta = $("#msgIn"), cnt = $("#cnt"), btn = $("#sendBtn");
  const upd = () => { rt.msg = ta.value; const n = ta.value.trim().length; cnt.textContent = n; btn.disabled = n < C.MESSAGE_MIN && !isAdmin(); };
  ta.oninput = upd; upd();
  btn.onclick = () => submit(s, rt);
}

function submit(s, rt) {
  const st = state.student;
  if (isAdmin() && rt.msg.trim().length < C.MESSAGE_MIN) rt.msg = `[관리자 테스트] ${s.messageTo} 남기는 한마디 예시입니다.`;
  const item = {
    id: uid(), grade: C.GRADE, cls: st.cls, num: st.num, name: st.name,
    stationId: s.id, place: s.place, person: s.person,
    score: rt.firstRight, total: s.quiz.length,
    message: rt.msg.trim(), image: rt.photos[0].data.split(",")[1], images: rt.photos.map((p) => p.data.split(",")[1]), mime: "image/jpeg",
    clientTime: nowText()
  };
  const before = doneCount();
  const wasBonus = !!s.bonus;
  state.stations[s.id] = { done: true, score: item.score, total: item.total, msg: item.message, thumb: rt.photos[0].thumb, thumbs: rt.photos.map((p) => p.thumb), at: item.clientTime };
  saveState();   // 이 휴대폰에만 저장. 서버 전송은 마지막 앨범 제출 때 한 번만
  rt.fresh = true; rt.milestone = wasBonus ? "보너스 도장을 받았어요!" : milestoneText(before, doneCount());
  setStep(s, rt, "done");
  $("#meDone").textContent = doneCount();
}
function milestoneText(a, b) {
  if (a < C.SUCCESS_COUNT && b >= C.SUCCESS_COUNT) return "미션 성공! 여덟 분을 모두 만났어요.";
  return "";
}

function vDone(s, rt) {
  const rec = state.stations[s.id] || {};
  view.innerHTML = `${head(s)}
    <div class="card finish">
      <span class="seal big ${rt.fresh ? "stamp" : ""}${s.bonus ? " gold" : ""}">${sealText(s)}</span>
      <blockquote><b>${esc(s.person)}</b>${fill(s.farewell, s)}</blockquote>
      ${rt.milestone ? `<p class="level ${s.bonus ? "gold" : doneCount() >= C.SUCCESS_COUNT ? "perfect" : ""}" style="margin:0 0 14px">${esc(rt.milestone)}</p>` : ""}
      <p class="status ok" id="sendStatus">${isAdmin() ? "관리자 모드: 서버로 보내지 않았어요." : doneCount() >= C.SUCCESS_COUNT ? "8곳을 모두 마쳤어요! '나의 기록증 보기'에서 앨범을 제출해 주세요." : "이 휴대폰에 저장했어요. 8곳을 모두 마치면 마지막에 한 번에 제출해요."}</p>
      ${(rec.thumbs || (rec.thumb ? [rec.thumb] : [])).map((t) => `<img class="done-photo" src="${t}" alt="내 인증샷">`).join("")}
      <div class="my-letter">${esc(rec.msg || "")}</div>
      <p class="small muted">퀴즈 ${(rec.score ?? 0) >= (rec.total ?? 1) ? "한 번에 정답!" : "다시 도전해서 정답!"}</p>
      <div class="btns">
        <button class="btn" type="button" data-go="">다른 장소 고르기</button>
        ${doneCount() >= C.SUCCESS_COUNT ? `<button class="btn ghost" type="button" data-go="result">나의 기록증 보기</button>` : ""}
      </div>
    </div>`;
  rt.fresh = false; rt.milestone = "";
}

/* ---------- 결과 ---------- */
function renderResult() {
  const n = doneCount();
  const lv = n >= C.SUCCESS_COUNT ? ["perfect", "미션 성공"] : ["none", `${C.SUCCESS_COUNT - n}곳 남았어요`];
  const st = state.student;
  view.innerHTML = `
    <div class="cert">
      <span class="small muted">서대문형무소 현장체험학습 기록증</span>
      <h1>서대문형무소에서<br>만난 사람들</h1>
      <span class="level ${lv[0]}">${lv[1]}</span>
      <p class="who">${C.GRADE}학년 ${st.cls}반 ${st.num}번 ${esc(st.name)}</p>
      <div class="cert-seals">${CORE.map((s) => `<span class="seal ${state.stations[s.id]?.done ? "" : "off"}" title="${esc(s.place)}">${sealText(s)}</span>`).join("")}</div>
      <p style="margin:0">${n}곳에서 ${n}분의 이야기를 들었습니다.</p>
      ${bonusDone() ? `<div class="bonus-seal"><span class="seal">보너스</span><span>해방 이후, 민주화운동의 이야기까지 들었습니다.</span></div>` : ""}
      <p class="small muted">${esc(nowText().slice(0, 10))}</p>
    </div>
    ${n >= C.SUCCESS_COUNT ? `
    <section class="album card">
      <h2>나의 기록 앨범</h2>
      <p class="small muted" style="margin:4px 0 12px">8곳에서 찍은 인증샷과 남긴 한마디를 한 장의 이미지로 모았어요. 내 휴대폰에 저장해서 자유롭게 쓰세요. 「선생님께 앨범 제출하기」를 누르면 사진은 보내지 않고 <b>다 완료했다는 기록</b>만 선생님께 가요.</p>
      <div id="albumWrap" class="album-wrap"><p class="locked">앨범 이미지를 만드는 중이에요…</p></div>
      <div class="btns" style="margin-top:12px">
        <a class="btn" id="albumSave" download="서대문형무소_기록앨범.jpg" href="#" hidden>이미지 저장하기</a>
        <button class="btn ghost" type="button" id="albumShare" hidden>공유·사진 앱에 저장</button>
        <button class="btn" type="button" id="albumSend" hidden>선생님께 앨범 제출하기</button>
      </div>
      <p class="small muted" id="albumHint" style="text-align:center;margin:8px 0 0" hidden>저장이 안 되면 위 이미지를 길게 눌러 '이미지 저장'을 선택하세요.</p>
      <p class="status" id="albumStatus" style="text-align:center"></p>
    </section>` : `<p class="small muted" style="text-align:center">8곳을 모두 완료하면 '나의 기록 앨범'을 이미지로 저장하고 제출할 수 있어요.</p>`}
    <button class="btn" type="button" data-go="" style="margin-top:14px">장소 목록으로</button>`;
  if (n >= C.SUCCESS_COUNT) buildAlbum();
}

/* ---------- 기록 앨범 이미지 ---------- */
const loadImg = (src) => new Promise((res) => { if (!src) return res(null); const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
function wrapText(ctx, text, maxW) {
  const lines = []; let line = "";
  for (const ch of String(text).replace(/\s+/g, " ")) {
    const t = line + ch;
    if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = ch.trim() ? ch : ""; } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}
function cover(ctx, img, x, y, w, h) {
  const k = Math.max(w / img.width, h / img.height), sw = w / k, sh = h / k;
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
}
async function buildAlbum() {
  try { await document.fonts.ready; } catch (e) {}
  const st = state.student, W = 1080, P = 48, G = 24, CW = (W - P * 2 - G) / 2, PH = 300, TH = 250, CH = PH + TH;
  const rows = Math.ceil(CORE.length / 2), H = 300 + rows * (CH + G) + 90;
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const ctx = cv.getContext("2d");
  const serif = '"Nanum Myeongjo", serif', sans = '"Noto Sans KR", sans-serif';
  ctx.fillStyle = "#16120f"; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#5a2017"; ctx.fillRect(0, 0, W, 10);
  ctx.textAlign = "center"; ctx.fillStyle = "#c98a78"; ctx.font = `500 26px ${sans}`;
  ctx.fillText("서대문형무소 현장체험학습 기록 앨범", W / 2, 82);
  ctx.fillStyle = "#f1e9e0"; ctx.font = `800 58px ${serif}`;
  ctx.fillText("서대문형무소에서 만난 사람들", W / 2, 160);
  ctx.fillStyle = "#ddd4ca"; ctx.font = `700 32px ${sans}`;
  ctx.fillText(`${C.GRADE}학년 ${st.cls}반 ${st.num}번 ${st.name}`, W / 2, 225);
  ctx.fillStyle = "#8f857d"; ctx.font = `400 22px ${sans}`;
  ctx.fillText(nowText().slice(0, 10), W / 2, 262);
  for (let i = 0; i < CORE.length; i++) {
    const s = CORE[i], rec = state.stations[s.id] || {};
    const x = P + (i % 2) * (CW + G), y = 300 + Math.floor(i / 2) * (CH + G);
    ctx.fillStyle = "#221d18"; ctx.fillRect(x, y, CW, CH);
    const thumbs = rec.thumbs || (rec.thumb ? [rec.thumb] : []);
    const imgs = (await Promise.all(thumbs.map(loadImg))).filter(Boolean);
    if (imgs.length) {
      const w = CW / imgs.length;
      imgs.forEach((im, k) => cover(ctx, im, x + k * w, y, w - (k < imgs.length - 1 ? 4 : 0), PH));
    } else { ctx.fillStyle = "#2b2420"; ctx.fillRect(x, y, CW, PH); }
    ctx.textAlign = "left";
    ctx.fillStyle = "#e08a76"; ctx.font = `700 22px ${sans}`;
    ctx.fillText(`${i + 1}. ${s.place}`, x + 20, y + PH + 38);
    ctx.fillStyle = "#f1e9e0"; ctx.font = `800 28px ${serif}`;
    ctx.fillText(`${s.messageTo || s.person}`, x + 20, y + PH + 78);
    ctx.fillStyle = "#ddd4ca"; ctx.font = `400 21px ${sans}`;
    const lines = wrapText(ctx, rec.msg || "", CW - 40);
    const maxL = 5;
    lines.slice(0, maxL).forEach((ln, k) => ctx.fillText(k === maxL - 1 && lines.length > maxL ? ln.slice(0, -1) + "…" : ln, x + 20, y + PH + 118 + k * 30));
    ctx.save(); ctx.translate(x + CW - 52, y + 52); ctx.rotate(-0.2);
    ctx.strokeStyle = "#d2402f"; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#d2402f"; ctx.textAlign = "center"; ctx.font = `800 17px ${serif}`;
    const t = s.seal || s.place; ctx.fillText(t.length > 3 ? t.slice(0, 2) : t, 0, t.length > 3 ? -2 : 6);
    if (t.length > 3) ctx.fillText(t.slice(2), 0, 18);
    ctx.restore();
  }
  ctx.textAlign = "center"; ctx.fillStyle = "#8f857d"; ctx.font = `400 20px ${sans}`;
  ctx.fillText(C.CREDIT ? `만든 사람 · ${C.CREDIT}` : "", W / 2, H - 36);
  const url = cv.toDataURL("image/jpeg", 0.82);
  albumData = url;
  const wrap = $("#albumWrap"); if (!wrap) return;
  wrap.innerHTML = `<img src="${url}" alt="나의 기록 앨범 이미지">`;
  const fname = `서대문형무소_기록앨범_${st.cls}반_${st.num}번_${st.name}.jpg`;
  const sv = $("#albumSave"); sv.href = url; sv.download = fname; sv.hidden = false;
  $("#albumHint").hidden = false;
  const sh = $("#albumShare");
  try {
    const blob = await (await fetch(url)).blob();
    const file = new File([blob], fname, { type: "image/jpeg" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      sh.hidden = false;
      sh.onclick = () => navigator.share({ files: [file], title: "서대문형무소 기록 앨범" }).catch(() => {});
    }
  } catch (e) {}
  const sb = $("#albumSend"), stat = $("#albumStatus");
  sb.hidden = false;
  if (state.albumSent) { sb.textContent = "앨범 다시 제출하기"; stat.textContent = DEMO ? "테스트 모드: 제출 기록이 이 휴대폰에만 남아요." : state.albumDone ? "선생님께 제출 완료!" : "제출하는 중이에요… 인터넷이 약하면 자동으로 다시 보내요."; stat.className = "status " + (DEMO || state.albumDone ? "ok" : "wait"); }
  sb.onclick = () => submitAlbum();
}
let albumData = "";
function submitAlbum() {
  if (!albumData) return;
  const st = state.student;
  const records = CORE.map((s) => { const r = state.stations[s.id] || {}; return { place: s.place, person: s.person, done: !!r.done, score: r.score || 0, total: r.total || 0, message: r.msg || "" }; });
  const item = { type: "album", id: uid(), grade: C.GRADE, cls: st.cls, num: st.num, name: st.name, records, clientTime: nowText() };   // 사진은 보내지 않음: 완료 기록만
  queue = queue.filter((q) => q.type !== "album"); saveQueue();   // 다시 제출하면 이전 것은 대신함
  state.albumSent = true; state.albumDone = false; state.albumQid = item.id; saveState();
  const stat = $("#albumStatus");
  if (offline()) { stat.textContent = isAdmin() ? "관리자 모드: 실제로 제출하지는 않았어요." : "테스트 모드: 제출 기록이 이 휴대폰에만 남아요."; stat.className = "status ok"; return; }
  queue.push(item); saveQueue();
  stat.textContent = "제출하는 중이에요…"; stat.className = "status wait";
  flush(true);
}

/* ---------- 사진 압축 ---------- */
function compress(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const draw = (max, q) => {
        const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        const cv = document.createElement("canvas");
        cv.width = Math.round(img.naturalWidth * k); cv.height = Math.round(img.naturalHeight * k);
        cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
        return cv.toDataURL("image/jpeg", q);
      };
      const out = { data: draw(C.PHOTO_MAX, C.PHOTO_QUALITY), thumb: draw(560, 0.7) };
      URL.revokeObjectURL(url); res(out);
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("decode")); };
    img.src = url;
  });
}

/* ---------- 전송 (큐 + 재시도) ---------- */
let flushing = false, retryTimer = null, retryDelay = 8000;
var lastSendError = "";
async function flush(manual) {
  if (DEMO || flushing || !queue.length) return;
  flushing = true; clearTimeout(retryTimer);
  let failed = false;
  while (queue.length) {
    const item = queue[0];
    try {
      const r = await fetch(C.GAS_URL, { method: "POST", body: JSON.stringify(item) });
      const j = await r.json();
      if (!j.ok) throw new Error(j.error || "server");
      queue.shift(); saveQueue();
      if (item.type === "album") { state.albumDone = true; saveState(); const el2 = $("#albumStatus"); if (el2) { el2.textContent = "선생님께 제출 완료!"; el2.className = "status ok"; } continue; }
      const rec = state.stations[item.stationId];
      if (rec && rec.qid === item.id) { rec.sent = true; saveState(); }
      const el = $("#sendStatus");
      if (el && location.hash.slice(1) === item.stationId) { el.textContent = "선생님께 전송 완료!"; el.className = "status ok"; }
    } catch (e) { failed = true; lastSendError = String(e && e.message || e).slice(0, 120); break; }
  }
  flushing = false;
  if (failed) {
    if (manual) toast("아직 전송하지 못했어요. 잠시 뒤 자동으로 다시 보낼게요.");
    retryTimer = setTimeout(() => flush(false), retryDelay);
    retryDelay = Math.min(retryDelay * 1.6, 60000);
  } else {
    retryDelay = 8000;
    if (manual && location.hash === "") render();
  }
}
window.addEventListener("online", () => flush(false));

/* ---------- 노래 팝업 ---------- */
function openSong(m) {
  if (!m || !m.video) return;
  const vb = $("#songVideo"), yt = $("#songYt");
  $("#songTitle").textContent = m.audioLabel || "노래";
  $("#songLyrics").textContent = m.lyrics || "";
  // 유튜브 영상을 웹앱 안에서 바로 재생
  vb.hidden = false;
  vb.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(m.video)}?rel=0&playsinline=1" title="${esc(m.audioLabel || "영상")}" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
  yt.href = "https://www.youtube.com/watch?v=" + encodeURIComponent(m.video); yt.hidden = false;
  $("#songPop").hidden = false;
}
$("#songClose").onclick = () => {
  $("#songVideo").innerHTML = "";   // 창을 닫으면 영상도 멈춤
  $("#songPop").hidden = true;
};

/* ---------- 사진 크게 보기 ---------- */
/* ---------- 지도 ---------- */
const MAP_SPOT = {   // 지도 위 번호/글씨와 우리 미션 장소 연결
  hall: "① 전시관(보안과청사)", central: "② 중앙사", ward12: "② 중앙사 오른쪽, 태극기 건물", ward11: "③ 11옥사 (12옥사 뒤 비스듬한 건물)",
  ward9: "가운데 '9옥사'", execution: "⑦ 사형장 (왼쪽 위 구석)", yard: "⑧ 격벽장 (추모비는 ⑥ 추모공간)", women: "⑩ 여옥사 (정문 왼쪽)"
};
let mapZoom = 0;   // 0 = 처음 열 때 화면 높이에 맞춤
function setMapZoom(z) {
  const sc = $("#mapScroll"), cx = (sc.scrollLeft + sc.clientWidth / 2) / sc.scrollWidth, cy = (sc.scrollTop + sc.clientHeight / 2) / sc.scrollHeight;
  mapZoom = Math.max(1, Math.min(3, z));
  $("#mapImg").style.width = mapZoom * 100 + "%";
  sc.scrollLeft = cx * sc.scrollWidth - sc.clientWidth / 2; sc.scrollTop = cy * sc.scrollHeight - sc.clientHeight / 2;
  $("#mapOut").disabled = mapZoom <= 1; $("#mapIn").disabled = mapZoom >= 3;
}
function openMap() {
  $("#mapLegend").innerHTML = `<p class="small muted">지도는 손가락으로 밀어서 움직이고, ＋ − 로 크기를 바꿀 수 있어요. 지도의 번호는 박물관 추천 코스 번호예요. 우리 미션은 순서 없이 자유롭게 다니면 돼요.</p><ul>` +
    S.map((s) => { const d = state.stations[s.id]?.done;
      return `<li class="${d ? "done" : ""}"><b>${esc(s.place.split("(")[0])}</b><span>${esc(MAP_SPOT[s.id] || "")}</span><i>${d ? "완료" : ""}</i></li>`; }).join("") + `</ul>`;
  $("#mapPop").hidden = false;
  if (!mapZoom) {
    const sc = $("#mapScroll"), im = $("#mapImg"), fit = () => {
      const r = (im.naturalHeight / im.naturalWidth) || 0.58;
      setMapZoom(Math.round((sc.clientHeight / (sc.clientWidth * r)) * 2) / 2);
      sc.scrollLeft = (sc.scrollWidth - sc.clientWidth) / 2;
    };
    im.complete ? fit() : (im.onload = fit);
  } else setMapZoom(mapZoom);
}

function openLightbox(src, cap) {
  $("#lbImg").src = src;
  const c = $("#lbCap"); c.textContent = cap || ""; c.hidden = !cap;
  $("#lightbox").hidden = false;
}

/* ---------- 관리자 모드 ---------- */
// 사진 대신 쓸 샘플 이미지 (홈 화면 건물 사진 + 장소 이름)
async function samplePhoto(s, n) {
  const cv = document.createElement("canvas"), ctx = cv.getContext("2d");
  const mk = (w, h) => {
    cv.width = w; cv.height = h;
    ctx.fillStyle = "#3a211b"; ctx.fillRect(0, 0, w, h);
    if (img) cover(ctx, img, 0, 0, w, h);
    ctx.fillStyle = "#000a"; ctx.fillRect(0, h - h * 0.2, w, h * 0.2);
    ctx.fillStyle = "#fff"; ctx.font = `700 ${Math.round(h * 0.08)}px "Noto Sans KR", sans-serif`; ctx.textAlign = "center";
    ctx.fillText(`[샘플] ${s.place}${n ? " " + (n + 1) : ""}`, w / 2, h - h * 0.07);
    return cv.toDataURL("image/jpeg", 0.7);
  };
  let img = await loadImg(s.building || (s.mission && s.mission.example) || "");
  try { return { data: mk(1024, 768), thumb: mk(560, 420) }; }
  catch (e) { img = null; return { data: mk(1024, 768), thumb: mk(560, 420) }; }   // 사진을 그릴 수 없으면 글자만
}
async function adminCompleteAll() {
  toast("8곳을 완료 처리하는 중이에요…");
  for (const s of CORE) {
    if (state.stations[s.id]?.done) continue;
    const shots = s.mission.shots && s.mission.shots.length ? s.mission.shots : [{}];
    const thumbs = []; for (let n = 0; n < shots.length; n++) thumbs.push((await samplePhoto(s, n)).thumb);
    state.stations[s.id] = { done: true, score: s.quiz.length, total: s.quiz.length, msg: `[관리자 테스트] ${s.messageTo} 남기는 한마디 예시입니다. 앨범에서 글이 어떻게 보이는지 확인하는 문장이에요.`, thumb: thumbs[0], thumbs, sent: true, at: nowText(), qid: "admin" };
    if (runtime[s.id]) runtime[s.id].step = "done";
  }
  saveState(); go("result");
}
function adminReset() {
  ask("진행 기록을 초기화할까요?", "관리자 모드는 그대로 두고, 8곳의 진행 기록만 지워요.", () => {
    state.stations = {}; state.albumSent = false; state.albumDone = false; saveState();
    Object.keys(runtime).forEach((k) => delete runtime[k]);
    go("");
  });
}
$("#adminDone").onclick = adminCompleteAll;
$("#adminReset").onclick = adminReset;
$("#adminOff").onclick = () => ask("관리자 모드를 끌까요?", "관리자 진행 기록도 함께 지워지고 처음 화면으로 돌아가요.", () => {
  state = { student: null, stations: {} }; saveState();
  Object.keys(runtime).forEach((k) => delete runtime[k]);
  go("");
});
$("#adminGo").onclick = () => {
  if ($("#adminPw").value.trim() === ADMIN_PW) {
    $("#adminModal").hidden = true;
    state = { student: { cls: 0, num: 0, name: "관리자" }, stations: {}, admin: true }; saveState();
    Object.keys(runtime).forEach((k) => delete runtime[k]);
    toast("관리자 모드로 들어왔어요."); go("");
  } else toast("비밀번호가 맞지 않아요.");
};
$("#adminPw").onkeydown = (e) => { if (e.key === "Enter") $("#adminGo").click(); };
$("#adminCancel").onclick = () => { $("#adminModal").hidden = true; };

/* ---------- 공통 이벤트 ---------- */
document.addEventListener("click", (e) => {
  const z = e.target.closest("[data-zoom]");
  if (z) { openLightbox(z.dataset.zoom, z.dataset.cap); return; }
  if (e.target.closest("#lbClose") || e.target.id === "lightbox") { $("#lightbox").hidden = true; return; }
  const g = e.target.closest("[data-go]");
  if (g) go(g.dataset.go);
});
$("#goHome").onclick = () => go("");
$("#openMap").onclick = openMap;
$("#mapClose").onclick = () => { $("#mapPop").hidden = true; };
$("#mapIn").onclick = () => setMapZoom(mapZoom + 0.5);
$("#mapOut").onclick = () => setMapZoom(mapZoom - 0.5);
$("#goResult").onclick = () => go("result");
$("#resetBtn").onclick = () => {
  if (queue.length) { toast("전송되지 않은 기록이 있어서 지금은 바꿀 수 없어요."); return; }
  ask("학생 정보를 바꿀까요?", "이 휴대폰에 저장된 진행 기록이 모두 지워져요. 이미 선생님께 보낸 기록은 남아 있어요.", () => {
    state = { student: null, stations: {} }; saveState();
    Object.keys(runtime).forEach((k) => delete runtime[k]);
    go("");
  });
};

/* ---------- 시작 시 팝업 ---------- */
function showPoem() {
  const P = C.POEM || {};
  const body = (P.text || "").trim();
  let seen = false;
  try { seen = sessionStorage.getItem("sdm_poem") === "1"; } catch (e) {}
  if (seen || (!body && !DEMO)) return;
  $("#poemTitle").textContent = P.title || "";
  $("#poemAuthor").textContent = P.author || "";
  $("#poemNote").textContent = P.note || "";
  const t = $("#poemText");
  if (body) t.textContent = body;
  else { t.textContent = "테스트 모드 안내: js/config.js 의 POEM.text 에 시 본문을 넣으면 이 자리에 시가 나타나요."; t.classList.add("empty"); }
  const box = $("#poem"); box.hidden = false;
  requestAnimationFrame(() => box.classList.add("show"));
  $("#poemBtn").onclick = () => {
    try { sessionStorage.setItem("sdm_poem", "1"); } catch (e) {}
    box.classList.remove("show");
    setTimeout(() => { box.hidden = true; }, 600);
  };
}

/* ---------- 카카오톡 안에서 열면 크롬/사파리로 다시 열기 ---------- */
function kakaoEscape() {
  if (!/KAKAOTALK/i.test(navigator.userAgent)) return false;
  // 이미 카톡 안에서 장소를 하나라도 끝낸 학생은 기록을 잃지 않도록 그대로 진행
  if (doneCount() > 0) return false;
  const url = location.href.split("#")[0];
  const open = () => { location.href = "kakaotalk://web/openExternal?url=" + encodeURIComponent(url); };
  view.innerHTML = `
    <section class="card kakao-out">
      <h2>크롬·사파리에서 열어 주세요</h2>
      <p>카카오톡 안에서는 사진 찍기와 기록 저장이 잘 안 될 수 있어요.<br>휴대폰 기본 브라우저로 다시 여는 중이에요.</p>
      <button class="btn" type="button" id="kakaoOpen">브라우저로 열기</button>
      <p class="small muted" style="margin-top:14px">새 창이 열리면 이 카카오톡 창은 닫아도 돼요.<br>열리지 않으면 오른쪽 위 <b>⋮</b> 또는 <b>공유</b> 버튼에서 '다른 브라우저로 열기'를 눌러 주세요.</p>
    </section>`;
  $("#kakaoOpen").onclick = open;
  setTimeout(open, 300);
  return true;
}

if (!kakaoEscape()) {
  render();
  showPoem();
}
flush(false);
}
