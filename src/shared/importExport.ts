import type { FlowDefinition } from "./types";

interface ExportPayload {
  version: 1;
  flows: FlowDefinition[];
}

/** 判断导入对象是否具备 AutoFlow v1 的顶层结构。 */
function isExportPayload(value: unknown): value is ExportPayload {
  if (!value || typeof value !== "object") return false;
  const payload = value as Partial<ExportPayload>;
  return payload.version === 1 && Array.isArray(payload.flows);
}

/** 将流程导出为稳定格式 JSON，便于备份和迁移。 */
export function exportFlows(flows: FlowDefinition[]): string {
  return JSON.stringify({ version: 1, flows } satisfies ExportPayload, null, 2);
}

/** 从 JSON 文本导入流程，并校验第一版要求的基础结构。 */
export function importFlows(json: string): FlowDefinition[] {
  let payload: unknown;
  try {
    payload = JSON.parse(json);
  } catch {
    throw new Error("JSON 格式错误");
  }

  if (!isExportPayload(payload)) {
    throw new Error("导入文件不是 AutoFlow v1 格式");
  }

  return payload.flows;
}
