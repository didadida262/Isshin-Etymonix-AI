import SwiftUI

struct MainShellView: View {
    @Environment(AppModel.self) private var model

    private var showJudgeFab: Bool {
        !model.chatExpanded && !model.game.active
    }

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
        // Docked judge: intrinsic height at bottom — does not block unit/card taps above
        .overlay(alignment: .bottom) {
            if model.game.active {
                ChatOverlay()
                    .transition(.move(edge: .bottom).combined(with: .opacity))
            }
        }
        // FAB: button-sized only
        .overlay(alignment: .bottomTrailing) {
            if showJudgeFab {
                DraggableJudgeFab {
                    model.chatExpanded = true
                }
                .accessibilityLabel(model.language.t("chat.title"))
                .transition(.scale.combined(with: .opacity))
            }
        }
        .animation(.spring(response: 0.32, dampingFraction: 0.86), value: showJudgeFab)
        .animation(.spring(response: 0.32, dampingFraction: 0.86), value: model.game.active)
    }
}
