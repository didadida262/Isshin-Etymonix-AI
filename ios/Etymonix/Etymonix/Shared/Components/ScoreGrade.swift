import SwiftUI

struct ScoreGrade {
    let score: Int
    let label: String
    let subtitle: String
    let color: Color

    static func calc(correct: Int, total: Int) -> ScoreGrade {
        let score = total <= 0 ? 0 : Int(round(Double(correct) / Double(total) * 100))
        if score >= 90 {
            return ScoreGrade(
                score: score,
                label: "优秀",
                subtitle: "词根洞察如神助，判官盖章通过",
                color: AppTheme.success
            )
        }
        if score >= 80 {
            return ScoreGrade(
                score: score,
                label: "良好",
                subtitle: "根基扎实，再斩几轮可冲击满分",
                color: AppTheme.cyan
            )
        }
        if score >= 60 {
            return ScoreGrade(
                score: score,
                label: "及格",
                subtitle: "已入门，继续强化词根联想",
                color: .orange
            )
        }
        return ScoreGrade(
            score: score,
            label: "不及格",
            subtitle: "别灰心，回炉再斩几组词根",
            color: AppTheme.danger
        )
    }
}
