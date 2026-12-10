#!/bin/zsh
# 디자이너용 실행 아이콘. 더블클릭하면 앱을 만들고(처음과 업데이트 뒤) 브라우저를 연다.
# 바탕화면에 두려면: 이 파일의 가상본(바로가기)을 바탕화면으로 끌어다 놓는다.
cd "$(dirname "$0")/.." || exit 1
[ -s "$HOME/.nvm/nvm.sh" ] && source "$HOME/.nvm/nvm.sh" && nvm use >/dev/null 2>&1
echo "가격표 생성기를 켜는 중입니다. 이 창을 닫으면 앱이 꺼집니다."
npm start
