// 1부: 금요일 밤 11시, 잠긴 랩실을 뒤진다
export function makeEscape({ W, X, tn, nz, el, $, talk, World, esc, calm, early, bridge, strain, jolt }) {
  const G = $('#g'), pan = $('#pan'), brk = $('#brk');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------- 물건 ---------- */
  const ITEM = {
    note: ['실험노트', '하선배의 정기 샘플링 기록. 3주차 날짜만 잉크로 가려져 있다.'],
    uv: ['UV 손전등', '형광 잉크를 비추는 손전등. 지워진 글씨가 보일지도 모른다.'],
    tube: ['검은 튜브', '절연테이프로 감은 튜브. 흔들면 안에서 딱딱한 게 부딪힌다.'],
    code: ['발색 코드 382', '시약을 맞게 섞자 떠오른 숫자.'],
    usb: ['원본 USB', '증거. 조작하기 전 원본 데이터. ‘폐기용’이라고 적혀 있다. 이 랩 PC에서만 열린다.', 1],
    receipt: ['항체 영수증', '증거. 3,200만 원어치 항체를 샀다는 세금계산서. 상자는 비어 있었다.', 1],
    thesis: ['학위논문 v47', '증거. 6년 전 한도윤이 쓴 논문. 하선배가 투고할 논문과 그림 순서까지 같다.', 1],
    card: ['비상 출입카드', '냉동고 시료함에 얼어붙어 있던 카드.'],
  };
  const EV = ['usb', 'receipt', 'thesis'];

  const batchim = (c) => (/[가-힣]/.test(c) ? (c.charCodeAt(0) - 0xac00) % 28 > 0 : '013678'.includes(c)); // 마지막 글자에 받침이 있나

  /* ---------- 상태 ---------- */
  let Q, on = false, yaw = 0, goal = 0, pitch = 0, chatLog = [];
  const fresh = () => ({ inv: [], sv: {}, hints: 0, sec: 0, cd: null, ask: {} });
  const has = (k) => Q.inv.includes(k), save = () => World.write({ esc: { ...esc(), ...Q } });
  function give(k) { if (has(k)) return; Q.inv.push(k); save(); bag(); X.ok(); talk(`${ITEM[k][0]}${EV.includes(k) ? '을(를) 찾았다. 증거다.' : '을(를) 챙겼다.'}`.replace(/을\(를\)/, () => (batchim(ITEM[k][0].at(-1)) ? '을' : '를'))); if (EV.includes(k) && k !== 'thesis') once('turn', () => setTimeout(() => on && sun('야. 너 냉동고랑 원심분리기는 왜 건드려? CCTV 알림 떴어. 아무것도 못 본 걸로 하고 가만히 있어.'), 3500)); }
  function solve(k) { Q.sv[k] = 1; save(); }
  function once(k, f) { if (!Q.sv['_' + k]) { Q.sv['_' + k] = 1; f(); } }
  function sun(t) { chatLog.push([0, t]); talk(t, '하선배'); $('#kt').classList.add('n'); }

  /* ---------- 창 ---------- */
  function open(title, ...kids) { pan.textContent = ''; const h = el('header'); const c = el('button', '', '닫기'); c.onclick = close; h.append(el('h2', '', title), c); pan.append(h, ...kids.filter(Boolean)); pan.hidden = false; pan.scrollTop = 0; X.click(); }
  function close() { pan.hidden = true; pan.textContent = ''; X.click(); }
  const p = (t, c) => el('p', c, t), btn = (t, f, c = 'b') => { const b = el('button', c, t); b.onclick = f; return b; };
  function keypad(n, right, ok, wrong) {
    const d = el('div'); d.style.cssText = 'display:grid;gap:10px'; const l = el('div', 'lcd', '·'.repeat(n)), k = el('div', 'keys'), m = p(wrong || '', 'hint'); let v = '';
    const show = () => { l.className = 'lcd'; l.textContent = v.padEnd(n, '·'); };
    for (const c of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '지움', '0', '확인']) k.append(btn(c, () => { X.click(); if (c === '지움') v = v.slice(0, -1); else if (c === '확인') { if (v === right) { X.lock(); return ok(); } nz(.25, 300, 1, .3, 0); l.className = 'lcd no'; l.textContent = '틀림'; v = ''; m.className = 'bad'; m.textContent = wrong || '번호가 달라요.'; return; } else if (v.length < n) v += c; show(); }, ''));
    d.append(l, k, m); m.className = 'hint'; m.textContent = ''; return d;
  }
  function paper(rows) { const d = el('div', 'paper'); rows.forEach(([a, b]) => { const r = el('div'); r.append(el('span', '', a), el('b', '', b)); d.append(r); }); return d; }
  const NS = 'http://www.w3.org/2000/svg', svg = (vb, s) => { const e = document.createElementNS(NS, 'svg'); e.setAttribute('viewBox', vb); e.innerHTML = s; return e; };

  /* ---------- 랩실 안에서 만질 수 있는 것 ---------- */
  const SPOTS = [
    { n: '출입문', at: [.55, 1.02, -3.1], f: doorF, new: () => has('card') && Q.sv.pc },
    { n: '재실 명단', at: [-1.3, 1.6, -3.1], f: boardF },
    { n: '인터폰', at: [1.25, 1.35, -3.05], f: guardF },
    { n: '분석 PC', at: [0, .97, -.6], f: pcF },
    { n: '실험노트', at: [-2.05, .98, .3], f: noteF, done: () => has('note') },
    { n: '잠긴 서랍', at: [-1.86, .62, -.15], f: drawerF, done: () => Q.sv.drawer, new: () => has('note') && !Q.sv.drawer },
    { n: '원심분리기', at: [-2.05, 1.12, -.6], f: spinF, done: () => has('usb'), new: () => has('tube') && !has('usb') },
    { n: '피펫과 시약', at: [-2.15, 1.08, -1.1], f: mixF, done: () => has('code'), new: () => Q.sv.uv && !has('code') },
    { n: '냉동고', at: [1.73, 1.25, -2.6], f: freezerF, done: () => has('card') && has('receipt') },
    { n: '칠판', at: [2.57, 1.55, -.6], f: wallF, new: () => has('uv') && !Q.sv.uv },
    { n: '주기율표', at: [2.57, 1.6, 1.1], f: tableF },
    { n: 'PC 3', at: [.9, 1.0, 2.94], f: pc3F, done: () => has('thesis') },
  ];
  SPOTS.forEach((s) => { s.b = el('button', 'hs', s.n); s.b.onclick = () => { if (on && pan.hidden && brk.hidden) s.f(); }; $('#hs').append(s.b); });

  function noteF() { give('note'); open('하선배의 실험노트', p('매주 화요일 랩미팅이 끝나면 샘플링한다.'), paper([['1주차', '11/04'], ['2주차', '11/11'], ['3주차', '(잉크 자국)'], ['4주차', '11/25']]), p('구석에 작은 글씨: 서랍 번호 = 3주차 날짜 네 자리')); }
  function drawerF() {
    if (Q.sv.drawer) return open('서랍', p('비어 있다. UV 손전등과 검은 튜브가 여기 들어 있었다.'));
    open('잠긴 서랍', p(has('note') ? '3주차 날짜를 네 자리로 넣자.' : '네 자리 번호 자물쇠다. 근처에 적어 둔 게 있을 것 같다.'), keypad(4, '1118', () => { solve('drawer'); give('uv'); give('tube'); open('서랍이 열렸다', p('UV 손전등과, 테이프로 칭칭 감은 튜브가 들어 있다.')); }, '서랍은 그대로다. 매주 며칠씩 늘어나는지 보자.'));
  }
  function spinF() {
    if (has('usb')) return open('원심분리기', p('회전판이 천천히 멈추고 있다.'));
    if (!has('tube')) return open('원심분리기', p('돌릴 튜브가 없다.'));
    let pick = -1; const msg = p('검은 튜브를 1번에 꽂았다. 한쪽만 무거우면 기계가 흔들린다. 물을 채운 균형 튜브는 몇 번에 꽂을까?');
    const xy = (i) => [150 + 88 * Math.sin(i * Math.PI / 3), 150 - 88 * Math.cos(i * Math.PI / 3)];
    const s = svg('0 0 300 300', `<rect width="300" height="300" fill="#29333a"/><g id="rot" style="transform-origin:150px 150px"><circle cx="150" cy="150" r="128" fill="#8b959b"/><circle cx="150" cy="150" r="26" fill="#29333a"/>${[0, 1, 2, 3, 4, 5].map((i) => { const [x, y] = xy(i); return `<g data-i="${i}" style="cursor:pointer"><circle cx="${x}" cy="${y}" r="29" fill="${i ? '#e9edef' : '#0c0e10'}"/><text x="${x}" y="${y + 8}" text-anchor="middle" font-size="22" font-weight="700" fill="${i ? '#14191c' : '#fff'}">${i + 1}</text></g>`; }).join('')}</g>`);
    s.style.maxWidth = '300px'; s.style.margin = 'auto'; const go = btn('돌리기', () => {
      if (pick < 0) { msg.className = 'bad'; msg.textContent = '균형 튜브를 꽂을 자리를 먼저 누르자.'; return; }
      const r = s.querySelector('#rot');
      if (pick !== 3) { nz(.9, 180, 1, .6, 0, 'lowpass'); if (!calm) s.animate([{ transform: 'translateX(-7px)' }, { transform: 'translateX(7px)' }], { duration: 70, iterations: 9 }); msg.className = 'bad'; msg.textContent = '덜덜 떨다가 멈췄다. 무게가 정확히 마주 보아야 한다.'; return; }
      go.disabled = true; for (let i = 0; i < 9; i++) tn(120 + i * 60, .3, .12, i * .2, 'triangle'); if (!calm) r.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(2160deg)' }], { duration: 2100, easing: 'cubic-bezier(.4,0,.3,1)' });
      setTimeout(() => { if (!on) return; give('usb'); open('튜브 바닥', p('탁한 액체가 가라앉고 작은 USB가 드러났다. 라벨에 ‘원본, 폐기용’이라고 적혀 있다.')); }, 2200);
    });
    s.addEventListener('click', (e) => { const g = e.target.closest('[data-i]'); if (!g || g.dataset.i === '0') return; pick = +g.dataset.i; X.click(); s.querySelectorAll('[data-i]').forEach((q) => { if (q.dataset.i !== '0') q.querySelector('circle').setAttribute('fill', +q.dataset.i === pick ? '#ffc23d' : '#e9edef'); }); });
    open('원심분리기', msg, s, go);
  }
  function wallF() {
    const uv = el('div', 'uv', '완충액 A 500 / 효소 B 200 / 기질 C 50 (µL)'); uv.hidden = true;
    const wb = el('div', 'wb'); wb.append(p('냉동고 번호: 위에 올려 둔 병 순서대로 원자번호'), p('PC 폴더와 출입문은 같은 번호. 그래프 봉우리 높이, 왼쪽부터'));
    const b = has('uv') ? btn('UV 손전등 비추기', () => { X.click(); uv.hidden = !uv.hidden; b.textContent = uv.hidden ? 'UV 손전등 비추기' : 'UV 끄기'; if (!Q.sv.uv) solve('uv'); }) : p('가운데 한 줄은 급하게 지운 자국이다. 형광 잉크 냄새가 난다.');
    open('칠판', wb, uv, b);
  }
  function mixF() {
    if (has('code')) return open('피펫과 시약', p('섞은 용액에 숫자가 떠 있다. 3 8 2'));
    const V = { a: 100, b: 100, c: 100 }, msg = p(Q.sv.uv ? '칠판에 적힌 비율로 섞자.' : '세 가지 시약이 있다. 비율을 알아야 한다.');
    const row = (k, n, max, st) => { const d = el('div', 'vol'), l = el('label'), o = el('span', '', '100 µL'), i = el('input'); i.type = 'range'; i.min = 0; i.max = max; i.step = st; i.value = 100; i.id = 'vol-' + k; l.htmlFor = i.id; l.append(el('span', '', n), o); i.oninput = () => { V[k] = +i.value; o.textContent = i.value + ' µL'; }; d.append(l, i); return d; };
    open('피펫과 시약', msg, row('a', '완충액 A', 1000, 50), row('b', '효소 B', 500, 50), row('c', '기질 C', 300, 25), btn('섞기', () => { tn(700, .1, .1, 0, 'sine', 1500); tn(800, .1, .1, .15, 'sine', 1700); if (V.a === 500 && V.b === 200 && V.c === 50) { give('code'); open('색이 변했다', p('형광빛 숫자가 떠올랐다.'), el('div', 'lcd', '382')); } else { msg.className = 'bad'; msg.textContent = '아무 변화가 없다. 비율이 다르다.'; } }));
  }
  function tableF() { const t = el('div', 'pt'); [['He', 2], ['O', 8], ['Na', 11], ['Cl', 17], ['K', 19], ['Ca', 20], ['Fe', 26], ['Cu', 29]].forEach(([s, n]) => { const d = el('div', '', s); d.prepend(el('small', '', n)); t.append(d); }); open('원소 주기율표', t); }
  function freezerF() {
    if (!Q.sv.frz) return open('초저온 냉동고', p('위에 병이 세 개 놓여 있다. Na, Cl, Fe'), keypad(6, '111726', () => { solve('frz'); freezerF(); }, '열리지 않는다. 원자번호를 두 자리씩 이어 붙이면 여섯 자리다.'));
    const a = has('receipt') ? p('항체 상자: 비어 있다. 바닥에 있던 영수증은 챙겼다.') : btn('이상하게 가벼운 항체 상자 열기', () => { give('receipt'); freezerF(); }, 'b w');
    const b = has('card') ? p('시료함: 열려 있다.') : btn('잠긴 시료함 보기', () => open('시료함', p('세 자리 다이얼이다.'), keypad(3, '382', () => { give('card'); open('시료함이 열렸다', p('출입카드가 성에에 얼어붙어 있다. 긁어내니 읽을 수 있다.')); }, '다르다. 실험대에서 숫자를 만들 수 있을 것 같다.')), 'b w');
    open('냉동고 안', a, b);
  }
  function pcF() {
    if (Q.sv.pc) return open('숨긴 폴더', paper([['실제 결과', 'P = 0.68, 차이 없음'], ['투고할 논문', 'P < 0.001'], ['마지막 수정', '하선배']]), p('서버 초기화가 진행 중이다. 문 번호도 이 그래프와 같다.'), btn('하선배 말대로 초기화를 승인한다', () => early('deal'), 'b r'));
    const pk = [7, 4, 2, 9], x = (i) => 62 + i * 66, y = (v) => 190 - v * 17; let d = `M30 190`; pk.forEach((v, i) => { d += ` L${x(i) - 24} 190 C${x(i) - 9} 190 ${x(i) - 9} ${y(v)} ${x(i)} ${y(v)} C${x(i) + 9} ${y(v)} ${x(i) + 9} 190 ${x(i) + 24} 190`; }); d += ' L300 190';
    const s = svg('0 0 310 215', `<rect width="310" height="215" fill="#fff"/>${[...Array(11)].map((_, v) => `<line x1="30" x2="302" y1="${y(v)}" y2="${y(v)}" stroke="${v % 5 ? '#dbe1e4' : '#9aa5ac'}"/><text x="24" y="${y(v) + 4}" text-anchor="end" font-size="12" fill="#46525a">${v}</text>`).join('')}<path d="${d}" fill="#1c62d122" stroke="#1c62d1" stroke-width="2.5"/><text x="166" y="209" text-anchor="middle" font-size="12" fill="#46525a">파장</text>`);
    open('분석 PC', p('흡광도 그래프 옆에 잠긴 폴더가 하나 있다.'), s, keypad(4, '7429', () => { solve('pc'); alarm(); pcF(); }, '폴더가 열리지 않는다. 봉우리마다 가장 높은 곳을 읽자.'));
  }
  function boardF() { open('재실 명단', paper([['하선배, 오늘 22:10', '퇴근'], ['나, 오늘 14:00', '재실'], ['한도윤, 6년 전 03:14', '재실']]), p('한도윤은 6년 전에 말도 없이 사라졌다는 박사과정 선배다. 퇴실 칸이 아직 비어 있다. 뒤쪽 PC 3이 그 자리라고 들었다.')); Q.sv.board = 1; }
  function pc3F() {
    if (has('thesis')) return open('PC 3', p('화면이 꺼지지 않는다. 커서가 혼자 깜빡인다.'));
    open('PC 3', p('6년째 아무도 안 쓰는 자리인데 켜져 있다. 네 자리 암호를 묻는다. 힌트: 마지막으로 들어온 시각'), keypad(4, '0314', () => { X.type(8); give('thesis'); open('PC 3', p('바탕화면에 파일이 하나 있다. 학위논문_최종_v47. 작성자 한도윤. 하선배가 투고하려는 논문과 똑같다.'), p('인쇄 버튼을 누르지 않았는데 프린터가 돌아간다.')); setTimeout(() => X.low(), 700); }, '틀렸다. 화면이 잠깐 깜빡였다.'));
  }
  function guardF() { open('경비실 인터폰', p('누르면 경비 아저씨가 문을 열어 준다. 야간 잔류 사유서를 쓰고 바로 집에 간다.'), btn('더 찾아본다', close), btn('경비실을 부른다', () => early('guard'), 'b w')); }
  function doorF() {
    if (!has('card')) return open('출입문', p('카드와 번호가 모두 있어야 열린다. 비상 출입카드가 랩실 어딘가에 있을 것이다.'));
    open('출입문', p('카드가 읽혔다. 번호 네 자리를 넣자.'), keypad(4, '7429', () => { if (!has('usb')) return open('출입문', p('문은 열린다. 그런데 원본이 없으면 아무도 내 말을 안 믿는다. 검은 튜브 안에 든 게 뭔지 확인하자.'), btn('돌아가서 찾는다', close)); if (!Q.sv.pc) solve('pc'); close(); bridge(); }, '문이 삑 소리를 냈다. 분석 PC 그래프를 다시 보자.'));
  }

  /* ---------- 카톡 ---------- */
  function hint() {
    const H = [
      [!has('note'), '저 문 잠겼는데 어떡해요ㅠㅠ', '왼쪽 실험대에 내 노트 있을걸? 거기부터 봐.', '왼쪽으로 돌면 실험대 끝에 초록색 노트. 그거.'],
      [!Q.sv.drawer, '서랍 번호 뭐예요?', '매주 화요일마다 한댔잖아. 다음 화요일이면 며칠이겠어.', '11/11 다음 주. 1118.'],
      [!Q.sv.uv, 'UV 손전등은 어디에 써요?', '글쎄, 지워진 데 비춰 보든가. 튜브는 건드리지 마.', '오른쪽 칠판. 됐지?'],
      [!has('code'), '시약 비율을 모르겠어요', '칠판에 적힌 대로 섞어.', 'A 500, B 200, C 50.'],
      [!Q.sv.frz, '냉동고 여섯 자리가 뭐예요?', '위에 병 세 개 있지? 주기율표 봐.', 'Na 11, Cl 17, Fe 26. 111726.'],
      [!has('card'), '시료함 세 자리는요?', '아까 시약에서 나온 숫자.', '382.'],
      [!has('usb'), '이 검은 튜브 뭐예요?', '…버려. 원심분리기 돌리지 마.', '돌리지 말라고. 1번 맞은편은 4번이고, 아무튼 하지 마.'],
      [!Q.sv.pc, '문 번호 네 자리가 뭐예요?', '분석 PC 그래프. 폴더는 열지 마.', '봉우리 높이 왼쪽부터 7, 4, 2, 9.'],
      [true, '이제 나가도 돼요?', '어. 문 열고 나와. 기다릴게.', '빨리 나와.'],
    ], i = H.findIndex((h) => h[0]), n = Q.ask[i] || 0; Q.ask[i] = Math.min(1, n + 1); Q.hints++; save(); chatLog.push([1, H[i][1]], [0, H[i][2 + n]]); X.msg(); chat();
  }
  function chat() { $('#kt').classList.remove('n'); const k = el('div', 'kk'); if (!chatLog.length) chatLog.push([0, '나 지금 회식이라 전화 못 받아. 막히면 톡해.']); chatLog.forEach(([m, t]) => k.append(p(t, m ? 'me' : ''))); open('하선배', k, btn('막혔다고 물어보기', hint)); if (Q.sv.pc) pan.append(btn('초기화를 승인하고 2저자가 된다', () => early('deal'), 'b r')); k.scrollTop = 1e6; }
  $('#kt').onclick = () => on && brk.hidden && chat();

  /* ---------- 경보와 숨 참기: 글로 알려 주지 않고, 문밖의 발소리와 모습으로 ---------- */
  function alarm() { Q.cd = 240; save(); W.alarm = 1; W.room = .35; for (let i = 0; i < 4; i++) tn(i % 2 ? 330 : 440, .3, .14, i * .32, 'sawtooth'); sun('폴더 열었네. 4분 뒤에 서버 다 지워져. 초기화 승인하면 논문 2저자에 네 이름 넣어 줄게.'); }
  const B = { on: false, hold: false };
  function breath() {
    if (B.on) return; close(); Object.assign(B, { on: true, hold: false, held: 0, t: 0, miss: 0, step: -1, beat: 0 }); goal = yaw = Math.round(yaw / (Math.PI * 2)) * Math.PI * 2; pitch = 0; brk.textContent = ''; const b = el('button'); b.append(el('i'), el('span', '', '숨 참기 (꾹 누르기)')); brk.append(b); brk.hidden = false;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (B.on && !B.hold) { B.hold = true; X.inh(); } }); b.addEventListener('contextmenu', (e) => e.preventDefault()); b.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); B.hold = true; } }); b.focus({ preventScroll: true });
  }
  function letGo() { if (B.on && B.hold) { B.hold = false; B.held > 2 ? X.gasp() : X.exh(); } }
  function breathEnd(ok) { B.on = B.hold = false; brk.hidden = true; strain(0, false); W.setHa(-1); W.knob(0); if (!ok) { X.knock(3); Q.cd = Math.max(25, Q.cd - 60); sun('안에 있는 거 다 들려. 초기화 당긴다.'); } }
  function breathTick(dt) {
    B.t += dt; const t = B.t, IN = 2.8, STAY = 4, OUT = 2.4; const stay = t >= IN && t < IN + STAY;
    const x = t < IN ? -3.4 + 3.4 * (t / IN) : stay ? 0 : 3.4 * ((t - IN - STAY) / OUT), st = Math.floor(t / .48);
    if (!stay) { W.pose(x, -3.85, -Math.PI / 2, t / .48 * Math.PI, 0); if (st !== B.step) { B.step = st; X.step(.52 - Math.min(.34, Math.abs(x) * .1), clamp(x / 3, -1, 1), 1); jolt(); } }
    else { W.pose(0, -3.8, Math.PI, 0, .3); W.ha.head.rotation.y = Math.sin(t * 1.8) * .5; W.knob(Math.sin(t * 13) * (t - IN > 1.6 && t - IN < 2.4 ? .35 : 0)); if (B.step !== 99) { B.step = 99; X.cloth(); } }
    if (B.hold) { B.held += dt; if ((B.beat -= dt) <= 0) { B.beat = .8 - Math.min(.4, B.held * .06); X.beat(); navigator.vibrate?.(30); } }
    strain(clamp(B.held / 8.5, 0, 1), B.hold); brk.querySelector('i').style.transform = `scaleX(${clamp(B.held / 8.5, 0, 1)})`;
    if (B.held > 8.5) { X.cough(); return breathEnd(false); }
    if (stay && !B.hold && (B.miss += dt) > 1.25) return breathEnd(false);
    if (t >= IN + STAY + OUT) { B.hold && X.gasp(); breathEnd(true); }
  }

  /* ---------- 가방, 둘러보기 ---------- */
  function bag() { const b = $('#bag'); b.textContent = ''; if (!Q.inv.length) b.append(p('화면을 밀어서 둘러보고, 동그라미를 눌러 살펴보세요.')); Q.inv.forEach((k) => b.append(btn(ITEM[k][0], () => pan.hidden && open(ITEM[k][0], p(ITEM[k][1])), ITEM[k][2] ? 'ev' : ''))); b.scrollLeft = 1e4; $('#et span').textContent = `증거 ${EV.filter(has).length} / 3`; }
  const turn = (d) => { if (!pan.hidden) return; goal = Math.round(goal / (Math.PI / 6)) * (Math.PI / 6) + d * Math.PI / 6; X.click(); };
  $('#tl').onclick = () => turn(1); $('#tr').onclick = () => turn(-1);
  let drag = null; const area = $('#e');
  area.addEventListener('pointerdown', (e) => { if (e.target.closest('#bag,#et,.turn')) return; drag = [e.clientX, e.clientY, goal, pitch]; });
  addEventListener('pointermove', (e) => { if (!drag || !on || !pan.hidden) return; const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; if (Math.abs(dx) + Math.abs(dy) < 6) return; goal = drag[2] + dx * .0042; yaw += (goal - yaw) * .5; pitch = clamp(drag[3] + dy * .003, -.62, .38); });
  for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => (drag = null));
  addEventListener('keydown', (e) => { if (!on) return; if (e.key === 'Escape' && !pan.hidden) close(); if (e.key === 'ArrowLeft') turn(1); if (e.key === 'ArrowRight') turn(-1); });

  return {
    letGo,
    start(resume) {
      const s = esc(); Q = Object.assign(fresh(), resume && s.inv ? { inv: s.inv, sv: s.sv, hints: s.hints, sec: s.sec, cd: s.cd, ask: s.ask || {} } : {}); if (Q.cd != null) Q.cd = Math.max(Q.cd, 120);
      on = true; chatLog = []; yaw = goal = 0; pitch = -.12; W.free = { yaw, pitch }; W.look.p.set(0, 1.5, .5); W.room = Q.cd != null ? .35 : 1; W.alarm = Q.cd != null ? 1 : 0; G.classList.add('esc'); $('#talk').textContent = ''; bag(); save();
    },
    stop() { on = false; B.on = false; strain(0, false); pan.hidden = brk.hidden = true; G.classList.remove('esc'); W.free = null; if (Q) save(); },
    tick(dt) {
      if (!on) return; Q.sec += dt; yaw += (goal - yaw) * .16; W.free.yaw = yaw; W.free.pitch = pitch;
      for (const s of SPOTS) { const q = W.spot(s.at); s.b.style.display = q.on ? '' : 'none'; if (q.on) { s.b.style.left = q.x + 'px'; s.b.style.top = q.y + 'px'; const dn = s.done?.(), nw = !dn && s.new?.(); s.b.className = 'hs' + (dn ? ' done' : nw ? ' new' : ''); } }
      const t = $('#et b');
      if (Q.cd != null) { if (!B.on) { const c0 = Q.cd; Q.cd -= dt; for (const m of [212, 110]) if (c0 > m && Q.cd <= m) once('b' + m, breath); } t.className = 'red'; t.textContent = `${Math.floor(Q.cd / 60)}:${String(Math.max(0, Math.floor(Q.cd % 60))).padStart(2, '0')}`; if (Q.cd <= 0) { Q.cd = 150; return early('wipe'); } }
      else { t.className = ''; const m = Math.min(59, 5 + Math.floor(Q.sec / 20)); t.textContent = `23:${String(m).padStart(2, '0')}`; }
      if (B.on) breathTick(dt);
    },
    get Q() { return Q; }, face(a, b) { yaw = goal = a; pitch = b; },
  };
}
