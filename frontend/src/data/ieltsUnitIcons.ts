import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import {
  faBuilding,
  faCalendarDays,
  faChartLine,
  faClipboardCheck,
  faComments,
  faCubes,
  faFaceSmile,
  faFootball,
  faGavel,
  faGraduationCap,
  faHandshake,
  faHeartPulse,
  faKitMedical,
  faLandmark,
  faLanguage,
  faLeaf,
  faMedal,
  faMicrochip,
  faMountainSun,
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
  faWater,
} from '@fortawesome/free-solid-svg-icons';

/** 雅思单元卡片主题图标（按 unitNo；与 docs/resources/汇总.docx 的 29 单元对齐） */
const IELTS_UNIT_ICONS: Readonly<Record<number, IconDefinition>> = {
  1: faMountainSun, // 地质气象
  2: faWater, // 水土环境
  3: faLeaf, // 植物研究
  4: faPaw, // 动物保护
  5: faRocket, // 太空探索
  6: faGraduationCap, // 学校教育
  7: faSquareRootVariable, // 数理课程
  8: faClipboardCheck, // 论文考评
  9: faMicrochip, // 科技发明
  10: faLandmark, // 文化历史
  11: faLanguage, // 语言演化
  12: faFootball, // 娱乐运动
  13: faCubes, // 物品材料
  14: faShirt, // 时尚潮流
  15: faUtensils, // 饮食健康
  16: faBuilding, // 建筑场所
  17: faPlane, // 交通旅行
  18: faScaleBalanced, // 国家政府
  19: faChartLine, // 社会经济
  20: faGavel, // 法律法规
  21: faShieldHalved, // 战争冲突
  22: faMedal, // 军事胜负
  23: faUsers, // 社会角色
  24: faComments, // 言行举止
  25: faHandshake, // 处事应对
  26: faHeartPulse, // 身体机能
  27: faFaceSmile, // 性格情绪
  28: faKitMedical, // 医护诊疗
  29: faCalendarDays, // 时间日期
};

export function ieltsUnitIcon(unitNo: number): IconDefinition {
  return IELTS_UNIT_ICONS[unitNo] ?? faWandMagicSparkles;
}
