// 환경구축-할일.md와 완료기록.md를 읽어 env-dashboard-live.html 안의 데이터 부분(<!--DATA--> ~ <!--/DATA-->)을 갱신합니다.
// 데이터를 페이지 안에 넣기 때문에 앱 미리보기처럼 파일을 따로 읽지 못하는 곳에서도 보입니다.
// 사용: node build-data.js  (목록을 바꾼 뒤마다 실행)
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const read = name => {
  const p = path.join(root, name);
  return fs.existsSync(p) ? { name, text: fs.readFileSync(p, 'utf8'), modified: fs.statSync(p).mtimeMs } : null;
};
const data = { todo: read('환경구축-할일.md'), done: read('완료기록.md'), generatedAt: Date.now() };
// <script> 안에 넣어도 안전하도록 <를 이스케이프합니다.
const json = JSON.stringify(data).replace(/</g, '\\u003c');
const file = path.join(__dirname, 'env-dashboard-live.html');
const html = fs.readFileSync(file, 'utf8');
const re = /<!--DATA-->[\s\S]*?<!--\/DATA-->/;
if (!re.test(html)) { console.error('대시보드에서 <!--DATA--> 표시를 찾지 못했어요.'); process.exit(1); }
fs.writeFileSync(file, html.replace(re, () => '<!--DATA-->\n<script>window.ENV_DATA = ' + json + ';</script>\n<!--/DATA-->'), 'utf8');
console.log('대시보드 데이터 갱신: 할 일 %s, 완료 %s', data.todo ? '있음' : '없음', data.done ? '있음' : '없음');
