/* Page wiring: input -> calculation (in the browser) -> result. Input never leaves the page; the visit counter gets fixed event names only. No browser storage writes. */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  // Visit counter event: only a fixed event name is sent, never any input or result value. Silently skipped when the counter script is absent.
  function gc(name) { try { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: name, title: '', event: true }); } catch (e) {} }
  var cals = document.getElementsByName('cal');
  function cal() { return cals[0].checked ? 'solar' : 'lunar'; }
  function sync() { $('leapBox').hidden = cal() !== 'lunar'; $('timeBox').style.display = $('unk').checked ? 'none' : ''; }
  for (var i = 0; i < cals.length; i++) cals[i].addEventListener('change', sync);
  $('unk').addEventListener('change', sync); sync();

  $('f').addEventListener('submit', function (e) {
    e.preventDefault();
    var r;
    try {
      r = Saju.calculate({ calendar: cal(), year: +$('y').value, month: +$('m').value, day: +$('d').value, leap: $('leap').checked,
        hour: $('unk').checked ? null : +$('h').value, minute: $('unk').checked ? null : +$('mi').value });
    } catch (err) { alert('날짜를 다시 확인해 주세요.'); return; }
    var keys = ['year', 'month', 'day', 'hour'];
    keys.forEach(function (k, n) {
      var p = r.pillars[k];
      $('g' + n).textContent = p ? p.gan : '?'; $('z' + n).textContent = p ? p.zhi : '?';
      $('k' + n).textContent = p ? p.ganKo + p.zhiKo : '모름';
    });
    $('dm').textContent = r.dayMaster.label;
    var T = Saju.TABLES, c = r.elementCounts;
    $('els').textContent = ['木', '火', '土', '金', '水'].map(function (el) { return T.EL_KO[el] + ' ' + c[el]; }).join(' · ');
    $('grade').textContent = r.strength.grade;
    $('score').textContent = '(' + r.strength.score + '/' + r.strength.max + '점' + (r.strength.timeKnown ? '' : ', 태어난 시 모름 기준') + ')';
    var w = $('warn'); w.hidden = !r.notes.length; w.textContent = r.notes.join(' / ');
    $('note').textContent = '';
    if (r.lunarInput) $('note').textContent = '음력 입력은 양력 ' + r.solarDate.year + '-' + r.solarDate.month + '-' + r.solarDate.day + '로 계산';
    var g = r.dayMaster.gan, st = SajuTexts.stems[g], cd = SajuTexts.cards[g];
    var grades = { '강': 'strong', '중': 'mid', '약': 'weak' };
    document.documentElement.style.setProperty('--accent', { '木': '#4f7d68', '火': '#a8574a', '土': '#9a7b3a', '金': '#6b7684', '水': '#4a6d9c' }[r.dayMaster.el] || '#6b7684'); // accent = element color of the day stem, thin lines and the highlighted cell only
    $('heroLine').textContent = st.summary;
    $('heroKw').textContent = cd.keywords.join(' \u00b7 ');
    $('dmName').textContent = st.name + ' \u2014 ' + st.image;
    $('dmBase').textContent = st.base;
    $('dmStrength').textContent = st[grades[r.strength.grade]];
    $('dmWhy').textContent = st.why;
    fill($('strengths'), st.strengths); fill($('pitfalls'), st.pitfalls);
    $('people').textContent = st.people; $('work').textContent = st.work;
    $('yLine').textContent = cd.line; $('y27').textContent = st.y2027;
    var ul = $('actions'); ul.textContent = '';
    st.actions.forEach(function (t) { var li = document.createElement('li'); li.textContent = t; ul.appendChild(li); });
    // new result: reset folds (first one open) and close the calculation panel
    var ds = document.querySelectorAll('.folds > details');
    for (var di = 0; di < ds.length; di++) ds[di].open = di === 0;
    $('calc').open = false;
    cardData = SajuCard.data(SajuTexts, Saju, r);
    cardImg = null;
    var mine = cardData;
    SajuCard.draw($('cardCanvas'), cardData); // 글꼴·그림이 올 때까지 먼저 한 번 그림
    var redraw = function () { if (mine === cardData) { SajuCard.draw($('cardCanvas'), cardData, cardImg); showImg(); prepShare(); } };
    fontsReady().then(redraw); // 명조가 다 불러와진 뒤 다시 그리기
    SajuCard.loadArt(mine).then(function (im) { if (im && mine === cardData) { cardImg = im; fontsReady().then(redraw); } });
    showImg(); say(''); $('linkBox').hidden = true; shareFile = null;
    $('result').hidden = false;
    gc('calc');
    // fold the form into one line so the result leads; button reopens it
    var ds2 = function (v) { return (v < 10 ? '0' : '') + v; };
    $('againTxt').textContent = (cal() === 'lunar' ? '\uc74c\ub825 ' : '') + $('y').value + '.' + $('m').value + '.' + $('d').value + ($('unk').checked ? ' \u00b7 \uc2dc\uac01 \ubaa8\ub984' : ' ' + (+$('h').value) + ':' + ds2(+$('mi').value));
    $('f').hidden = true; $('again').hidden = false; $('again').style.display = 'flex';
    $('again').scrollIntoView({ block: 'start' });
  });
  $('againBtn').addEventListener('click', function () { $('f').hidden = false; $('again').hidden = true; $('again').style.display = 'none'; $('f').scrollIntoView({ block: 'start' }); });
  // labeled items (strengths / pitfalls): bold label then text, built with textContent only
  function fill(box, items) {
    box.textContent = '';
    items.forEach(function (x) {
      var p = document.createElement('p'), b = document.createElement('strong');
      p.className = 'item'; b.textContent = x.label; p.appendChild(b); p.appendChild(document.createTextNode(' \u2014 ' + x.text)); box.appendChild(p);
    });
  }
  // small link at the end of the "why" sentence: open the calculation panel and scroll to the day-stem cell
  $('whyLink').addEventListener('click', function () {
    $('calc').open = true;
    $('g2').scrollIntoView({ block: 'center', behavior: 'smooth' });
  });
  var cardData = null, cardImg = null;
  // 사이트 안 명조(400·700)를 canvas 가 쓸 수 있게 미리 불러온다. 못 불러오면 그냥 기본 명조/세리프로 그린다.
  var fontsP = null;
  function fontsReady() {
    if (!fontsP) fontsP = (document.fonts && document.fonts.load)
      ? Promise.all(['400', '700'].map(function (w) { return document.fonts.load(w + ' 48px "Noto Serif KR"', '가甲2027'); })).catch(function () {})
      : Promise.resolve();
    return fontsP;
  }
  var kind = SajuShare.appKind(navigator.userAgent);
  var shareFile = null; // card PNG prepared ahead of the tap: some browsers drop the share permission if the file is made after the tap
  function prepShare() {
    shareFile = null;
    var mine = cardData;
    if (!window.File) return;
    var c = document.createElement('canvas');
    SajuCard.draw(c, cardData, cardImg);
    c.toBlob(function (b) { if (b && mine === cardData) shareFile = new File([b], 'saju-card-2027.png', { type: 'image/png' }); }, 'image/png');
  }
  // the card is shown as an <img> (not the canvas) so a long press can save it in every phone browser, in-app ones included
  function showImg() { var im = $('cardImg'); im.src = $('cardCanvas').toDataURL('image/png'); im.hidden = false; $('cardCanvas').style.display = 'none'; $('cardHint').hidden = false; }
  function say(msg) { $('shareMsg').textContent = msg || ''; }
  if ($('dl')) $('dl').addEventListener('click', function () {
    if (!cardData) return;
    if (kind === 'kakao') { location.href = SajuShare.kakaoUrl(location.href); return; } // reopen in the default browser; the result is not in the address, so the birthday is typed again there
    fontsReady().then(save);
  });
  $('share').addEventListener('click', function () {
    if (!cardData) return;
    gc('share-click');
    var url = SajuShare.pageUrl(cardData.slug), title = SajuShare.title(cardData), text = SajuShare.text(cardData);
    $('linkBox').hidden = true; say('');
    if (!navigator.share) { copyLink(url); return; }
    var data = { title: title, text: text, url: url };
    // with a file some apps drop the url, so the url goes into the text as well
    if (shareFile && navigator.canShare && navigator.canShare({ files: [shareFile] })) data = { title: title, text: text + '\n' + url, files: [shareFile] };
    navigator.share(data).catch(function (e) { if (!e || e.name !== 'AbortError') copyLink(url); });
  });
  function copyLink(url) {
    var box = $('linkBox');
    function manual() { box.value = url; box.hidden = false; box.focus(); box.select(); say('아래 링크를 복사해서 카톡 대화창에 붙여 넣어 주세요.'); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () { say('링크를 복사했어요. 카톡 대화창에 붙여 넣으면 카드 미리보기가 떠요.'); }, manual);
    } else manual();
  }
  function save() {
    var c = document.createElement('canvas');
    SajuCard.draw(c, cardData, cardImg);
    // other app browsers (Naver, Instagram ...) often block downloads: show the picture to long-press
    if (kind === 'inapp') {
      var img = $('cardImg');
      img.src = c.toDataURL('image/png'); img.hidden = false;
      $('cardHint').hidden = false; $('cardCanvas').style.display = 'none';
      img.scrollIntoView({ block: 'center' });
      return;
    }
    c.toBlob(function (b) {
      var u = URL.createObjectURL(b), a = document.createElement('a');
      a.href = u; a.download = 'saju-card-2027.png'; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(u); }, 2000);
    }, 'image/png');
  }
})();
