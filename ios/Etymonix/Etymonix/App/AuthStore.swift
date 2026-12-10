import Foundation
import Observation

@Observable
final class AuthStore {
    private(set) var user: AuthUser?
    private(set) var loading = true
    var errorMessage: String?

    private var refreshInFlight: Task<TokenPair, Error>?

    var isSignedIn: Bool { user != nil }

    @MainActor
    func bootstrap() async {
        loading = true
        defer { loading = false }
        guard let tokens = TokenStore.load() else {
            user = nil
            return
        }
        do {
            let access = try await ensureAccessToken()
            user = try await AuthAPI.me(accessToken: access)
        } catch {
            TokenStore.clear()
            user = nil
        }
    }

    @MainActor
    func login(email: String, password: String) async {
        errorMessage = nil
        do {
            let tokens = try await AuthAPI.login(email: email, password: password)
            TokenStore.save(tokens)
            user = try await AuthAPI.me(accessToken: tokens.accessToken)
        } catch {
            errorMessage = Self.friendlyError(error)
        }
    }

    @MainActor
    func register(email: String, password: String) async {
        errorMessage = nil
        do {
            let tokens = try await AuthAPI.register(email: email, password: password)
            TokenStore.save(tokens)
            user = try await AuthAPI.me(accessToken: tokens.accessToken)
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
