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

    @MainActor
    func bootstrap() async {
        await auth.bootstrap()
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
