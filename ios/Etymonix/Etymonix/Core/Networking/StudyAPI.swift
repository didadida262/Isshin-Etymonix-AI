import Foundation

struct StudyRound: Codable, Identifiable, Hashable {
    let id: String
    let unitId: Int
    let maxRounds: Int
    let mode: String?
    let correctCount: Int
    let wrongCount: Int
    let startedAt: String
    let endedAt: String?
    let answerCount: Int?

    enum CodingKeys: String, CodingKey {
        case id
        case unitId = "unit_id"
        case maxRounds = "max_rounds"
        case mode
        case correctCount = "correct_count"
        case wrongCount = "wrong_count"
        case startedAt = "started_at"
        case endedAt = "ended_at"
        case answerCount = "answer_count"
    }
}

struct RoundList: Codable {
    let items: [StudyRound]
    let total: Int
    let limit: Int
    let offset: Int
}

struct AnswerLog: Codable, Identifiable, Hashable {
    let id: String
    let roundId: String
    let unitId: Int
    let roundNo: Int
    let word: String
    let definition: String
    let root: String
    let rootMeaning: String
    let userExplanation: String
    let verdict: String
    let feedback: String
    let createdAt: String

    enum CodingKeys: String, CodingKey {
        case id, word, definition, root, verdict, feedback
        case roundId = "round_id"
        case unitId = "unit_id"
        case roundNo = "round_no"
        case rootMeaning = "root_meaning"
        case userExplanation = "user_explanation"
        case createdAt = "created_at"
    }
}

struct AnswerList: Codable {
    let items: [AnswerLog]
    let total: Int
}

struct WrongPool: Codable {
    let unitId: Int
    let words: [String]
    let count: Int
    let monthKey: String

    enum CodingKeys: String, CodingKey {
        case words, count
        case unitId = "unit_id"
        case monthKey = "month_key"
    }
}

func inferStudyRoundMode(mode: String?, maxRounds: Int) -> String {
    let raw = (mode ?? "").trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
    if raw == "full" || raw == "strike" || raw == "sprint" { return raw }
    return maxRounds <= AppConfig.maxSprintRounds ? "sprint" : "full"
}

func isLoggedStudyRound(_ round: StudyRound) -> Bool {
    guard round.endedAt != nil else { return false }
    let mode = inferStudyRoundMode(mode: round.mode, maxRounds: round.maxRounds)
    if mode == "sprint" { return false }
    if mode == "strike" { return round.wrongCount == 0 && round.correctCount > 0 }
    return true
}

struct TodayCompletedUnits: Codable {
    let unitIds: [Int]
    let sprintUnitIds: [Int]
    let fullUnitIds: [Int]
    /// unit_id → this month's full-pass count (wrong ≤ ceil(5%); sprint is excluded)
    let unitPerfectCounts: [Int: Int]
    let localDate: String

    enum CodingKeys: String, CodingKey {
        case unitIds = "unit_ids"
        case sprintUnitIds = "sprint_unit_ids"
        case fullUnitIds = "full_unit_ids"
        case unitPerfectCounts = "unit_perfect_counts"
        case localDate = "local_date"
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        unitIds = try c.decode([Int].self, forKey: .unitIds)
        localDate = try c.decode(String.self, forKey: .localDate)
        sprintUnitIds = try c.decodeIfPresent([Int].self, forKey: .sprintUnitIds) ?? []
        fullUnitIds = try c.decodeIfPresent([Int].self, forKey: .fullUnitIds) ?? []
        if let raw = try c.decodeIfPresent([String: Int].self, forKey: .unitPerfectCounts) {
            var map: [Int: Int] = [:]
            for (key, value) in raw where value > 0 {
                if let id = Int(key) { map[id] = value }
            }
            unitPerfectCounts = map
        } else {
            unitPerfectCounts = [:]
        }
    }
}

enum UnitCompletionTier: Equatable {
    case none
    case sprint
    case full
}

enum StudyAPI {
    private struct CreateBody: Encodable {
        let unitId: Int
        let maxRounds: Int
        let mode: String
        let tzOffsetMinutes: Int
        enum CodingKeys: String, CodingKey {
            case unitId = "unit_id"
            case maxRounds = "max_rounds"
            case mode
            case tzOffsetMinutes = "tz_offset_minutes"
        }
    }

    static var tzOffsetMinutes: Int {
        TimeZone.current.secondsFromGMT() / 60
    }

    private struct EndBody: Encodable {
        let correctCount: Int
        let wrongCount: Int
        enum CodingKeys: String, CodingKey {
            case correctCount = "correct_count"
            case wrongCount = "wrong_count"
        }
    }

    private struct AnswerBody: Encodable {
        let roundId: String
        let unitId: Int
        let roundNo: Int
        let word: String
        let definition: String
        let root: String
        let rootMeaning: String
        let userExplanation: String
        let verdict: String
        let feedback: String

        enum CodingKeys: String, CodingKey {
            case word, definition, root, verdict, feedback
            case roundId = "round_id"
            case unitId = "unit_id"
            case roundNo = "round_no"
            case rootMeaning = "root_meaning"
            case userExplanation = "user_explanation"
        }
    }

    static func createRound(
        accessToken: String,
        unitId: Int,
        maxRounds: Int,
        mode: String
    ) async -> StudyRound? {
        try? await APIClient.shared.request(
            "POST",
            path: "rounds",
            body: CreateBody(
                unitId: unitId,
                maxRounds: maxRounds,
                mode: mode,
                tzOffsetMinutes: tzOffsetMinutes
            ),
            accessToken: accessToken
        )
    }

    static func fetchWrongPool(accessToken: String, unitId: Int) async -> WrongPool? {
        try? await APIClient.shared.request(
            "GET",
            path: "stats/wrong-pool",
            accessToken: accessToken,
            query: [
                URLQueryItem(name: "unit_id", value: String(unitId)),
                URLQueryItem(name: "tz_offset_minutes", value: String(tzOffsetMinutes)),
            ]
        )
    }

    static func endRound(
        accessToken: String,
        roundId: String,
        correctCount: Int,
        wrongCount: Int
    ) async -> StudyRound? {
        try? await APIClient.shared.request(
            "PATCH",
            path: "rounds/\(roundId)",
            body: EndBody(correctCount: correctCount, wrongCount: wrongCount),
            accessToken: accessToken
        )
    }

    static func abandonRound(accessToken: String, roundId: String) async -> Bool {
        do {
            _ = try await APIClient.shared.requestData(
                "DELETE",
                path: "rounds/\(roundId)",
                accessToken: accessToken
            )
            return true
        } catch {
            return false
        }
    }

    static func recordAnswer(
        accessToken: String,
        roundId: String,
        unitId: Int,
        roundNo: Int,
        word: String,
        definition: String,
        root: String,
        rootMeaning: String,
        userExplanation: String,
        verdict: String,
        feedback: String
    ) async -> Bool {
        do {
            _ = try await APIClient.shared.requestData(
                "POST",
                path: "answers",
                body: AnswerBody(
                    roundId: roundId,
                    unitId: unitId,
                    roundNo: roundNo,
                    word: word,
                    definition: definition,
                    root: root,
                    rootMeaning: rootMeaning,
                    userExplanation: userExplanation,
                    verdict: verdict,
                    feedback: feedback
                ),
                accessToken: accessToken
            )
            return true
        } catch {
            return false
        }
    }

    static func fetchRounds(
        accessToken: String,
        limit: Int = 50,
        offset: Int = 0
    ) async -> RoundList? {
        try? await APIClient.shared.request(
            "GET",
            path: "rounds",
            accessToken: accessToken,
            query: [
                URLQueryItem(name: "limit", value: String(limit)),
                URLQueryItem(name: "offset", value: String(offset)),
            ]
        )
    }

    static func fetchRoundAnswers(accessToken: String, roundId: String) async -> AnswerList? {
        try? await APIClient.shared.request(
            "GET",
            path: "rounds/\(roundId)/answers",
            accessToken: accessToken
        )
    }

    static func downloadWrongWordsDoc(
        accessToken: String,
        roundId: String,
        lang: String
    ) async -> URL? {
        do {
            let data = try await APIClient.shared.requestData(
                "GET",
                path: "rounds/\(roundId)/wrong-words.doc",
                accessToken: accessToken,
                query: [URLQueryItem(name: "lang", value: lang)]
            )
            let url = FileManager.default.temporaryDirectory
                .appendingPathComponent("etymonix_wrong_\(roundId).doc")
            try data.write(to: url, options: .atomic)
            return url
        } catch {
            return nil
        }
    }

    static func fetchTodayCompletedUnits(accessToken: String) async -> TodayCompletedUnits? {
        // Match web: -Date.getTimezoneOffset() → east-of-UTC is positive (CST = +480).
        // TimeZone.secondsFromGMT is already local−UTC minutes when divided by 60.
        return try? await APIClient.shared.request(
            "GET",
            path: "stats/today-completed-units",
            accessToken: accessToken,
            query: [
                URLQueryItem(name: "tz_offset_minutes", value: String(tzOffsetMinutes)),
            ]
        )
    }
}
