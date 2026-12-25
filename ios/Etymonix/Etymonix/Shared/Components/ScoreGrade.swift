import SwiftUI

struct ScoreGrade {
    let score: Int
    let label: String
    let subtitle: String
    let color: Color
    /// Card fill gradient — mirrors PC `grade.glow`.
    let cardColors: [Color]
    let glow: Color

    static func calc(correct: Int, total: Int, lang: AppLanguage) -> ScoreGrade {
        let score = total <= 0 ? 0 : Int(round(Double(correct) / Double(total) * 100))
        let zh = lang == .zh
        if score >= 90 {
            return ScoreGrade(
                score: score,
                label: zh ? "优秀" : "Excellent",
                subtitle: zh ? "词根洞察如神助，判官盖章通过" : "Sharp root insight — the Judge signs off.",
                color: AppTheme.success,
                cardColors: [
                    Color(red: 0.02, green: 0.28, blue: 0.18).opacity(0.95),
                    Color(red: 0.04, green: 0.08, blue: 0.10),
                    Color(red: 0.12, green: 0.06, blue: 0.28).opacity(0.85),
                ],
                glow: AppTheme.success
            )
        }
        if score >= 80 {
            return ScoreGrade(
                score: score,
                label: zh ? "良好" : "Good",
                subtitle: zh ? "根基扎实，再斩几轮可冲击满分" : "Solid base — a few more rounds can reach a perfect score.",
                color: AppTheme.cyan,
                cardColors: [
                    Color(red: 0.02, green: 0.22, blue: 0.28).opacity(0.95),
                    Color(red: 0.05, green: 0.06, blue: 0.12),
                    Color(red: 0.10, green: 0.18, blue: 0.12).opacity(0.80),
                ],
                glow: AppTheme.cyan
            )
        }
        if score >= 60 {
            return ScoreGrade(
                score: score,
                label: zh ? "及格" : "Pass",
                subtitle: zh ? "已入门，继续强化词根联想" : "You are in — keep strengthening root associations.",
                color: Color(red: 1.0, green: 0.72, blue: 0.28),
                cardColors: [
                    Color(red: 0.32, green: 0.18, blue: 0.04).opacity(0.95),
                    Color(red: 0.08, green: 0.05, blue: 0.03),
                    Color(red: 0.28, green: 0.14, blue: 0.02).opacity(0.80),
                ],
                glow: Color(red: 1.0, green: 0.62, blue: 0.18)
            )
        }
        return ScoreGrade(
            score: score,
            label: zh ? "不及格" : "Fail",
            subtitle: zh ? "别灰心，回炉再斩几组词根" : "Keep going — revisit a few more root sets.",
            color: AppTheme.danger,
            cardColors: [
                Color(red: 0.32, green: 0.06, blue: 0.10).opacity(0.95),
                Color(red: 0.08, green: 0.03, blue: 0.04),
                Color(red: 0.22, green: 0.08, blue: 0.04).opacity(0.80),
            ],
            glow: AppTheme.danger
        )
    }
}
