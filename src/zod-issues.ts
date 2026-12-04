/** 显示 schema 错误所在的字段路径，根级错误直接使用原消息。 */
export function formatZodIssues(error: {
  readonly issues: readonly { readonly path: readonly PropertyKey[]; readonly message: string }[];
}): string {
  return error.issues.map((issue) => {
    const path = issue.path.join(".");
    return path ? `${path}：${issue.message}` : issue.message;
  }).join("；");
}
