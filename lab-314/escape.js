// 1부: 금요일 밤 11시, 잠긴 랩실을 뒤진다
// 예전 대화. [0] 하선배, [1] 나, [2] 날짜
export const HISTORY = [[2, '월요일'], [0, '금요일 랩미팅 장소 대여했어?'], [1, '네! 302호 세미나실 10시로 예약했어요'], [0, '다과도. 교수님 커피는 따로'], [1, '넵!'], [2, '수요일'], [0, '그림 3 다시 뽑아. 효과 있는 걸로 나오게'], [1, '선배, 원본으로 하면 효과가 없다고 나와요..'], [0, '원본은 내가 정리할게. 넌 그 파일 잊어']];
export const TODAY = [[2, '오늘 (금요일)'], [0, '나 회식 간다. 뒷정리하고 가'], [1, '선배 근데 그림 3이 원본이랑 다른 거, 월요일에 교수님께 말씀드려야 할 것 같아요'], [0, '……'], [0, '원본은 벌써 치웠어. 너만 조용하면 돼'], [1, '?? 선배 랩실 문이 안 열려요'], [0, '내가 앱으로 잠갔어. 교수님 계셔서 지금은 못 빠져. 회식 끝나면 갈 테니까 거기서 기다려'], [0, '가서 얘기하자. 아무것도 만지지 말고']];

export function makeEscape({ W, X, tn, nz, el, $, talk, World, esc, calm, early, bridge, strain, jolt }) {
  const G = $('#g'), pan = $('#pan'), brk = $('#brk');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------- 물건 ---------- */
  const ITEM = {
    note: ['하선배의 실험노트', '잠긴 서랍 번호의 단서가 적혀 있다.'],
    uv: ['UV 손전등', '칠판의 지워진 글씨를 비춰 볼 때 쓴다.'],
    tube: ['검은 튜브', '안에 뭔가 숨겨져 있다. 원심분리기(빙빙 돌려서 가라앉히는 기계)에 돌리면 꺼낼 수 있다.'],
    code: ['숫자 382', '냉동고 안 잠긴 상자의 번호.'],
    usb: ['증거 ① 원본 USB', '진짜 실험 결과. 하선배 논문에는 효과가 있다고 적혔지만, 원본은 ‘효과 없음’이다.', 1],
    receipt: ['증거 ② 구매 영수증', '실험 재료를 3,200만 원어치 샀다는 영수증. 그런데 상자는 비어 있다. 연구비를 가짜로 쓴 것.', 1],
    thesis: ['증거 ③ 6년 전 논문', '한도윤 선배가 쓴 논문. 하선배가 새로 내려는 논문이 이걸 그대로 베꼈다.', 1],
    card: ['비상 출입카드', '잠긴 문을 여는 카드. 네 자리 번호도 필요하다.'],
  };
  const EV = ['usb', 'receipt', 'thesis'];

  const batchim = (c) => (/[가-힣]/.test(c) ? (c.charCodeAt(0) - 0xac00) % 28 > 0 : '013678'.includes(c)); // 마지막 글자에 받침이 있나

  /* ---------- 상태 ---------- */
  let Q, on = false, yaw = 0, goal = 0, pitch = 0, chatLog = [];
  const fresh = () => ({ inv: [], sv: {}, hints: 0, sec: 0, cd: null, ask: {} });
  const has = (k) => Q.inv.includes(k), save = () => World.write({ esc: { ...esc(), ...Q } });
  function give(k) { if (has(k)) return; Q.inv.push(k); save(); bag(); X.ok(); talk(`${ITEM[k][0]}${EV.includes(k) ? '을(를) 찾았다. 증거다.' : '을(를) 챙겼다.'}`.replace(/을\(를\)/, () => (batchim(ITEM[k][0].at(-1)) ? '을' : '를'))); if (EV.includes(k) && k !== 'thesis') once('turn', () => setTimeout(() => on && sun('야. CCTV 알림 떴어. 너 뭘 뒤지는 거야. 회식이고 뭐고 지금 택시 탄다.'), 3500)); }
  function solve(k) { Q.sv[k] = 1; save(); }
  function once(k, f) { if (!Q.sv['_' + k]) { Q.sv['_' + k] = 1; f(); } }
  function sun(t) { chatLog.push([0, t]); talk(t, '하선배'); $('#kt').classList.add('n'); }

  /* ---------- 창 ---------- */
  function open(title, ...kids) { mg = null; pan.textContent = ''; const h = el('header'); const c = el('button', '', '닫기'); c.onclick = close; h.append(el('h2', '', title), c); pan.append(h, ...kids.filter(Boolean)); pan.hidden = false; pan.scrollTop = 0; X.click(); }
  let mg = null; // 지금 하고 있는 액션 퍼즐 (dt마다 부름)
  function close() { mg = null; pan.hidden = true; pan.textContent = ''; X.click(); }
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
    { n: '출입문', at: [.55, 1.02, -3.1], f: doorF, new: () => has('card') && Q.sv.pc && Q.sv.c_memo },
    { n: '휴지통', at: [-1.25, .42, -1.9], f: binF, new: () => has('card') && !Q.sv.c_memo },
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
  SPOTS.forEach((s) => { s.b = el('button', 'hs', s.n); s.b.onclick = () => { if (on && pan.hidden) s.f(); }; $('#hs').append(s.b); });

  /* 바늘이 초록 칸에 왔을 때 누르기, 세 번 */
  function speed(ok) {
    let n = 0, x = 0, d = 1; const msg = p('바늘이 초록 칸에 왔을 때 ‘지금!’을 눌러요. 세 번 성공하면 돼요.'), bar = el('div', 'gauge'), z = el('u'), m = el('i'), zone = () => { const w = [.26, .2, .15][n], a = .15 + Math.random() * (.7 - w); z.dataset.a = a; z.dataset.b = a + w; z.style.left = a * 100 + '%'; z.style.width = w * 100 + '%'; };
    bar.append(z, m); zone();
    const hit = btn('지금!', () => { if (x >= +z.dataset.a - .015 && x <= +z.dataset.b + .015) { n++; tn(500 + n * 180, .2, .15, 0, 'triangle'); if (n === 3) { mg = null; return ok(); } msg.className = ''; msg.textContent = `좋아요! ${n} / 3`; zone(); } else { nz(.25, 300, 1, .3, 0); msg.className = 'bad'; msg.textContent = `빗나갔어요. ${n} / 3`; } });
    open('속도 맞추기', msg, bar, hit);
    mg = (dt) => { x += d * dt * (.55 + n * .12); if (x > 1) { x = 1; d = -1; } if (x < 0) { x = 0; d = 1; } m.style.left = x * 100 + '%'; };
  }
  /* 원격 커서 피해서 폴더 지키기 */
  function dodge(ok) {
    const a = el('div', 'arena'), me = el('div', 'folder', '📁 원본'), bar = el('div', 'gauge copy'), fill = el('i'), msg = p('하선배가 원격으로 지우러 들어왔어요! 폴더를 손가락으로 끌고 빨간 커서를 피하세요. 다 복사될 때까지 버텨요.');
    bar.append(fill); const C = [0, 1].map(() => el('div', 'cur', '➤')); a.append(me, ...C);
    let st, fails = 0, start = false;
    const reset = () => { st = { x: .5, y: .75, tx: .5, ty: .75, t: 0, c: [{ x: .05, y: .05 }, { x: .95, y: .05 }], grace: .8 }; };
    const put = (e, o) => { e.style.left = o.x * 100 + '%'; e.style.top = o.y * 100 + '%'; };
    const to = (e) => { e.preventDefault(); const r = a.getBoundingClientRect(); start = true; st.tx = clamp((e.clientX - r.left) / r.width, .08, .92); st.ty = clamp((e.clientY - r.top - 34) / r.height, .06, .94); };
    a.addEventListener('pointerdown', (e) => { a.setPointerCapture?.(e.pointerId); to(e); }); a.addEventListener('pointermove', (e) => { if (e.buttons) to(e); });
    reset(); put(me, st); C.forEach((c, i) => put(c, st.c[i])); open('원격 접속 감지', msg, a, bar);
    mg = (dt) => {
      if (!start) return; const W2 = a.clientWidth, H = a.clientHeight; const go = (o, tx, ty, v) => { const dx = (tx - o.x) * W2, dy = (ty - o.y) * H, L = Math.hypot(dx, dy) || 1, k = Math.min(1, v * dt / L); o.x += dx * k / W2; o.y += dy * k / H; };
      go(st, st.tx, st.ty, 320); put(me, st); st.t += dt; st.grace -= dt; const ease = Math.max(.65, 1 - fails * .12);
      C.forEach((c, i) => { const q = st.c[i]; c.style.opacity = i && st.t < 4 ? 0 : 1; if (st.grace > 0 || (i && st.t < 4)) return; go(q, st.x + (i ? (st.tx - st.x) * .8 : 0), st.y, (i ? 55 : 76) * ease + st.t * 2); put(c, q); if (Math.hypot((q.x - st.x) * W2, (q.y - st.y) * H) < 22) { fails++; nz(.3, 300, 1, .5, 0); msg.className = 'bad'; msg.textContent = '잡혔어요! 다시 복사합니다.'; start = false; reset(); put(me, st); C.forEach((d, j) => put(d, st.c[j])); } });
      fill.style.width = Math.min(100, st.t * 12.5) + '%'; if (st.t >= 8) { mg = null; X.ok(); ok(); }
    };
  }
  /* 성에 긁어내기 */
  function scrape(ok) {
    const wrap = el('div', 'frost'), under = el('div', '', '비상 출입카드'), cv = el('canvas'); cv.width = 280; cv.height = 180; wrap.append(under, cv);
    const x = cv.getContext('2d'); x.fillStyle = '#d5e6ee'; x.fillRect(0, 0, 280, 180); for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(255,255,255,${Math.random()})`; x.fillRect(Math.random() * 280, Math.random() * 180, 3, 3); }
    const done = new Set(); let last = 0;
    const rub = (e) => { e.preventDefault(); const r = cv.getBoundingClientRect(), px = (e.clientX - r.left) * 280 / r.width, py = (e.clientY - r.top) * 180 / r.height; x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(px, py, 22, 0, 7); x.fill(); for (let i = 0; i < 14; i++) for (let j = 0; j < 9; j++) if (Math.hypot(i * 20 + 10 - px, j * 20 + 10 - py) < 22) done.add(i * 9 + j); if (performance.now() - last > 90) { last = performance.now(); nz(.08, 3200, 1, .18, 0, 'bandpass', .01); } if (done.size > 80 && !wrap.dataset.ok) { wrap.dataset.ok = 1; cv.style.opacity = 0; setTimeout(() => on && ok(), 500); } };
    cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture?.(e.pointerId); rub(e); }); cv.addEventListener('pointermove', (e) => { if (e.buttons) rub(e); });
    open('시료함이 열렸다', p('카드가 성에에 얼어붙어 있다. 손가락으로 문질러 긁어내세요.'), wrap);
  }
  /* 본 단서는 수첩에 남아 다시 볼 수 있어요 */
  const CLUE = { note: ['실험노트', '1주차 11/04, 2주차 11/11, 3주차 ?, 4주차 11/25. 서랍 번호 = 3주차 날짜 네 자리'], wall: ['칠판', '냉동고 번호 = 위에 놓인 병 순서대로 원자번호. PC 폴더 번호 = 그래프 봉우리 높이, 왼쪽부터'], uv: ['칠판의 형광 글씨', '시약 A 500 / 시약 B 200 / 시약 C 50 (µL)'], frz: ['냉동고 위의 병', 'Na, Cl, Fe (3병)'], board: ['재실 명단', '하선배 퇴근 / 나 재실 / 한도윤 재실'], memo: ['휴지통의 메모', '출입번호: ① 냉동고 위 병의 개수 ② ①의 3배 ③ 재실 명단에서 ‘재실’인 사람 수 ④ 네 숫자를 다 더하면 15'] };
  const clue = (k) => { if (!Q.sv['c_' + k]) { Q.sv['c_' + k] = 1; save(); } };
  const clues = () => Object.keys(CLUE).filter((k) => Q.sv['c_' + k]).map((k) => { const d = el('div', 'item'); d.append(el('b', '', CLUE[k][0]), el('span', '', CLUE[k][1])); return d; });
  function binF() { clue('memo'); open('휴지통의 구겨진 메모', p('하선배 글씨다. “이번 달 출입번호. 그대로 적으면 교수님께 혼나니까, 나만 알아보게.”'), paper([['① 첫째 자리', '냉동고 위 병의 개수'], ['② 둘째 자리', '① × 3'], ['③ 셋째 자리', '명단에서 ‘재실’인 사람 수'], ['④ 넷째 자리', '넷을 더하면 15']]), p('수첩에 적어 뒀다. 가방에서 다시 볼 수 있다.', 'hint')); }
  /* 추리: 누가 결과를 바꿨나 */
  function who(ok) {
    const pick = (t, f, c) => btn(t, f, c || 'b w'), m = p('', 'bad');
    open('누가 바꿨을까 (1/2)', p('하선배는 “후배가 고쳤다”고 우길 거다. 원본의 평균은 0.8. 결과 숫자가 바뀐 기록을 고르자.'), pick('화요일 14:10 · 평균 0.8 → 0.8 (저장만)', () => (m.textContent = '숫자는 그대로예요.')), pick('수요일 23:40 · 평균 0.8 → 2.4', () => open('누가 바꿨을까 (2/2)', p('수요일 랩실 출입 기록이다. 23:40에 안에 있던 사람은?'), paper([['교수님', '09:00 ~ 17:00'], ['나', '13:00 ~ 18:00'], ['하선배', '09:00 ~ 19:00, 23:10 ~ 01:00']]), pick('교수님', () => (m.textContent = '17시에 나가셨어요.')), pick('나', () => (m.textContent = '18시에 나갔어요.')), pick('하선배', () => { X.ok(); ok(); }), m)), pick('금요일 10:00 · 그래프 색 변경', () => (m.textContent = '색만 바꿨어요.')), m);
  }
  function noteF() { clue('note'); give('note'); open('하선배의 실험노트', p('샘플링은 매주 화요일에 한다.'), paper([['1주차', '11/04'], ['2주차', '11/11'], ['3주차', '(잉크 자국)'], ['4주차', '11/25']]), p('구석에 작은 글씨: 서랍 번호 = 3주차 날짜 네 자리')); }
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
      speed(() => { open('원심분리기', msg, s); msg.className = ''; msg.textContent = '돌아간다!'; for (let i = 0; i < 9; i++) tn(120 + i * 60, .3, .12, i * .2, 'triangle'); if (!calm) r.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(2160deg)' }], { duration: 2100, easing: 'cubic-bezier(.4,0,.3,1)' });
      setTimeout(() => { if (!on) return; give('usb'); open('튜브 바닥', p('탁한 액체가 가라앉고 작은 USB가 드러났다. 라벨에 ‘원본, 폐기용’이라고 적혀 있다.')); }, 2200); });
    });
    s.addEventListener('click', (e) => { const g = e.target.closest('[data-i]'); if (!g || g.dataset.i === '0') return; pick = +g.dataset.i; X.click(); s.querySelectorAll('[data-i]').forEach((q) => { if (q.dataset.i !== '0') q.querySelector('circle').setAttribute('fill', +q.dataset.i === pick ? '#ffc23d' : '#e9edef'); }); });
    open('원심분리기', msg, s, go);
  }
  function wallF() {
    clue('wall');
    const uv = el('div', 'uv', '시약 A 500 / 시약 B 200 / 시약 C 50 (µL)'); uv.hidden = true;
    const wb = el('div', 'wb'); wb.append(p('랩 규칙: 번호는 그대로 적지 말 것', 'hint'), p('냉동고 번호: 위에 올려 둔 병 순서대로 원자번호'), p('PC 폴더 번호: 그래프 봉우리 높이, 왼쪽부터'));
    const b = has('uv') ? btn('UV 손전등 비추기', () => { X.click(); uv.hidden = !uv.hidden; b.textContent = uv.hidden ? 'UV 손전등 비추기' : 'UV 끄기'; if (!Q.sv.uv) solve('uv'); clue('uv'); }) : p('가운데 한 줄은 급하게 지운 자국이다. 형광 잉크 냄새가 난다.');
    open('칠판', wb, uv, b);
  }
  function mixF() {
    if (has('code')) return open('피펫과 시약', p('섞은 용액에 숫자가 떠 있다. 3 8 2'));
    if (!Q.sv.uv) return open('피펫과 시약', p('시약이 세 병 있다. 얼마씩 넣어야 하는지 알아야 한다. 어딘가에 비율이 적혀 있을 것이다.'));
    const R = [['시약 A', 500, 260], ['시약 B', 200, 110], ['시약 C', 50, 32]]; let i = 0, v = 0, down = false;
    const msg = p(''), num = el('div', 'lcd', '0'), bar = el('div', 'gauge'), fill = el('i'), z = el('u'); bar.append(fill, z); fill.style.cssText = 'left:0;margin:0;width:0';
    const say = (bad) => { msg.className = bad ? 'bad' : ''; msg.textContent = bad || `${R[i][0]}를 ${R[i][1]} µL 넣어요. 누르는 동안 들어가고, 초록 칸에서 손을 떼요.`; };
    const draw = () => { num.textContent = Math.round(v) + ' µL'; fill.style.width = Math.min(100, v / R[i][1] * 62.5) + '%'; z.style.left = '55%'; z.style.width = '15%'; };
    const up = () => { if (!down) return; down = false; const [, goal] = R[i]; if (v >= goal * .88 && v <= goal * 1.12) { tn(700, .1, .12, 0, 'sine', 1500); i++; v = 0; if (i === 3) { mg = null; give('code'); return open('색이 변했다', p('형광빛 숫자가 떠올랐다.'), el('div', 'lcd', '382')); } say(); } else { say(v < goal ? '모자라요. 처음부터 다시 넣어요.' : '넘쳤어요. 처음부터 다시 넣어요.'); v = 0; } draw(); };
    const b = btn('누르는 동안 넣기', () => {}); b.classList.add('hold-b'); b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); down = true; }); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('contextmenu', (e) => e.preventDefault());
    say(); draw(); open('피펫과 시약', msg, num, bar, b); mg = (dt) => { if (down) { v += R[i][2] * dt; draw(); if (v > R[i][1] * 1.4) up(); } };
  }
  function tableF() { const t = el('div', 'pt'); [['He', 2], ['O', 8], ['Na', 11], ['Cl', 17], ['K', 19], ['Ca', 20], ['Fe', 26], ['Cu', 29]].forEach(([s, n]) => { const d = el('div', '', s); d.prepend(el('small', '', n)); t.append(d); }); open('원소 주기율표', t); }
  function freezerF() {
    clue('frz');
    if (!Q.sv.frz) return open('초저온 냉동고', p('위에 병이 세 개 놓여 있다. Na, Cl, Fe'), keypad(6, '111726', () => { solve('frz'); freezerF(); }, '열리지 않는다. 원자번호를 두 자리씩 이어 붙이면 여섯 자리다.'));
    const a = has('receipt') ? p('재료 상자: 비어 있다. 바닥에 있던 영수증은 챙겼다.') : btn('이상하게 가벼운 실험 재료 상자 열기', () => { give('receipt'); freezerF(); }, 'b w');
    const b = has('card') ? p('시료함: 열려 있다.') : btn('잠긴 시료함 보기', () => open('시료함', p('라벨에 ‘한도윤’이라고 적혀 있다. 6년 동안 아무도 못 치운 선배의 시료함이다. 세 자리 다이얼이 달렸다.'), keypad(3, '382', () => scrape(() => { give('card'); freezerF(); }), '다르다. 실험대에서 숫자를 만들 수 있을 것 같다.')), 'b w');
    open('냉동고 안', a, b);
  }
  function pcF() {
    if (Q.sv.pc) return open('숨긴 폴더', paper([['실제 결과', '효과 없음'], ['투고할 논문', '효과 아주 큼'], ['마지막 수정', '하선배']]), p('결과를 바꿔치기한 증거다. 서버 삭제가 진행 중이다. 서두르자.'), btn('하선배 말대로 초기화를 승인한다', () => early('deal'), 'b r'));
    const pk = [7, 4, 2, 9], x = (i) => 62 + i * 66, y = (v) => 190 - v * 17; let d = `M30 190`; pk.forEach((v, i) => { d += ` L${x(i) - 24} 190 C${x(i) - 9} 190 ${x(i) - 9} ${y(v)} ${x(i)} ${y(v)} C${x(i) + 9} ${y(v)} ${x(i) + 9} 190 ${x(i) + 24} 190`; }); d += ' L300 190';
    const s = svg('0 0 310 215', `<rect width="310" height="215" fill="#fff"/>${[...Array(11)].map((_, v) => `<line x1="30" x2="302" y1="${y(v)}" y2="${y(v)}" stroke="${v % 5 ? '#dbe1e4' : '#9aa5ac'}"/><text x="24" y="${y(v) + 4}" text-anchor="end" font-size="12" fill="#46525a">${v}</text>`).join('')}<path d="${d}" fill="#1c62d122" stroke="#1c62d1" stroke-width="2.5"/><text x="166" y="209" text-anchor="middle" font-size="12" fill="#46525a">파장</text>`);
    open('분석 PC', p('실험 결과 그래프 옆에 잠긴 폴더가 하나 있다.'), s, keypad(4, '7429', () => who(() => dodge(() => { solve('pc'); alarm(); pcF(); })), '폴더가 열리지 않는다. 봉우리마다 가장 높은 곳을 읽자.'));
  }
  function boardF() { clue('board'); open('재실 명단', paper([['하선배, 오늘 22:10', '퇴근'], ['나, 오늘 14:00', '재실'], ['한도윤, 6년 전 03:14', '재실']]), p('한도윤은 6년 전에 말도 없이 사라졌다는 박사과정 선배다. 퇴실 칸이 아직 비어 있다. 뒤쪽 PC 3이 그 자리라고 들었다.')); Q.sv.board = 1; }
  function pc3F() {
    if (has('thesis')) return open('PC 3', p('화면이 꺼지지 않는다. 커서가 혼자 깜빡인다.'));
    open('PC 3', p('6년째 아무도 안 쓰는 자리인데 켜져 있다. 네 자리 암호를 묻는다. 힌트: 마지막으로 들어온 시각'), keypad(4, '0314', () => { X.type(8); give('thesis'); open('PC 3', p('바탕화면에 파일이 하나 있다. 학위논문_최종_v47. 작성자 한도윤. 하선배가 투고하려는 논문과 똑같다.'), p('인쇄 버튼을 누르지 않았는데 프린터가 돌아간다.')); setTimeout(() => X.low(), 700); }, '틀렸다. 화면이 잠깐 깜빡였다.'));
  }
  function guardF() { open('경비실 인터폰', p('누르면 경비 아저씨가 문을 열어 준다. 야간 잔류 사유서를 쓰고 바로 집에 간다.'), btn('더 찾아본다', close), btn('경비실을 부른다', () => early('guard'), 'b w')); }
  function doorF() {
    if (!has('card')) return open('출입문', p('카드와 번호가 모두 있어야 열린다. 비상 출입카드가 랩실 어딘가에 있을 것이다.'));
    open('출입문', p(Q.sv.c_memo ? '카드가 읽혔다. 번호 네 자리를 넣자. 휴지통 메모는 가방의 수첩에 있다.' : '카드가 읽혔다. 비상 카드와 번호가 있으면 앱 잠금도 풀린다. 그런데 이번 달 번호를 아직 못 외웠다. 누가 적어 둔 게 없을까?'), keypad(4, '3921', () => { if (!has('usb')) return open('출입문', p('문은 열린다. 그런데 원본이 없으면 아무도 내 말을 안 믿는다. 검은 튜브 안에 든 게 뭔지 확인하자.'), btn('돌아가서 찾는다', close)); if (!Q.sv.pc) return open('출입문', p('원본만으로는 하선배가 발뺌할 수 있다. 분석 PC에 남은 기록까지 확인하고 나가자.'), btn('돌아간다', close)); close(); bridge(); }, '문이 삑 소리를 냈다. 휴지통 메모를 다시 읽어 보자.'));
  }

  /* ---------- 카톡: 하선배 대화, 그리고 힌트를 주는 ‘알 수 없음’ ---------- */
  function hint() {
    const H = [
      [!has('note'), '문이 잠겼어요. 어떡하죠ㅠㅠ', '왼쪽 실험대에 있는 노트부터 봐.', '왼쪽으로 돌면 실험대 끝에 초록색 노트가 있어.'],
      [!Q.sv.drawer, '서랍 번호가 뭐예요?', '노트를 봐. 매주 화요일이면 다음 날짜는 며칠일까?', '11/11 다음 주야. 1118.'],
      [!Q.sv.uv, 'UV 손전등은 어디에 써요?', '지워진 글씨를 비춰 봐.', '오른쪽 칠판이야.'],
      [!has('code'), '시약 비율을 모르겠어요', '내가 칠판에 적어 뒀어. UV로 비춰 봐.', 'A 500, B 200, C 50.'],
      [!Q.sv.frz, '냉동고 여섯 자리가 뭐예요?', '위에 병 세 개 있지? 주기율표를 봐.', 'Na 11, Cl 17, Fe 26. 111726.'],
      [!has('card'), '시료함 세 자리는요?', '시약을 섞으면 숫자가 보일 거야.', '382.'],
      [!has('usb'), '이 검은 튜브는 뭐예요?', '원심분리기에 돌려 봐. 무게를 맞춰서.', '1번 맞은편은 4번이야.'],
      [!Q.sv.pc, '분석 PC 폴더 번호가 뭐예요?', '그래프 봉우리를 읽어.', '왼쪽부터 7, 4, 2, 9.'],
      [!Q.sv.c_memo, '문 번호가 바뀌었어요', '그 사람은 메모를 잘 버려. 휴지통을 봐.', '의자 뒤쪽 바닥에 휴지통이 있어.'],
      [true, '문 번호 메모를 못 풀겠어요', '병은 세 개. 거기서부터 차례로.', '3, 9, 2, 1.'],
    ], i = H.findIndex((h) => h[0]), n = Q.ask[i] || 0; Q.ask[i] = Math.min(1, n + 1); Q.hints++; save(); helpLog.push([1, H[i][1]], [0, H[i][2 + n]]); X.msg(); helpRoom();
  }
  let helpLog = [];
  function room(title, log, ...btns) { const k = el('div', 'kk'); log.forEach(([m, t]) => k.append(p(t, m === 2 ? 'day' : m ? 'me' : ''))); open(title, k, ...btns); k.scrollTop = 1e6; pan.scrollTop = 1e6; }
  function helpRoom() { room('알 수 없음', [[0, '막히면 물어봐. 그 랩실, 나도 오래 썼거든.'], ...helpLog], btn('막혔다고 물어보기', hint), btn('하선배 대화 보기', chat, 'b w')); }
  function chat() { $('#kt').classList.remove('n'); room('하선배', [...HISTORY, ...TODAY, ...chatLog], btn('‘알 수 없음’에게 톡 하기', helpRoom), Q.sv.pc ? btn('초기화를 승인하고 2저자가 된다', () => early('deal'), 'b r') : null); }
  $('#kt').onclick = () => on && chat();

  /* ---------- 경보 ---------- */
  function alarm() { Q.cd = 240; save(); W.alarm = 1; W.room = .35; for (let i = 0; i < 4; i++) tn(i % 2 ? 330 : 440, .3, .14, i * .32, 'sawtooth'); sun('폴더 열었네. 4분 뒤에 서버 다 지워져. 초기화 승인하면 논문 2저자에 네 이름 넣어 줄게.'); }

  /* ---------- 가방, 둘러보기 ---------- */
  function bag() { const b = $('#bag'); b.textContent = ''; b.append(btn(`🎒 가방 ${Q.inv.length}`, () => pan.hidden && open('가방', ...(Q.inv.length ? Q.inv.map((k) => { const d = el('div', 'item' + (ITEM[k][2] ? ' ev' : '')); d.append(el('b', '', ITEM[k][0]), el('span', '', ITEM[k][1])); return d; }) : [p('아직 아무것도 없어요. 동그라미를 눌러 살펴보세요.')]), ...(clues().length ? [el('h2', '', '📒 단서 수첩'), ...clues()] : [])))); $('#et span').textContent = `증거 ${EV.filter(has).length} / 3`; }
  const turn = (d) => { if (!pan.hidden) return; goal = Math.round(goal / (Math.PI / 6)) * (Math.PI / 6) + d * Math.PI / 6; X.click(); };
  $('#tl').onclick = () => turn(1); $('#tr').onclick = () => turn(-1);
  let drag = null; const area = $('#e');
  area.addEventListener('pointerdown', (e) => { if (e.target.closest('#bag,#et,.turn')) return; drag = [e.clientX, e.clientY, goal, pitch]; });
  addEventListener('pointermove', (e) => { if (!drag || !on || !pan.hidden) return; const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; if (Math.abs(dx) + Math.abs(dy) < 6) return; goal = drag[2] + dx * .0042; yaw += (goal - yaw) * .5; pitch = clamp(drag[3] + dy * .003, -.62, .38); });
  for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => (drag = null));
  addEventListener('keydown', (e) => { if (!on) return; if (e.key === 'Escape' && !pan.hidden) close(); if (e.key === 'ArrowLeft') turn(1); if (e.key === 'ArrowRight') turn(-1); });

  return {
    letGo() {},
    start(resume) {
      const s = esc(); Q = Object.assign(fresh(), resume && s.inv ? { inv: s.inv, sv: s.sv, hints: s.hints, sec: s.sec, cd: s.cd, ask: s.ask || {} } : {}); if (Q.cd != null) Q.cd = Math.max(Q.cd, 120);
      on = true; chatLog = []; helpLog = []; yaw = goal = 0; pitch = -.12; W.free = { yaw, pitch }; W.look.p.set(0, 1.5, .5); W.room = Q.cd != null ? .35 : 1; W.alarm = Q.cd != null ? 1 : 0; G.classList.add('esc'); $('#talk').textContent = ''; bag(); save();
    },
    stop() { on = false; mg = null; pan.hidden = brk.hidden = true; G.classList.remove('esc'); W.free = null; if (Q) save(); },
    tick(dt) {
      if (!on) return; Q.sec += dt; yaw += (goal - yaw) * .16; W.free.yaw = yaw; W.free.pitch = pitch;
      for (const s of SPOTS) { const q = W.spot(s.at); s.b.style.display = q.on ? '' : 'none'; if (q.on) { s.b.style.left = q.x + 'px'; s.b.style.top = q.y + 'px'; const dn = s.done?.(), nw = !dn && s.new?.(); s.b.className = 'hs' + (dn ? ' done' : nw ? ' new' : ''); } }
      const t = $('#et b');
      mg?.(dt);
      if (Q.cd != null) { if (!mg) Q.cd -= dt; t.className = 'red'; t.textContent = `삭제까지 ${Math.floor(Q.cd / 60)}:${String(Math.max(0, Math.floor(Q.cd % 60))).padStart(2, '0')}`; if (Q.cd <= 0) { Q.cd = 150; return early('wipe'); } }
      else { t.className = ''; const m = Math.min(59, 5 + Math.floor(Q.sec / 20)); t.textContent = `23:${String(m).padStart(2, '0')}`; }
    },
    get Q() { return Q; }, face(a, b) { yaw = goal = a; pitch = b; },
  };
}
