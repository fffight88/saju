# 사주한장

2027 정미년 사주 카드 한 장을 만드는 정적 웹 페이지입니다. https://saju.superblog.kr

- 재미로 보는 풀이이고, 이 풀이는 AI의 도움을 받아 썼습니다.
- 계산은 브라우저 안에서만 합니다. 입력한 생년월일을 서버로 보내거나 저장하지 않습니다(페이지의 Content-Security-Policy가 외부 연결을 막습니다).
- 만세력 계산: lunar-javascript(MIT), 음력→양력: korean-lunar-calendar(MIT). 라이선스는 `vendor/`.
- 글꼴: Noto Serif KR, Pretendard(SIL OFL 1.1). 라이선스는 `assets/fonts/`.
- 기준: 서울 경도 32분 보정, 날짜는 자정에 바뀜. 날짜 30개를 따로 만든 두 번째 계산(천문 계산 등)과 맞춰 본 시험을 거쳤습니다.
