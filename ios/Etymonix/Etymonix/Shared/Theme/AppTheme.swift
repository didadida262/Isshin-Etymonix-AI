import SwiftUI

enum AppTheme {
    /// Web3 black + neon
    static let bg = Color(red: 0.02, green: 0.02, blue: 0.04)
    static let surface = Color(red: 0.06, green: 0.07, blue: 0.10)
    static let surfaceDeep = Color(red: 0.04, green: 0.05, blue: 0.08)
    static let panel = Color.white.opacity(0.05)
    static let border = Color.white.opacity(0.10)

    static let cyan = Color(red: 0.10, green: 0.92, blue: 1.0)
    static let cyanGlow = Color(red: 0.25, green: 0.95, blue: 1.0)
    static let violet = Color(red: 0.62, green: 0.32, blue: 1.0)
    static let magenta = Color(red: 0.95, green: 0.25, blue: 0.75)
    static let gold = Color(red: 0.98, green: 0.78, blue: 0.25)
    static let indigo = violet
    static let accent = cyan
    static let accentStrong = cyanGlow
    static let ink = Color(red: 0.02, green: 0.05, blue: 0.10)

    static let textPrimary = Color(red: 0.95, green: 0.97, blue: 1.0)
    static let textSecondary = Color(red: 0.55, green: 0.62, blue: 0.75)
    static let danger = Color(red: 1.0, green: 0.35, blue: 0.45)
    static let success = Color(red: 0.25, green: 0.95, blue: 0.65)
}

/// Clean Web3 backdrop: deep black + soft neon blooms (no grid / radar).
struct AmbientBackground: View {
    @State private var pulse = false

    var body: some View {
        // Fixed-size blooms live in an overlay so they never widen the parent layout.
        Color.black
            .overlay { blooms }
            .clipped()
            .ignoresSafeArea()
            .allowsHitTesting(false)
            .onAppear {
                withAnimation(.easeInOut(duration: 5.5).repeatForever(autoreverses: true)) {
                    pulse = true
                }
            }
    }

    private var blooms: some View {
        ZStack {
            // Top cyan wash
            LinearGradient(
                colors: [
                    AppTheme.cyan.opacity(0.16),
                    Color.clear,
                ],
                startPoint: .topLeading,
                endPoint: .center
            )

            // Bottom violet wash
            LinearGradient(
                colors: [
                    Color.clear,
                    AppTheme.violet.opacity(0.18),
                ],
                startPoint: .center,
                endPoint: .bottomTrailing
            )

            // Soft bloom — top left
            Circle()
                .fill(
                    RadialGradient(
                        colors: [AppTheme.cyan.opacity(0.28), Color.clear],
                        center: .center,
                        startRadius: 0,
                        endRadius: 220
                    )
                )
                .frame(width: 420, height: 420)
                .offset(x: -120, y: pulse ? -200 : -160)
                .blur(radius: 40)
                .scaleEffect(pulse ? 1.08 : 0.95)

            // Soft bloom — bottom right
            Circle()
                .fill(
                    RadialGradient(
                        colors: [AppTheme.violet.opacity(0.32), Color.clear],
                        center: .center,
                        startRadius: 0,
                        endRadius: 260
                    )
                )
                .frame(width: 480, height: 480)
                .offset(x: 130, y: pulse ? 240 : 200)
                .blur(radius: 48)
                .scaleEffect(pulse ? 0.96 : 1.06)

            // Subtle magenta accent
            Circle()
                .fill(
                    RadialGradient(
                        colors: [AppTheme.magenta.opacity(0.12), Color.clear],
                        center: .center,
                        startRadius: 0,
                        endRadius: 140
                    )
                )
                .frame(width: 260, height: 260)
                .offset(x: pulse ? 40 : 10, y: 40)
                .blur(radius: 30)

            // Soft vignette
            RadialGradient(
                colors: [Color.clear, Color.black.opacity(0.55)],
                center: .center,
                startRadius: 100,
                endRadius: 520
            )
        }
    }
}
