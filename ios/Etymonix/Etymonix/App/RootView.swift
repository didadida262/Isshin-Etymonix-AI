import SwiftUI

struct RootView: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        Group {
            if model.auth.loading {
                ZStack {
                    AmbientBackground()
                    VStack(spacing: 16) {
                        Image("BrandLogo")
                            .resizable()
                            .scaledToFit()
                            .frame(height: 96)
                        ProgressView()
                            .tint(AppTheme.cyan)
                    }
                }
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
