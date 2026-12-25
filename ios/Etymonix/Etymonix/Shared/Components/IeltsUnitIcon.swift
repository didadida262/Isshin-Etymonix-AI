import SwiftUI

/// IELTS unit card icons — mirrors web `ieltsUnitIcons.ts`.
/// Unit 25 uses the same handshake artwork as PC.
enum IeltsUnitIcon {
    static func systemName(for unitNo: Int) -> String {
        switch unitNo {
        case 1: return "cloud.sun.fill" // 地质气象
        case 2: return "water.waves" // 水土环境
        case 3: return "leaf.fill" // 植物研究
        case 4: return "pawprint.fill" // 动物保护
        case 5: return "airplane" // 太空探索
        case 6: return "graduationcap.fill" // 学校教育
        case 7: return "x.squareroot" // 数理课程
        case 8: return "checkmark.seal.fill" // 论文考评
        case 9: return "memorychip.fill" // 科技发明
        case 10: return "building.columns.fill" // 文化历史
        case 11: return "character.book.closed.fill" // 语言演化
        case 12: return "sportscourt.fill" // 娱乐运动
        case 13: return "cube.fill" // 物品材料
        case 14: return "tshirt.fill" // 时尚潮流
        case 15: return "fork.knife" // 饮食健康
        case 16: return "building.2.fill" // 建筑场所
        case 17: return "airplane.departure" // 交通旅行
        case 18: return "building.columns" // 国家政府
        case 19: return "chart.line.uptrend.xyaxis" // 社会经济
        case 20: return "hammer.fill" // 法律法规
        case 21: return "shield.lefthalf.filled" // 战争冲突
        case 22: return "medal.fill" // 军事胜负
        case 23: return "person.3.fill" // 社会角色
        case 24: return "bubble.left.and.bubble.right.fill" // 言行举止
        case 25: return "hands.and.sparkles.fill" // 处事应对
        case 26: return "heart.fill" // 身体机能
        case 27: return "face.smiling.fill" // 性格情绪
        case 28: return "cross.case.fill" // 医护诊疗
        case 29: return "calendar" // 时间日期
        default: return "wand.and.stars"
        }
    }

    @ViewBuilder
    static func image(for unitNo: Int, pointSize: CGFloat) -> some View {
        if unitNo == 25 {
            Image("IeltsUnitHandshake")
                .renderingMode(.template)
                .resizable()
                .scaledToFit()
                .frame(width: pointSize * 1.25, height: pointSize)
        } else {
            Image(systemName: systemName(for: unitNo))
                .font(.system(size: pointSize, weight: .semibold))
        }
    }
}
