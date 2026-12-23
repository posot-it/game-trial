# 이불 밖은 금지 (3D)

새벽 3시부터 4시까지 이불 속에서 버티는 3D 브라우저 호러예요. 2.5D 버전의 규칙(기척 10종, 긴장도, 소리, 기척 도감, 최고 기록)을 Three.js 방으로 옮겼어요.

- 주소: https://posot-it.github.io/game-trial/horror-blanket/
- 조작: 마우스(또는 화면)로 둘러보기, Space 또는 길게 눌러 이불 덮기

## 파일

| 파일 | 하는 일 |
| --- | --- |
| `index.html` | 화면 구성 (타이틀, 이불 속 스마트폰, 결과, 도감) |
| `style.css` | 스타일 (2.5D 버전 디자인 그대로) |
| `main.js` | 3D 방, 기척 연출, 게임 진행 |
| `audio.js` | Web Audio 효과음 (파일 없음) |
| `anomalies.js` | 기척 10종 데이터 |

## 모델·텍스처 넣기 (선택)

파일이 없으면 직접 만든 임시 모형으로 보여요. 아래 이름으로 넣으면 자동으로 바뀌어요.

- `assets/models/bed.glb`, `desk.glb`, `coat_rack.glb`
- `assets/textures/floor_*.jpg`, `wallpaper_*.jpg`, `fabric_*.jpg` (`_color`, `_normal`, `_rough` 세 장)

문, 창문, 거울은 기척 연출(문고리, 문틈 그림자, 블라인드 눈 등)과 붙어 있어서 직접 만든 모형을 그대로 써요.

## 로컬에서 실행

`.glb`와 이미지를 읽으려면 파일을 더블클릭하지 말고 VS Code Live Server 같은 로컬 서버로 열어 주세요.
