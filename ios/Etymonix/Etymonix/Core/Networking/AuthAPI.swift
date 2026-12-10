import Foundation

struct AuthUser: Codable, Equatable, Identifiable {
    let id: String
    let email: String
    let createdAt: String
    let lastSignInAt: String?

    enum CodingKeys: String, CodingKey {
        case id, email
        case createdAt = "created_at"
        case lastSignInAt = "last_sign_in_at"
    }
}

enum AuthAPI {
    private struct Creds: Encodable {
        let email: String
        let password: String
    }

    private struct RefreshBody: Encodable {
        let refreshToken: String
        enum CodingKeys: String, CodingKey { case refreshToken = "refresh_token" }
    }

    static func register(email: String, password: String) async throws -> TokenPair {
        try await APIClient.shared.request(
            "POST",
            path: "auth/register",
            body: Creds(email: email, password: password)
        )
    }

    static func login(email: String, password: String) async throws -> TokenPair {
        try await APIClient.shared.request(
            "POST",
            path: "auth/login",
            body: Creds(email: email, password: password)
        )
    }

    static func refresh(refreshToken: String) async throws -> TokenPair {
        try await APIClient.shared.request(
            "POST",
            path: "auth/refresh",
            body: RefreshBody(refreshToken: refreshToken)
        )
    }

    static func logout(refreshToken: String) async {
        try? await APIClient.shared.requestData(
            "POST",
            path: "auth/logout",
            body: RefreshBody(refreshToken: refreshToken)
        )
    }

    static func me(accessToken: String) async throws -> AuthUser {
        try await APIClient.shared.request("GET", path: "me", accessToken: accessToken)
    }
}
