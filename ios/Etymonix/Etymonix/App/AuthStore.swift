import Foundation
import Observation
import UIKit

@Observable
final class AuthStore {
    private(set) var user: AuthUser?
    /// Only true when restoring an existing session. First install skips the boot gate
    /// so the login UI can paint on the first frame (avoids long black/white launch).
    private(set) var loading: Bool
    private(set) var avatarImage: UIImage?
    var errorMessage: String?

    private var refreshInFlight: Task<TokenPair, Error>?

    var isSignedIn: Bool { user != nil }

    init() {
        loading = TokenStore.load() != nil
    }

    @MainActor
    func bootstrap() async {
        guard TokenStore.load() != nil else {
            user = nil
            avatarImage = nil
            loading = false
            return
        }
        loading = true
        defer { loading = false }
        do {
            // Don't hang forever on a bad network — fall through to login UI.
            try await withTimeout(seconds: 8) {
                let access = try await self.ensureAccessToken()
                self.user = try await AuthAPI.me(accessToken: access)
                await self.refreshAvatar(accessToken: access)
            }
        } catch {
            TokenStore.clear()
            user = nil
            avatarImage = nil
        }
    }

    private func withTimeout<T: Sendable>(
        seconds: Double,
        operation: @escaping @Sendable () async throws -> T
    ) async throws -> T {
        try await withThrowingTaskGroup(of: T.self) { group in
            group.addTask { try await operation() }
            group.addTask {
                try await Task.sleep(nanoseconds: UInt64(seconds * 1_000_000_000))
                throw APIError.unauthorized
            }
            let result = try await group.next()!
            group.cancelAll()
            return result
        }
    }

    @MainActor
    func login(email: String, password: String) async {
        // Keep previous error visible until the new result arrives — clearing it
        // first makes the form card jump (feels like a flash on tap).
        do {
            let tokens = try await AuthAPI.login(email: email, password: password)
            TokenStore.save(tokens)
            user = try await AuthAPI.me(accessToken: tokens.accessToken)
            await refreshAvatar(accessToken: tokens.accessToken)
            errorMessage = nil
        } catch {
            errorMessage = Self.friendlyError(error)
        }
    }

    @MainActor
    func register(email: String, password: String) async {
        do {
            let tokens = try await AuthAPI.register(email: email, password: password)
            TokenStore.save(tokens)
            user = try await AuthAPI.me(accessToken: tokens.accessToken)
            await refreshAvatar(accessToken: tokens.accessToken)
            errorMessage = nil
        } catch {
            errorMessage = Self.friendlyError(error)
        }
    }

    @MainActor
    func signOut() async {
        let refresh = TokenStore.load()?.refresh
        if let refresh {
            await AuthAPI.logout(refreshToken: refresh)
        }
        TokenStore.clear()
        user = nil
        avatarImage = nil
    }

    @MainActor
    func updateNickname(_ nickname: String) async throws {
        let access = try await ensureAccessToken()
        user = try await AuthAPI.updateNickname(accessToken: access, nickname: nickname)
    }

    @MainActor
    func uploadAvatar(_ imageData: Data) async throws {
        let access = try await ensureAccessToken()
        user = try await AuthAPI.uploadAvatar(accessToken: access, imageData: imageData)
        avatarImage = UIImage(data: imageData)
    }

    @MainActor
    func resetAvatar() async throws {
        let access = try await ensureAccessToken()
        user = try await AuthAPI.deleteAvatar(accessToken: access)
        avatarImage = nil
    }

    @MainActor
    private func refreshAvatar(accessToken: String) async {
        guard user?.usesCustomAvatar == true else {
            avatarImage = nil
            return
        }
        do {
            let data = try await AuthAPI.avatarData(accessToken: accessToken)
            avatarImage = UIImage(data: data)
        } catch {
            avatarImage = nil
        }
    }

    func getAccessToken() async throws -> String {
        try await ensureAccessToken()
    }

    private func ensureAccessToken() async throws -> String {
        guard let stored = TokenStore.load() else {
            throw APIError.unauthorized
        }
        if TokenStore.isAccessTokenFresh(stored.access) {
            return stored.access
        }

        if let inflight = refreshInFlight {
            let pair = try await inflight.value
            return pair.accessToken
        }

        let requested = stored.refresh
        let task = Task<TokenPair, Error> {
            defer { self.refreshInFlight = nil }
            do {
                if let latest = TokenStore.load(),
                   latest.refresh != requested,
                   TokenStore.isAccessTokenFresh(latest.access) {
                    return TokenPair(
                        accessToken: latest.access,
                        refreshToken: latest.refresh,
                        tokenType: "bearer"
                    )
                }
                let tokenToUse = TokenStore.load()?.refresh ?? requested
                let tokens = try await AuthAPI.refresh(refreshToken: tokenToUse)
                TokenStore.save(tokens)
                return tokens
            } catch {
                if let latest = TokenStore.load(),
                   latest.refresh != requested,
                   TokenStore.isAccessTokenFresh(latest.access) {
                    return TokenPair(
                        accessToken: latest.access,
                        refreshToken: latest.refresh,
                        tokenType: "bearer"
                    )
                }
                TokenStore.clearIfRefreshMatches(requested)
                throw error
            }
        }
        refreshInFlight = task
        return try await task.value.accessToken
    }

    private static func friendlyError(_ error: Error) -> String {
        if let api = error as? APIError {
            return api.localizedDescription
        }
        let ns = error as NSError
        if ns.domain == NSURLErrorDomain {
            return "Could not connect to \(AppConfig.apiBaseURL.host ?? "server")"
        }
        return error.localizedDescription
    }
}
