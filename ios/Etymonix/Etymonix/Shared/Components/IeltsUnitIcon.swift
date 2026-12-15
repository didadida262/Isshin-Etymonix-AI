import SwiftUI

/// SF Symbol map for IELTS unit cards — mirrors web `ieltsUnitIcons.ts`.
enum IeltsUnitIcon {
    static func systemName(for unitNo: Int) -> String {
        switch unitNo {
        case 1: return "mountain.2.fill"
        case 2: return "leaf.fill"
        case 3: return "pawprint.fill"
        case 4: return "airplane"
        case 5: return "graduationcap.fill"
        case 6: return "memorychip.fill"
        case 7: return "building.columns.fill"
        case 8: return "character.book.closed.fill"
        case 9: return "sportscourt.fill"
        case 10: return "cube.fill"
        case 11: return "tshirt.fill"
        case 12: return "fork.knife"
        case 13: return "building.2.fill"
        case 14: return "airplane.departure"
        case 15: return "building.columns"
        case 16: return "chart.line.uptrend.xyaxis"
        case 17: return "hammer.fill"
        case 18: return "shield.lefthalf.filled"
        case 19: return "person.3.fill"
        case 20: return "hand.raised.fill"
        case 21: return "brain.head.profile" // 身心健康 - 1
        case 22: return "brain.head.profile" // 身心健康 - 2
        case 23: return "calendar" // 时间日期
        default: return "wand.and.stars"
        }
    }
}
