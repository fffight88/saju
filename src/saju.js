/* 사주 계산 모듈 (브라우저·노드 공용). 입력은 이 파일 밖으로 나가지 않는다: 네트워크·저장 호출 없음.
 * 기반: lunar-javascript 1.7.9 (MIT, 6tail). 노드에서는 require, 브라우저에서는 vendor/lunar.js가 만든 전역을 쓴다. */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(require('lunar-javascript'), require('korean-lunar-calendar'));
  } else {
    root.Saju = factory(root, root.KoreanLunarCalendar);
  }
})(typeof self !== 'undefined' ? self : this, function (L, KoreanLunarCalendar) {
  'use strict';
  var Solar = L.Solar;

  // ---------- 1. 한국 시각 기준 표 (벽시계 -> UTC) ----------
  // 출처 상태: 법령·관보 원문은 열지 못함("확인 못 함"). 아래 값은 (가) IANA tz 데이터베이스 asia 파일 Zone Asia/Seoul + Rule ROK
  // (국가기록원 공고·옛 신문 인용), (나) 한국어 위키백과 '한국 표준시' 목록과 맞춰 본 2차 자료다. 자세한 내용은 NOTES.md.
  var MIN = 60000;
  var BASE_OFFSET = 540; // 분. UTC+9:00
  // 서머타임 구간 [해, 시작(월,일,시,분), 끝(월,일,시,분)] — 시작·끝은 그때 벽시계 기준. 끝은 '다음날 0시'로 적음.
  function sunOnOrAfter(y, m, d) { var dt = new Date(Date.UTC(y, m - 1, d)); return d + ((7 - dt.getUTCDay()) % 7); }
  function satOnOrAfter(y, m, d) { var dt = new Date(Date.UTC(y, m - 1, d)); return d + ((6 - dt.getUTCDay() + 7) % 7); }
  var DST = [
    [1948, [6, 1, 0, 0], [9, 13, 0, 0]],
    [1949, [4, 3, 0, 0], [9, satOnOrAfter(1949, 9, 7) + 1, 0, 0]],
    [1950, [4, 1, 0, 0], [9, satOnOrAfter(1950, 9, 7) + 1, 0, 0]],
    [1951, [5, 6, 0, 0], [9, satOnOrAfter(1951, 9, 7) + 1, 0, 0]],
    [1955, [5, 5, 0, 0], [9, 9, 0, 0]],
    [1956, [5, 20, 0, 0], [9, 30, 0, 0]]
  ];
  for (var yy = 1957; yy <= 1960; yy++) DST.push([yy, [5, sunOnOrAfter(yy, 5, 1), 0, 0], [9, satOnOrAfter(yy, 9, 17) + 1, 0, 0]]);
  for (yy = 1987; yy <= 1988; yy++) DST.push([yy, [5, sunOnOrAfter(yy, 5, 8), 2, 0], [10, sunOnOrAfter(yy, 10, 8), 3, 0]]);
  // 표준시 자오선 변경: 1954-03-21 0시부터 UTC+8:30, 1961-08-10 0시(그때 벽시계)부터 UTC+9:00
  var STD_CHANGES = [
    { wall: [1954, 3, 21, 0, 0], base: 510 },
    { wall: [1961, 8, 10, 0, 0], base: 540 }
  ];
  var FIRST_VERIFIED_UTC = Date.UTC(1945, 8, 8) - 9 * 60 * MIN; // 1945-09-08 이전은 확인 못 함

  function wallMs(a) { return Date.UTC(a[0], a[1] - 1, a[2], a[3], a[4]); }
  // 전환 목록 [{utc, offset}] 만들기
  var TRANSITIONS = (function () {
    var ev = [];
    STD_CHANGES.forEach(function (c) { ev.push({ wall: wallMs(c.wall), kind: 'base', base: c.base }); });
    DST.forEach(function (r) {
      ev.push({ wall: wallMs([r[0]].concat(r[1])), kind: 'dst', on: true });
      ev.push({ wall: wallMs([r[0]].concat(r[2])), kind: 'dst', on: false });
    });
    ev.sort(function (a, b) { return a.wall - b.wall; });
    var base = BASE_OFFSET, dst = false, cur = base, out = [];
    ev.forEach(function (e) {
      var oldOff = cur;
      if (e.kind === 'base') base = e.base; else dst = e.on;
      cur = base + (dst ? 60 : 0);
      out.push({ utc: e.wall - oldOff * MIN, offset: cur });
    });
    return out;
  })();
  function offsetAtUtc(utcMs) {
    var off = BASE_OFFSET;
    for (var i = 0; i < TRANSITIONS.length; i++) { if (utcMs >= TRANSITIONS[i].utc) off = TRANSITIONS[i].offset; else break; }
    return off;
  }
  // 벽시계(그때 한국 시각) -> UTC. 겹치는 시각은 먼저 오는 쪽, 건너뛴 시각은 전환 직전 기준으로 푼다.
  function wallToUtc(wall) {
    var cands = [], offs = [510, 540, 570, 600];
    offs.forEach(function (o) { var u = wall - o * MIN; if (offsetAtUtc(u) === o) cands.push({ utc: u, offset: o }); });
    if (cands.length === 1) return { utc: cands[0].utc, offset: cands[0].offset, ambiguous: false, gap: false };
    if (cands.length > 1) { cands.sort(function (a, b) { return a.utc - b.utc; }); return { utc: cands[0].utc, offset: cands[0].offset, ambiguous: true, gap: false }; }
    // 건너뛴 시각: 전환 직전 오프셋으로 푼다
    var best = null;
    TRANSITIONS.forEach(function (t, i) {
      var prev = i === 0 ? BASE_OFFSET : TRANSITIONS[i - 1].offset;
      var u = wall - prev * MIN;
      if (u >= t.utc && wall - t.offset * MIN < t.utc) best = { utc: u, offset: prev };
    });
    best = best || { utc: wall - BASE_OFFSET * MIN, offset: BASE_OFFSET };
    return { utc: best.utc, offset: best.offset, ambiguous: false, gap: true };
  }

  var LONGITUDE_CORRECTION_MIN = 32; // 서울: 135° 기준보다 약 8° 서쪽, 1°=4분

  // ---------- 2. 글자 표 ----------
  var GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  var ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  var GAN_KO = ['갑', '을', '병', '정', '무', '기', '경', '신', '임', '계'];
  var ZHI_KO = ['자', '축', '인', '묘', '진', '사', '오', '미', '신', '유', '술', '해'];
  var EL = ['木', '火', '土', '金', '水'];
  var EL_KO = { '木': '목', '火': '화', '土': '토', '金': '금', '水': '수' };
  var GAN_EL = ['木', '木', '火', '火', '土', '土', '金', '金', '水', '水'];
  var ZHI_EL = ['水', '土', '木', '木', '土', '火', '火', '土', '金', '金', '土', '水']; // 지지 본기
  var GENERATED_BY = { '木': '水', '火': '木', '土': '火', '金': '土', '水': '金' };

  function ganIdx(ch) { return GAN.indexOf(ch); }
  function zhiIdx(ch) { return ZHI.indexOf(ch); }
  function pillar(gz) {
    var g = ganIdx(gz.charAt(0)), z = zhiIdx(gz.charAt(1));
    return { text: gz, gan: gz.charAt(0), zhi: gz.charAt(1), ganKo: GAN_KO[g], zhiKo: ZHI_KO[z], ganEl: GAN_EL[g], zhiEl: ZHI_EL[z] };
  }

  // ---------- 3. 강·중·약 (PLAN.md 4절) ----------
  function strength(pillars) {
    var dm = pillars.day.gan, dmEl = GAN_EL[ganIdx(dm)];
    var good = {}; good[dmEl] = true; good[GENERATED_BY[dmEl]] = true;
    var known = !!pillars.hour;
    var score = 0, parts = [];
    function add(label, el, w) { var hit = !!good[el]; if (hit) score += w; parts.push({ label: label, el: el, weight: w, hit: hit }); }
    add('월지', pillars.month.zhiEl, 2);
    add('일지', pillars.day.zhiEl, 1);
    add('연간', pillars.year.ganEl, 1);
    add('연지', pillars.year.zhiEl, 1);
    add('월간', pillars.month.ganEl, 1);
    if (known) { add('시간', pillars.hour.ganEl, 1); add('시지', pillars.hour.zhiEl, 1); }
    var grade;
    if (known) grade = score >= 5 ? '강' : (score >= 3 ? '중' : '약');
    else grade = score >= 4 ? '강' : (score >= 2 ? '중' : '약');
    return { score: score, max: known ? 8 : 6, grade: grade, timeKnown: known, parts: parts };
  }
  function countElements(pillars) {
    var c = { '木': 0, '火': 0, '土': 0, '金': 0, '水': 0 };
    ['year', 'month', 'day', 'hour'].forEach(function (k) { var p = pillars[k]; if (p) { c[p.ganEl]++; c[p.zhiEl]++; } });
    return c;
  }

  // ---------- 4. 사주 계산 ----------
  var WARN_TEXT = '이 기간은 시각 기준이 바뀐 때라 시주가 다를 수 있어요';
  function fromNaive(ms) { var d = new Date(ms); return Solar.fromYmdHms(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes(), 0); }
  // 연·월주: 절입은 순간(UTC)이므로 실제 순간을 베이징 시계(UTC+8, lunar-javascript 절기표 기준)로 옮겨 본다.
  function yearMonth(utcMs) {
    var lu = fromNaive(utcMs + 480 * MIN).getLunar();
    return { year: lu.getYearInGanZhiExact(), month: lu.getMonthInGanZhiExact() };
  }

  // 음력 -> 양력은 한국천문연구원 기준표를 담은 korean-lunar-calendar를 쓴다.
  // (lunar-javascript는 중국 달력이라 새달(삭) 시각이 자정 가까운 해에 한국 음력과 하루 다르다 — NOTES.md 2번 발견)
  function lunarToSolar(ly, lm, ld, leap) {
    var k = new KoreanLunarCalendar();
    if (!k.setLunarDate(ly, lm, ld, !!leap)) throw new Error('없는 음력 날짜예요');
    var s = k.getSolarCalendar();
    return { year: s.year, month: s.month, day: s.day };
  }

  /* input: { calendar:'solar'|'lunar', year, month, day, leap?:bool, hour?:0-23|null, minute?:0-59 } */
  function calculate(input) {
    var flags = [], notes = [];
    var y = input.year, m = input.month, d = input.day;
    var cal = input.calendar === 'lunar' ? 'lunar' : 'solar';
    var lunarInput = null;
    if (cal === 'lunar') {
      lunarInput = { year: y, month: m, day: d, leap: !!input.leap };
      var s0 = lunarToSolar(y, m, d, !!input.leap); y = s0.year; m = s0.month; d = s0.day;
    }
    var timeKnown = input.hour !== null && input.hour !== undefined && input.hour !== '';
    var pillars = {}, utcMs, offsetMin, lmt;

    if (timeKnown) {
      var hh = +input.hour, mm = +(input.minute || 0);
      var w = wallToUtc(Date.UTC(y, m - 1, d, hh, mm));
      utcMs = w.utc; offsetMin = w.offset;
      if (w.ambiguous) { flags.push('ambiguous_wall'); notes.push('그날 이 시각은 시계가 두 번 지나간 때라 앞선 쪽으로 계산했어요'); }
      if (w.gap) { flags.push('skipped_wall'); notes.push('그날 이 시각은 시계가 건너뛴 때라 직전 기준으로 계산했어요'); }
      if (offsetMin !== BASE_OFFSET) flags.push('time_basis_changed');
      if (utcMs < FIRST_VERIFIED_UTC) flags.push('before_verified_range');
      var ym = yearMonth(utcMs);
      lmt = utcMs + (BASE_OFFSET - LONGITUDE_CORRECTION_MIN) * MIN; // 지방평균시 = UTC + 8:28
      var lu = fromNaive(lmt).getLunar();
      pillars.year = pillar(ym.year); pillars.month = pillar(ym.month);
      pillars.day = pillar(lu.getDayInGanZhiExact2());
      pillars.hour = pillar(lu.getTimeInGanZhi());
    } else {
      // 시간 모름: 연·월은 낮 12시 기준. 그날 안에 절입이 있으면 표시.
      var wn = wallToUtc(Date.UTC(y, m - 1, d, 12, 0));
      var w0 = wallToUtc(Date.UTC(y, m - 1, d, 0, 0)), w1 = wallToUtc(Date.UTC(y, m - 1, d, 23, 59));
      var a = yearMonth(w0.utc), b = yearMonth(w1.utc), c = yearMonth(wn.utc);
      if (a.year !== b.year || a.month !== b.month) { flags.push('term_day'); notes.push('이 날은 절기가 바뀌는 날이라 태어난 시각을 모르면 연·월이 다를 수 있어요 (낮 12시 기준으로 계산)'); }
      [w0, wn, w1].forEach(function (x) { if (x.offset !== BASE_OFFSET && flags.indexOf('time_basis_changed') < 0) flags.push('time_basis_changed'); });
      if (wn.utc < FIRST_VERIFIED_UTC && flags.indexOf('before_verified_range') < 0) flags.push('before_verified_range');
      utcMs = wn.utc; offsetMin = wn.offset;
      var lu2 = Solar.fromYmdHms(y, m, d, 12, 0, 0).getLunar();
      pillars.year = pillar(c.year); pillars.month = pillar(c.month);
      pillars.day = pillar(lu2.getDayInGanZhiExact2());
      pillars.hour = null;
    }
    if (flags.indexOf('time_basis_changed') >= 0 || flags.indexOf('before_verified_range') >= 0) notes.push(WARN_TEXT);

    var dm = pillars.day.gan, dmi = ganIdx(dm);
    return {
      input: { calendar: cal, year: input.year, month: input.month, day: input.day, leap: !!input.leap, hour: timeKnown ? +input.hour : null, minute: timeKnown ? +(input.minute || 0) : null },
      solarDate: { year: y, month: m, day: d },
      lunarInput: lunarInput,
      pillars: pillars,
      dayMaster: { gan: dm, ganKo: GAN_KO[dmi], el: GAN_EL[dmi], elKo: EL_KO[GAN_EL[dmi]], yang: dmi % 2 === 0, label: GAN_KO[dmi] + EL_KO[GAN_EL[dmi]] + '(' + dm + ')' },
      elementCounts: countElements(pillars),
      strength: strength(pillars),
      timeBasis: { offsetMin: offsetMin, utcMs: utcMs, localMeanMinutesFromUtc: BASE_OFFSET - LONGITUDE_CORRECTION_MIN, correctionMin: timeKnown ? LONGITUDE_CORRECTION_MIN : 0 },
      flags: flags, notes: notes, warn: flags.indexOf('time_basis_changed') >= 0 || flags.indexOf('before_verified_range') >= 0
    };
  }

  return {
    calculate: calculate, strength: strength, countElements: countElements, lunarToSolar: lunarToSolar,
    wallToUtc: wallToUtc, offsetAtUtc: offsetAtUtc,
    TABLES: { GAN: GAN, ZHI: ZHI, GAN_KO: GAN_KO, ZHI_KO: ZHI_KO, GAN_EL: GAN_EL, ZHI_EL: ZHI_EL, EL_KO: EL_KO },
    DST_PERIODS: DST, STD_CHANGES: STD_CHANGES, TRANSITIONS: TRANSITIONS,
    LONGITUDE_CORRECTION_MIN: LONGITUDE_CORRECTION_MIN, WARN_TEXT: WARN_TEXT
  };
});
