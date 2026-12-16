import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import {
  faBrain,
  faBuilding,
  faCalendarDays,
  faChartLine,
  faCubes,
  faFingerprint,
  faFootball,
  faGavel,
  faGraduationCap,
  faHandFist,
  faLandmark,
  faLanguage,
  faLeaf,
  faMicrochip,
  faMountain,
  faPaw,
  faPlane,
  faRocket,
  faScaleBalanced,
  faShieldHalved,
  faShirt,
  faUsers,
  faUtensils,
  faWandMagicSparkles,
} from '@fortawesome/free-solid-svg-icons';

/** 雅思单元卡片主题图标（按 unitNo） */
const IELTS_UNIT_ICONS: Readonly<Record<number, IconDefinition>> = {
  1: faMountain, // 自然地理
  2: faLeaf, // 植物研究
  3: faPaw, // 动物保护
  4: faRocket, // 太空探索
  5: faGraduationCap, // 学校教育
  6: faMicrochip, // 科技发明
  7: faLandmark, // 文化历史
  8: faLanguage, // 语言演化
  9: faFootball, // 娱乐运动
  10: faCubes, // 物品材料
  11: faShirt, // 时尚潮流
  12: faUtensils, // 饮食健康
  13: faBuilding, // 建筑场所
  14: faPlane, // 交通旅行
  15: faScaleBalanced, // 国家政府
  16: faChartLine, // 社会经济
  17: faGavel, // 法律法规
  18: faShieldHalved, // 沙场争锋
  19: faUsers, // 社会角色
  20: faHandFist, // 行为动作
  21: faBrain, // 身体机能
  22: faFingerprint, // 性格品质
  23: faCalendarDays, // 时间日期
};

export function ieltsUnitIcon(unitNo: number): IconDefinition {
  return IELTS_UNIT_ICONS[unitNo] ?? faWandMagicSparkles;
}
