import Foundation

enum AppConfig {
    static let productionAPIBaseURL = URL(string: "http://47.98.156.56/api")!
    static let localAPIBaseURL = URL(string: "http://127.0.0.1:8000/api")!
    static let apiOverrideKey = "api_base_url_override"

    /// Default: production. Optional override in Settings (e.g. local FastAPI).
    /// Clears stale localhost overrides so simulator works without a local backend.
    static var apiBaseURL: URL {
        if let override = UserDefaults.standard.string(forKey: apiOverrideKey)?
            .trimmingCharacters(in: .whitespacesAndNewlines),
           !override.isEmpty,
           let url = URL(string: override) {
            // Ignore leftover 127.0.0.1 overrides unless explicitly kept as non-empty custom host
            if let host = url.host, host == "127.0.0.1" || host == "localhost" {
                UserDefaults.standard.removeObject(forKey: apiOverrideKey)
                return productionAPIBaseURL
            }
            return url
        }
        return productionAPIBaseURL
    }

    static func setAPIBaseURLOverride(_ raw: String?) {
        let trimmed = raw?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        if trimmed.isEmpty {
            UserDefaults.standard.removeObject(forKey: apiOverrideKey)
        } else {
            UserDefaults.standard.set(trimmed, forKey: apiOverrideKey)
        }
    }

    static let defaultLlmBaseURL = "https://api.agnes-ai.cn/v1"
    static let defaultLlmModel = "agnes-3.0-flash"
    /// Built-in Agnes key (same as web; settings field is read-only).
    static let defaultLlmApiKey =
        "sk-KzVGSnhI3B4xPmzQwquv3wJkM41Zyyrb0Cm0EC4GQlRgawKM"

    static let maxSprintRounds = 5

    /// Full-mode miss allowance: 5% of question count, rounded up. 124 → 7
    static func fullWrongTolerance(_ questionCount: Int) -> Int {
        guard questionCount > 0 else { return 0 }
        return (questionCount + 19) / 20
    }
    static let revealSeconds = 30
    static let chatTimeoutSeconds: TimeInterval = 95
}
