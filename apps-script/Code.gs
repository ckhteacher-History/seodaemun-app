/**
 * 서대문형무소에서 만난 사람들 — 완료 기록 수신용 Apps Script
 *
 * 학생이 8곳을 모두 마치고 '선생님께 앨범 제출하기'를 누를 때만 한 번 전송돼요.
 * 사진은 보내지 않아요. 구글 드라이브에는 아무 파일도 만들지 않고, 이 시트에 글자 기록만 남겨요.
 * (기록 앨범 이미지는 학생이 자기 휴대폰에 저장해서 자유롭게 써요)
 *
 * 1) 구글 시트의 [확장 프로그램] > [Apps Script] 에 이 코드를 통째로 붙여 넣고 저장합니다.
 * 2) 함수 선택 칸에서 setup 을 고르고 [실행] 해서 권한을 허용합니다. ('최종제출' 탭이 생겨요)
 * 3) [배포] > [새 배포] > 유형: 웹 앱
 *      - 다음 사용자로 실행: 나
 *      - 액세스 권한: 모든 사용자
 *    배포 후 나오는 …/exec 주소를 js/config.js 의 GAS_URL 에 넣습니다.
 * 4) 코드를 고친 뒤에는 [배포] > [배포 관리] > 연필 > 버전: 새 버전 > [배포] 해야 반영돼요.
 *    (주소는 그대로 유지돼요)
 */

const SHEET_FINAL = '최종제출';
const PLACES = ['전시관(보안과청사)', '중앙사', '12옥사', '11옥사', '9옥사', '사형장', '격벽장', '여옥사'];
const HEADERS = ['제출ID', '받은시각', '학년', '반', '번호', '이름', '완료 장소', '퀴즈(한 번에 정답)', '학생폰 시각']
  .concat(PLACES.map(p => '한마디: ' + p));

function setup() {
  getFinalSheet_();
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('서대문 활동')
    .addItem('처음 설정 (한 번만)', 'setup')
    .addToUi();
}

function doGet() {
  return json_({ ok: true, message: '서대문형무소 웹앱 서버가 동작 중이에요.' });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const d = JSON.parse(e.postData.contents);
    // 예전 방식(장소별 전송) 기록이 남아 있으면 받기만 하고 버림
    if (d.type !== 'album') return json_({ ok: true, ignored: true });
    if (!d.id || !d.name) return json_({ ok: false, error: 'missing' });

    const recs = d.records || [];
    const byPlace = {};
    recs.forEach(r => { byPlace[r.place] = r; });
    const done = recs.filter(r => r.done).length;
    const score = recs.reduce((a, r) => a + (Number(r.score) || 0), 0);
    const total = recs.reduce((a, r) => a + (Number(r.total) || 0), 0);
    const msgs = PLACES.map(p => String((byPlace[p] || {}).message || '').slice(0, 300));

    lock.waitLock(25000);
    const sh = getFinalSheet_();
    // 같은 제출이 재전송된 경우 중복 저장하지 않음
    if (sh.getRange('A:A').createTextFinder(String(d.id)).matchEntireCell(true).findNext()) return json_({ ok: true, duplicate: true });
    sh.appendRow([d.id, new Date(), d.grade, d.cls, d.num, d.name,
      done + ' / ' + (recs.length || PLACES.length), score + ' / ' + total, d.clientTime || ''].concat(msgs));
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}

/* ---------- 도우미 ---------- */
function getFinalSheet_() {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(SHEET_FINAL);
  if (!sh) sh = ss.insertSheet(SHEET_FINAL);
  if (sh.getLastRow() === 0) {
    sh.appendRow(HEADERS);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold').setBackground('#7d2e22').setFontColor('#ffffff');
  }
  return sh;
}
function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
