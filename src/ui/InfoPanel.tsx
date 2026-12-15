"use client";

// 출처와 개인정보 안내. 가져다 쓴 것의 출처와, 이 게임이 무엇을 왜 저장하는지 적는다.
// 저장하는 항목이 바뀌면 여기도 같이 고친다 (supabase/schema.sql, game/profile.ts).

import { BOARD, FOCUS } from "./menu";

/** 문의 전용 주소 */
const CONTACT = "diffjavu@gmail.com";
const LINK = `underline decoration-ink/40 underline-offset-2 ${FOCUS}`;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-4 first:mt-0">
      <h3 className="font-sign text-xl">{title}</h3>
      <div className="mt-1.5 space-y-1.5 text-base leading-snug text-ink/85">{children}</div>
    </section>
  );
}

export function InfoPanel({ onClose }: { onClose: () => void }) {
  return (
    <div className={`p-4 text-left ${BOARD}`}>
      <h2 className="text-center font-sign text-3xl">출처와 개인정보</h2>

      <div className="mt-3 h-[min(27rem,calc(100dvh-11.5rem))] overflow-y-auto overscroll-contain px-1 pb-1">
        <Section title="이 게임은">
          <p>혼자 만든 비영리 게임이에요. 광고와 결제가 없어요. 가게, 메뉴, 손님은 모두 지어낸 것이에요.</p>
        </Section>

        <Section title="저장하는 것">
          <p>랭킹에 올리려고 닉네임을 정하면 아래 내용이 서버에 저장돼요.</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>닉네임과 고른 동네</li>
            <li>판마다의 점수, 난이도, 시작과 끝난 시각, 누른 순서 (점수를 서버에서 다시 계산해 확인하는 데 써요)</li>
            <li>이 기기를 알아보는 무작위 번호를 알아볼 수 없게 바꾼 값</li>
          </ul>
          <p>닉네임을 정하지 않아도 판은 할 수 있어요. 그때는 누구 것인지 모르는 판 기록만 남아요.</p>
          <p>도배를 막으려고 접속 주소(IP)를 알아볼 수 없게 바꾼 값과 횟수를 저장해요. 횟수를 세는 최대 1시간 동안만 쓰고, 지난 것은 차례로 지워요. 주소 자체는 저장하지 않아요.</p>
          <p>이름, 전화번호, 이메일, 위치는 받지 않아요. 동네는 직접 고른 것이고 실제 위치를 확인하지 않아요.</p>
        </Section>

        <Section title="얼마나 두는지">
          <p>닉네임과 판 기록은 게임을 운영하는 동안 두고, 게임을 닫을 때 모두 지워요. 랭킹은 매주 새로 시작하지만 지난 주 기록도 남아 있어요.</p>
          <p>만 14세 미만은 보호자와 함께 써 주세요. 닉네임에 실제 이름이나 연락처를 적지 마세요.</p>
        </Section>

        <Section title="이 기기에만 두는 것">
          <p>닉네임과 동네, 평가 도감, 연습 여부, 난이도와 소리 설정은 이 브라우저에 저장돼요. 브라우저 기록을 지우면 함께 사라져요.</p>
        </Section>

        <Section title="방문 통계">
          <p>게임을 고치는 데 쓰려고 Google Analytics로 방문 통계를 모아요. 몇 명이 판을 시작하고 끝내는지, 다시 하는지, 공유하는지를 봐요.</p>
          <p>보내는 것은 화면을 연 것, 판의 시작과 끝, 난이도와 점수, 공유 버튼을 누른 것이에요. 닉네임과 동네는 보내지 않아요.</p>
          <p>Google이 방문자를 구분하려고 이 브라우저에 쿠키를 저장해요. 광고에는 쓰지 않아요. 브라우저에서 쿠키를 막으면 통계에서 빠져요.</p>
        </Section>

        <Section title="맡긴 곳">
          <p>화면과 서버는 Vercel(미국 회사), 기록은 Supabase(서울에 있는 서버), 방문 통계는 Google(미국 회사)에 맡겨요. 방문 통계와 접속 기록은 해외 서버에 저장될 수 있어요.</p>
        </Section>

        <Section title="문의">
          <p>
            내 기록을 지우고 싶거나, 부적절한 닉네임을 봤거나, 그 밖에 알릴 것이 있으면 메일을 보내 주세요.{" "}
            <a className={LINK} href={`mailto:${CONTACT}`}>
              {CONTACT}
            </a>
          </p>
          <p>기록을 지워 달라고 할 때는 닉네임과 동네를 적어 주세요.</p>
        </Section>

        <Section title="출처">
          <ul className="list-disc space-y-1 pl-5">
            <li>
              재료와 뒤집개 모형, 효과음: Kenney, CC0 (
              <a className={LINK} href="/models/kenney/License.txt" target="_blank" rel="noreferrer">
                라이선스
              </a>
              )
            </li>
            <li>
              레트로 효과음: Kronbits의 200 Free SFX, CC0 (
              <a className={LINK} href="/sounds/retro/License.txt" target="_blank" rel="noreferrer">
                출처
              </a>
              )
            </li>
            <li>
              가게 효과음: Shapeforms Audio의 무료 묶음, 전용 라이선스 (
              <a className={LINK} href="/sounds/shop/License.txt" target="_blank" rel="noreferrer">
                안내
              </a>
              )
            </li>
            <li>
              배경음악: OpenGameArt의 다섯 곡(Doge, TinyWorlds, OwlishMedia, Zane Little Music, Of Far Different Nature), 모두 CC0 (
              <a className={LINK} href="/sounds/music/License.txt" target="_blank" rel="noreferrer">
                출처
              </a>
              )
            </li>
            <li>
              손 모형: WebXR Input Profiles의 generic-hand, MIT, Copyright 2019 Amazon (
              <a className={LINK} href="/models/hands/LICENSE.md" target="_blank" rel="noreferrer">
                라이선스
              </a>
              )
            </li>
            <li>글꼴: Black Han Sans, Do Hyeon, SIL 오픈 폰트 라이선스</li>
            <li>아이콘, 손님 얼굴, 그 밖의 그림과 글: 직접 만든 것</li>
          </ul>
        </Section>
      </div>

      <button type="button" onClick={onClose} className={`chunk mt-3 h-12 w-full rounded-xl bg-ink text-xl text-slip ${FOCUS}`}>
        닫기
      </button>
    </div>
  );
}
