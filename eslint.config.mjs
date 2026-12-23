/**
 * 基于项目的 React 预设，隔离原生运行环境和 Node 构建工具。
 */
import {
  REACT
} from "@mt-kit/eslint-config";

import {
  builtinModules
} from "node:module";

/**
 * DOM 节点规则只适用于网页，保留 React、Hooks 和 TypeScript 检查。
 */
const nativeOverrides = Object.fromEntries(REACT.flatMap(config => {
  return Object.keys(config.rules ?? {});
}).
    filter(name => {
      return name.startsWith("@eslint-react/dom-");
    }).
    map(name => {
      return [
        name,
        "off"
      ];
    }));

export default [
  ...REACT,
  {

    /**
     * RN 发布入口含 Flow 语法，外部导出由 TypeScript 声明校验。
     * 类型导入和运行时导入分行是预设要求。
     */
    settings: {
      "import-x/ignore": [
        "node_modules/react-native/"
      ]
    },
    rules: {
      "no-duplicate-imports": [
        "error",
        {
          allowSeparateTypeImports: true
        }
      ],
      "import-x/exports-last": "off"
    }
  },
  {
    ignores: [
      ".agents/**",
      "android/**",
      "ios/**",
      "harmony/**",
      "build/**"
    ]
  },
  {
    files: [
      "App.tsx",
      "index.js",
      "src/**/*.{ts,tsx,js}"
    ],
    rules: {
      ...nativeOverrides,
      "no-restricted-globals": [
        "error",
        "document",
        "localStorage",
        "sessionStorage",
        "window",
        "navigator",
        "process",
        "Buffer"
      ],
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            "react-dom",
            "react-dom/**",
            "react-router-dom",
            "node:*",
            ...builtinModules
          ]
        }
      ]
    }
  },
  {
    files: [
      "*.config.js"
    ],
    languageOptions: {
      sourceType: "commonjs"
    },
    rules: {
      "unicorn/prefer-module": "off",
      "padding-line-between-statements": "off"
    }
  }
];
