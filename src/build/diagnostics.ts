/** 构建失败的来源及原始错误，供 CLI 和宿主显示。 */
export class ThemeBuildError extends Error {
  /** 以源文件或输出路径标记本次失败。 */
  constructor(readonly source: string, cause: unknown) {
    super(`${source}：${cause instanceof Error ? cause.message : String(cause)}`, { cause });
    this.name = "ThemeBuildError";
  }
}
