// @vitest-environment node

import { resolve } from "node:path";
import { build, type RollupOutput } from "vite";
import { describe, expect, it } from "vitest";

/** 扁平化 Vite 构建结果，便于在测试中查找指定产物。 */
function collectOutputs(result: RollupOutput | RollupOutput[]): RollupOutput["output"] {
  return Array.isArray(result) ? result.flatMap((item) => item.output) : result.output;
}

/** 判断脚本内容是否包含 Content Script 不支持的顶层 ESM 语法。 */
function hasTopLevelModuleSyntax(code: string): boolean {
  return /(^|\n)\s*(import(\s+(?!\()|\{)|export(\s+|\{))/.test(code);
}

describe("content script build", () => {
  it("Content Script 构建产物不包含顶层 ESM import/export", async () => {
    const result = await build({
      configFile: resolve(process.cwd(), "vite.config.ts"),
      logLevel: "silent",
      build: {
        write: false,
        emptyOutDir: false
      }
    });
    const contentScript = collectOutputs(result).find((item) => item.type === "chunk" && item.fileName === "assets/content-script.js");

    expect(contentScript?.type).toBe("chunk");
    expect(contentScript && "code" in contentScript ? hasTopLevelModuleSyntax(contentScript.code) : true).toBe(false);
  });
});
