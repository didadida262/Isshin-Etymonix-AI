import Foundation
import Observation

enum AppRoute: Hashable {
    case home
    case units(VocabLibrary)
    case bombard(unitNo: Int, library: VocabLibrary)
}

@Observable
final class AppModel {
    let auth = AuthStore()
    let llm = LlmSettingsStore()
    let language = LanguageStore()
    let game = GameSessionStore()

    var path: [AppRoute] = []
    /// Routes removed by back — used for swipe-forward.
    private(set) var forwardStack: [AppRoute] = []
    var showSettings = false
    var showStudyLog = false
    var showUserMenu = false
    var chatExpanded = false
    /// Full-screen boot gate after Start Bombard (lives on MainShell above the dock).
    var bombardSessionLoading = false
    var bombardSessionLoadingTitle: String?

    /// Judge chat — cleared on new bombard session only (keeps all words in a run)
    var chatMessages: [ChatMessagePayload] = []
    var chatBusy = false

    /// Prefetched during units→bombard whiteout so BombardView can skip the blank wait.
    private var prefetchedUnit: (unitNo: Int, library: VocabLibrary, payload: UnitPayload)?

    var canGoBack: Bool { !path.isEmpty }
    var canGoForward: Bool { !forwardStack.isEmpty }

    /// Modal / loading overlays should block swipe navigation.
    var blocksSwipeNavigation: Bool {
        showSettings || showStudyLog || showUserMenu || bombardSessionLoading
            || (chatExpanded && !game.active)
    }

    @MainActor
    func bootstrap() async {
        await auth.bootstrap()
    }

    /// Push a route (clears forward history — same as tapping a link).
    @MainActor
    func pushRoute(_ route: AppRoute) {
        path.append(route)
        forwardStack.removeAll()
    }

    /// Pop one level (swipe right / back button).
    @MainActor
    @discardableResult
    func goBack() -> Bool {
        guard canGoBack else { return false }
        let removed = path.removeLast()
        forwardStack.append(removed)
        return true
    }

    /// Re-enter last backed-out route (swipe left).
    @MainActor
    @discardableResult
    func goForward() -> Bool {
        guard canGoForward else { return false }
        let next = forwardStack.removeLast()
        path.append(next)
        return true
    }

    @MainActor
    func prefetchUnit(unitNo: Int, library: VocabLibrary) {
        Task { @MainActor in
            do {
                let token = try await auth.getAccessToken()
                let payload = try await UnitLoader.load(
                    unitNo: unitNo,
                    accessToken: token,
                    library: library
                )
                prefetchedUnit = (unitNo, library, payload)
            } catch {
                // BombardView will load normally on miss.
            }
        }
    }

    @MainActor
    func takePrefetchedUnit(unitNo: Int, library: VocabLibrary) -> UnitPayload? {
        guard let cached = prefetchedUnit,
              cached.unitNo == unitNo,
              cached.library == library
        else { return nil }
        prefetchedUnit = nil
        return cached.payload
    }
}
