/**
 * 全屏看板的默认缩放：按屏幕分辨率自动适配。
 *
 * 规则（以 CSS 像素的视口尺寸为准，全屏时即屏幕分辨率）：
 * - 1920×1080 及以下：1 倍（小屏仍由现有响应式布局处理）
 * - 3840×2160（4K）：1.3 倍，即 130%
 * - 两者之间按设计稿比例线性过渡（2K 2560×1440 约 1.13 倍）
 * - 4K 以上保持 1.3 倍，避免超大屏内容过小
 *
 * 设置里的界面缩放（settings.uiScale）是在这个默认值之上再额外缩放。
 */

/** 设计稿基准分辨率 */
export const BASE_WIDTH = 1920
export const BASE_HEIGHT = 1080
/** 4K 默认缩放 */
export const SCALE_4K = 1.3

export function autoScaleForViewport(width: number, height: number): number {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return 1
  // 取宽高比例中较小者，保证内容在任一方向都不会超出屏幕
  const ratio = Math.min(width / BASE_WIDTH, height / BASE_HEIGHT)
  if (ratio <= 1) return 1
  if (ratio >= 2) return SCALE_4K
  return 1 + (SCALE_4K - 1) * (ratio - 1)
}
