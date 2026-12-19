/* Share helpers (pure functions, no DOM, no network): link, preview text, in-app browser detection.
   The shared link names only the day stem page (c/<slug>.html); it never carries a birth date or a score. */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.SajuShare = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  var BASE = 'https://saju.superblog.kr/c/';
  function pageUrl(slug) { return BASE + slug + '.html'; }
  // same wording as the og:title of the static share page
  function title(d) { return '내 2027 사주 카드: ' + d.title + ' (' + d.stemName + ')'; }
  function text(d) { return title(d) + ' · ' + d.line; }
  // KakaoTalk in-app browser blocks downloads: reopen this page in the phone default browser
  function kakaoUrl(href) { return 'kakaotalk://web/openExternal?url=' + encodeURIComponent(href); }
  // 'kakao' | 'inapp' (other app browsers: long-press image save) | 'normal'
  function appKind(ua) {
    ua = ua || '';
    if (/KAKAOTALK/i.test(ua)) return 'kakao';
    if (/NAVER|Instagram|FBAN|FBAV|Line\//i.test(ua)) return 'inapp';
    return 'normal';
  }
  return { pageUrl: pageUrl, title: title, text: text, kakaoUrl: kakaoUrl, appKind: appKind };
});
