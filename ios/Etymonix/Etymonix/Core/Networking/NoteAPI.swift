import Foundation

struct WordNote: Codable, Hashable {
    let word: String
    let explanation: String
    let updatedAt: String

    enum CodingKeys: String, CodingKey {
        case word, explanation
        case updatedAt = "updated_at"
    }
}

struct WordNoteList: Codable {
    let items: [WordNote]
    let total: Int
}

enum NoteAPI {
    static func wordKey(_ word: String) -> String {
        word.trimmingCharacters(in: .whitespacesAndNewlines)
            .replacingOccurrences(of: "\\s+", with: " ", options: .regularExpression)
            .lowercased()
    }

    static func fetchNotes(accessToken: String) async -> WordNoteList? {
        try? await APIClient.shared.request(
            "GET",
            path: "word-notes",
            accessToken: accessToken
        )
    }

    /// Personal note only — never sent to judge / answers. Empty explanation clears.
    static func saveNote(
        accessToken: String,
        word: String,
        explanation: String
    ) async -> WordNote? {
        try? await APIClient.shared.request(
            "PUT",
            path: "word-notes",
            body: SaveBody(word: word, explanation: explanation),
            accessToken: accessToken
        )
    }

    private struct SaveBody: Encodable {
        let word: String
        let explanation: String
    }
}
