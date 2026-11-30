<h1 align="center">Near Control KR</h1>

<p align="center">
  Herdr에서 맡긴 일의 진행 상태를 보고, 닫은 세션을 찾아 다시 여는 한국어 키트입니다.<br>
  세션 관리, 히스토리 패널, 문서 보기, 한글 사이드바를 추가합니다.
</p>

<p align="center">
  <a href="CHANGELOG.md"><img alt="버전" src="https://img.shields.io/github/v/tag/bytrustu/near-control-kr?label=version&color=3159c9"></a>
  <img alt="macOS · Herdr 0.1.16 · 0.1.17" src="https://img.shields.io/badge/macOS-Herdr%200.1.16%20%C2%B7%200.1.17-4b5563">
  <img alt="Claude Code · Codex · Antigravity" src="https://img.shields.io/badge/agents-Claude%20Code%20%C2%B7%20Codex%20%C2%B7%20Antigravity-4b5563">
  <a href="LICENSE"><img alt="MIT" src="https://img.shields.io/badge/license-MIT-4b5563"></a>
</p>

<img src="docs/media/sessions.gif" alt="세션 관리 창에서 찾는 작업을 말로 적어 에이전트에게 묻고, 찾아 준 세션을 새 세션 하나로 합치는 화면" width="1440">

## 기능

| 기능 | 하는 일 |
| --- | --- |
| [세션 관리](#세션-관리) | 닫은 세션을 원래 스페이스와 폴더에서 다시 엽니다. |
| [에이전트에게 묻기](#에이전트에게-묻기) | 하던 일을 적으면 에이전트가 맞는 세션을 찾아 줍니다. |
| [새 세션으로 합치기](#새-세션으로-합치기) | 여러 세션을 새 세션 하나에서 이어 갑니다. |
| [히스토리 패널](#히스토리-패널) | 요청마다 진행 상태를 보여 줍니다. |
| [문서 보기](#문서-보기) | 에이전트가 만든 문서와 이미지를 Herdr 안에서 엽니다. |
| [한글 사이드바](#한글-사이드바) | 스페이스와 에이전트를 컴퓨터별로 묶어 보여 줍니다. |

Claude Code, Codex, Antigravity를 지원합니다.

## 설치

```sh
git clone https://github.com/bytrustu/near-control-kr.git
cd near-control-kr
sh install.sh
```

설치하면 탭 바 오른쪽에 「세션 관리」와 「히스토리」 버튼이 생깁니다. `ctrl-shift-l`을 누르면 원래 레이아웃으로 돌아갑니다.

| 하는 일 | 명령 |
| --- | --- |
| 업데이트 | `git pull && sh install.sh` |
| Herdr 기본 사이드바로 설치 | `sh install.sh --layout history` |
| 삭제 | `sh install.sh --remove` |

macOS용 Herdr와 Python 3.9 이상이 필요합니다. 자세한 조건은 [필요한 것](docs/guide.md#필요한-것)에 있습니다.

## 쓰는 법

### 세션 관리

탭 바의 「세션 관리」를 누르면 Herdr에서 실행한 세션이 모두 나옵니다. 터미널을 닫은 세션도 남아 있습니다.

- 찾기: 이름, 폴더, 세션 ID로 검색하거나 왼쪽 필터로 좁힙니다.
- 이어서 하기: 「이어서 하기」를 누르면 원래 스페이스와 폴더에서 대화가 다시 열립니다.

### 에이전트에게 묻기

세션 이름이 기억나지 않을 때 씁니다.

1. 검색 칸에 「매출 숫자 정리하던 작업들」처럼 찾는 작업을 적습니다.
2. `⌘Enter`를 누릅니다.
3. 에이전트가 맞는 세션을 최대 5개 골라 이유와 함께 보여 줍니다.

에이전트는 이 컴퓨터에 설치된 Claude Code, Codex, Antigravity 중에서 고릅니다.

### 새 세션으로 합치기

여러 세션에 나눠 하던 일을 새 세션 하나에서 이어 갑니다.

1. 목록 위의 「세션 합쳐서 진행하기」를 누릅니다.
2. 합칠 세션을 2~8개 고릅니다.
3. 아래에서 에이전트를 고르고 「새 세션으로 합치기」를 누릅니다.

고른 세션의 내용을 하나로 정리해 새 세션에 넘깁니다. 에이전트가 한 일과 남은 일을 보여 준 뒤 무엇부터 할지 묻습니다. 원래 세션은 그대로 남습니다.

### 히스토리 패널

<img src="docs/media/history.gif" alt="매출 보고서 요청이 히스토리에 추가되고 상태가 바뀌는 화면" width="1440">

에이전트에게 보낸 요청이 한 줄씩 쌓입니다. 상태는 「진행 중」, 「확인 기다림」, 「끝남」으로 바뀝니다. 끝난 요청에는 제목과 한 줄 요약이 붙습니다. 요청을 누르면 요약, 답변, 진행 과정, 바꾼 파일이 나옵니다.

### 문서 보기

<img src="docs/media/docview.gif" alt="히스토리의 문서 2 버튼으로 다른 컴퓨터의 HTML 문서를 여는 화면" width="1440">

히스토리 위쪽 「문서 N」을 누르면 에이전트가 만들거나 연 HTML, SVG, 이미지를 Herdr 안에서 엽니다. 다른 컴퓨터에서 만든 문서도 불러옵니다.

### 한글 사이드바

<img src="docs/media/sidebar.png" width="268" align="right" alt="컴퓨터별로 묶은 스페이스와 에이전트 목록">

스페이스를 컴퓨터별로 묶어 보여 줍니다. 에이전트는 확인이 필요한 것부터 나옵니다. 재부팅 후에는 「다시 열기」로 이전 대화를 이어 갑니다.

<br clear="all">

## 개인 정보

- API 키는 따로 필요 없습니다. 이 컴퓨터에 로그인된 에이전트 계정만 씁니다.
- 히스토리 제목과 요약은 요청과 답변 앞부분을 Claude Code에 보내 만듭니다.
- 「에이전트에게 묻기」는 세션 이름, 주제, 요약, 폴더 같은 목록 정보만 보냅니다. 대화 원문은 보내지 않습니다.
- 「새 세션으로 합치기」로 정리한 글은 이 컴퓨터에 본인만 읽을 수 있게 저장합니다.

## 더 알아보기

- [자세한 설명](docs/guide.md): 기능 상세, 설정, 동작 방식, 문제 해결
- [바뀐 것](CHANGELOG.md)
- [RECIPE.md](RECIPE.md): 다른 에이전트가 같은 키트를 만들 수 있는 명세

## 라이선스

[MIT 라이선스](LICENSE)를 따릅니다. 히스토리 패널은 [herunan/herdr-over9k](https://github.com/herunan/herdr-over9k)의 Timeline(MIT)을 바탕으로 만들었습니다. 제작자는 near입니다.
