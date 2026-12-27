# 부재중 23통

휴대폰 화면 속에서 진행되는 공포 이야기 게임. 캘린더에서 오늘 일정을 누르면 부재중 전화와 문자가 쏟아진다. 결말은 세 가지.

등장인물, 사건, 사진은 모두 지어낸 것이고 실제 전화나 문자는 보내지 않는다. 이름과 진행 상황은 브라우저(localStorage)에만 저장된다.

- 주소: https://posot-it.github.io/game-trial/missed-23/

## 실행

설치나 빌드 없이 `index.html`을 브라우저로 열면 된다.

## 구조

- `index.html`: 화면, 이야기, 소리 전부. 이야기 대사는 `PILE`(처음 쏟아지는 알림), `N`(대화와 선택지), `END`(결말)에 있다.
- `img/`: 창문 사진, 현관 카메라 영상, 배경화면
- `tools/make_images.py`: `img/`를 만드는 스크립트. 이 폴더에서 `python3 tools/make_images.py`로 실행한다. `cairocffi`, `numpy`, `opencv-python`이 필요하다.
