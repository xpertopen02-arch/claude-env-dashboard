// 목록 파일들을 읽어 env-dashboard-live.html 안의 데이터 부분(<!--DATA--> ~ <!--/DATA-->)을 갱신합니다.
// 데이터를 페이지 안에 넣기 때문에 앱 미리보기처럼 파일을 따로 읽지 못하는 곳에서도 보입니다.
// 사용: node build-data.js  (목록을 바꾼 뒤마다 실행. dataBuild 번호가 1 올라갑니다)
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const read = (dir, name) => {
  const p = path.join(dir, name);
  return fs.existsSync(p) ? { name, text: fs.readFileSync(p, 'utf8'), modified: fs.statSync(p).mtimeMs } : null;
};

const verPath = path.join(__dirname, 'version.json');
const version = JSON.parse(fs.readFileSync(verPath, 'utf8'));
version.dataBuild = (version.dataBuild || 0) + 1;   // 대시보드 쓰기가 성공한 뒤에만 version.json에 저장합니다

// thumbs 폴더의 <영상ID>.jpg를 페이지 안에 넣어서 폴더나 인터넷 없이도 썸네일이 보이게 합니다.
const thumbs = {};
const tdir = path.join(__dirname, 'thumbs');
if (fs.existsSync(tdir)) for (const f of fs.readdirSync(tdir)) { const m = f.match(/^([\w-]{11})\.jpg$/); if (m) thumbs[m[1]] = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(tdir, f)).toString('base64'); }

// sources 폴더의 NN-summary.md를 영상 번호(SN)별로 넣어서 대시보드에서 요약을 볼 수 있게 합니다.
const summaries = {};
const sdir = path.join(root, 'sources');
if (fs.existsSync(sdir)) for (const f of fs.readdirSync(sdir)) { const m = f.match(/^(\d+)-summary\.md$/); if (m) summaries['S' + Number(m[1])] = read(sdir, f); }

const data = {
  todo: read(root, '환경구축-할일.md'),
  done: read(root, '완료기록.md'),
  sites: read(root, '학습한-사이트.md'),
  prompts: read(root, '스킬-적용-프롬프트.md'),
  changelog: read(__dirname, 'CHANGELOG.md'),
  version,
  thumbs,
  summaries,
  generatedAt: Date.now(),
};
// <script> 안에 넣어도 안전하도록 <를 이스케이프합니다.
const json = JSON.stringify(data).replace(/</g, '\\u003c');
const file = path.join(__dirname, 'env-dashboard-live.html');
const html = fs.readFileSync(file, 'utf8');
const re = /<!--DATA-->[\s\S]*?<!--\/DATA-->/;
if (!re.test(html)) { console.error('대시보드에서 <!--DATA--> 표시를 찾지 못했어요.'); process.exit(1); }
const out = html.replace(re, () => '<!--DATA-->\n<script>window.ENV_DATA = ' + json + ';</script>\n<!--/DATA-->');
// 미리보기 창 등이 파일을 잠시 잡고 있으면 쓰기가 실패할 수 있어서 몇 번 다시 시도합니다.
for (let i = 0; ; i++) {
  try { fs.writeFileSync(file, out, 'utf8'); break; }
  catch (e) { if (i >= 4) { console.error('대시보드를 쓰지 못했어요:', e.message); process.exit(1); } Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1000); }
}
fs.writeFileSync(verPath, JSON.stringify(version, null, 2) + '\n', 'utf8');
console.log('대시보드 v%s, 데이터 #%d 갱신 (할 일 %s, 완료 %s, 사이트 %s)', version.app, version.dataBuild,
  data.todo ? '있음' : '없음', data.done ? '있음' : '없음', data.sites ? '있음' : '없음');
