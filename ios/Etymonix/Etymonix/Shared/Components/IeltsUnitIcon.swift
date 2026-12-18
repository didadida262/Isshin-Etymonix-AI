import SwiftUI

/// SF Symbol map for IELTS unit cards — mirrors web `ieltsUnitIcons.ts`.
enum IeltsUnitIcon {
    static func systemName(for unitNo: Int) -> String {
        switch unitNo {
        case 1: return "mountain.2.fill"
        case 2: return "leaf.fill"
        case 3: return "pawprint.fill"
        case 4: return "airplane"
        case 5: return "graduationcap.fill" // 学校教育
        case 6: return "x.squareroot" // 学业研习
        case 7: return "memorychip.fill" // 科技发明
        case 8: return "building.columns.fill" // 文化历史
        case 9: return "character.book.closed.fill" // 语言演化
        case 10: return "sportscourt.fill" // 娱乐运动
        case 11: return "cube.fill" // 物品材料
        case 12: return "tshirt.fill" // 时尚潮流
        case 13: return "fork.knife" // 饮食健康
        case 14: return "building.2.fill" // 建筑场所
        case 15: return "airplane.departure" // 交通旅行
        case 16: return "building.columns" // 国家政府
        case 17: return "chart.line.uptrend.xyaxis" // 社会经济
        case 18: return "hammer.fill" // 法律法规
        case 19: return "shield.lefthalf.filled" // 沙场争锋
        case 20: return "person.3.fill" // 社会角色
        case 21: return "hand.raised.fill" // 行为动作
        case 22: return "brain.head.profile" // 身体机能
        case 23: return "touchid" // 性格品质
        case 24: return "calendar" // 时间日期
        default: return "wand.and.stars"
        }
    }
}
