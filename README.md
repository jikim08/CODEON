# CODE:ON — GitHub Pages 버전

국내 AI, SW 및 개발 해커톤 공고. 별도 서버/DB 설치 없이 운영합니다.

## 배포 순서

1. GitHub에서 **Public** 저장소를 새로 생성합니다. 이름 예: `codeon`. README, .gitignore, License 자동 생성 옵션은 선택하지 않습니다.
2. 압축을 풀고 이 파일이 있는 프로젝트 루트에서 다음 명령을 실행합니다.

```bash
git init
git add .
git commit -m "Initial CODE:ON"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/codeon.git
git push -u origin main
```

3. 저장소 **Settings → Pages → Build and deployment → Source**를 **GitHub Actions**로 설정합니다.
4. 저장소 **Actions → Update contests and deploy → Run workflow**를 클릭해 `main`에서 실행합니다.
5. 완료 후 **Settings → Pages**에서 배포 주소를 확인합니다. 기본 주소 예: https://YOUR_USERNAME.github.io/codeon/

GitHub Actions가 오전 9시 7분(한국 시간)마다 실행됩니다. 직접 크롤링을 실행하려면 Actions 화면에서 Run workflow를 사용하세요. 웹사이트의 목록 새로고침 버튼은 배포된 최신 JSON을 다시 읽습니다.

## 구성

- `web/`: 정적 HTML, CSS, JS.
- `crawler/`: 공개 공고 파서 및 수집기 (TECA, 위비티, PyTorchKR).
- `data/contests.json`: 저장소에 유지되는 공고 데이터.
- `scripts/update.mjs`: 목록 수집, 중복 방지 및 JSON 갱신.
- `scripts/build.mjs`: GitHub Pages에 게시할 dist 생성.
- `.github/workflows/update-and-deploy.yml`: push 시 배포, 매일 정해진 시각 및 수동 실행 시 수집·커밋·배포.

## 로컬 테스트

Node.js 24 권장. 패키지를 별도로 설치하지 않습니다.
```bash
npm test
npm run build
cd dist
python3 -m http.server 8000
```
http://localhost:8000 접속. 실제 수집은 루트에서 `npm run update`.

## 주의사항

- Public 저장소 및 Pages는 공개됩니다. 계정 비밀정보나 API 키는 업로드하지 마세요. 별도의 API 키나 개인 액세스 토큰은 필요하지 않습니다.
- 스케줄은 00:07 UTC = 09:07 KST입니다. 실행 지연이 발생할 수 있으며 장기 미활동 시 스케줄이 비활성화될 수 있습니다.
- 크롤러는 소스 목록과 상세 HTML의 공개된 정보만 읽습니다. 외부 사이트가 구조를 변경하거나 접근을 제한하면 해당 공고 수집이 실패할 수 있습니다. 접근 제한을 우회하지 않으며 이전 데이터를 보존합니다.
- GitHub Actions가 데이터 파일을 main에 직접 커밋하도록 contents: write 권한을 선언했습니다. 저장소 정책상 main에 봇 커밋을 금지하면 수집 후 저장이 실패할 수 있습니다.
- 초기 데이터 10건은 2026-12-30 확인 내용입니다. 실제 마감 시각 및 참가 조건은 원문을 확인하세요.
- 모의 응답을 이용한 파싱, 데이터 처리 테스트 및 정적 빌드를 완료했습니다. 현재 제작 환경에서 라이브 크롤링 및 GitHub Actions 실배포는 확인하지 못했습니다.
