// 커밋 전 자동 검사. 통과하면 아무것도 출력하지 않고, 실패한 내용만 출력한 뒤 종료 코드 1로 끝냅니다. 파일은 고치지 않습니다.
// 사용: node check.js [검사할 결과물 폴더]   (생략하면 이 파일이 있는 폴더)
// 한계: 디스크의 파일을 검사합니다(git에 올리려고 고른 내용만 따로 보지 않음). 문법은 맞고 동작이 틀린 오류는 대부분 못 잡습니다.
const fs = require('fs');
const path = require('path');
const dir = path.resolve(process.argv[2] || __dirname);
const errors = [];
const fail = m => errors.push(m);
const lines = t => t.split(/\r?\n/);

try {
  const html = fs.readFileSync(path.join(dir, 'env-dashboard-live.html'), 'utf8');

  // 1) 페이지 안 스크립트의 문법
  const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  if (!scripts.length) fail('화면 스크립트를 찾지 못했어요.');
  scripts.forEach((s, i) => { try { new Function(s); } catch (e) { fail(`화면 스크립트 ${i + 1}번 문법 오류: ${e.message}`); } });

  // 2) 페이지에 넣은 데이터
  const m = html.match(/<!--DATA-->\s*<script>window\.ENV_DATA = ([\s\S]*?);<\/script>\s*<!--\/DATA-->/);
  if (!m) throw new Error('<!--DATA--> 안의 데이터를 찾지 못했어요. node build-data.js 를 실행하세요.');
  const data = JSON.parse(m[1]);
  for (const k of ['todo', 'done', 'sites', 'prompts', 'changelog']) if (!data[k] || !data[k].text) fail(`데이터에 ${k}가 비어 있어요.`);

  // 3) 학습한 사이트: 표의 행 수와 대시보드가 실제로 읽는 행 수
  const src = html.match(/function parseSites\(text\) \{[\s\S]*?\r?\n\}/);
  if (!src) fail('parseSites 함수를 찾지 못했어요.');
  else if (data.sites) {
    const parsed = new Function(src[0] + '\nreturn parseSites;')()(data.sites.text);
    const table = lines(data.sites.text).filter(l => l.trim().startsWith('|'));
    const expected = table.length - 2; // 머리글 줄과 구분 줄 제외
    if (expected < 1) fail('학습한 사이트 표가 비어 있어요.');
    else if (parsed.length !== expected) fail(`학습한 사이트: 표는 ${expected}행인데 대시보드는 ${parsed.length}행을 읽어요.`);
    for (const r of parsed) if (!/^https:\/\/\S+$/.test(r.url)) fail(`학습한 사이트: '${r.title}'의 주소가 https 주소가 아니에요.`);
  }

  // 4) 데이터가 목록 파일의 지금 내용과 같은지 (목록 파일이 있는 경우만)
  const root = path.join(dir, '..');
  const sources = { todo: [root, '환경구축-할일.md'], done: [root, '완료기록.md'], sites: [root, '학습한-사이트.md'], prompts: [root, '스킬-적용-프롬프트.md'], changelog: [dir, 'CHANGELOG.md'] };
  for (const [k, [d, name]] of Object.entries(sources)) {
    const p = path.join(d, name);
    // 줄바꿈 방식(CRLF/LF)만 다른 것은 같은 내용으로 봅니다. Git이 파일을 다시 쓰면서 바꿀 수 있습니다.
    if (data[k] && fs.existsSync(p) && lines(fs.readFileSync(p, 'utf8')).join('\n') !== lines(data[k].text).join('\n'))fail(`대시보드 데이터가 ${name}보다 예전이에요. node build-data.js 를 실행하세요.`);
  }

  // 5) 버전: version.json, 페이지에 넣은 버전, 변경 기록
  const ver = JSON.parse(fs.readFileSync(path.join(dir, 'version.json'), 'utf8'));
  if (!data.version || data.version.app !== ver.app || data.version.dataBuild !== ver.dataBuild) fail('version.json과 대시보드 안의 버전이 달라요. node build-data.js 를 실행하세요.');
  const log = fs.readFileSync(path.join(dir, 'CHANGELOG.md'), 'utf8');
  if (!lines(log).some(l => l.startsWith(`## ${ver.app} `))) fail(`CHANGELOG.md에 ${ver.app} 항목이 없어요.`);
} catch (e) { fail(e.message); }

if (errors.length) { console.error('커밋 전 검사 실패:\n- ' + errors.join('\n- ')); process.exit(1); }
