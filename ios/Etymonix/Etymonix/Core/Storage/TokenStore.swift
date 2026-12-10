import Foundation

struct TokenPair: Codable, Equatable {
    let accessToken: String
    let refreshToken: String
    let tokenType: String

    enum CodingKeys: String, CodingKey {
        case accessToken = "access_token"
        case refreshToken = "refresh_token"
        case tokenType = "token_type"
    }
}

enum TokenStore {
    private static let accessKey = "etymonix_access_token"
    private static let refreshKey = "etymonix_refresh_token"

    static func load() -> (access: String, refresh: String)? {
        guard let access = KeychainStore.string(forKey: accessKey),
              let refresh = KeychainStore.string(forKey: refreshKey),
              !access.isEmpty, !refresh.isEmpty
        else { return nil }
        return (access, refresh)
    }

    static func save(_ tokens: TokenPair) {
        KeychainStore.set(tokens.accessToken, forKey: accessKey)
        KeychainStore.set(tokens.refreshToken, forKey: refreshKey)
    }

    static func clear() {
        KeychainStore.remove(accessKey)
        KeychainStore.remove(refreshKey)
    }

    static func clearIfRefreshMatches(_ refresh: String) {
        let latest = load()
        if latest == nil || latest?.refresh == refresh {
            clear()
        }
    }

    static func isAccessTokenFresh(_ accessToken: String, skewSeconds: Int = 60) -> Bool {
        let parts = accessToken.split(separator: ".")
        guard parts.count >= 2 else { return false }
        var payload = String(parts[1])
            .replacingOccurrences(of: "-", with: "+")
            .replacingOccurrences(of: "_", with: "/")
        while payload.count % 4 != 0 { payload.append("=") }
        guard let data = Data(base64Encoded: payload),
              let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let exp = json["exp"] as? TimeInterval
        else { return false }
        return exp * 1000 > Date().timeIntervalSince1970 * 1000 + Double(skewSeconds) * 1000
    }
}
