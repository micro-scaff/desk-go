/**
 * 按需检查自有 CSS，避免把原生样式对象或第三方文件交给 Stylelint。
 */
import stylelint from "stylelint";

import {
  globSync
} from "node:fs";

const files = globSync("src/**/*.css");

if (files.length === 0) {
  process.stdout.write("没有 CSS 文件，跳过 Stylelint。\n");
} else {
  const result = await stylelint.lint({
    files,
    formatter: "string"
  });

  process.stdout.write(result.report);
  process.exitCode = Number(result.errored);
}
