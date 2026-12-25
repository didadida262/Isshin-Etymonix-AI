import SwiftUI

struct MainShellView: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        ZStack {
            ZStack {
                screenLayer
                    .id(model.screen.screenID)
                    .transition(screenTransition)
            }
            .animation(.easeInOut(duration: 0.28), value: model.navigationEpoch)
            // 右滑后退 / 左滑前进（显式 screen 路由，不再依赖 NavigationStack path）
            .navigationSwipeGestures()

            // Free (non-docked) expanded chat with dimmer — only when not in bombard
            if model.chatExpanded && !model.game.active {
                ChatOverlay()
            }

            if model.showSidebar {
                CollapsibleSidebar()
            }
            if model.showSettings {
                SettingsSheet()
            }
            if model.showStudyLog {
                StudyLogSheet()
            }
            if model.showUserMenu {
                UserMenuSheet()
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
        .onChange(of: model.navigationEpoch) { _, _ in
            if !model.game.active {
                model.bombardSessionLoading = false
                model.game.releaseDockKeyboard()
                model.chatExpanded = false
                KeyboardDismiss.resign()
                DispatchQueue.main.async { KeyboardDismiss.resign() }
            }
        }
    }

    @ViewBuilder
    private var screenLayer: some View {
        switch model.screen {
        case .home:
            HomeView()
        case .units(let library):
            UnitsView(library: library)
        case .bombard(let unitNo, let library):
            BombardView(unitNo: unitNo, library: library)
        }
    }

    private var screenTransition: AnyTransition {
        switch model.lastNavigationDirection {
        case .back:
            // 右滑后退：旧页往右出，新页从左侧进
            return .asymmetric(
                insertion: .move(edge: .leading).combined(with: .opacity),
                removal: .move(edge: .trailing).combined(with: .opacity)
            )
        case .forward, .push:
            // 左滑前进 / 点击进入：新页从右侧进
            return .asymmetric(
                insertion: .move(edge: .trailing).combined(with: .opacity),
                removal: .move(edge: .leading).combined(with: .opacity)
            )
        }
    }
}
