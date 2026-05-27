/** 替换字符串中的 {{变量名}}，变量缺失时抛出明确错误。 */
export function replaceVariables(input: string, variables: Record<string, string>): string {
  return input.replace(/\{\{\s*([\w.-]+)\s*\}\}/g, (_match, name: string) => {
    const value = variables[name];
    if (value === undefined) {
      throw new Error(`缺失变量：${name}`);
    }
    return value;
  });
}
