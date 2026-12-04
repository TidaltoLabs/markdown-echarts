import { withDefaults } from "../json.js";
import type { ThemePipelineStage } from "../pipeline.js";

/**
 * Stage 100 · 全局外观与动效。
 * 注入调色板、画布底色、文本色与动效 Token；
 * 动效是否生效按输出模式判定，由渲染层决定。
 */
export const globalMotionStage: ThemePipelineStage = {
  name: "global-motion",
  order: 100,
  apply(option, { definition }) {
    const { tokens } = definition;
    return withDefaults(option, {
      color: tokens.colors.palette.map((swatch) => swatch.solid),
      backgroundColor: tokens.colors.canvasBg,
      textStyle: {
        color: tokens.colors.title,
        fontFamily: tokens.typography.fontFamily
      },
      darkMode: tokens.colors.darkMode,
      animation: tokens.motion.enabledInCard,
      animationDuration: tokens.motion.duration,
      animationDurationUpdate: tokens.motion.updateDuration,
      animationEasing: tokens.motion.easing
    });
  }
};
