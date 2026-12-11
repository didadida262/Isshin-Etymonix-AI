import SwiftUI

struct MainShellView: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        @Bindable var model = model
        ZStack {
            NavigationStack(path: $model.path) {
                HomeView()
                    .navigationDestination(for: AppRoute.self) { route in
                        switch route {
                        case .home:
                            HomeView()
                        case .units(let library):
                            UnitsView(library: library)
                        case .bombard(let unitNo, let library):
                            BombardView(unitNo: unitNo, library: library)
                        }
                    }
            }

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
        // Docked judge: hug intrinsic height so empty overlay space doesn't steal taps.
        .overlay(alignment: .bottom) {
            if model.game.active {
                ChatOverlay()
                    .fixedSize(horizontal: false, vertical: true)
                    .frame(maxWidth: .infinity)
                    .transition(.move(edge: .bottom).combined(with: .opacity))
            }
        }
        .animation(.spring(response: 0.32, dampingFraction: 0.86), value: model.game.active)
    }
}
