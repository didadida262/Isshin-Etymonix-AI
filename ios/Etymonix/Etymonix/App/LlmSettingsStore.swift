import Foundation
import Observation

@Observable
final class LlmSettingsStore {
    private static let storageKey = "llm-settings"

    var settings: LlmSettings {
        didSet { persist() }
    }

    init() {
        settings = Self.load()
    }

    func update(baseUrl: String? = nil, model: String? = nil) {
        var next = settings
        if let baseUrl {
            next.baseUrl = Self.normalize(baseUrl)
        }
        if let model {
            next.model = model.trimmingCharacters(in: .whitespacesAndNewlines)
        }
        next.apiKey = AppConfig.defaultLlmApiKey
        settings = next
    }

    private func persist() {
        let payload: [String: String] = [
            "baseUrl": settings.baseUrl,
            "apiKey": AppConfig.defaultLlmApiKey,
            "model": settings.model,
        ]
        if let data = try? JSONSerialization.data(withJSONObject: payload) {
            UserDefaults.standard.set(data, forKey: Self.storageKey)
        }
    }

    private static func load() -> LlmSettings {
        guard let data = UserDefaults.standard.data(forKey: storageKey),
              let json = try? JSONSerialization.jsonObject(with: data) as? [String: String]
        else {
            return .default
        }
        return LlmSettings(
            baseUrl: normalize(json["baseUrl"] ?? AppConfig.defaultLlmBaseURL),
            apiKey: AppConfig.defaultLlmApiKey,
            model: (json["model"] ?? AppConfig.defaultLlmModel)
                .trimmingCharacters(in: .whitespacesAndNewlines)
        )
    }

    private static func normalize(_ url: String) -> String {
        var s = url.trimmingCharacters(in: .whitespacesAndNewlines)
        while s.hasSuffix("/") { s.removeLast() }
        return s
    }
}
