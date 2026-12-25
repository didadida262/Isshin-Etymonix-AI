import Foundation

/// English IELTS unit titles — mirrors web `ieltsUnitTitles.ts`.
enum IeltsUnitTitle {
    static func display(unitNo: Int, fallback: String, lang: AppLanguage) -> String {
        guard lang == .en else { return fallback }
        return english[unitNo] ?? fallback
    }

    private static let english: [Int: String] = [
        1: "Geology & Climate",
        2: "Land & Water",
        3: "Plants",
        4: "Wildlife",
        5: "Space",
        6: "Education",
        7: "Math & Science",
        8: "Essays & Grades",
        9: "Inventions",
        10: "Culture & History",
        11: "Language",
        12: "Leisure & Sports",
        13: "Materials",
        14: "Fashion",
        15: "Food & Health",
        16: "Buildings",
        17: "Travel",
        18: "Government",
        19: "Economy",
        20: "Law",
        21: "Warfare",
        22: "Battle Outcomes",
        23: "Social Roles",
        24: "Speech & Conduct",
        25: "Coping & Action",
        26: "Body Functions",
        27: "Personality",
        28: "Medical Care",
        29: "Time & Dates",
    ]
}
