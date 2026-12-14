// 재료 그림. 버튼과 주문서가 같은 그림을 써서, 주문서를 보고 바로 버튼을 찾을 수 있게 한다.

import type { Tool } from "@/core/types";

type IconName = Exclude<Tool, "spatula">;

const OUTLINE = "#3b2a20";

function Art({ name }: { name: IconName }) {
  switch (name) {
    case "bread":
      return (
        <>
          <path
            d="M7 29V15.5C3.5 14 3.5 5 10 5h12c6.5 0 6.5 9 3 10.5V29Z"
            fill="#c98a3c"
            stroke={OUTLINE}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="M10 26V14.2C7.6 13 8 8 11 8h10c3 0 3.4 5 1 6.2V26Z" fill="#f6e2b3" />
        </>
      );
    case "egg":
      return (
        <>
          <path
            d="M15 4c5-1 9 1 11 5 3 1 4 5 2 9 0 5-4 9-9 9-3 2-9 2-11-2-4-2-5-7-3-11 0-5 4-8 10-9Z"
            fill="#fffdf5"
            stroke={OUTLINE}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <circle cx="16.5" cy="15.5" r="5.5" fill="#f7a400" stroke="#d98500" strokeWidth="1" />
          <circle cx="14.5" cy="13.5" r="1.6" fill="#ffe9a8" />
        </>
      );
    case "cabbage":
      return (
        <>
          <path
            d="M16 28C8 28 3 22 4 15c1-6 6-10 12-10s11 4 12 10c1 7-4 13-12 13Z"
            fill="#9ad66f"
            stroke={OUTLINE}
            strokeWidth="1.6"
          />
          <path d="M16 27V11M16 19c-3-1-6-3-7-7M16 17c3-1 6-3 7-6M16 23c-2 0-5-1-7-3M16 22c2 0 5-1 7-3" fill="none" stroke="#4f9a35" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M9 8c2-2 5-3 7-3s5 1 7 3" fill="none" stroke="#d5f0b5" strokeWidth="1.6" strokeLinecap="round" />
        </>
      );
    case "ham":
      return (
        <>
          <circle cx="16" cy="16" r="12" fill="#f6a6b2" stroke={OUTLINE} strokeWidth="1.6" />
          <circle cx="16" cy="16" r="9.2" fill="none" stroke="#d9697c" strokeWidth="1.6" />
          <ellipse cx="12.5" cy="13" rx="2.6" ry="1.8" fill="#fbcfd6" />
          <ellipse cx="19.5" cy="18.5" rx="2.2" ry="1.5" fill="#fbcfd6" />
          <ellipse cx="14" cy="20.5" rx="1.5" ry="1" fill="#fbcfd6" />
        </>
      );
    case "cheese":
      return (
        <>
          <path d="M4 22 26 6l3 15-3 6H4Z" fill="#ffc21f" stroke={OUTLINE} strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M4 22h25" stroke="#d9930a" strokeWidth="1.4" />
          <circle cx="20" cy="15" r="2.6" fill="#d9930a" />
          <circle cx="12.5" cy="19" r="1.6" fill="#d9930a" />
          <circle cx="24" cy="24.3" r="1.5" fill="#d9930a" />
          <circle cx="11" cy="24.6" r="1.1" fill="#d9930a" />
        </>
      );
    case "bacon":
      return (
        <>
          <path
            d="M3 9c4-4 6 4 10 0s6 4 10 0 5 2 6 1v6c-1 1-2-3-6 1s-6-4-10 0-6-4-10 0Z"
            fill="#b23a2a"
            stroke={OUTLINE}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path d="M3 12.5c4-4 6 4 10 0s6 4 10 0 5 2 6 1" fill="none" stroke="#f6d2bd" strokeWidth="1.8" />
          <path
            d="M3 19c4-4 6 4 10 0s6 4 10 0 5 2 6 1v6c-1 1-2-3-6 1s-6-4-10 0-6-4-10 0Z"
            fill="#b23a2a"
            stroke={OUTLINE}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path d="M3 22.5c4-4 6 4 10 0s6 4 10 0 5 2 6 1" fill="none" stroke="#f6d2bd" strokeWidth="1.8" />
        </>
      );
    case "sauce":
      return (
        <>
          <path d="M14 3h4l1 5h-6Z" fill="#f4f1ea" stroke={OUTLINE} strokeWidth="1.4" strokeLinejoin="round" />
          <path
            d="M11 8h10c2 2 3 4 3 7v11c0 2-1 3-3 3H11c-2 0-3-1-3-3V15c0-3 1-5 3-7Z"
            fill="#d81f1f"
            stroke={OUTLINE}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <rect x="10.5" y="16" width="11" height="7" rx="1.2" fill="#fff4e6" />
          <path d="M12.5 19.5c1.2-2 2.2 2 3.5 0s2.3 2 3.5 0" fill="none" stroke="#d81f1f" strokeWidth="1.3" strokeLinecap="round" />
        </>
      );
  }
}

/** fluid를 주면 놓인 줄의 너비를 나눠 갖고, max 크기까지만 커진다. */
export function FoodIcon({ name, size = 32, fluid = false, max = 32 }: { name: IconName; size?: number; fluid?: boolean; max?: number }) {
  if (fluid) {
    return (
      <svg viewBox="0 0 32 32" aria-hidden="true" className="h-auto w-full min-w-0 flex-1" style={{ maxWidth: max }}>
        <Art name={name} />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true" className="shrink-0">
      <Art name={name} />
    </svg>
  );
}
