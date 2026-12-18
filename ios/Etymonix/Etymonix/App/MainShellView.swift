import SwiftUI

struct MainShellView: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        @Bindable var model = model
        ZStack {
            NavigationStack(path: $model.path) {
                HomeView()
                    .disableNavigationInteractivePop()
                    .navigationDestination(for: AppRoute.self) { route in
                        switch route {
                        case .home:
                            HomeView()
                                .disableNavigationInteractivePop()
                        case .units(let library):
                            UnitsView(library: library)
                                .disableNavigationInteractivePop()
                        case .bombard(let unitNo, let library):
                            BombardView(unitNo: unitNo, library: library)
                                .disableNavigationInteractivePop()
                        }
                    }
            }
            // 右滑后退 / 左滑前进（与系统侧滑返回一致）
            .navigationSwipeGestures()

            // Free (non-docked) expanded chat with dimmer — only when not in bombard
            if model.chatExpanded && !model.game.active {
                ChatOverlay()
            }

            if model.showUserMenu {
                UserMenuSheet()
            }
            if model.showSettings {
                SettingsSheet()
            }
            if model.showStudyLog {
                StudyLogSheet()
            }
        }
        // Docked judge under the session-loading gate.
        .overlay(alignment: .bottom) {
            if model.game.active {
                ChatOverlay()
                    .fixedSize(horizontal: false, vertical: true)
                    .frame(maxWidth: .infinity)
            }
        }
        // Must sit ABOVE the dock — otherwise Start Bombard hitch is still visible.
        .overlay {
            if model.bombardSessionLoading {
                BombardSessionLoadingView(
                    title: model.bombardSessionLoadingTitle,
                    subtitle: model.language.t("bombard.loading"),
                    hint: model.language.t("bombard.loading.hint")
                )
                .transition(.opacity)
            }
        }
        .onChange(of: model.game.active) { _, active in
            if !active {
                model.bombardSessionLoading = false
                model.game.releaseDockKeyboard()
                KeyboardDismiss.resign()
                DispatchQueue.main.async { KeyboardDismiss.resign() }
            }
        }
        .onChange(of: model.game.showFinale) { _, show in
            if show {
                model.bombardSessionLoading = false
                model.game.releaseDockKeyboard()
                model.chatExpanded = false
                KeyboardDismiss.resign()
                DispatchQueue.main.async { KeyboardDismiss.resign() }
            }
        }
        .onChange(of: model.path.count) { _, _ in
            if !model.game.active {
                model.bombardSessionLoading = false
                model.game.releaseDockKeyboard()
                model.chatExpanded = false
                KeyboardDismiss.resign()
                DispatchQueue.main.async { KeyboardDismiss.resign() }
            }
        }
    }
}
