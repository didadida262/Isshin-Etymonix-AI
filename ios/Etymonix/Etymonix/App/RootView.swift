import SwiftUI

struct RootView: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        Group {
            if model.auth.loading {
                AuthBootstrapLoadingView()
            } else if model.auth.isSignedIn {
                MainShellView()
            } else {
                AuthView()
            }
        }
        .task {
            await model.bootstrap()
        }
    }
}
