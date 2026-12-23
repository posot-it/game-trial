// 10종의 기척(이상현상) — 2.5D 버전과 같은 데이터
export const ANOMALIES = [
  { id: 'door_handle', title: '천천히 돌아가는 문고리', hint: '방문 쇠 손잡이 쪽을 들어보세요.', desc: '닫힌 방문의 황동 손잡이가 밖에서 천천히 아래로 비틀렸습니다.', sound: 'handle' },
  { id: 'door_shadow', title: '문틈 아래의 그림자', hint: '방문 밑빛이 끊깁니다.', desc: '복도 빛이 새어 들어오던 문 아래 틈새를 두 발의 그림자가 가로막았습니다.', sound: 'step' },
  { id: 'blind_eyes', title: '블라인드 틈의 시선', hint: '창문 달빛 사이를 확인하세요.', desc: '베네시안 블라인드 틈새로 어두운 눈동자 두 개가 방 안을 들여다보았습니다.', sound: 'creak' },
  { id: 'coat_closer', title: '가까워진 옷걸이', hint: '오른쪽 행거의 실루엣이 변합니다.', desc: '벽 쪽에 있던 스탠딩 행거와 외투가 침대 쪽으로 한 걸음 가까워졌습니다.', sound: 'creak' },
  { id: 'mirror_mismatch', title: '거울 속의 불일치', hint: '벽거울 표면이 이상합니다.', desc: '오른쪽 거울 속 그림자가 방 안의 움직임보다 반 박자 늦게 고개를 돌렸습니다.', sound: 'static' },
  { id: 'hall_sensor', title: '복도 센서등 깜빡임', hint: '문 아래가 주황빛으로 변합니다.', desc: '아무도 없을 새벽에 복도 센서등이 두 번 켜지며 문틈이 붉게 물들었습니다.', sound: 'click' },
  { id: 'window_knock', title: '유리창 노크', hint: '창밖에서 소리가 들립니다.', desc: '3층 창문 유리를 손톱 끝으로 세 번 가볍게 두드리는 소리가 났습니다.', sound: 'knock' },
  { id: 'upstairs_step', title: '윗집 발소리', hint: '천장 바로 위가 울립니다.', desc: '둔탁한 발소리가 침대 바로 위에서 멈춘 채 움직이지 않았습니다.', sound: 'thud' },
  { id: 'sudden_silence', title: '갑작스러운 정적', hint: '냉장고 소리가 사라집니다.', desc: '늘 웅웅거리던 원룸의 모든 기계 소리가 4초간 완전히 멈추었습니다.', sound: 'silence' },
  { id: 'beside_bed', title: '침대 바로 옆의 기척', hint: '가장 가까운 어둠을 조심하세요.', desc: '이불을 걷은 순간, 침대 발치 바로 옆에 키 큰 그림자가 서 있었습니다.', sound: 'breath', lethal: true }
];
