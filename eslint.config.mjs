import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // Next.js는 src/app에서만 쓴다. 프레임워크를 바꿔도 라우팅 폴더만 바뀌게 한다.
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/app/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["next", "next/*"],
              message: "next는 src/app에서만 가져옵니다. 필요한 값은 props로 넘기세요.",
            },
          ],
        },
      ],
    },
  },
  {
    // src/core는 순수 규칙만 둔다. React와 three.js를 가져오지 않는다.
    files: ["src/core/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["react", "react-dom", "react/*", "three", "three/*", "@react-three/*", "next", "next/*", "zustand", "zustand/*"],
              message: "src/core는 화면 라이브러리를 가져오지 않습니다.",
            },
          ],
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // 로컬에 설치한 에이전트 스킬
    ".claude/**",
  ]),
]);

export default eslintConfig;
