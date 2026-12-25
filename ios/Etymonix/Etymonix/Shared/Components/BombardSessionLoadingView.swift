import SwiftUI

/// Full-screen gate after Start Bombard — mounted on MainShell above the dock/keyboard.
struct BombardSessionLoadingView: View {
    var title: String?
    var subtitle: String
    var hint: String

    var body: some View {
        ZStack {
            Color(red: 0.03, green: 0.04, blue: 0.06)
                .ignoresSafeArea()

            RadialGradient(
                colors: [
                    AppTheme.cyan.opacity(0.18),
                    Color.clear,
                ],
                center: .center,
                startRadius: 20,
                endRadius: 280
            )
            .ignoresSafeArea()
            .allowsHitTesting(false)

            AppLoadingView(
                title: title?.isEmpty == false ? title! : subtitle,
                hint: title?.isEmpty == false ? "\(subtitle) · \(hint)" : hint
            )
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .ignoresSafeArea()
        .allowsHitTesting(true)
    }
}
