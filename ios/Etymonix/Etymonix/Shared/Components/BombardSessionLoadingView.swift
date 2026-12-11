import SwiftUI

/// Full-screen gate after Start Bombard — mounted on MainShell above the dock/keyboard.
struct BombardSessionLoadingView: View {
    var title: String?
    var subtitle: String
    var hint: String

    @State private var pulse = false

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

            VStack(spacing: 18) {
                ZStack {
                    Circle()
                        .fill(AppTheme.cyan.opacity(pulse ? 0.22 : 0.10))
                        .frame(width: 88, height: 88)
                        .scaleEffect(pulse ? 1.08 : 0.92)
                    ProgressView()
                        .progressViewStyle(.circular)
                        .tint(AppTheme.cyan)
                        .scaleEffect(1.35)
                }

                if let title, !title.isEmpty {
                    Text(title)
                        .font(.title3.weight(.semibold))
                        .foregroundStyle(Color.white.opacity(0.92))
                        .multilineTextAlignment(.center)
                        .padding(.horizontal, 28)
                }

                Text(subtitle)
                    .font(.subheadline.weight(.medium))
                    .foregroundStyle(AppTheme.cyan.opacity(0.90))

                Text(hint)
                    .font(.caption)
                    .foregroundStyle(Color.white.opacity(0.45))
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .ignoresSafeArea()
        .allowsHitTesting(true)
        .onAppear {
            withAnimation(.easeInOut(duration: 1.1).repeatForever(autoreverses: true)) {
                pulse = true
            }
        }
    }
}
