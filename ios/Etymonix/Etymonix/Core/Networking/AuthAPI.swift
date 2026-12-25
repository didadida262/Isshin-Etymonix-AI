import Foundation

struct AuthUser: Codable, Equatable, Identifiable {
    let id: String
    let email: String
    let nickname: String?
    let createdAt: String
    let lastSignInAt: String?
    let hasAvatar: Bool?
    let avatarUpdatedAt: String?

    enum CodingKeys: String, CodingKey {
        case id, email, nickname
        case createdAt = "created_at"
        case lastSignInAt = "last_sign_in_at"
        case hasAvatar = "has_avatar"
        case avatarUpdatedAt = "avatar_updated_at"
    }

    var usesCustomAvatar: Bool { hasAvatar == true }

    var displayName: String {
        let value = nickname?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        return value.isEmpty ? email : value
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

    static func updateNickname(accessToken: String, nickname: String) async throws -> AuthUser {
        try await APIClient.shared.request(
            "PATCH",
            path: "me",
            body: NicknameBody(nickname: nickname),
            accessToken: accessToken
        )
    }

    private struct NicknameBody: Encodable {
        let nickname: String
    }

    static func avatarData(accessToken: String) async throws -> Data {
        try await APIClient.shared.requestData("GET", path: "me/avatar", accessToken: accessToken)
    }

    static func uploadAvatar(
        accessToken: String,
        imageData: Data,
        filename: String = "avatar.jpg",
        mimeType: String = "image/jpeg"
    ) async throws -> AuthUser {
        try await APIClient.shared.uploadMultipart(
            path: "me/avatar",
            fieldName: "file",
            filename: filename,
            mimeType: mimeType,
            fileData: imageData,
            accessToken: accessToken
        )
    }

    static func deleteAvatar(accessToken: String) async throws -> AuthUser {
        try await APIClient.shared.request("DELETE", path: "me/avatar", accessToken: accessToken)
    }
}
