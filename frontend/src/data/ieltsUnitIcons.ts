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
  faSquareRootVariable,
  faUsers,
  faUtensils,
  faWandMagicSparkles,
} from '@fortawesome/free-solid-svg-icons';

/** 雅思单元卡片主题图标（按 unitNo；含 Chapter 5/21 拆分后的序号） */
const IELTS_UNIT_ICONS: Readonly<Record<number, IconDefinition>> = {
  1: faMountain, // 自然地理
  2: faLeaf, // 植物研究
  3: faPaw, // 动物保护
  4: faRocket, // 太空探索
  5: faGraduationCap, // 学校教育
  6: faSquareRootVariable, // 学业研习（原 Chapter 5 后半）
  7: faMicrochip, // 科技发明
  8: faLandmark, // 文化历史
  9: faLanguage, // 语言演化
  10: faFootball, // 娱乐运动
  11: faCubes, // 物品材料
  12: faShirt, // 时尚潮流
  13: faUtensils, // 饮食健康
  14: faBuilding, // 建筑场所
  15: faPlane, // 交通旅行
  16: faScaleBalanced, // 国家政府
  17: faChartLine, // 社会经济
  18: faGavel, // 法律法规
  19: faShieldHalved, // 沙场争锋
  20: faUsers, // 社会角色
  21: faHandFist, // 行为动作
  22: faBrain, // 身体机能
  23: faFingerprint, // 性格品质
  24: faCalendarDays, // 时间日期
};

export function ieltsUnitIcon(unitNo: number): IconDefinition {
  return IELTS_UNIT_ICONS[unitNo] ?? faWandMagicSparkles;
}
