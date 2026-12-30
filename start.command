#!/bin/bash
cd "$(dirname "$0")"
command -v node >/dev/null || { echo "Node.js 24 LTS를 먼저 설치하세요."; exit 1; }
echo "브라우저에서 http://localhost:3000 을 열어 주세요."
npm start
