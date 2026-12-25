import Foundation
import Observation

enum AppRoute: Hashable {
    case home
    case units(VocabLibrary)
    case bombard(unitNo: Int, library: VocabLibrary)

    /// Stable identity for view transitions / `.id(...)`.
    var screenID: String {
        switch self {
        case .home:
            return "home"
        case .units(let library):
            return "units-\(library.rawValue)"
        case .bombard(let unitNo, let library):
            return "bombard-\(library.rawValue)-\(unitNo)"
        }
    }
}

enum NavigationDirection {
    case push
    case back
    case forward
}

@Observable
final class AppModel {
    let auth = AuthStore()
    let llm = LlmSettingsStore()
    let language = LanguageStore()
    let game = GameSessionStore()

    /// Currently visible screen. Browser-style history — not a NavigationStack path.
    private(set) var screen: AppRoute = .home
    /// Screens under the current one (toward home).
    private var backStack: [AppRoute] = []
    /// Screens removed by back — used for swipe-forward.
    private(set) var forwardStack: [AppRoute] = []
    /// Bumped on every navigation so SwiftUI can animate / onChange reliably.
    private(set) var navigationEpoch: Int = 0
    private(set) var lastNavigationDirection: NavigationDirection = .push

    var showSettings = false
    var showStudyLog = false
    var showUserMenu = false
    var showSidebar = false
    var chatExpanded = false
    /// Full-screen boot gate after Start Bombard (lives on MainShell above the dock).
    var bombardSessionLoading = false
    var bombardSessionLoadingTitle: String?

    /// Judge chat — cleared on new bombard session only (keeps all words in a run)
    var chatMessages: [ChatMessagePayload] = []
    var chatBusy = false

    /// Prefetched during units→bombard whiteout so BombardView can skip the blank wait.
    private var prefetchedUnit: (unitNo: Int, library: VocabLibrary, payload: UnitPayload)?

    /// Prevents rapid swipe from stacking navigations mid-transition.
    private var navigationGateUntil: Date?

    var canGoBack: Bool { !backStack.isEmpty }
    var canGoForward: Bool { !forwardStack.isEmpty }

    private var navigationGateOpen: Bool {
        guard let until = navigationGateUntil else { return true }
        return Date() >= until
    }

    /// Modal / loading overlays should block swipe navigation.
    var blocksSwipeNavigation: Bool {
        showSettings || showStudyLog || showUserMenu || showSidebar || bombardSessionLoading
            || (chatExpanded && !game.active)
            || !navigationGateOpen
    }

    @MainActor
    func bootstrap() async {
        await auth.bootstrap()
    }

    /// Push a route (clears forward history — same as tapping a link).
    @MainActor
    func pushRoute(_ route: AppRoute) {
        guard route != .home else {
            showSidebar = false
            backStack.removeAll()
            forwardStack.removeAll()
            screen = .home
            lastNavigationDirection = .push
            navigationEpoch += 1
            armNavigationGate()
            return
        }
        guard route.screenID != screen.screenID else { return }
        showSidebar = false
        backStack.append(screen)
        screen = route
        forwardStack.removeAll()
        lastNavigationDirection = .push
        navigationEpoch += 1
        armNavigationGate()
    }

    /// Pop one level (swipe right / back button).
    /// Buttons always work; swipe is gated via `blocksSwipeNavigation`.
    @MainActor
    @discardableResult
    func goBack() -> Bool {
        guard canGoBack else { return false }
        showSidebar = false
        let current = screen
        screen = backStack.removeLast()
        forwardStack.append(current)
        lastNavigationDirection = .back
        navigationEpoch += 1
        armNavigationGate()
        return true
    }

    /// Re-enter last backed-out route (swipe left).
    @MainActor
    @discardableResult
    func goForward() -> Bool {
        guard canGoForward else { return false }
        showSidebar = false
        backStack.append(screen)
        screen = forwardStack.removeLast()
        lastNavigationDirection = .forward
        navigationEpoch += 1
        armNavigationGate()
        return true
    }

    @MainActor
    private func armNavigationGate(seconds: TimeInterval = 0.35) {
        navigationGateUntil = Date().addingTimeInterval(seconds)
    }

    @MainActor
    func prefetchUnit(unitNo: Int, library: VocabLibrary) {
        Task { @MainActor in
            do {
                let token = try await auth.getAccessToken()
                let payload = try await UnitLoader.load(
                    unitNo: unitNo,
                    accessToken: token,
                    library: library,
                    lang: language.lang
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
