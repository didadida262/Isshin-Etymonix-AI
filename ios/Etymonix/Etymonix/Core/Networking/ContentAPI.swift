import Foundation

enum VocabLibrary: String, Codable, CaseIterable, Hashable {
    case weixiaolv
    case ielts
}

struct UnitSummary: Codable, Identifiable, Hashable {
    let id: Int
    let unitNo: Int
    let title: String
    let library: String
    let unlocked: Bool
    let rootCount: Int
    let wordCount: Int

    enum CodingKeys: String, CodingKey {
        case id, title, library, unlocked
        case unitNo = "unit_no"
        case rootCount = "root_count"
        case wordCount = "word_count"
    }
}

struct UnitList: Codable {
    let items: [UnitSummary]
    let totalSlots: Int
    let library: String

    enum CodingKeys: String, CodingKey {
        case items, library
        case totalSlots = "total_slots"
    }
}

struct ContentWord: Codable, Hashable {
    let word: String
    let definition: String
}

struct ContentRoot: Codable, Hashable {
    let root: String
    let meaning: String
    let note: String?
    let words: [ContentWord]
}

struct UnitDetail: Codable {
    let id: Int
    let unitNo: Int
    let title: String
    let library: String
    let hasRoots: Bool?
    let roots: [ContentRoot]
    let words: [ContentWord]

    enum CodingKeys: String, CodingKey {
        case id, title, library, roots, words
        case unitNo = "unit_no"
        case hasRoots = "has_roots"
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        id = try c.decode(Int.self, forKey: .id)
        unitNo = try c.decode(Int.self, forKey: .unitNo)
        title = try c.decode(String.self, forKey: .title)
        library = try c.decode(String.self, forKey: .library)
        hasRoots = try c.decodeIfPresent(Bool.self, forKey: .hasRoots)
        roots = try c.decodeIfPresent([ContentRoot].self, forKey: .roots) ?? []
        words = try c.decodeIfPresent([ContentWord].self, forKey: .words) ?? []
    }

    var usesWordMode: Bool {
        if let hasRoots { return !hasRoots }
        return roots.isEmpty && !words.isEmpty
    }
}

enum ContentAPI {
    static func fetchUnits(accessToken: String, library: VocabLibrary) async throws -> UnitList {
        try await APIClient.shared.request(
            "GET",
            path: "units",
            accessToken: accessToken,
            query: [URLQueryItem(name: "library", value: library.rawValue)]
        )
    }

    static func fetchUnitDetail(
        accessToken: String,
        unitNo: Int,
        library: VocabLibrary
    ) async throws -> UnitDetail {
        try await APIClient.shared.request(
            "GET",
            path: "units/\(unitNo)",
            accessToken: accessToken,
            query: [URLQueryItem(name: "library", value: library.rawValue)]
        )
    }
}

struct WordItem: Hashable {
    let word: String
    let definition: String
    var root: String?
}

struct RootGroup: Hashable {
    let root: String
    let meaning: String
    let words: [WordItem]
}

struct UnitPayload {
    /// Content / study unit id (IELTS = 1000 + unitNo). Must match PC `studyUnitId`.
    let id: Int
    let unitNo: Int
    let title: String
    let roots: [RootGroup]
}

enum StudyUnitID {
    /// Same encoding as web BombardPage: IELTS uses 1000 + unitNo.
    static let ieltsBase = 1000

    static func resolve(unitNo: Int, library: VocabLibrary, contentId: Int? = nil) -> Int {
        if let contentId { return contentId }
        return library == .ielts ? ieltsBase + unitNo : unitNo
    }

    /// Card number shown in the UI. IELTS 1011 → 11.
    static func displayNo(_ unitId: Int) -> Int {
        unitId >= ieltsBase ? unitId - ieltsBase : unitId
    }
}

enum UnitLoader {
    static func load(
        unitNo: Int,
        accessToken: String,
        library: VocabLibrary,
        lang: AppLanguage
    ) async throws -> UnitPayload {
        let detail = try await ContentAPI.fetchUnitDetail(
            accessToken: accessToken,
            unitNo: unitNo,
            library: library
        )
        let fallback = lang == .zh ? "单元 \(unitNo)" : "Unit \(unitNo)"
        let rawTitle = detail.title.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            ? fallback
            : detail.title
        let title = library == .ielts
            ? IeltsUnitTitle.display(unitNo: unitNo, fallback: rawTitle, lang: lang)
            : rawTitle

        if detail.usesWordMode {
            return UnitPayload(
                id: detail.id,
                unitNo: detail.unitNo,
                title: title,
                roots: [
                    RootGroup(
                        root: "",
                        meaning: "",
                        words: detail.words.map { WordItem(word: $0.word, definition: $0.definition) }
                    ),
                ]
            )
        }

        return UnitPayload(
            id: detail.id,
            unitNo: detail.unitNo,
            title: title,
            roots: detail.roots.map { root in
                RootGroup(
                    root: root.root,
                    meaning: root.meaning,
                    words: root.words.map {
                        WordItem(word: $0.word, definition: $0.definition, root: root.root)
                    }
                )
            }
        )
    }
}
