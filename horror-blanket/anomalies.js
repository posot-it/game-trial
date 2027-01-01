// 기척(이상현상) 20종
// phase: 'explore'(03:00~03:20 탐색기) | 'pressure'(03:20~03:45 압박기) | 'climax'(03:45~04:00 클라이맥스) | 'special'(따로 발생)
// listen: 발생 직후 '숨 참기' 판정이 붙는 기척
// watch: 이불을 걷은 채 3초 이상 바라보면 [눈 마주침] 엔딩 (잠깐 보고 눈을 피하면 '확인')
// transient: 소리·잠깐의 변화만 있는 기척 (확인할 필요 없음, 몇 초 뒤 사라짐)
export const ANOMALIES = [
  // --- 기존 10종 ---
  { id: 'door_handle', phase: 'pressure', title: '천천히 돌아가는 문고리', hint: '방문 쇠 손잡이 쪽을 들어보세요.', desc: '닫힌 방문의 황동 손잡이가 밖에서 천천히 아래로 비틀렸습니다.', sound: 'handle' },
  { id: 'door_shadow', phase: 'pressure', title: '문틈 아래의 그림자', hint: '방문 밑빛이 끊깁니다.', desc: '복도 빛이 새어 들어오던 문 아래 틈새를 두 발의 그림자가 가로막았습니다.', sound: 'step', watch: true },
  { id: 'blind_eyes', phase: 'pressure', title: '블라인드 틈의 시선', hint: '창문 달빛 사이를 확인하세요.', desc: '베네시안 블라인드 틈새로 어두운 눈동자 두 개가 방 안을 들여다보았습니다.', sound: 'creak', watch: true },
  { id: 'coat_closer', phase: 'explore', title: '가까워진 옷걸이', hint: '오른쪽 행거의 실루엣이 변합니다.', desc: '벽 쪽에 있던 스탠딩 행거와 외투가 침대 쪽으로 한 걸음 가까워졌습니다.', sound: 'creak' },
  { id: 'mirror_mismatch', phase: 'pressure', title: '거울 속의 불일치', hint: '벽거울 표면이 이상합니다.', desc: '오른쪽 거울 속 그림자가 방 안의 움직임보다 반 박자 늦게 고개를 돌렸습니다.', sound: 'static' },
  { id: 'hall_sensor', phase: 'pressure', title: '복도 센서등 깜빡임', hint: '문 아래가 주황빛으로 변합니다.', desc: '아무도 없을 새벽에 복도 센서등이 두 번 켜지며 문틈이 붉게 물들었습니다.', sound: 'click' },
  { id: 'window_knock', transient: true, phase: 'explore', title: '유리창 노크', hint: '창밖에서 소리가 들립니다.', desc: '3층 창문 유리를 손톱 끝으로 세 번 가볍게 두드리는 소리가 났습니다.', sound: 'knock' },
  { id: 'upstairs_step', transient: true, phase: 'explore', title: '윗집 발소리', hint: '천장 바로 위가 울립니다.', desc: '둔탁한 발소리가 침대 바로 위에서 멈춘 채 움직이지 않았습니다.', sound: 'thud' },
  { id: 'sudden_silence', transient: true, phase: 'explore', title: '갑작스러운 정적', hint: '냉장고 소리가 사라집니다.', desc: '늘 웅웅거리던 원룸의 모든 기계 소리가 4초간 완전히 멈추었습니다.', sound: 'silence' },
  { id: 'beside_bed', phase: 'climax', title: '침대 바로 옆의 기척', hint: '가장 가까운 어둠을 조심하세요.', desc: '이불을 걷은 순간, 침대 발치 바로 옆에 키 큰 그림자가 서 있었습니다.', sound: 'breath', lethal: true, listen: true, watch: true },

  // --- 새 10종 ---
  { id: 'long_padding', phase: 'explore', title: '사람 같은 롱패딩', hint: '행거에 걸린 외투의 어깨가 이상합니다.', desc: '행거에 걸린 롱패딩 위로 둥근 머리 같은 것이 솟아, 사람이 서 있는 것처럼 보였습니다.', sound: 'creak', watch: true },
  { id: 'cold_draft', transient: true, phase: 'explore', title: '이불 속 찬바람', hint: '닫힌 창문 쪽에서 바람이 붑니다.', desc: '창문은 닫혀 있는데, 커튼이 크게 부풀고 이불 속으로 아주 차가운 바람이 스며들었습니다.', sound: 'draft' },
  { id: 'under_bed_vibe', transient: true, phase: 'explore', title: '침대 밑 진동', hint: '내 폰은 손에 있는데, 어디선가 진동이 울립니다.', desc: '휴대폰은 분명 손에 쥐고 있는데, 침대 바로 밑에서 휴대폰 진동 소리가 세 번 울렸습니다.', sound: 'vibe' },
  { id: 'wet_steps', phase: 'pressure', title: '젖은 발소리', hint: '방문 앞 바닥이 젖어 있습니다. 숨을 참으세요.', desc: '방문 바로 앞에서 물에 젖은 맨발 소리가 멈췄고, 바닥에 젖은 발자국이 남았습니다.', sound: 'wet', listen: true },
  { id: 'doorlock', transient: true, phase: 'pressure', title: '도어락 버튼 소리', hint: '현관 쪽에서 버튼 누르는 소리가 납니다.', desc: '현관 도어락 버튼이 삐- 삐- 삐- 눌리다가, 틀린 비밀번호 경고음과 함께 멈췄습니다.', sound: 'doorlock' },
  { id: 'mirror_gone', phase: 'pressure', title: '사라진 거울', hint: '오른쪽 벽이 휑합니다.', desc: '방금 전까지 오른쪽 벽에 걸려 있던 거울이, 다시 보니 처음부터 없었던 것처럼 사라졌습니다.', sound: 'static' },
  { id: 'mirror_me', phase: 'climax', title: '이불을 안 덮은 나', hint: '거울 속 침대를 보세요.', desc: '거울 속의 나만 이불을 덮지 않은 채, 침대에 앉아 이쪽을 보고 있었습니다.', sound: 'static', watch: true },
  { id: 'clock_freeze', phase: 'special', title: '멈춘 03:59', hint: '시계가 넘어가지 않습니다.', desc: '03:59에서 휴대폰 시계가 20초 동안 넘어가지 않았습니다. 그동안 방 밖의 소리도 같이 멈췄습니다.', sound: 'silence' },
  { id: 'fake_alarm', phase: 'special', title: '가짜 아침', hint: '새소리가 너무 이릅니다.', desc: '04:00 알람과 새소리가 울렸지만, 창밖은 아직 깜깜했습니다. 날짜는 12월 32일이었습니다.', sound: 'birds' },
  { id: 'msg_unknown', phase: 'special', title: '알 수 없는 번호', hint: '새벽 문자를 끝까지 읽어 보세요.', desc: '저장되지 않은 번호에서 "문 좀 열어줘"라는 문자가 왔고, 읽자마자 "보고 있는 거 알아"가 이어졌습니다.', sound: 'vibe' },
];

export const ANOMALY_COUNT = ANOMALIES.length;

// 시간대 구분 (게임 속 분)
export function phaseAt(minutes) {
  if (minutes < 20) return 'explore';
  if (minutes < 45) return 'pressure';
  return 'climax';
}

// 엔딩 10종
export const ENDINGS = [
  { id: 'morning', name: '평범한 아침', title: '무사히 1교시', desc: '버스 창가에 앉아서야 손이 덜 떨렸습니다. 1교시는 지루했고, 점심은 평범했고, 친구는 얼굴이 왜 그러냐고 물었습니다.\n\n그날 밤에는 아무 소리도 나지 않았습니다. 그래도 이불은 턱까지 덮고 잤습니다.', good: true },
  { id: 'together', name: '같이 등교', title: '옆자리가 비어 있지 않습니다', desc: '버스에 빈자리가 많은데 아무도 내 옆에 앉지 않았습니다. 교실에서 출석을 부르던 선생님이 내 뒤를 보고 물었습니다. "전학생이니?"\n\n돌아보지 않았습니다. 이번에는 1초도 보지 않을 생각입니다.', good: true },
  { id: 'seeyou', name: '다녀왔습니다', title: '"다녀와."', desc: '문을 닫기 직전, 빈 방 안에서 대답이 들렸습니다. 내 목소리였습니다.\n\n학교에서 하루 종일 생각했습니다. 저녁에 문을 열면, 방에 있는 쪽은 누구로 지내고 있을까.', good: true },
  { id: 'open', name: '열린 틈', title: '닫지 못했습니다', desc: '뭔가 있는 걸 보고도 너무 오래 열어 두었습니다. 그것은 이 틈이면 충분했습니다.\n\n아침에 방은 비어 있었고, 창문과 문은 모두 안에서 잠겨 있었습니다.' },
  { id: 'caught', name: '발각', title: '들켜버렸습니다', desc: '이불 밖의 어둠을 너무 오래 바라보았습니다.\n\n알람은 07:00에 울렸고, 누군가 껐습니다.' },
  { id: 'stare', name: '눈 마주침', title: '눈이 마주쳤습니다', desc: '그것을 3초 넘게 똑바로 바라보았습니다. 그것도 당신을 알아보았습니다.\n\n눈이나 사람 모양은 1초쯤 본 뒤 바로 눈을 돌려야 합니다.' },
  { id: 'breath', name: '숨소리', title: '숨소리를 들켰습니다', desc: '바로 옆에서 무언가 귀를 기울이고 있었습니다. 이불 속 숨소리 하나가 너무 컸습니다.\n\n다음 날 엄마가 전화했습니다. 누군가 받아서, 잘 잤다고 했습니다.' },
  { id: 'fake', name: '잘못된 알람', title: '아직 아침이 아니었습니다', desc: '04:00 알람에 이불을 걷었지만, 창밖은 깜깜했고 날짜는 12월 32일이었습니다.' },
  { id: 'battery', name: '배터리 방전', title: '화면이 꺼졌습니다', desc: '휴대폰 화면이 꺼지고, 지금이 몇 시인지 알 수 없게 되었습니다. 이불 속 어둠은 끝나지 않습니다.' },
  { id: 'door', name: '문 열어주기', title: '문을 열어 주었습니다', desc: '"고마워. 이제 네 차례야." 문밖에서 들어온 것은 아무것도 없었습니다. 대신, 방 안의 무언가가 밖으로 나갔습니다.', hidden: true, good: true },
];

// 이불 속 문자 알림 (게임 속 분에 도착)
export const MESSAGES = [
  { id: 'mom', at: 12, sender: '엄마', preview: '자니?', full: '자니? 내일 아침에 전화해. 요즘 밤에 자꾸 깨는 것 같아서.' },
  { id: 'upstairs', at: 27, sender: '윗집 902호', preview: '쿵쿵거려서 죄송합니다', full: '쿵쿵거려서 죄송합니다. 그런데 저희 집은 지금 아무도 없어요.' },
  { id: 'unknown', at: 39, sender: '알 수 없는 번호', preview: '문 좀 열어줘', full: '문 좀 열어줘', followUp: '보고 있는 거 알아', codex: 'msg_unknown', risky: true },
];
