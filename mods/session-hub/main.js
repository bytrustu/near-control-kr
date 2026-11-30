// 세션: Herdr 터미널에서 연 에이전트 대화(Claude Code · Codex · Antigravity)를 모아 두고, 터미널을 닫은 뒤에도 찾아 이어 연다.
// 역할 셋(레이아웃 · 오버레이의 props.role).
//   toggle  탭 줄의 「세션 관리」 단추. 누르면 목록 창을 연다. 1분마다 터미널을 살펴 기록을 고친다(hub.py sync).
//   hub     목록 창. 왼쪽에서 상태 · 폴더 · 스페이스 · 에이전트 · 기간 · 컴퓨터로 거르고(옆의 수는 고르면 나오는 개수), 이름 · 폴더 · 세션 ID 로 찾는다.
//           목록은 폴더별(폴더마다 최근 몇 개) 또는 날짜별로 묶는다. 줄을 누르면(또는 ↑/↓ 뒤 Enter) 상세 창이 열리고,
//           줄에 마우스를 올리면 나오는 단추로 바로 이어서 열거나 그 터미널로 간다.
//           찾는 작업을 말로 적어 에이전트에게 물을 수도 있다(검색 칸 오른쪽 단추, ⌘Enter, 맞는 세션이 없을 때 Enter).
//           사용자가 쓰는 에이전트(Claude Code · Codex · Antigravity)가 세션의 이름 · 주제 · 요약 · 요청 제목을 보고
//           맞는 세션을 까닭과 함께 고른다(hub.py ask). 살펴보는 범위는 왼쪽에서 고른 조건에 맞는 세션이다.
//           세션을 여럿 골라 새 세션 하나로 합칠 수도 있다(「세션 합쳐서 진행하기」, 또는 에이전트가 고른 세션을 그대로).
//           고른 세션의 요청과 결과를 글 하나로 정리해(hub.py merge) 새 세션의 에이전트가 그 글을 읽고 이어 간다.
//   detail  상세 창. 무슨 작업이었는지, 에이전트 · 폴더 · 있던 곳 · 세션 ID · 이어 여는 명령, 최근 요청.
//           「이어서 하기」는 있던 스페이스에 새 탭을 만들어 같은 폴더에서 같은 옵션으로 그 대화를 이어 연다.
//           열려 있는 세션이면 그 터미널로 간다.
// 기록은 hub.py 가 한다(어느 터미널이 어느 대화인지는 사이드바의 revive.py 가 찾는다). 최근 요청은 히스토리(request-log)의
// reader.py 로 읽고, 요청을 누르면 히스토리의 요청 창이 열린다. 보낸 글은 이 창에 보이지 않는다: 요청의 제목은 히스토리가
// 요약한 것이고, 없으면 에이전트 답변의 첫 문장이다.
// 이어 여는 명령은 셸이 읽게 넘긴다(sh -c 'exec "$SHELL" -ic …'). 셸에 둔 별칭 · 함수의 기본 옵션이 그대로 붙는다.
// 명령(keys.json 에 묶을 수 있다): session-hub.open(목록 창 열기), 목록 창에서 .next · .prev(가리키는 줄 옮기기) · .pick(그 세션 열기) · .ask(에이전트에게 묻기) · .merge(고른 세션 합치기),
// 상세 창에서 .resume(큰 단추: 이어서 하기 또는 터미널로 가기). 상세 창에서는 Enter 도 큰 단추다.
// 탭 줄 아이콘(icon.png)은 Codex 의 이미지 생성으로 만들었다(히스토리 아이콘과 한 벌).

import { View, div, svg, image } from "gpui-kit";
import { v_flex, h_flex, InputState, Input, ScrollHandle } from "gpui-base";
import { theme, settings, exec, appHome, agents, spaces, panes, run, checking, nextCommand, openOverlay, closeOverlay, shared, setShared, props as blockProps } from "herdr";

const MOD = "session-hub";
const OWNER = { claude: "Claude Code", codex: "Codex", agy: "Antigravity" };
const FACE = { claude: "icons/claude.svg", codex: "icons/codex.svg", agy: "icons/antigravity.svg" };
const MAX_ROWS = 240;   // 목록에 그리는 줄 수
const PER_FOLDER = 5;   // 폴더별로 볼 때 폴더마다 보이는 세션 수
const FOLDERS = 7;      // 왼쪽 폴더 목록에 먼저 보이는 수
const SPACES = 8;       // 왼쪽 스페이스 목록에 보이는 수
const MAX_REQS = 12;    // 상세 창에 보이는 요청 수
const OPENING = 90000;  // 이어 연 뒤 이만큼은 「여는 중」으로 보인다
const ASK_MAX = 150;    // 에이전트에게 한 번에 보이는 세션 수(최근 것부터)
const MERGE_MAX = 8;    // 한 번에 합치는 세션 수

const TXT = {
  toggle: "세션 관리",
  title: "세션 관리",
  lead: "Herdr 에서 실행한 에이전트 세션입니다. 터미널을 닫아도 여기서 이어서 할 수 있습니다.",
  search: "이름, 폴더, 세션 ID 로 검색",
  hState: "상태", hFolder: "폴더", hSpace: "스페이스", hAgent: "에이전트", hSince: "기간", hMachine: "컴퓨터",
  live: "열림", closed: "닫힘",
  today: "오늘", yesterday: "어제", week: "최근 7일", month: "최근 30일",
  byFolder: "폴더별", byDay: "날짜별",
  count: (n, total) => (n === total ? "세션 " + n + "개" : total + "개 중 " + n + "개"),
  clear: "필터 초기화",
  rest: (n) => n + "개 모두 보기",
  moreFolders: (n) => "폴더 " + n + "개 더 보기", fewerFolders: "덜 보기",
  homeFolder: "홈 폴더", noFolderName: "폴더 정보 없음",
  stLive: "열림", stClosed: "닫힘", stAway: "연결 안 됨", stOpening: "여는 중",
  empty: "아직 세션이 없습니다.",
  emptyHint: "Herdr 터미널에서 Claude Code, Codex, Antigravity 를 실행하면 여기에 나옵니다.",
  none: "조건에 맞는 세션이 없습니다.",
  loading: "세션을 불러오는 중입니다.",
  keys: "↑↓ 이동 · Enter 상세 보기 · Esc 닫기",
  more: (n) => "오래된 세션 " + n + "개는 검색하면 나옵니다.",
  resume: "이어서 하기", goto: "터미널로 가기", opening: "여는 중…",
  copyId: "ID 복사", copyCmd: "명령 복사", copied: "복사했습니다",
  forget: "목록에서 지우기", forgetTip: "대화 기록은 지워지지 않습니다.",
  fAgent: "에이전트", fFolder: "폴더", fMachine: "컴퓨터", fWhere: "스페이스 · 탭", fLast: "마지막 작업", fName: "세션 이름", fId: "세션 ID", fCmd: "실행 명령",
  here: "이 컴퓨터",
  recent: "최근 요청",
  reading: "최근 요청을 불러오는 중입니다.",
  noReqs: "기록된 요청이 없습니다.",
  readFailed: "최근 요청을 불러오지 못했습니다.",
  readDown: (machine) => "「" + machine + "」에 연결되지 않아 불러오지 못했습니다.",
  noFile: "대화 기록이 없어 이어서 할 수 없습니다.",
  noFolder: "작업하던 폴더가 없어 이어서 할 수 없습니다.",
  gone: "목록에서 지워진 세션입니다.",
  unnamed: "이름 없는 세션",
  toTab: (name) => "「" + name + "」 스페이스에 새 탭으로 엽니다.",
  toHere: "현재 스페이스에 새 탭으로 엽니다.",
  toSpace: (name) => "「" + name + "」 스페이스를 다시 만들어 엽니다.",
  toNew: (machine) => (machine ? "「" + machine + "」에 " : "") + "새 스페이스를 만들어 엽니다.",
  liveAt: (where) => (where ? "「" + where + "」에 열려 있습니다." : "지금 열려 있습니다."),
  moreReqs: (n) => "이전 요청 " + n + "건은 위 요청을 열어 넘겨 봅니다.",
  // 에이전트에게 묻기
  searchAsk: "이름, 폴더, 세션 ID 로 검색하거나 찾는 작업을 말로 적어 보세요",
  keysAsk: "↑↓ 이동 · Enter 상세 보기 · ⌘Enter 에이전트에게 묻기 · Esc 닫기",
  askOther: (who) => who + " 에게 묻기",
  askTip: (who) => "찾는 작업을 말로 적으면 " + who + " 가 찾아 줍니다 (⌘Enter)",
  noneAsk: (who) => "Enter 를 누르면 " + who + " 에게 찾아 달라고 합니다.",
  askTitle: "에이전트에게 묻기",
  askLead: (who, n) => "찾는 작업을 위 칸에 말로 적고 Enter 를 누릅니다. " + who + " 가 세션 " + n + "개의 이름, 주제, 요약을 보고 찾습니다.",
  askGo: (q) => "「" + q + "」 찾기",
  askTry: "이렇게 물어볼 수 있습니다",
  askWho: "물어볼 에이전트",
  exDay: "어제 하던 작업", exWeek: "최근에 하던 작업",
  exTopic: (topic) => topic + " 작업을 하던 세션",
  exFolder: (folder) => "「" + folder + "」 폴더에서 마지막으로 하던 작업",
  askBusy: (who, n) => who + " 가 세션 " + n + "개를 살펴보고 있습니다.",
  askSecs: (n) => n + "초",
  askStop: "그만두기",
  askFrom: (who, n) => who + " 가 세션 " + n + "개에서 찾았습니다.",
  askFound: (n) => "세션 " + n + "개를 찾았습니다.",
  askElse: "찾는 세션이 아니면",
  askNone: "맞는 세션을 찾지 못했습니다.",
  askNoneHint: "언제, 어느 폴더에서, 무엇을 했는지 적으면 더 잘 찾습니다.",
  askWide: "필터를 풀고 다시 묻기",
  askAgain: "다시 묻기",
  askBack: "전체 목록",
  // 여러 세션을 새 세션으로 합치기
  selStart: "세션 합쳐서 진행하기", selStop: "선택 취소", selClear: "선택 취소",
  selCount: (n) => n + "개 선택",
  selHint: "합칠 세션을 2개 이상 고릅니다.",
  selMany: (n) => "한 번에 " + n + "개까지 합칩니다.",
  mergeTo: "새 세션", mergeAt: "폴더",
  merge: "새 세션으로 합치기", merging: "합치는 중…",
  mergePicks: (n) => "이 " + n + "개를 골라 합치기",
  mergeName: (first, rest) => first.replace(/ 외 \d+$/, "") + " 외 " + rest,
  mergeTip: "고른 세션의 요청과 결과를 정리해 새 세션에 넘깁니다. 원래 세션은 그대로 남습니다.",
  mergeFail: "합치지 못했습니다. 다시 눌러 주세요.",
  askFail: {
    missing: (who) => who + " 를 찾지 못했습니다. 설치되어 있는지 확인해 주세요.",
    login: (who) => who + " 에 로그인되어 있지 않습니다. 터미널에서 로그인한 뒤 다시 물어 주세요.",
    limit: (who) => who + " 사용 한도에 걸렸습니다. 다른 에이전트에게 물어볼 수 있습니다.",
    slow: (who) => who + " 의 답이 늦어 그만두었습니다.",
    error: (who) => who + " 에게서 답을 받지 못했습니다.",
  },
};

// Python 3 은 "python3", 없으면 "python": 한 번만 찾는다.
let PY = null;
const python = (args, timeout) => (PY ??= exec("python3", ["-c", "1"]).then((r) => (r?.code === 0 ? "python3" : "python"), () => "python"))
  .then((p) => exec(p, args, { timeout: timeout ?? 20000 }));
const hubPy = () => appHome() + "/mods/" + MOD + "/hub.py";
const readerPy = () => appHome() + "/mods/request-log/reader.py";
const ask = async (args, timeout) => {
  const r = await python(["-I", hubPy()].concat(args), timeout).catch(() => null);
  try { return JSON.parse(r?.stdout ?? ""); } catch { return null; }
};

const stop = (_e, cx) => cx.stop_propagation();
const pad = (n) => String(n).padStart(2, "0");
const ic = (name, size, color) => svg("mods/" + MOD + "/icons/" + name + ".svg").size(size).flex_none().text_color(color);
function tint(color, alpha) {
  const m = /^#([0-9a-fA-F]{6})([0-9a-fA-F]{2})?$/.exec(String(color));
  return m ? "#" + m[1] + Math.round(alpha * 255).toString(16).padStart(2, "0") : color;
}
// 터미널 제목 앞의 상태 글리프를 뗀다(탭 · 에이전트 목록과 같다).
const clean = (s) => (s ?? "").replace(/^[^\p{L}\p{N}\p{Ps}\p{Pi}]+/u, "").replace(/^\[ [!.] \] /, "").trim();
const plain = (s) => (s ?? "").replace(/\x60\x60\x60[\s\S]*?\x60\x60\x60/g, " ").replace(/\*\*|__|\x60|^#+\s*|^>\s*/gm, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/\s+/g, " ").trim();
function summary(reply) {
  const parts = plain(reply).split(/(?<=[.!?])\s/);
  const first = (parts[0] && parts[0].length < 25 && parts[1] ? parts[0] + " " + parts[1] : parts[0]) ?? "";
  return first.length > 120 ? first.slice(0, 119) + "…" : first;
}
// 요청의 제목 자리: 히스토리가 요약한 주제, 없으면 에이전트가 한 말의 첫 문장.
const said = (p) => p.topic || (p.reply ? summary(p.reply) : (p.steps ?? []).find((s) => s.k === "say" || s.k === "run")?.t) || "새 요청";

const dayStart = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const dayGap = (at, now) => Math.round((dayStart(new Date(now)) - dayStart(new Date(at))) / 86400000);
// "방금", "12분 전", "3시간 전", "어제", "4일 전", "11월 12일".
function ago(at, now) {
  if (!at) return "";
  const m = Math.floor((now - at) / 60000);
  if (m < 1) return "방금";
  if (m < 60) return m + "분 전";
  const gap = dayGap(at, now);
  if (gap === 0 || m < 60 * 6) return Math.floor(m / 60) + "시간 전";
  if (gap === 1) return "어제";
  if (gap < 7) return gap + "일 전";
  const d = new Date(at);
  return (d.getFullYear() !== new Date(now).getFullYear() ? d.getFullYear() + "년 " : "") + (d.getMonth() + 1) + "월 " + d.getDate() + "일";
}
// "오늘 13:40", "어제 09:12", "11월 24일 21:05".
function stamp(at, now) {
  const d = new Date(at);
  if (!at || isNaN(d)) return "";
  const gap = dayGap(d.getTime(), now), time = d.getHours() + ":" + pad(d.getMinutes());
  return (gap === 0 ? "오늘" : gap === 1 ? "어제" : (d.getMonth() + 1) + "월 " + d.getDate() + "일") + " " + time;
}
// 폴더를 읽기 쉽게: 홈은 ~ 로(다른 컴퓨터는 /Users/이름, /home/이름 을 홈으로 본다).
function shortPath(p, home, machine) {
  if (!p) return "";
  if (!machine) return home && (p === home || p.startsWith(home + "/")) ? "~" + p.slice(home.length) : p;
  const m = /^\/(?:Users|home)\/[^/]+(\/.*)?$/.exec(p);
  return m ? "~" + (m[1] ?? "") : p;
}
// 긴 경로는 앞을 줄인다(끝이 어느 폴더인지 알려 준다).
function tailOf(p, room) {
  if (p.length <= room) return p;
  const cut = p.slice(p.length - room + 1), i = cut.indexOf("/");
  return "…" + (i > 0 && i < 24 ? cut.slice(i) : cut);
}
const baseOf = (p) => String(p ?? "").split("/").filter(Boolean).pop() ?? "";
// 세션을 부르는 이름: 사람이 붙인 탭 이름, 없으면 에이전트가 가진 세션 이름, 히스토리의 주제, 폴더 이름.
const titleOf = (s) => s.title || s.topic || s.term_title || "";
const nameOf = (s) => (s.tab_named && s.tab_name ? s.tab_name : titleOf(s) || baseOf(s.cwd) || TXT.unnamed);
// 마지막으로 일한 때: 대화 파일이 고쳐진 때, 모르면 닫힌 때나 마지막으로 본 때.
const act = (s) => s.mtime || s.ended || s.seen || 0;
const stateOf = (s, now) => (s.live ? (s.away ? "away" : "live") : s.opened && now - s.opened < OPENING ? "opening" : "closed");
const hay = (s) => [nameOf(s), s.title, s.topic, s.gist, s.term_title, s.cwd, s.id, s.space_name, s.tab_name, s.machine, OWNER[s.app], s.app].filter(Boolean).join("\n").toLowerCase();

// 왼쪽에서 고르는 조건. x 는 { s: 세션, state, at: 마지막으로 일한 때, fk: 폴더 열쇠 }.
const TEST = {
  state: (x, v) => (x.state !== "closed") === (v === "live"),
  folder: (x, v) => x.fk === v,
  space: (x, v) => (x.s.space_name ?? "") === v,
  app: (x, v) => x.s.app === v,
  since: (x, v, now) => { const gap = dayGap(x.at, now); return v === "today" ? gap <= 0 : gap < (v === "week" ? 7 : 30); },
  machine: (x, v) => (x.s.machine ?? "") === v,
};
const withState = (s, now) => ({ s, state: stateOf(s, now), at: act(s), fk: folderKey(s) });

// 탭 줄은 탭마다 따로 그려져 단추도 여럿이다: 명령으로 여는 일과 터미널을 살피는 일은 그 가운데 하나만 한다.
let lastOpen = 0, lastSync = 0;

// 폴더를 가리는 열쇠(컴퓨터가 다르면 다른 폴더다).
const folderKey = (s) => (s.machine ?? "") + "|" + (s.cwd ?? "");
// 폴더마다 보일 이름과 경로. 이름은 경로의 마지막 마디, 같은 컴퓨터에 같은 이름이 또 있으면 두 마디.
function folderInfo(list, home) {
  const out = {}, seen = {};
  for (const s of list) {
    const k = folderKey(s);
    if (out[k]) continue;
    const path = shortPath(s.cwd, home, s.machine), parts = path.split("/").filter(Boolean);
    const name = !path ? TXT.noFolderName : path === "~" ? TXT.homeFolder : parts[parts.length - 1] ?? path;
    out[k] = { name, path, parts, machine: s.machine ?? null };
    const dup = (s.machine ?? "") + "|" + name;
    seen[dup] = (seen[dup] ?? 0) + 1;
  }
  for (const v of Object.values(out)) {
    if (seen[(v.machine ?? "") + "|" + v.name] > 1 && v.parts.length > 1) v.name = v.parts.slice(-2).join("/");
  }
  return out;
}
// 날짜 묶음의 이름: 오늘, 어제, 엿새 전까지는 날짜와 요일, 그 전은 달.
const WEEKDAY = ["일", "월", "화", "수", "목", "금", "토"];
function dayName(at, now) {
  const gap = dayGap(at, now), d = new Date(at);
  if (gap <= 0) return TXT.today;
  if (gap === 1) return TXT.yesterday;
  if (gap < 7) return (d.getMonth() + 1) + "월 " + d.getDate() + "일 " + WEEKDAY[d.getDay()] + "요일";
  return (d.getFullYear() !== new Date(now).getFullYear() ? d.getFullYear() + "년 " : "") + (d.getMonth() + 1) + "월";
}

// 이어서 하기: 있던 스페이스에 새 탭(스페이스가 없으면 새 스페이스)을 만들어 같은 폴더에서 그 대화를 이어 연다.
// 대화 기록이나 폴더가 없어진 세션은 이어 열지 못한다.
const canResume = (s) => s.exists !== false && s.cwd_ok !== false;
async function resumeSession(s) {
  await ask(["opened", s.key], 15000);
  const place = placeOf(s), name = s.tab_named ? (s.tab_name ?? "") : "";
  const argv = ["sh", "-c", 'exec "${SHELL:-/bin/sh}" -ic "$1"', "sh", s.line];
  if (place.space) run("tab.new", { space: place.space.id, folder: s.cwd, name, argv });
  else run("space.new", { name: place.name, folder: s.cwd, tab: name, machine: s.machine ?? "", argv });
  setShared(MOD + ".poke", Date.now());
}

// 지금 창에 보이는 에이전트 터미널: 어느 스페이스 · 탭에 있는지와 제목. 창이 없는 터미널(에이전트가 띄운 일꾼)은 뺀다.
function windowsNow() {
  const named = {}, shown = new Set(panes().map((p) => p.terminal).filter(Boolean)), out = {};
  for (const sp of spaces()) for (const tab of sp.tabs ?? []) named[tab.id] = Boolean(tab.named);
  for (const a of agents()) {
    if (!shown.has(a.address)) continue;
    out[a.address] = { space: a.space, space_name: a.space_name, tab: a.tab, tab_name: a.tab_name, tab_named: Boolean(named[a.tab]), title: clean(a.title) };
  }
  return out;
}

// 이어 열 자리: 있던 스페이스가 남아 있으면 거기, 같은 이름의 스페이스나 같은 폴더를 쓰는 스페이스가 있으면 거기,
// 없으면 있던 이름으로 다시 만든다. 있던 곳을 모르면 지금 보는 스페이스에 연다.
function placeOf(s) {
  const all = spaces(), m = s.machine ?? null, on = (x) => (x.machine ?? null) === m;
  const sp = all.find((x) => x.id === s.space) ?? (s.space_name ? all.find((x) => on(x) && x.name === s.space_name) : null)
    ?? (s.cwd ? all.find((x) => on(x) && x.folder === s.cwd) : null);
  if (sp) return { space: sp, text: TXT.toTab(sp.name) };
  if (s.space_name) return { name: s.space_name, text: TXT.toSpace(s.space_name) };
  const here = all.find((x) => x.active);
  if (here && on(here)) return { space: here, text: TXT.toHere };
  return { name: "", text: TXT.toNew(m) };
}

export default class SessionHub extends View {
  init(_props, cx) {
    const given = blockProps() ?? {};
    this.role = given.role ?? "toggle";
    if (this.role === "hub") return this.initHub(given, cx);
    if (this.role === "detail") return this.initDetail(given, cx);
    this.busy = false;
    this.poke = shared(MOD + ".poke") ?? 0;
    if (checking()) return;
    cx.timer.after(5000, (cx) => this.sync(cx, false));
    cx.timer.every(60000, (cx) => this.sync(cx, false));
    cx.spawn(async (cx) => { for (;;) { if ((await nextCommand()) === "open") this.openHub(); } });
  }

  // ---- 탭 줄의 단추. 보이는 동안 1분마다 기록을 고친다.
  sync(cx, now) {
    const at = Date.now();
    if (this.busy || (!now && at - lastSync < 50000)) return;
    lastSync = at;
    this.busy = true;
    const args = ["sync"].concat(now ? ["--now"] : [], [JSON.stringify(windowsNow())]);
    cx.spawn(async () => { try { await ask(args, 120000); } finally { this.busy = false; } });
  }

  openHub() {
    const at = Date.now();
    if (at - lastOpen < 500) return;
    lastOpen = at;
    openOverlay({ mod: MOD, kind: "dialog", width: 980, height: 0.9, props: { role: "hub" } });
  }

  toggle(cx) {
    const t = theme(), poke = shared(MOD + ".poke") ?? 0;
    // 방금 이어 연 세션이 있으면 조금 뒤에 다시 살핀다(새 터미널에서 에이전트가 뜰 시간을 준다).
    if (poke !== this.poke && !checking()) { this.poke = poke; cx.timer.after(8000, (cx) => this.sync(cx, true)); }
    return h_flex().size_full().pr(2).items_center().bg(t.chrome).border_b(1).border_color(t.border)
      .child(h_flex().id("toggle-" + MOD).h(26).px(8).gap(5).flex_none().items_center().rounded(6)
        .text_size(12).text_color(t.muted).hover((s) => s.bg(t.hover)).on_mouse_down("left", stop)
        .on_click(() => this.openHub())
        .child(image("mods/" + MOD + "/icon.png").w(15).h(15).flex_none())
        .child(TXT.toggle));
  }

  // ---- 목록 창
  initHub(given, cx) {
    this.overlay = given.overlay ?? null;
    this.list = [];
    this.home = "";
    this.loaded = false;
    this.syncing = false;
    // 거르기(null 은 거르지 않는다). state: "live" | "closed", folder: 폴더 열쇠, space: 스페이스 이름, app: 에이전트,
    // since: "today" | "week" | "month", machine: 컴퓨터("" 은 이 컴퓨터).
    this.f = { state: null, folder: null, space: null, app: null, since: null, machine: null };
    this.group = shared(MOD + ".group") === "day" ? "day" : "folder"; // 묶는 기준
    this.wide = false;   // 왼쪽 폴더 목록을 다 펼쳤는가
    this.q = "";
    this.at = 0;         // 키보드가 가리키는 줄
    this.picked = null;  // 그 줄의 세션
    this.hov = null;     // 마우스가 올라간 줄(세션 열쇠)
    this.reveal = null;  // 다음에 그릴 때 보이게 할 곳("top" | "row")
    this.acted = 0;      // 줄 안의 단추를 누른 때(줄을 누른 것으로 치지 않는다)
    this.rev = shared(MOD + ".rev") ?? 0;
    this.handle = cx.focus_handle();
    this.scroll = ScrollHandle.new();
    this.askers = [];    // 물어볼 수 있는 에이전트(이 컴퓨터에 설치된 것)
    this.asker = shared(MOD + ".asker") ?? null; // 사용자가 고른 에이전트(없으면 세션이 가장 많은 것)
    this.quest = null;   // 에이전트에게 묻기. null 이면 목록, { st: "intro" } 는 안내, 그 밖에는 { st: "busy" | "done" | "fail", q, who, … }
    this.questSeq = 0;   // 늦게 온 답을 버리려고 센다
    this.sel = new Set(); // 합치려고 고른 세션(열쇠)
    this.picking = false; // 여러 개 고르는 중인가(줄을 누르면 고른다)
    this.mergeWith = null; // 새 세션의 에이전트(없으면 묻는 에이전트와 같다)
    this.mergeCwd = null;  // 새 세션을 열 폴더(없으면 고른 세션이 가장 많은 폴더)
    this.merging = false;
    this.mergeErr = "";
    this.mergeArgs = null; // 지금 막대에 보이는 대로 합칠 때 넘길 것(그릴 때 맞춘다)
    this.input = InputState.new({ placeholder: TXT.searchAsk });
    this.input.on("change", (_e, cx) => {
      this.q = this.input.value(); this.at = 0; this.reveal = "top";
      // 물은 글을 고치면 답을 치우고 목록으로 돌아간다.
      if (this.quest && this.quest.st !== "intro" && this.q.trim() !== this.quest.q) this.dropQuest();
      cx.notify();
    });
    this.input.on("submit", (e, cx) => { this.submit(e, cx); cx.notify(); });
    if (checking()) return;
    this.input.focus();
    cx.timer.after(500, () => this.input.focus());
    this.reload(cx, false);
    this.reload(cx, true);
    cx.timer.every(20000, (cx) => this.reload(cx, false));
    cx.timer.every(1000, (cx) => { if (this.quest?.st === "busy") cx.notify(); });
    cx.spawn(async (cx) => { for (;;) this.hubCommand(await nextCommand(), cx); });
  }

  hubCommand(name, cx) {
    if (name === "next") this.move(1);
    else if (name === "prev") this.move(-1);
    else if (name === "pick") this.open(this.picked);
    else if (name === "ask") this.askAgent(cx);
    else if (name === "merge") { if (this.mergeArgs) this.merge(cx, this.mergeArgs); }
    else return;
    cx.notify();
  }

  // 가리키는 줄을 옮긴다(그리는 쪽이 범위 안으로 맞추고, 그 줄이 보이게 내린다).
  move(by) {
    this.at = Math.max(0, this.at + by);
    this.reveal = "row";
  }

  // 거르기 하나를 고른다. 고른 것을 다시 누르면 푼다.
  pickFilter(k, v, cx) {
    this.f[k] = this.f[k] === v ? null : v;
    this.reask(cx);
    this.at = 0;
    this.reveal = "top";
    this.input.focus();
  }

  clearFilters(cx) {
    for (const k of Object.keys(this.f)) this.f[k] = null;
    this.reask(cx);
    this.at = 0;
    this.reveal = "top";
    this.input.focus();
  }

  // 에이전트가 살펴볼 세션: 왼쪽에서 고른 조건에 맞는 것, 최근 것부터.
  scopeKeys() {
    const now = Date.now(), f = this.f;
    return this.list.map((s) => withState(s, now))
      .filter((x) => Object.keys(TEST).every((k) => f[k] == null || TEST[k](x, f[k], now)))
      .sort((a, b) => b.at - a.at).map((x) => x.s.key);
  }

  // 물은 뒤에 조건을 바꾸면 같은 물음을 새 범위에서 다시 묻는다.
  reask(cx) {
    const q = this.quest && this.quest.st !== "intro" ? this.quest.q : null;
    if (q && cx) this.askAgent(cx, q);
    else this.dropQuest();
  }

  // 에이전트의 답을 치우고 목록으로 돌아간다(묻는 중이면 그 답은 버린다). all 이 아니면 안내 화면은 그대로 둔다.
  dropQuest(all) {
    if (!this.quest || (!all && this.quest.st === "intro")) return;
    this.questSeq += 1;
    this.quest = null;
    this.at = 0;
    this.reveal = "top";
  }

  // 물어볼 에이전트: 사용자가 고른 것, 없으면 세션이 가장 많은 것.
  askerNow() {
    const ok = this.askers;
    if (!ok.length) return null;
    if (ok.includes(this.asker)) return this.asker;
    const n = {};
    for (const s of this.list) n[s.app] = (n[s.app] ?? 0) + 1;
    return ok.slice().sort((a, b) => (n[b] ?? 0) - (n[a] ?? 0))[0];
  }

  setAsker(who) {
    this.asker = who;
    setShared(MOD + ".asker", who);
  }

  // 찾는 작업을 에이전트에게 묻는다. 적은 글이 없으면 어떻게 묻는지 안내를 보인다.
  // 살펴볼 범위는 왼쪽에서 고른 조건에 맞는 세션이다(keys 를 주면 그 세션들).
  askAgent(cx, text, keys) {
    const who = this.askerNow(), q = (text ?? this.q).trim(), scope = keys ?? this.scopeKeys();
    if (!who) return;
    this.at = 0;
    this.reveal = "top";
    this.questSeq += 1;
    if (!q) { this.quest = { st: "intro" }; this.input.focus(); return; }
    if (q !== this.q.trim()) { this.q = q; this.input.set_value(q); }
    const seq = this.questSeq;
    this.quest = { st: "busy", q, who, n: Math.min(scope.length, ASK_MAX), began: Date.now() };
    cx.spawn(async (cx) => {
      const got = await ask(["ask", JSON.stringify({ q, with: who, keys: scope.slice(0, ASK_MAX) })], 130000);
      if (seq !== this.questSeq) return;
      this.quest = got?.ok ? { st: "done", q, who, n: got.n ?? 0, say: got.say ?? "", picks: Array.isArray(got.picks) ? got.picks : [] }
        : { st: "fail", q, who, why: got?.why ?? "error" };
      this.at = 0;
      this.reveal = "top";
      cx.notify();
    });
  }

  // Enter: 가리키는 세션을 연다. 맞는 세션이 없거나 안내 화면이면 에이전트에게 묻는다. ⌘Enter 는 늘 묻는다.
  submit(e, cx) {
    const st = this.quest?.st;
    if (st === "busy") return;
    if (e?.secondary || st === "intro" || st === "fail") return this.askAgent(cx);
    if (this.picked) return this.open(this.picked);
    if (!st && this.q.trim()) this.askAgent(cx);
  }

  toggleSel(key) {
    if (this.sel.has(key)) this.sel.delete(key); else this.sel.add(key);
    this.mergeErr = "";
  }

  clearSel() {
    this.sel.clear();
    this.picking = false;
    this.mergeErr = "";
  }

  // 고른 세션들을 새 세션 하나로 합친다. 세션마다 요청과 결과를 글로 정리하고(hub.py merge),
  // 그 글을 읽고 이어 가는 새 세션을 연다. 고른 세션은 그대로 둔다.
  merge(cx, m) {
    if (this.merging) return;
    this.merging = true;
    this.mergeErr = "";
    cx.spawn(async (cx) => {
      let done = false;
      try {
        const got = await ask(["merge", JSON.stringify({ keys: m.keys, with: m.who, cwd: m.cwd, names: m.names })], 300000);
        if (got?.ok && got.line) {
          const place = placeOf(m.anchor ?? { machine: null }), argv = ["sh", "-c", 'exec "${SHELL:-/bin/sh}" -ic "$1"', "sh", got.line];
          if (place.space) run("tab.new", { space: place.space.id, folder: got.cwd, name: m.name, argv });
          else run("space.new", { name: place.name, folder: got.cwd, tab: m.name, machine: "", argv });
          setShared(MOD + ".poke", Date.now());
          done = true;
        } else this.mergeErr = TXT.mergeFail;
      } finally {
        this.merging = false;
        if (done) { try { if (this.overlay) closeOverlay(this.overlay); } catch {} }
        else cx.notify();
      }
    });
  }

  // 기록을 읽는다. fresh 면 터미널부터 다시 살핀다(몇 초 걸린다).
  reload(cx, fresh) {
    if (fresh) { if (this.syncing) return; this.syncing = true; }
    const args = fresh ? ["sync", "--now", JSON.stringify(windowsNow())] : ["list"];
    cx.spawn(async (cx) => {
      try {
        const got = await ask(args, fresh ? 120000 : 15000);
        if (got && Array.isArray(got.sessions)) { this.list = got.sessions; this.home = got.home ?? ""; if (Array.isArray(got.askers)) this.askers = got.askers; }
        if (got || fresh) this.loaded = true;
      } finally {
        if (fresh) this.syncing = false;
        cx.notify();
      }
    });
  }

  open(s) {
    if (!s) return;
    openOverlay({ mod: MOD, kind: "dialog", width: 680, height: 0.84, props: { role: "detail", key: s.key, session: s, home: this.home, hub: this.overlay } });
  }

  // 줄의 단추: 열려 있으면 그 터미널로 가고, 닫혔으면 바로 이어서 연다.
  quick(cx, s, live) {
    this.acted = Date.now();
    const shut = () => { try { if (this.overlay) closeOverlay(this.overlay); } catch {} };
    if (live) { run("agent.focus", { terminal: s.address }); return shut(); }
    cx.spawn(async () => { await resumeSession(s); shut(); });
  }

  renderHub(cx) {
    const t = theme(), now = Date.now(), f = this.f;
    const rev = shared(MOD + ".rev") ?? 0;
    if (rev !== this.rev && !checking()) { this.rev = rev; this.reload(cx, false); }
    const green = t.ansi2 ?? t.done;

    // 세션마다 상태, 마지막으로 일한 때, 폴더를 붙이고, 찾는 말과 거르기를 건다.
    const folders = folderInfo(this.list, this.home);
    const all = this.list.map((s) => withState(s, now));
    // 에이전트에게 묻는 동안에는 적은 글로 거르지 않는다(그 글은 물음이다).
    const quest = this.quest, who = this.askerNow();
    const words = quest ? [] : this.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const found = words.length ? all.filter((x) => { const h = hay(x.s); return words.every((w) => h.includes(w)); }) : all;
    const test = {};
    for (const k of Object.keys(TEST)) test[k] = (x, v) => TEST[k](x, v, now);
    const pass = (x, skip) => Object.keys(test).every((k) => k === skip || f[k] == null || test[k](x, f[k]));
    // 거르기 옆의 개수는 그 거르기만 뺀 나머지 조건으로 센다(고르면 몇 개가 나오는지).
    const bases = {};
    const base = (k) => (bases[k] ??= found.filter((x) => pass(x, k)));
    const shown = found.filter((x) => pass(x, null)).sort((a, b) => b.at - a.at);
    const active = Object.keys(f).filter((k) => f[k] != null);
    const labelOf = (k, v) => (k === "state" ? (v === "live" ? TXT.live : TXT.closed) : k === "folder" ? folders[v]?.name ?? TXT.noFolderName
      : k === "app" ? OWNER[v] ?? v : k === "since" ? TXT[v] : k === "space" ? v : v || TXT.here);

    // 왼쪽: 거르기. 폴더는 최근에 일한 곳부터 몇 개만 보이고 나머지는 펼친다.
    const per = {};
    for (const x of base("folder")) { const g = (per[x.fk] ??= { fk: x.fk, n: 0, at: 0 }); g.n += 1; g.at = Math.max(g.at, x.at); }
    if (f.folder != null && !per[f.folder]) per[f.folder] = { fk: f.folder, n: 0, at: 0 };
    const total = {}, spaceN = {};
    for (const x of all) { total[x.fk] = (total[x.fk] ?? 0) + 1; if (x.s.space_name) spaceN[x.s.space_name] = (spaceN[x.s.space_name] ?? 0) + 1; }
    let folderOpts = Object.values(per).sort((a, b) => (total[b.fk] ?? 0) - (total[a.fk] ?? 0) || b.at - a.at);
    const extra = Math.max(0, folderOpts.length - FOLDERS);
    if (extra && !this.wide) {
      const keep = folderOpts.slice(0, FOLDERS), sel = folderOpts.find((o) => o.fk === f.folder);
      if (sel && !keep.includes(sel)) keep.push(sel);
      folderOpts = keep;
    }
    const spaceOpts = Object.keys(spaceN).sort((a, b) => spaceN[b] - spaceN[a]).slice(0, SPACES);
    if (f.space != null && !spaceOpts.includes(f.space)) spaceOpts.push(f.space);
    const apps = Object.keys(OWNER).filter((a) => all.some((x) => x.s.app === a));
    const machines = [...new Set(all.map((x) => x.s.machine ?? ""))].sort();

    const dot = (color) => div().size(7).flex_none().rounded(4).bg(color);
    const railHead = (text) => div().flex_none().px(10).pt(14).pb(5).text_size(11).font_semibold().text_color(t.dim).child(text);
    const opt = (id, k, v, label, lead, tip) => {
      const on = f[k] === v, n = on ? 0 : base(k).filter((x) => test[k](x, v)).length;
      return h_flex().id("opt-" + id).h(28).px(10).gap(8).flex_none().items_center().rounded(8).cursor_pointer().text_size(12.5)
        .text_color(on ? t.foreground : n ? t.muted : t.dim).when(on, (el) => el.bg(t.background).font_medium())
        .hover((st) => st.bg(on ? t.background : t.selected))
        .when(Boolean(tip), (el) => el.tooltip(tip ?? ""))
        .on_click((_e, cx) => { this.pickFilter(k, v, cx); cx.notify(); })
        .when(Boolean(lead), (el) => el.child(lead ?? div()))
        .child(div().flex_1().min_w(0).truncate().child(label))
        .child(on ? ic("x", 11, t.muted) : div().flex_none().text_size(11).text_color(t.dim).child(String(n)));
    };
    const rail = v_flex().id("hub-rail").w(212).h_full().flex_none().min_h(0).overflow_y_scrollbar().px(6).pb(8).rounded(12).bg(t.raised)
      .child(railHead(TXT.hState))
      .child(opt("st-live", "state", "live", TXT.live, dot(green)))
      .child(opt("st-closed", "state", "closed", TXT.closed, dot(t.dim)))
      .child(railHead(TXT.hFolder))
      .children(folderOpts.map((o, i) => {
        const info = folders[o.fk] ?? { name: TXT.noFolderName, path: "", machine: null };
        return opt("fd-" + i, "folder", o.fk, info.name, ic(info.machine ? "server" : "folder", 12, t.dim), [info.machine, info.path].filter(Boolean).join(" · "));
      }))
      .when(extra > 0, (el) => el.child(h_flex().id("opt-folders").h(26).px(10).flex_none().items_center().rounded(8).cursor_pointer()
        .text_size(11.5).text_color(t.dim).hover((st) => st.text_color(t.foreground))
        .on_click((_e, cx) => { this.wide = !this.wide; cx.notify(); })
        .child(this.wide ? TXT.fewerFolders : TXT.moreFolders(extra))))
      .when(spaceOpts.length > 1 || f.space != null, (el) => el.child(railHead(TXT.hSpace))
        .children(spaceOpts.map((v, i) => opt("sp-" + i, "space", v, v, ic("tab", 12, t.dim)))))
      .child(railHead(TXT.hAgent))
      .children(apps.map((a) => opt("ap-" + a, "app", a, OWNER[a], FACE[a] ? image(FACE[a]).w(14).h(14).flex_none() : ic("bot", 13, t.muted))))
      .child(railHead(TXT.hSince))
      .children(["today", "week", "month"].map((v) => opt("si-" + v, "since", v, TXT[v])))
      .when(machines.length > 1, (el) => el.child(railHead(TXT.hMachine))
        .children(machines.map((m, i) => opt("mc-" + i, "machine", m, m || TXT.here, ic(m ? "server" : "terminal", 12, t.dim)))));

    // 오른쪽: 목록. 폴더를 골랐으면 날짜로 묶는다(묶을 폴더가 하나뿐이다).
    // 폴더별에서는 폴더마다 최근 몇 개만 보이고, 나머지는 그 폴더를 골라서 본다.
    const mode = f.folder != null ? "day" : this.group;
    const kids = [], pick = [];
    let cut = 0;
    const add = (x, card) => { if (pick.length >= MAX_ROWS) { cut += 1; return; } kids.push({ row: x, k: pick.length, card }); pick.push(x); };
    if (quest) {
      // 에이전트가 고른 세션을 고른 순서대로 놓는다(고른 까닭을 함께 보인다).
      const byKey = {};
      for (const x of all) byKey[x.s.key] = x;
      for (const p of quest.st === "done" ? quest.picks : []) {
        const x = byKey[p.key];
        if (x) { kids.push({ row: x, k: pick.length, card: true, why: p.why || "", first: pick.length === 0, top: true }); pick.push(x); }
      }
      if (kids.length) kids[kids.length - 1].end = true;
    } else if (mode === "folder") {
      const groups = [], seen = {};
      for (const x of shown) { if (!seen[x.fk]) groups.push(seen[x.fk] = { fk: x.fk, rows: [] }); seen[x.fk].rows.push(x); }
      const cap = groups.length > 1 && !words.length ? PER_FOLDER : Infinity;
      for (const g of groups) {
        if (pick.length >= MAX_ROWS) { cut += g.rows.length; continue; }
        kids.push({ folder: g, top: kids.length === 0 });
        g.rows.slice(0, cap).forEach((x) => add(x, true));
        if (g.rows.length > cap) kids.push({ rest: g.rows.length, fk: g.fk });
        kids[kids.length - 1].end = true;
      }
    } else {
      const n = {};
      for (const x of shown) { x.day = dayName(x.at, now); n[x.day] = (n[x.day] ?? 0) + 1; }
      let last = null;
      for (const x of shown) {
        if (x.day !== last && pick.length < MAX_ROWS) { last = x.day; kids.push({ day: x.day, n: n[x.day], top: kids.length === 0 }); }
        add(x, false);
      }
    }
    this.at = Math.max(0, Math.min(this.at, pick.length - 1));
    this.picked = pick[this.at]?.s ?? null;
    if (this.reveal) {
      const to = this.reveal === "top" ? 0 : kids.findIndex((c) => c.k === this.at);
      this.reveal = null;
      if (to >= 0 && kids.length && !quest) this.scroll.scroll_to_item(to);
    }

    const selecting = this.picking || this.sel.size > 0;
    const tile = (app, bg) => h_flex().size(32).flex_none().items_center().justify_center().rounded(10).bg(bg)
      .child(FACE[app] ? image(FACE[app]).w(18).h(18).flex_none() : ic("bot", 16, t.muted));
    const mark = (state) => state === "live"
      ? h_flex().flex_none().gap(5).items_center().child(dot(green)).child(div().text_size(11.5).font_medium().child(TXT.stLive))
      : state === "opening"
      ? h_flex().flex_none().gap(5).items_center().child(ic("ring", 11, t.working).spin(900)).child(div().text_size(11.5).text_color(t.working).child(TXT.stOpening))
      : div().flex_none().text_size(11.5).text_color(t.dim).child(TXT.stAway);
    const meta = (icon, text) => h_flex().flex_none().gap(4).items_center().child(ic(icon, 11, t.dim)).child(div().text_size(11.5).text_color(t.muted).child(text));
    // 폴더 묶음은 한 면으로 잇는다: 머리가 위 모서리를, 마지막 줄이 아래 모서리를 둥글린다.
    const slab = (c, el) => div().flex_none().px(4).bg(t.raised)
      .when(Boolean(c.folder) || Boolean(c.first), (w) => w.rounded_t(12).pt(4).when(!c.top, (v) => v.mt(12)))
      .when(Boolean(c.end), (w) => w.rounded_b(12).pb(4))
      .child(el);
    // 폴더 묶음의 머리: 폴더 이름, 경로, 세션 수. 누르면 그 폴더만 본다.
    const folderHead = (c, i) => {
      const g = c.folder, info = folders[g.fk] ?? { name: TXT.noFolderName, path: "", machine: null };
      return slab(c, h_flex().id("grp-" + i).h(34).pl(8).pr(10).gap(8).items_center().min_w(0).rounded(9).cursor_pointer()
        .hover((st) => st.bg(t.background))
        .on_click((_e, cx) => { this.pickFilter("folder", g.fk, cx); cx.notify(); })
        .child(ic("folder", 14, t.muted))
        .child(div().flex_none().text_size(13).font_semibold().child(info.name))
        .child(div().flex_1().min_w(0).truncate().text_size(11.5).text_color(t.dim).child(info.path === info.name ? "" : info.path))
        .when(Boolean(info.machine), (el) => el.child(meta("server", info.machine ?? "")))
        .child(div().flex_none().text_size(11.5).text_color(t.muted).child(String(g.rows.length))));
    };
    const dayHead = (c, i) => h_flex().id("day-" + i).h(26).mt(c.top ? 0 : 12).px(8).gap(8).flex_none().items_center()
      .child(div().flex_none().text_size(11.5).font_semibold().text_color(t.muted).child(c.day))
      .child(div().flex_none().text_size(11.5).text_color(t.dim).child(String(c.n)));
    const restRow = (c, i) => slab(c, h_flex().id("rest-" + i).h(32).pl(52).pr(10).gap(5).items_center().rounded(9).cursor_pointer()
      .text_size(12).text_color(t.muted).hover((st) => st.bg(t.background).text_color(t.foreground))
      .on_click((_e, cx) => { this.pickFilter("folder", c.fk, cx); cx.notify(); })
      .child(TXT.rest(c.rest)).child(ic("chevron-right", 11, t.dim)));
    // 세션 한 줄: 이름, 그 아래 에이전트 · 무슨 작업 · 폴더 · 스페이스 › 탭 · 컴퓨터, 오른쪽에 상태와 마지막으로 일한 때.
    // 마우스를 올리면 단추가 나온다(이어서 하기 또는 터미널로 가기). 줄을 누르면 상세 창이 열린다.
    const item = (c, i) => {
      const x = c.row, k = c.k, card = Boolean(c.card), s = x.s, name = nameOf(s), live = x.state !== "closed", info = folders[x.fk];
      const why = c.why ?? null, found = why != null; // 에이전트가 고른 줄
      const chosen = this.sel.has(s.key);
      const what = [titleOf(s), s.topic].find((v) => v && v !== name) ?? "";
      const place = [s.space_name, s.tab_named && s.tab_name !== name ? s.tab_name : ""].filter(Boolean).join(" › ");
      const metas = [];
      if ((!card || found) && f.folder == null && info) metas.push(meta("folder", info.name));
      if (place) metas.push(meta("tab", place));
      if (s.machine && (!card || found)) metas.push(meta("server", s.machine));
      const lit = k === this.at || this.hov === s.key;
      const hot = (found || this.hov === s.key) && (live ? Boolean(s.address) : canResume(s));
      const lead = Boolean(c.first); // 가장 그럴듯한 것: 단추를 도드라지게
      const row = h_flex().id("row-" + i).h(found ? 78 : 54).px(8).gap(12).flex_none().items_center().rounded(10).cursor_pointer()
        .when(k === this.at, (el) => el.bg(card ? t.background : t.selected))
        .hover((st) => st.bg(card ? t.background : t.hover))
        .on_hover((on, cx) => { if (on) this.hov = s.key; else if (this.hov === s.key) this.hov = null; cx.notify(); })
        .on_click((_e, cx) => { if (Date.now() - this.acted < 400) return; this.at = k; if (selecting) this.toggleSel(s.key); else this.open(s); cx.notify(); })
        .child(!selecting ? tile(s.app, card === lit ? t.raised : t.background)
          : h_flex().size(32).flex_none().items_center().justify_center().rounded(10).bg(chosen ? t.solid : card === lit ? t.raised : t.background)
            .child(chosen ? ic("check", 15, t.solid_foreground) : ic("box", 16, t.dim)))
        .child(v_flex().flex_1().min_w(0).gap(4)
          .child(div().truncate().text_size(13.5).font_medium().child(name))
          .when(Boolean(why), (el) => el.child(div().truncate().text_size(12).child(why ?? "")))
          .child(h_flex().gap(10).min_w(0).overflow_hidden().items_center()
            .child(div().min_w(0).truncate().text_size(11.5).text_color(t.muted).child((OWNER[s.app] ?? s.app) + (what ? " · " + what : "")))
            .children(metas)))
        .child(h_flex().flex_none().gap(10).items_center()
          .when(hot && !selecting, (el) => el.child(h_flex().id("go-" + i).h(26).pl(9).pr(11).gap(5).flex_none().items_center().rounded(13).bg(lead ? t.solid : found ? tint(t.foreground, 0.07) : card ? t.raised : t.background)
            .text_size(11.5).font_medium().text_color(lead ? t.solid_foreground : t.foreground).cursor_pointer().hover((st) => st.bg(lead ? tint(t.solid, 0.86) : t.selected))
            .on_click((_e, cx) => { cx.stop_propagation(); this.quick(cx, s, live); })
            .child(ic(live ? "go" : "play", 10, lead ? t.solid_foreground : t.foreground)).child(live ? TXT.goto : TXT.resume)))
          .when(live, (el) => el.child(mark(x.state)))
          .child(div().flex_none().text_size(11.5).text_color(t.dim).child(ago(x.at, now))))
        .child(ic("chevron-right", 13, t.dim));
      return card ? slab(c, row) : row;
    };
    const face = (app, size) => (FACE[app] ? image(FACE[app]).w(size).h(size).flex_none() : ic("bot", size, t.muted));
    const calm = (id, text, click, lead) => h_flex().id(id).h(26).px(10).gap(6).flex_none().items_center().rounded(13).bg(t.raised).cursor_pointer()
      .text_size(11.5).text_color(t.muted).hover((st) => st.bg(t.selected).text_color(t.foreground)).on_click(click)
      .when(Boolean(lead), (el) => el.child(lead ?? div())).child(text);
    const strong = (id, text, click, lead) => h_flex().id(id).h(30).pl(12).pr(14).gap(7).flex_none().items_center().rounded(15).cursor_pointer()
      .bg(t.solid).text_color(t.solid_foreground).text_size(12).font_medium().hover((st) => st.bg(tint(t.solid, 0.86))).on_click(click)
      .when(Boolean(lead), (el) => el.child(lead ?? div())).child(div().max_w(460).truncate().child(text));
    const seg = (id, text, on, click) => h_flex().id("seg-" + id).h(24).px(10).flex_none().items_center().rounded(7).cursor_pointer()
      .text_size(12).bg(on ? t.background : t.raised).text_color(on ? t.foreground : t.muted)
      .when(on, (el) => el.font_medium()).hover((st) => st.text_color(t.foreground)).on_click(click).child(text);
    const setGroup = (v) => (_e, cx) => { this.group = v; setShared(MOD + ".group", v); this.at = 0; this.reveal = "top"; this.input.focus(); cx.notify(); };
    const chip = (k) => h_flex().id("chip-" + k).h(24).pl(9).pr(7).gap(5).flex_none().items_center().rounded(12).bg(t.raised).cursor_pointer()
      .text_size(11.5).hover((st) => st.bg(t.hover)).on_click((_e, cx) => { this.pickFilter(k, f[k], cx); cx.notify(); })
      .child(div().max_w(150).truncate().child(labelOf(k, f[k]))).child(ic("x", 10, t.muted));
    const clearBtn = (id) => h_flex().id(id).h(24).px(8).flex_none().items_center().rounded(12).cursor_pointer().text_size(11.5).text_color(t.muted)
      .hover((st) => st.text_color(t.foreground)).on_click((_e, cx) => { this.clearFilters(cx); cx.notify(); }).child(TXT.clear);
    const blank = (name, text, hint, more) => v_flex().flex_1().min_h(0).pb(40).gap(10).items_center().justify_center()
      .child(h_flex().size(44).flex_none().items_center().justify_center().rounded(22).bg(t.raised).child(name === "ring" ? ic(name, 22, t.dim).spin(900) : ic(name, 22, t.dim)))
      .child(div().text_size(13).text_color(t.muted).child(text))
      .when(Boolean(hint), (el) => el.child(div().text_size(12).text_color(t.dim).child(hint ?? "")))
      .when(Boolean(more), (el) => el.child(more ?? div()));

    const listHead = h_flex().flex_none().h(30).pl(10).pr(10).mb(6).gap(8).items_center()
      .child(div().flex_none().text_size(12).text_color(t.muted).child(TXT.count(shown.length, all.length)))
      .child(h_flex().flex_1().min_w(0).gap(6).overflow_hidden().items_center()
        .children(active.map(chip))
        .when(active.length > 1, (el) => el.child(clearBtn("clear-all"))))
      .when(!selecting, (el) => el.child(h_flex().id("sel-mode").h(26).px(10).gap(6).flex_none().items_center().rounded(13).cursor_pointer().text_size(11.5)
        .bg(t.raised).text_color(t.muted).hover((st) => st.bg(t.selected).text_color(t.foreground))
        .on_click((_e, cx) => { this.picking = true; this.input.focus(); cx.notify(); })
        .child(ic("merge", 11, t.muted)).child(TXT.selStart)))
      .when(f.folder == null, (el) => el.child(h_flex().p(3).gap(2).flex_none().rounded(10).bg(t.raised)
        .child(seg("folder", TXT.byFolder, this.group === "folder", setGroup("folder")))
        .child(seg("day", TXT.byDay, this.group === "day", setGroup("day")))));

    // ---- 에이전트에게 묻기: 검색 칸의 단추, 그리고 목록 자리에 들어가는 안내 · 살펴보는 중 · 고른 세션 · 못 찾음 · 실패.
    const askPill = !who ? null : h_flex().id("ask-pill").h(26).pl(8).pr(11).gap(6).flex_none().items_center().rounded(13).cursor_pointer()
      .bg(quest ? t.selected : t.background).text_size(11.5).font_medium().text_color(t.foreground).hover((st) => st.bg(t.selected))
      .tooltip(TXT.askTip(OWNER[who])).on_click((_e, cx) => { this.askAgent(cx); cx.notify(); })
      .child(face(who, 13)).child(TXT.askOther(OWNER[who]));
    const noneMore = h_flex().gap(6).items_center()
      .when(Boolean(who) && Boolean(this.q.trim()), (el) => el.child(strong("none-ask", TXT.askOther(OWNER[who] ?? ""), (_e, cx) => { this.askAgent(cx); cx.notify(); })))
      .when(active.length > 0, (el) => el.child(clearBtn("clear-none")));
    let questPane = null;
    if (quest) {
      const asked = quest.who ?? who, others = this.askers.filter((a) => a !== asked);
      const back = (_e, cx) => { this.dropQuest(true); this.input.focus(); cx.notify(); };
      const askWith = (a) => calm("ask-" + a, TXT.askOther(OWNER[a]), (_e, cx) => { this.setAsker(a); this.askAgent(cx, quest.q ?? null); cx.notify(); }, face(a, 13));
      const whoSeg = h_flex().p(3).gap(2).flex_none().rounded(10).bg(t.raised)
        .children(this.askers.map((a) => h_flex().id("who-" + a).h(24).px(9).gap(6).flex_none().items_center().rounded(7).cursor_pointer().text_size(12)
          .bg(a === who ? t.background : t.raised).text_color(a === who ? t.foreground : t.muted).when(a === who, (el) => el.font_medium())
          .hover((st) => st.text_color(t.foreground)).on_click((_e, cx) => { this.setAsker(a); this.input.focus(); cx.notify(); })
          .child(face(a, 13)).child(OWNER[a])));
      const head = h_flex().flex_none().h(30).pr(10).mb(6).gap(8).items_center()
        .child(calm("ask-back", TXT.askBack, back, ic("back", 11, t.muted)))
        .child(div().flex_1())
        .when(quest.st === "intro" && this.askers.length > 1, (el) => el.child(div().flex_none().text_size(11.5).text_color(t.dim).child(TXT.askWho)).child(whoSeg));
      let body;
      if (quest.st === "intro") {
        // 안내: 무엇을 적으면 되는지와, 눌러서 바로 물어볼 수 있는 보기(사용자의 세션에서 만든다).
        const mine = all.filter((x) => pass(x, null)).sort((a, b) => b.at - a.at), examples = [];
        if (mine.length) examples.push(mine.some((x) => dayGap(x.at, now) === 1) ? TXT.exDay : TXT.exWeek);
        const topic = mine.slice(1).map((x) => x.s.topic || x.s.title || "").find((v) => v.length >= 6 && v.length <= 24);
        if (topic) examples.push(TXT.exTopic(topic));
        const per = {};
        for (const x of mine) per[x.fk] = (per[x.fk] ?? 0) + 1;
        const busiest = Object.keys(per).sort((a, b) => per[b] - per[a])[0];
        if (busiest && folders[busiest]?.path) examples.push(TXT.exFolder(folders[busiest].name));
        const exRow = (text, i) => h_flex().id("ex-" + i).h(38).pl(12).pr(10).gap(10).flex_none().items_center().rounded(9).cursor_pointer()
          .text_size(12.5).hover((st) => st.bg(t.background)).on_click((_e, cx) => { this.askAgent(cx, text); cx.notify(); })
          .child(ic("search", 12, t.dim)).child(div().flex_1().min_w(0).truncate().child(text)).child(ic("chevron-right", 12, t.dim));
        body = v_flex().flex_1().min_h(0).pr(10).pt(4).gap(16)
          .child(h_flex().flex_none().px(8).gap(12).items_start()
            .child(tile(who, t.raised))
            .child(v_flex().flex_1().min_w(0).gap(4)
              .child(div().text_size(14).font_semibold().child(TXT.askTitle))
              .child(div().whitespace_normal().text_size(12).line_height("19px").text_color(t.muted).child(TXT.askLead(OWNER[who], Math.min(mine.length, ASK_MAX))))))
          .when(Boolean(this.q.trim()), (el) => el.child(h_flex().flex_none().pl(52)
            .child(strong("ask-go", TXT.askGo(this.q.trim()), (_e, cx) => { this.askAgent(cx); cx.notify(); }))))
          .when(examples.length > 0, (el) => el.child(v_flex().flex_none().gap(6)
            .child(div().px(8).text_size(11).font_semibold().text_color(t.dim).child(TXT.askTry))
            .child(v_flex().p(4).rounded(12).bg(t.raised).children(examples.map(exRow)))));
      } else if (quest.st === "busy") {
        const secs = Math.max(0, Math.floor((now - quest.began) / 1000));
        body = v_flex().flex_1().min_h(0).pb(40).gap(10).items_center().justify_center()
          .child(h_flex().size(44).flex_none().items_center().justify_center().rounded(22).bg(t.raised).child(face(asked, 22)))
          .child(h_flex().gap(8).items_center().child(ic("ring", 13, t.muted).spin(900)).child(div().text_size(13).child(TXT.askBusy(OWNER[asked], quest.n))))
          .child(div().max_w(520).truncate().text_size(12).text_color(t.dim).child("「" + quest.q + "」 · " + TXT.askSecs(secs)))
          .child(calm("ask-stop", TXT.askStop, back));
      } else if (quest.st === "fail") {
        body = blank("alert", (TXT.askFail[quest.why] ?? TXT.askFail.error)(OWNER[asked]), "", h_flex().gap(6).items_center()
          .child(calm("ask-again", TXT.askAgain, (_e, cx) => { this.askAgent(cx, quest.q); cx.notify(); }))
          .children(others.map(askWith)));
      } else if (!pick.length) {
        // 못 찾았다: 에이전트가 한 말과, 범위를 넓히거나 다른 에이전트에게 묻는 길.
        const wide = (_e, cx) => { this.clearFilters(cx); cx.notify(); };
        body = blank("search", TXT.askNone, quest.say || TXT.askNoneHint, h_flex().gap(6).items_center()
          .when(active.length > 0, (el) => el.child(calm("ask-wide", TXT.askWide, wide)))
          .children(others.map(askWith)));
      } else {
        // 찾았다: 에이전트의 한 문장 답, 고른 세션(까닭과 바로 여는 단추), 다른 에이전트에게 묻는 길.
        body = v_flex().id("ask-list").flex_1().min_h(0).overflow_y_scrollbar().pr(10).pb(8).gap(12)
          .child(h_flex().flex_none().px(8).pt(2).gap(12).items_start()
            .child(tile(asked, t.raised))
            .child(v_flex().flex_1().min_w(0).gap(3)
              .child(div().whitespace_normal().text_size(13.5).line_height("20px").font_medium().child(quest.say || TXT.askFound(pick.length)))
              .child(div().text_size(11.5).text_color(t.dim).child(TXT.askFrom(OWNER[asked], quest.n)))))
          .child(v_flex().flex_none().children(kids.map((c, i) => item(c, i))))
          .child(h_flex().flex_none().px(8).gap(6).items_center()
            .when(pick.length >= 2 && !selecting, (el) => el.child(calm("ask-merge", TXT.mergePicks(pick.length),
              (_e, cx) => { for (const x of pick) this.sel.add(x.s.key); cx.notify(); }, ic("merge", 11, t.muted))))
            .when(others.length > 0, (el) => el
              .child(div().flex_none().ml(pick.length >= 2 && !selecting ? 8 : 0).mr(2).text_size(11.5).text_color(t.dim).child(TXT.askElse))
              .children(others.map(askWith))));
      }
      questPane = v_flex().flex_1().min_w(0).h_full().min_h(0).child(head).child(body);
    }

    // ---- 여러 세션을 새 세션으로 합치기: 고르는 동안 바닥에 막대가 나온다(몇 개 골랐나, 새 세션의 에이전트 · 폴더, 합치기).
    let mergeBar = null;
    this.mergeArgs = null;
    if (selecting) {
      const chosenRows = all.filter((x) => this.sel.has(x.s.key)).sort((a, b) => b.at - a.at), selN = chosenRows.length;
      // 새 세션을 열 폴더: 고른 세션의 폴더(이 컴퓨터에 있는 것) 가운데 고른다. 처음에는 세션이 가장 많은 폴더.
      const cwdN = {};
      for (const x of chosenRows) if (!x.s.machine && x.s.cwd && x.s.cwd_ok !== false) cwdN[x.s.cwd] = (cwdN[x.s.cwd] ?? 0) + 1;
      const cwds = Object.keys(cwdN).sort((a, b) => cwdN[b] - cwdN[a]).slice(0, 3);
      const mCwd = cwds.includes(this.mergeCwd) ? this.mergeCwd : cwds[0] ?? null;
      const mWho = this.askers.includes(this.mergeWith) ? this.mergeWith : who;
      const canMerge = selN >= 2 && selN <= MERGE_MAX && Boolean(mWho);
      const near = chosenRows.find((x) => !x.s.machine && x.s.cwd === mCwd)?.s;
      const anchor = near ? { machine: null, space: near.space, space_name: near.space_name, cwd: mCwd } : { machine: null };
      if (canMerge) {
        const names = {};
        for (const x of chosenRows) names[x.s.key] = nameOf(x.s);
        this.mergeArgs = { keys: chosenRows.map((x) => x.s.key), who: mWho, cwd: mCwd, names, name: TXT.mergeName(nameOf(chosenRows[0].s), selN - 1), anchor };
      }
      const pill = (id, on, click, tip) => h_flex().id(id).h(24).px(8).gap(6).flex_none().items_center().rounded(7).cursor_pointer().text_size(12)
        .bg(on ? t.raised : t.background).text_color(on ? t.foreground : t.muted).when(on, (el) => el.font_medium())
        .hover((st) => st.text_color(t.foreground)).tooltip(tip).on_click(click);
      mergeBar = h_flex().flex_none().mx(14).mt(2).mb(12).h(48).pl(14).pr(8).gap(10).items_center().rounded(12).bg(t.raised)
        .child(ic("check", 13, selN ? t.foreground : t.dim))
        .child(div().flex_none().text_size(12.5).font_medium().child(TXT.selCount(selN)))
        .when(selN < 2, (el) => el.child(div().flex_none().text_size(11.5).text_color(t.dim).child(TXT.selHint)))
        .when(selN > MERGE_MAX, (el) => el.child(div().flex_none().text_size(11.5).text_color(t.dim).child(TXT.selMany(MERGE_MAX))))
        .when(canMerge, (el) => el
          .child(div().flex_none().ml(6).text_size(11.5).text_color(t.dim).child(TXT.mergeTo))
          .child(h_flex().p(3).gap(2).flex_none().rounded(10).bg(t.background)
            .children(this.askers.map((a) => pill("mw-" + a, a === mWho, (_e, cx) => { this.mergeWith = a; cx.notify(); }, OWNER[a])
              .child(face(a, 13)).when(a === mWho, (w) => w.child(OWNER[a])))))
          .when(cwds.length === 1, (w) => w.child(meta("folder", baseOf(mCwd))))
          .when(cwds.length > 1, (w) => w
            .child(div().flex_none().ml(6).text_size(11.5).text_color(t.dim).child(TXT.mergeAt))
            .child(h_flex().p(3).gap(2).flex_none().rounded(10).bg(t.background)
              .children(cwds.map((c, i) => pill("mf-" + i, c === mCwd, (_e, cx) => { this.mergeCwd = c; cx.notify(); }, shortPath(c, this.home, null))
                .child(div().max_w(110).truncate().child(baseOf(c))))))))
        .child(div().flex_1().min_w(0).truncate().text_size(11.5).text_color(this.mergeErr ? t.foreground : t.dim)
          .child(this.mergeErr || (canMerge ? placeOf(anchor).text : "")))
        .child(h_flex().id("sel-clear").h(26).px(8).flex_none().items_center().rounded(13).cursor_pointer().text_size(11.5).text_color(t.muted)
          .hover((st) => st.text_color(t.foreground)).on_click((_e, cx) => { this.clearSel(); cx.notify(); }).child(selN ? TXT.selClear : TXT.selStop))
        .when(canMerge, (el) => el.child(strong("merge-go", this.merging ? TXT.merging : TXT.merge,
          (_e, cx) => { if (this.mergeArgs) this.merge(cx, this.mergeArgs); cx.notify(); },
          this.merging ? ic("ring", 12, t.solid_foreground).spin(900) : ic("merge", 12, t.solid_foreground)).tooltip(TXT.mergeTip)));
    }

    return v_flex().id(MOD + "-hub").track_focus(this.handle).size_full().min_h(0).bg(t.popover).text_color(t.foreground).text_size(13)
      .on_key_down((e, cx) => {
        if (!pick.length) return;
        if (e.key === "down") this.move(1);
        else if (e.key === "up") this.move(-1);
        else return;
        cx.stop_propagation();
        cx.notify();
      })
      // 머리: 이름과 한 줄 설명, 닫기.
      .child(h_flex().flex_none().pl(22).pr(16).pt(20).pb(14).gap(12).items_start()
        .child(image("mods/" + MOD + "/icon.png").w(28).h(28).flex_none())
        .child(v_flex().flex_1().min_w(0).gap(3)
          .child(div().text_size(17).line_height("24px").font_semibold().child(TXT.title))
          .child(div().whitespace_normal().text_size(12).line_height("18px").text_color(t.muted).child(TXT.lead)))
        .child(h_flex().id("hub-close").size(30).flex_none().items_center().justify_center().rounded(15).cursor_pointer().tooltip("닫기 (Esc)")
          .hover((s) => s.bg(t.hover)).on_click(() => { if (this.overlay) closeOverlay(this.overlay); })
          .child(ic("x", 15, t.muted))))
      // 검색.
      .child(h_flex().flex_none().mx(22).h(36).pl(12).pr(5).gap(8).items_center().rounded(10).bg(t.raised)
        .child(ic("search", 15, t.dim))
        .child(Input.new(this.input).flex_1().h_full().text_size(13).text_color(t.foreground))
        .when(Boolean(askPill), (el) => el.child(askPill ?? div())))
      // 왼쪽 거르기, 오른쪽 목록.
      .child(h_flex().flex_1().min_h(0).pl(22).pr(12).pt(12).gap(14).items_start()
        .child(rail)
        .child(questPane ?? v_flex().flex_1().min_w(0).h_full().min_h(0)
          .child(listHead)
          .child(!this.loaded ? blank("ring", TXT.loading, "")
            : !this.list.length ? blank("terminal", TXT.empty, TXT.emptyHint)
            : !pick.length ? blank("search", TXT.none, who && this.q.trim() ? TXT.noneAsk(OWNER[who]) : "", noneMore)
            : v_flex().id("hub-list").flex_1().min_h(0).overflow_y_scrollbar().track_scroll(this.scroll).pr(10).pb(8)
              .children(kids.map((c, i) => (c.folder ? folderHead(c, i) : c.day ? dayHead(c, i) : c.rest ? restRow(c, i) : item(c, i))))
              .when(cut > 0, (el) => el.child(div().flex_none().px(10).pt(10).pb(4).text_size(11.5).text_color(t.dim).child(TXT.more(cut)))))))
      // 바닥: 키 안내, 살피는 중.
      .child(mergeBar ?? h_flex().flex_none().h(34).px(22).gap(8).items_center().text_size(11.5).text_color(t.dim)
        .child(div().flex_none().child(who ? TXT.keysAsk : TXT.keys))
        .child(div().flex_1())
        .when(this.syncing && this.loaded, (el) => el.child(ic("ring", 12, t.dim).spin(900))));
  }

  // ---- 상세 창
  initDetail(given, cx) {
    this.overlay = given.overlay ?? null;
    this.hub = given.hub ?? null;       // 목록 창(이어 열면 함께 닫는다)
    this.key = given.key ?? "";
    this.s = given.session ?? null;     // 목록이 건넨 것으로 먼저 그리고, 다시 확인한 것으로 바꾼다
    this.home = given.home ?? "";
    this.checked = false;               // 대화 파일 · 폴더가 남아 있는지 확인했는가
    this.gone = false;
    this.reqs = null;                   // 최근 요청(최근 것부터). null 은 아직 읽지 않은 것
    this.more = false;
    this.readWhy = "";                  // 읽지 못한 까닭("failed" | "down")
    this.gist = "";
    this.model = "";
    this.named = false;                 // 요청 제목을 한 번 받아 봤는가
    this.copied = null;
    this.acting = false;
    this.handle = cx.focus_handle();
    if (checking()) return;
    this.handle.focus();
    cx.spawn(async (cx) => { for (;;) { if ((await nextCommand()) === "resume") this.resume(cx); } });
    // 목록이 건넨 경로로 최근 요청부터 읽고, 그동안 세션을 다시 확인한다(대화 파일 · 폴더가 남아 있는지).
    const had = this.s?.exists !== false ? this.s?.path ?? "" : "";
    if (had) this.read(cx);
    cx.spawn(async (cx) => {
      const got = await ask(["detail", this.key], 60000);
      if (got?.missing) this.gone = true;
      else if (got?.key) { this.s = got; this.home = got.home ?? this.home; this.checked = true; }
      cx.notify();
      if (!this.gone && this.s?.exists !== false && this.s?.path && this.s.path !== had) this.read(cx);
    });
  }

  far() { return this.s?.machine ? ["--on", this.s.machine] : []; }

  // 대화에서 요청을 읽는다(히스토리의 리더). 제목이 없는 요청이 있으면 한 번 받아 본다.
  read(cx) {
    const path = this.s.path;
    cx.spawn(async (cx) => {
      const r = await python(["-I", readerPy()].concat(this.far(), ["", path, "", ""]), 60000).catch(() => null);
      let got = null;
      try { got = JSON.parse(r?.stdout ?? ""); } catch {}
      if (got && Array.isArray(got.reqs)) {
        this.reqs = got.reqs.slice().reverse();
        this.more = Boolean(got.more);
        this.gist = got.gist || "";
        const main = (this.reqs[0]?.by ?? []).find((x) => x.main);
        this.model = main?.model && main.model !== "?" ? main.model : "";
        this.readWhy = "";
      } else {
        this.reqs = this.reqs ?? [];
        this.readWhy = got?.down ? "down" : "failed";
      }
      cx.notify();
      if (this.named || !this.reqs.slice(0, MAX_REQS).some((p) => p.topic == null)) return;
      this.named = true;
      const t = await python(["-I", readerPy()].concat(this.far(), ["--titles", "", path, ""]), 100000).catch(() => null);
      let names = null;
      try { names = JSON.parse(t?.stdout ?? ""); } catch {}
      if (!names?.titles) return;
      for (const p of this.reqs) if (names.titles[p.at] != null) p.topic = names.titles[p.at];
      if (names.gist) this.gist = names.gist;
      cx.notify();
    });
  }

  shut(all) {
    try { if (this.overlay) closeOverlay(this.overlay); } catch {}
    if (all) { try { if (this.hub) closeOverlay(this.hub); } catch {} }
  }

  copy(cx, what, text) {
    cx.write_to_clipboard(text);
    this.copied = what;
    cx.notify();
    cx.timer.after(1600, (cx) => { if (this.copied === what) { this.copied = null; cx.notify(); } });
  }

  // 이어서 하기: 열려 있으면 그 터미널로, 닫혔으면 새 탭(또는 새 스페이스)에서 그 대화를 이어 연다.
  resume(cx) {
    const s = this.s;
    if (!s || this.acting || this.gone) return;
    if (stateOf(s, Date.now()) !== "closed" && s.address) {
      run("agent.focus", { terminal: s.address });
      return this.shut(true);
    }
    if (this.checked && !canResume(s)) return;
    this.acting = true;
    cx.notify();
    cx.spawn(async () => {
      await resumeSession(s);
      this.shut(true);
    });
  }

  forget(cx) {
    cx.spawn(async () => {
      await ask(["forget", this.key], 15000);
      setShared(MOD + ".rev", Date.now());
      this.shut(false);
    });
  }

  // 요청 하나를 히스토리의 요청 창으로 연다.
  view(p, i) {
    const s = this.s, live = stateOf(s, Date.now()) === "live";
    openOverlay({ mod: "request-log", kind: "dialog", width: 780, height: 0.86,
      props: { role: "detail", agent: live ? s.address : s.machine ? s.machine + "/" : null, path: s.path, app: s.app, at: p.at, req: p, newest: i === 0 && live, summaries: true, model: "", browser: "" } });
  }

  renderDetail(cx) {
    const t = theme(), mono = settings().font_family, now = Date.now(), s = this.s;
    const frame = v_flex().id(MOD + "-detail").track_focus(this.handle).size_full().min_h(0).bg(t.popover).text_color(t.foreground).text_size(13)
      .on_key_down((e, cx) => { if (e.key === "enter") { this.resume(cx); cx.stop_propagation(); } });
    const closeBtn = h_flex().id("detail-close").size(30).flex_none().items_center().justify_center().rounded(15).cursor_pointer().tooltip("닫기 (Esc)")
      .hover((st) => st.bg(t.hover)).on_click(() => this.shut(false)).child(ic("x", 15, t.muted));
    if (!s || this.gone) {
      return frame.child(h_flex().flex_none().px(16).pt(16).child(div().flex_1()).child(closeBtn))
        .child(v_flex().flex_1().pb(40).gap(10).items_center().justify_center()
          .child(h_flex().size(44).items_center().justify_center().rounded(22).bg(t.raised).child(ic("alert", 22, t.dim)))
          .child(div().text_size(13).text_color(t.muted).child(TXT.gone)));
    }
    const state = stateOf(s, now), open = state !== "closed", green = t.ansi2 ?? t.done;
    const name = nameOf(s), title = titleOf(s), gist = this.gist || s.gist || "";
    const where = [s.space_name, s.tab_name && (s.tab_named || !s.space_name) ? s.tab_name : s.tab_name ? "탭 " + s.tab_name : ""].filter(Boolean).join(" › ");
    const place = open ? null : placeOf(s);
    // 이어 열 수 없는 까닭(확인이 끝난 뒤에만).
    const blocked = open || !this.checked ? "" : s.exists === false ? TXT.noFile : s.cwd_ok === false ? TXT.noFolder : "";
    const stateText = state === "live" ? TXT.stLive : state === "away" ? TXT.stAway : state === "opening" ? TXT.stOpening : TXT.stClosed;

    const small = (id, icon, text, click) => h_flex().id(id).h(26).px(10).gap(5).flex_none().items_center().rounded(13).bg(t.background)
      .text_size(11.5).text_color(t.muted).cursor_pointer().hover((st) => st.bg(t.selected)).on_click(click)
      .child(ic(icon, 11, t.muted)).child(text);
    const fact = (label, value, more) => h_flex().gap(12).items_start().min_h(22)
      .child(div().w(88).flex_none().pt(2).text_size(12).text_color(t.muted).child(label))
      .child(value)
      .when(Boolean(more), (el) => el.child(more ?? div()));
    const text = (v, opt) => div().flex_1().min_w(0).whitespace_normal().text_size(13).line_height("20px").when(Boolean(opt?.mono), (el) => el.font_family(mono).text_size(12)).when(Boolean(opt?.dim), (el) => el.text_color(t.muted)).child(v);
    const facts = [
      fact(TXT.fAgent, text([OWNER[s.app] ?? s.app, this.model ? modelName(this.model) : ""].filter(Boolean).join(" · "))),
      fact(TXT.fFolder, text(shortPath(s.cwd, this.home, s.machine) || "/")),
      fact(TXT.fMachine, text(s.machine ?? TXT.here)),
      where ? fact(TXT.fWhere, text(where)) : null,
      act(s) ? fact(TXT.fLast, text(stamp(act(s), now))) : null,
      title ? fact(TXT.fName, text(title)) : null,
      fact(TXT.fId, text(s.id, { mono: true }), small("copy-id", this.copied === "id" ? "check" : "copy", this.copied === "id" ? TXT.copied : TXT.copyId, (_e, cx) => this.copy(cx, "id", s.id))),
      fact(TXT.fCmd, text(s.full, { mono: true }), small("copy-cmd", this.copied === "cmd" ? "check" : "copy", this.copied === "cmd" ? TXT.copied : TXT.copyCmd, (_e, cx) => this.copy(cx, "cmd", s.full))),
    ].filter(Boolean);

    const shownReqs = (this.reqs ?? []).slice(0, MAX_REQS);
    const reqRow = (p, i) => h_flex().id("rq-" + i).px(10).py(8).gap(12).items_center().rounded(9).cursor_pointer().hover((st) => st.bg(t.hover))
      .on_click(() => this.view(p, i))
      .child(div().w(92).flex_none().text_size(11.5).text_color(t.dim).child(stamp(new Date(p.at).getTime(), now)))
      .child(div().flex_1().min_w(0).truncate().text_size(13).text_color(p.topic ? t.foreground : t.muted).child(said(p)))
      .child(ic("chevron-right", 12, t.dim));
    const note = (icon, msg, spin) => h_flex().px(10).py(10).gap(8).items_center().text_size(12.5).text_color(t.muted)
      .child(spin ? ic(icon, 13, t.dim).spin(900) : ic(icon, 13, t.dim)).child(msg);
    const older = Math.max(0, (this.reqs ?? []).length - shownReqs.length);

    return frame
      // 머리: 에이전트, 이름, 상태.
      .child(h_flex().flex_none().pl(22).pr(16).pt(20).pb(4).gap(14).items_start()
        .child(h_flex().size(40).flex_none().items_center().justify_center().rounded(12).bg(t.raised)
          .child(FACE[s.app] ? image(FACE[s.app]).w(22).h(22).flex_none() : ic("bot", 20, t.muted)))
        .child(v_flex().flex_1().min_w(0).gap(4)
          .child(div().whitespace_normal().text_size(17).line_height("24px").font_semibold().child(name))
          .child(h_flex().gap(6).items_center().text_size(12).text_color(t.muted)
            .when(state === "live", (el) => el.child(div().size(6).flex_none().rounded(3).bg(green)))
            .child(div().flex_none().when(state === "live", (el) => el.text_color(t.foreground).font_medium()).child(stateText))
            .child(div().flex_none().text_color(t.dim).child("·"))
            .child(div().flex_1().min_w(0).truncate().child([OWNER[s.app] ?? s.app, tailOf(shortPath(s.cwd, this.home, s.machine), 44), s.machine ?? ""].filter(Boolean).join(" · ")))))
        .child(closeBtn))
      .child(v_flex().id("detail-body").flex_1().min_h(0).overflow_y_scrollbar().px(22).pt(12).pb(8).gap(16)
        // 무슨 작업이었나(히스토리가 쓴 한 문장).
        .when(Boolean(gist), (el) => el.child(div().whitespace_normal().text_size(13.5).line_height("22px").child(gist)))
        // 이어서 하기.
        .child(h_flex().gap(12).items_center()
          .child(h_flex().id("resume").h(36).pl(14).pr(16).gap(7).flex_none().items_center().rounded(18)
            .when(!blocked, (el) => el.bg(t.solid).text_color(t.solid_foreground).cursor_pointer().hover((st) => st.bg(tint(t.solid, 0.86))).on_click((_e, cx) => this.resume(cx)))
            .when(Boolean(blocked), (el) => el.bg(t.raised).text_color(t.dim))
            .text_size(13).font_medium()
            .child(this.acting ? ic("ring", 13, t.solid_foreground).spin(900) : ic(open ? "go" : "play", 13, blocked ? t.dim : t.solid_foreground))
            .child(this.acting ? TXT.opening : open ? TXT.goto : TXT.resume))
          .child(div().flex_1().min_w(0).whitespace_normal().text_size(12).line_height("18px").text_color(blocked ? t.blocked : t.muted)
            .child(blocked || (open ? TXT.liveAt(where) : place?.text ?? ""))))
        // 세션 정보.
        .child(v_flex().px(14).py(12).gap(8).rounded(12).bg(t.raised).children(facts))
        // 최근 요청.
        .child(v_flex().gap(2)
          .child(h_flex().px(2).pb(4).gap(8).items_center()
            .child(div().flex_none().text_size(11.5).font_semibold().text_color(t.muted).child(TXT.recent))
            .when((this.reqs ?? []).length > 0, (el) => el.child(div().flex_none().text_size(11.5).text_color(t.dim).child(String(this.reqs.length) + (this.more ? "+" : "")))))
          .when(this.reqs == null && s.exists !== false, (el) => el.child(note("ring", TXT.reading, true)))
          .when(this.reqs != null && Boolean(this.readWhy), (el) => el.child(note("alert", this.readWhy === "down" ? TXT.readDown(s.machine ?? "") : TXT.readFailed, false)))
          .when(this.reqs != null && !this.readWhy && !shownReqs.length, (el) => el.child(note("message", TXT.noReqs, false)))
          .when(s.exists === false, (el) => el.child(note("alert", TXT.noFile, false)))
          .children(shownReqs.map(reqRow))
          .when(older > 0, (el) => el.child(div().px(10).pt(6).text_size(11.5).text_color(t.dim).child(TXT.moreReqs(older))))))
      // 바닥: 목록에서 지우기(닫은 세션만).
      .child(h_flex().flex_none().px(22).pt(8).pb(14).gap(8).items_center()
        .when(!open, (el) => el.child(h_flex().id("forget").h(28).px(10).gap(6).flex_none().items_center().rounded(14).cursor_pointer()
          .text_size(12).text_color(t.muted).hover((st) => st.bg(t.hover)).on_click((_e, cx) => this.forget(cx))
          .child(ic("trash", 12, t.muted)).child(TXT.forget))
          .child(div().flex_none().text_size(11.5).text_color(t.dim).child(TXT.forgetTip)))
        .child(div().flex_1()));
  }

  render(cx) {
    if (this.role === "hub") return this.renderHub(cx);
    if (this.role === "detail") return this.renderDetail(cx);
    return this.toggle(cx);
  }
}

// 모델 이름을 읽기 쉽게: "claude-fable-5-2" → "Fable 5.2", "gpt-6.2-astra" → "GPT-6.2 Astra".
function modelName(id) {
  let s = String(id ?? ""), tail = "";
  const room = /\[(\w+)\]$/.exec(s);
  if (room) { s = s.slice(0, room.index); tail = " (" + room[1].toUpperCase() + ")"; }
  const cap = (w) => w.split("-").filter(Boolean).map((x) => x[0].toUpperCase() + x.slice(1)).join(" ");
  let m = /^claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?:-\d{6,})?$/.exec(s);
  if (m) return cap(m[1]) + " " + m[2] + (m[3] ? "." + m[3] : "") + tail;
  m = /^gpt-([\d.]+)(?:-(.+))?$/.exec(s);
  if (m) return "GPT-" + m[1] + (m[2] ? " " + cap(m[2]) : "") + tail;
  m = /^gemini-([\d.]+)(?:-(.+))?$/.exec(s);
  if (m) return "Gemini " + m[1] + (m[2] ? " " + cap(m[2]) : "") + tail;
  return (/^[a-z]+$/.test(s) ? cap(s) : s) + tail;
}
