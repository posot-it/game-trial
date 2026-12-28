# 야간 접수

밤에 혼자 근무하는 분석실 공포 이야기 게임. 막아 둔 투입구로 들어온 쪽지에 답하면서, 벽 너머 사람과 관리실 인터폰 중 누구를 믿을지 고른다. 결말은 네 가지.

- 주소: https://posot-it.github.io/game-trial/night-lab/
- 방법: 쪽지를 읽고 답을 고른다. 검사는 버튼 하나만 누르면 된다. 한 번은 버튼을 꾹 누르고 숨을 참아야 한다.

등장인물과 사건은 지어낸 것이다. 진행 상황은 브라우저(localStorage)에만 저장된다.

## 구조

- `index.html`: 화면, 이야기, 소리, 실험대 그림 전부. 이야기는 `STORY`, 결말은 `END`에 있다.
- `img/`: 분석실 배경, 유리에 비친 형체. `tools/make_images.py`로 만든다(`cairocffi`, `numpy`, `opencv-python` 필요).
- `og.jpg`: 링크 미리보기 이미지
