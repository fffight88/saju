/* 결과 카드(1080x1920) 그리기. 브라우저 <canvas> 와 노드 시험 둘 다에서 쓴다. 글꼴은 사이트 안 파일(assets/fonts), 네트워크 없음.
   카드에는 생년월일 숫자를 넣지 않는다(일간 이름·제목·키워드·한 줄만). */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.SajuCard = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  var W = 1080, H = 1920, SIDE = 120; // 글이 들어갈 좌우 여백
  var ART_BOTTOM = 620; // 상징이 가운데 아래(약 y 640~1730)에 크게 있으므로, 위쪽 글은 모두 이 선 위에 둔다
  var BOTTOM_MIN = 1700; // 맨 아래 'AI가 쓴 글'·주소 칸은 상징 아래
  var ART = { '甲': 'gap', '乙': 'eul', '丙': 'byeong', '丁': 'jeong', '戊': 'mu', '己': 'gi', '庚': 'gyeong', '辛': 'sin', '壬': 'im', '癸': 'gye' };
  var FONT = '"Noto Serif KR","Noto Serif CJK KR","Nanum Myeongjo","Batang",serif'; // 사이트 안 부분 글꼴(400·700)을 먼저 쓴다
  var GOLD = '#e8d9a8', PALE = '#f2ead6'; // 금색 하나를 중심에, 글은 금색 또는 옅은 미색

  // 글자 폭 어림(노드 시험용): 한글·한자는 글자 크기와 같게, 공백 0.3, 영숫자 0.6
  function estimate(text, size) {
    var w = 0;
    Array.from(text).forEach(function (c) { w += c === ' ' ? 0.3 * size : /[\x21-\x7e·]/.test(c) ? 0.6 * size : size; });
    return w;
  }
  function wrap(measure, text, size, maxW) {
    var words = text.split(' '), lines = [], cur = '';
    words.forEach(function (w) {
      var t = cur ? cur + ' ' + w : w;
      if (measure(t, size) <= maxW) { cur = t; return; }
      if (cur) lines.push(cur);
      cur = w; // 낱말 하나가 한 줄보다 길면 글자 단위로 자른다
      if (measure(cur, size) > maxW) {
        var piece = '';
        Array.from(w).forEach(function (c) { if (measure(piece + c, size) > maxW) { lines.push(piece); piece = c; } else piece += c; });
        cur = piece;
      }
    });
    if (cur) lines.push(cur);
    // two lines: balance widths (avoid a lone last word)
    if (lines.length === 2 && words.length > 2) {
      var best = null;
      for (var i = 1; i < words.length; i++) {
        var a = words.slice(0, i).join(' '), b = words.slice(i).join(' ');
        var wa = measure(a, size), wb = measure(b, size);
        if (wa > maxW || wb > maxW) continue;
        var m = Math.max(wa, wb);
        if (!best || m < best.m) best = { m: m, l: [a, b] };
      }
      if (best) lines = best.l;
    }
    return lines;
  }
  // 그릴 것을 목록으로 만든다. 각 글줄 {kind:'text', text, size, weight(400|700), x(가운데), y, color, w(폭)}
  // 위에서 아래로: '2027 정미년' → 한자 한 글자(원 없이 크게, 금색) → 별명 제목 → 한 줄 글. 가운데 아래는 그림 상징 자리(비움).
  // 맨 아래: 'AI가 쓴 글' 표시와 주소 칸(url: 지금은 빈 글줄, 자리만). 키워드 줄은 카드에 없다.
  function layout(measure, data, art) {
    var ops = [], maxW = W - 2 * SIDE, sh = !!art; // 그림 위에서는 글자 그림자
    function text(t, size, y, color, weight, extra) { var o = { kind: 'text', text: t, size: size, weight: weight || 400, x: W / 2, y: y, color: color, w: measure(t, size), shadow: sh }; if (extra) for (var k in extra) o[k] = extra[k]; ops.push(o); return o; }
    ops.push({ kind: 'bg', art: !!art });
    text(data.topLine, 52, 128, GOLD, 700);
    text(data.stemChar, 170, 262, GOLD, 700, { baseline: 'middle' });
    wrap(measure, data.title, 88, maxW).forEach(function (l, i) { text(l, 88, 448 + i * 100, '#ffffff', 700); });
    var ly = 522 + (wrap(measure, data.title, 88, maxW).length - 1) * 100;
    wrap(measure, data.line, 60, maxW).forEach(function (l, i) { text(l, 60, ly + i * 74, PALE, 400); }); // 12/19: larger for small phone previews
    text(data.footer, 36, 1800, GOLD, 400, { bottom: true });
    text('saju.superblog.kr', 30, 1850, GOLD, 400, { bottom: true, slot: 'url' });
    return ops;
  }

  function data(texts, saju, result) {
    var gan = result.dayMaster.gan, c = texts.cards[gan], s = texts.stems[gan];
    return { topLine: texts.topLine, footer: texts.footer, element: result.dayMaster.el, stemChar: gan, stemName: s.name, image: s.image, art: 'assets/cards/' + ART[gan] + '.jpg', title: c.title, keywords: c.keywords, line: c.line };
  }

  // 브라우저: canvas 에 그린다
  function draw(canvas, d, img) {
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext('2d');
    var measure = function (t, size) { ctx.font = '700 ' + size + 'px ' + FONT; return ctx.measureText(t).width; };
    layout(measure, d, !!img).forEach(function (o) {
      if (o.kind === 'bg' && o.art) {
        ctx.drawImage(img, 0, 0, W, H); // 그림이 꽉 찬 배경(그림에 테두리가 있어 따로 그리지 않음)
      } else if (o.kind === 'bg') {
        var g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0b1426'); g.addColorStop(0.5, '#13203a'); g.addColorStop(1, '#0b1426');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = GOLD; ctx.globalAlpha = 0.55; ctx.lineWidth = 4; ctx.strokeRect(44, 44, W - 88, H - 88);
        ctx.globalAlpha = 0.3; ctx.lineWidth = 2; ctx.strokeRect(66, 66, W - 132, H - 132); ctx.globalAlpha = 1;
      } else {
        ctx.font = o.weight + ' ' + o.size + 'px ' + FONT; ctx.fillStyle = o.color; ctx.textAlign = 'center'; ctx.textBaseline = o.baseline || 'alphabetic';
        if (o.shadow) { ctx.shadowColor = 'rgba(0,0,0,0.75)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 3; }
        ctx.fillText(o.text, o.x, o.y);
        ctx.shadowColor = 'rgba(0,0,0,0)'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      }
    });
  }
  // 그림 불러오기(같은 사이트 파일). 없거나 실패하면 null -> 색 원 카드
  function loadArt(d) {
    return new Promise(function (resolve) {
      if (typeof Image === 'undefined' || !d.art) return resolve(null);
      var im = new Image();
      im.onload = function () { resolve(im); };
      im.onerror = function () { resolve(null); };
      im.src = d.art;
    });
  }
  return { ART_BOTTOM: ART_BOTTOM, BOTTOM_MIN: BOTTOM_MIN, loadArt: loadArt, W: W, H: H, SIDE: SIDE, FONT: FONT, layout: layout, estimate: estimate, wrap: wrap, data: data, draw: draw };
});
