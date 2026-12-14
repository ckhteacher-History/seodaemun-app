/**
 * 서대문형무소에서 만난 사람들 — 제출 기록 수신용 Apps Script
 *
 * 1) 구글 시트를 새로 만들고 [확장 프로그램] > [Apps Script] 에 이 코드를 붙여 넣습니다.
 * 2) 저장 후 setup 함수를 한 번 실행해 권한을 허용합니다. (시트 탭과 Drive 폴더가 만들어져요)
 * 3) [배포] > [새 배포] > 유형: 웹 앱
 *      - 다음 사용자로 실행: 나
 *      - 액세스 권한: 모든 사용자
 *    배포 후 나오는 …/exec 주소를 js/config.js 의 GAS_URL 에 넣습니다.
 * 4) 코드를 고치면 [배포 관리] > 연필 > 버전: 새 버전 으로 다시 배포해야 반영돼요.
 */

const SHEET_LOG = '제출기록';
const SHEET_SUM = '학생별현황';
const SHEET_ALBUM = '앨범제출';
const ALBUM_HEADERS = ['제출ID', '받은시각', '학년', '반', '번호', '이름', '앨범 이미지', '파일ID', '학생폰 시각'];
const FOLDER_NAME = '서대문형무소 인증샷';
const SUCCESS_COUNT = 8;
const TOTAL = 8;
const BONUS_PLACE = '보너스'; // 성공·퍼펙트 개수에서 빠지는 장소
const HEADERS = ['제출ID', '받은시각', '학년', '반', '번호', '이름', '장소', '인물', '퀴즈(첫시도 정답)', '문항수', '인물에게 한마디', '사진', '사진파일ID', '학생폰 시각'];

function setup() {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(SHEET_LOG);
  if (!sh) sh = ss.insertSheet(SHEET_LOG);
  if (sh.getLastRow() === 0) {
    sh.appendRow(HEADERS);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold').setBackground('#7d2e22').setFontColor('#ffffff');
    sh.setColumnWidth(11, 360);
  }
  if (!ss.getSheetByName(SHEET_SUM)) ss.insertSheet(SHEET_SUM);
  getRootFolder_();
  refreshSummary();
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('서대문 활동')
    .addItem('학생별 현황 새로고침', 'refreshSummary')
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
    if (d.type === 'album') return saveAlbum_(d, lock);
    if (!d.id || !d.name || !d.stationId || !d.image) return json_({ ok: false, error: 'missing' });

    let sh = SpreadsheetApp.getActive().getSheetByName(SHEET_LOG);
    if (!sh) { setup(); sh = SpreadsheetApp.getActive().getSheetByName(SHEET_LOG); }   // 처음 설정을 안 했어도 자동으로 만들기
    const isDup = () => sh.getRange('A:A').createTextFinder(String(d.id)).matchEntireCell(true).findNext();

    // 같은 제출이 재전송된 경우 중복 저장하지 않음
    if (isDup()) return json_({ ok: true, duplicate: true });

    // 사진 저장은 잠금 밖에서 (여러 학생이 동시에 올려도 기다리지 않도록)
    lock.waitLock(5000);
    const folder = getClassFolder_(d.grade, d.cls);
    lock.releaseLock();
    const imgs = (d.images && d.images.length) ? d.images : [d.image];
    const files = imgs.map((b64, n) => {
      const fileName = [d.grade + '-' + d.cls, pad_(d.num), d.name, d.place].join('_') + (imgs.length > 1 ? '_' + (n + 1) : '') + '.jpg';
      return folder.createFile(Utilities.newBlob(Utilities.base64Decode(b64), d.mime || 'image/jpeg', fileName));
    });

    lock.waitLock(25000);
    if (isDup()) { files.forEach(f => f.setTrashed(true)); return json_({ ok: true, duplicate: true }); }
    sh.appendRow([
      d.id, new Date(), d.grade, d.cls, d.num, d.name, d.place, d.person,
      d.score, d.total, String(d.message || '').slice(0, 300),
      files.map(f => f.getUrl()).join('\n'), files.map(f => f.getId()).join(','), d.clientTime || ''
    ]);
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}

/** 8곳을 마친 학생의 '기록 앨범' 이미지를 저장합니다. */
function saveAlbum_(d, lock) {
  if (!d.id || !d.name || !d.image) return json_({ ok: false, error: 'missing' });
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(SHEET_ALBUM);
  if (!sh) {
    sh = ss.insertSheet(SHEET_ALBUM);
    sh.appendRow(ALBUM_HEADERS); sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, ALBUM_HEADERS.length).setFontWeight('bold').setBackground('#7d2e22').setFontColor('#ffffff');
  }
  const isDup = () => sh.getRange('A:A').createTextFinder(String(d.id)).matchEntireCell(true).findNext();
  if (isDup()) return json_({ ok: true, duplicate: true });
  lock.waitLock(5000);
  const folder = getAlbumFolder_(d.grade, d.cls);
  lock.releaseLock();
  const fileName = [d.grade + '-' + d.cls, pad_(d.num), d.name, '기록앨범'].join('_') + '.jpg';
  const file = folder.createFile(Utilities.newBlob(Utilities.base64Decode(d.image), d.mime || 'image/jpeg', fileName));
  lock.waitLock(25000);
  if (isDup()) { file.setTrashed(true); return json_({ ok: true, duplicate: true }); }
  sh.appendRow([d.id, new Date(), d.grade, d.cls, d.num, d.name, file.getUrl(), file.getId(), d.clientTime || '']);
  return json_({ ok: true });
}
function getAlbumFolder_(grade, cls) {
  const props = PropertiesService.getScriptProperties();
  const key = 'ALBUM_' + grade + '_' + cls;
  const id = props.getProperty(key);
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  let root;
  const rid = props.getProperty('ALBUM_ROOT');
  if (rid) { try { root = DriveApp.getFolderById(rid); } catch (e) {} }
  if (!root) { root = getRootFolder_().createFolder('기록앨범'); props.setProperty('ALBUM_ROOT', root.getId()); }
  const f = root.createFolder(grade + '학년 ' + cls + '반');
  props.setProperty(key, f.getId());
  return f;
}

/** 학생별 완료 장소 수와 성공 여부(8곳 모두 완료)를 정리합니다. */
function refreshSummary() {
  const ss = SpreadsheetApp.getActive();
  const log = ss.getSheetByName(SHEET_LOG);
  const sum = ss.getSheetByName(SHEET_SUM) || ss.insertSheet(SHEET_SUM);
  const rows = log.getLastRow() > 1 ? log.getRange(2, 1, log.getLastRow() - 1, HEADERS.length).getValues() : [];
  const map = {};
  rows.forEach(r => {
    const key = [r[2], r[3], r[4], r[5]].join('|');
    if (!map[key]) map[key] = { g: r[2], c: r[3], n: r[4], name: r[5], places: {}, score: 0, total: 0 };
    const m = map[key];
    if (r[6] === BONUS_PLACE) { m.bonus = true; return; }
    if (!m.places[r[6]]) { m.places[r[6]] = true; m.score += Number(r[8]) || 0; m.total += Number(r[9]) || 0; }
  });
  const albumSh = ss.getSheetByName(SHEET_ALBUM);
  const albums = {};
  if (albumSh && albumSh.getLastRow() > 1) albumSh.getRange(2, 3, albumSh.getLastRow() - 1, 4).getValues().forEach(r => { albums[[r[0], r[1], r[2], r[3]].join('|')] = true; });
  const out = Object.values(map)
    .sort((a, b) => a.c - b.c || a.n - b.n)
    .map(m => {
      const cnt = Object.keys(m.places).length;
      return [m.g, m.c, m.n, m.name, cnt, cnt >= SUCCESS_COUNT ? '성공' : '진행 중', albums[[m.g, m.c, m.n, m.name].join('|')] ? 'O' : '', m.score + ' / ' + m.total, Object.keys(m.places).join(', ')];
    });
  sum.clear();
  sum.getRange(1, 1, 1, 9).setValues([['학년', '반', '번호', '이름', '완료 장소 수', '결과', '앨범 제출', '퀴즈 합계', '완료한 장소']])
    .setFontWeight('bold').setBackground('#7d2e22').setFontColor('#ffffff');
  if (out.length) sum.getRange(2, 1, out.length, 9).setValues(out);
  sum.setFrozenRows(1);
}

/* ---------- 도우미 ---------- */
function getRootFolder_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('ROOT_FOLDER_ID');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  const f = DriveApp.createFolder(FOLDER_NAME);
  props.setProperty('ROOT_FOLDER_ID', f.getId());
  return f;
}
function getClassFolder_(grade, cls) {
  const props = PropertiesService.getScriptProperties();
  const key = 'FOLDER_' + grade + '_' + cls;
  const id = props.getProperty(key);
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  const f = getRootFolder_().createFolder(grade + '학년 ' + cls + '반');
  props.setProperty(key, f.getId());
  return f;
}
function pad_(n) { return ('0' + n).slice(-2) + '번'; }
function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
