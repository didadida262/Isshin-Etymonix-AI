/** 判官面板右侧贴边布局（与 ChatPanel 保持一致） */
export const DOCKED_MAX_WIDTH = 440;
export const DOCKED_MIN_WIDTH = 300;
export const DOCKED_WIDTH_RATIO = 0.38;
export const DOCKED_COLLAPSED_HEIGHT = 40;
/** 贴右侧时上下、右方的外边距 */
export const DOCKED_INSET = 12;
/** 顶栏下方再留一点空隙（与 sticky header 对齐） */
export const DOCKED_TOP_OFFSET = 72;

export function getDockedWidth(viewportWidth: number) {
  const available = Math.max(0, viewportWidth - DOCKED_INSET * 2);
  // 窄屏略收一点，保证左侧卡片区仍可用
  const ratio = viewportWidth < 768 ? 0.46 : DOCKED_WIDTH_RATIO;
  const minW = viewportWidth < 768 ? 240 : DOCKED_MIN_WIDTH;
  const preferred = Math.round(viewportWidth * ratio);
  return Math.min(Math.max(minW, preferred), DOCKED_MAX_WIDTH, available);
}

/** 贴右侧时可用高度：topOffset 已含顶栏+上边距，再减去底边距 */
export function getDockedExpandedHeight(viewportHeight: number, topOffset = DOCKED_TOP_OFFSET) {
  return Math.max(
    200,
    Math.round(viewportHeight - topOffset - DOCKED_INSET)
  );
}

/** 测量页面上已挂载的判官面板宽度，无面板时用展开宽度估算 */
export function measureJudgePanelWidth(viewportWidth: number): number {
  const el = document.getElementById('judge-chat-panel');
  if (el) return el.getBoundingClientRect().width;
  return getDockedWidth(viewportWidth);
}

/** @deprecated 保留兼容：侧栏布局下高度接近全高 */
export function measureJudgePanelHeight(viewportHeight: number): number {
  const el = document.getElementById('judge-chat-panel');
  if (el) return el.getBoundingClientRect().height;
  return getDockedExpandedHeight(viewportHeight);
}
