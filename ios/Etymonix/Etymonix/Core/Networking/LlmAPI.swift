import Foundation

struct LlmSettings: Equatable {
    var baseUrl: String
    var apiKey: String
    var model: String

    static let `default` = LlmSettings(
        baseUrl: AppConfig.defaultLlmBaseURL,
        apiKey: AppConfig.defaultLlmApiKey,
        model: AppConfig.defaultLlmModel
    )
}

struct ChatMessagePayload: Equatable, Identifiable {
    let id: UUID
    var role: String
    var content: String

    init(id: UUID = UUID(), role: String, content: String) {
        self.id = id
        self.role = role
        self.content = content
    }
}

struct JudgeResult: Equatable {
    let verdict: String // 正确 | 错误
    let feedback: String
}

enum LlmAPI {
    private struct ChatBody: Encodable {
        let message: String
        let history: [[String: String]]
        let baseUrl: String
        let apiKey: String
        let model: String

        enum CodingKeys: String, CodingKey {
            case message, history, model
            case baseUrl = "base_url"
            case apiKey = "api_key"
        }
    }

    private struct JudgeBody: Encodable {
        let word: String
        let definition: String
        let root: String
        let rootMeaning: String
        let userExplanation: String
        let mode: String
        let baseUrl: String
        let apiKey: String
        let model: String

        enum CodingKeys: String, CodingKey {
            case word, definition, root, mode, model
            case rootMeaning = "root_meaning"
            case userExplanation = "user_explanation"
            case baseUrl = "base_url"
            case apiKey = "api_key"
        }
    }

    private struct TestBody: Encodable {
        let baseUrl: String
        let apiKey: String
        let model: String
        enum CodingKeys: String, CodingKey {
            case model
            case baseUrl = "base_url"
            case apiKey = "api_key"
        }
    }

    private struct ReplyDTO: Decodable {
        let reply: String
    }

    static func sendChatStream(
        message: String,
        history: [ChatMessagePayload],
        settings: LlmSettings,
        accessToken: String,
        onDelta: @escaping @Sendable (String) -> Void
    ) async throws {
        let body = ChatBody(
            message: message,
            history: history.map { ["role": $0.role, "content": $0.content] },
            baseUrl: settings.baseUrl,
            apiKey: settings.apiKey,
            model: settings.model
        )
        let data = try JSONEncoder().encode(body)
        try await SSEClient.stream(
            path: "chat/stream",
            body: data,
            accessToken: accessToken
        ) { event in
            if let content = event.content {
                onDelta(content)
            }
        }
    }

    static func sendJudgeStream(
        word: String,
        definition: String,
        root: String,
        rootMeaning: String,
        userExplanation: String,
        mode: String,
        settings: LlmSettings,
        accessToken: String,
        onDelta: @escaping @Sendable (String) -> Void
    ) async throws -> JudgeResult {
        let def = definition.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            ? (mode == "words" ? "（无标准释义，请依据该词常见含义评判）" : "—")
            : definition
        let r = root.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ? "—" : root
        let rm = rootMeaning.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            ? (mode == "words" ? "单词释义" : "—")
            : rootMeaning

        let body = JudgeBody(
            word: word,
            definition: def,
            root: r,
            rootMeaning: rm,
            userExplanation: userExplanation,
            mode: mode,
            baseUrl: settings.baseUrl,
            apiKey: settings.apiKey,
            model: settings.model
        )
        let data = try JSONEncoder().encode(body)

        var result: JudgeResult?
        try await SSEClient.stream(
            path: "judge/stream",
            body: data,
            accessToken: accessToken
        ) { event in
            if let content = event.content {
                onDelta(content)
            }
            if let verdict = event.verdict {
                let v = verdict.contains("正确") ? "正确" : "错误"
                result = JudgeResult(verdict: v, feedback: event.feedback ?? "")
            }
        }
        guard let result else {
            throw APIError.emptyBody
        }
        return result
    }

    static func testConnection(
        settings: LlmSettings,
        accessToken: String
    ) async throws -> String {
        let dto: ReplyDTO = try await APIClient.shared.request(
            "POST",
            path: "test",
            body: TestBody(
                baseUrl: settings.baseUrl,
                apiKey: settings.apiKey,
                model: settings.model
            ),
            accessToken: accessToken
        )
        return dto.reply
    }
}
