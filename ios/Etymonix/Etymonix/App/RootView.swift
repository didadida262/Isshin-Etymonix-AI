import SwiftUI

struct RootView: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        ZStack {
            // Keep a dark base under the first SwiftUI frame so the system
            // launch screen → UI handoff never flashes an empty light surface.
            Color(red: 0.02, green: 0.02, blue: 0.02)
                .ignoresSafeArea()

            Group {
                if model.auth.loading {
                    AuthBootstrapLoadingView()
                } else if model.auth.isSignedIn {
                    MainShellView()
                } else {
                    AuthView()
                }
            }
        }
        .task {
            await model.bootstrap()
        }
    }
}
