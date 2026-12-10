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

    /// Chat messages persist across navigation
    var chatMessages: [ChatMessagePayload] = []
    var chatBusy = false

    @MainActor
    func bootstrap() async {
        await auth.bootstrap()
    }
}
