import SwiftUI

/// Centered HUD shown when switching sprint / full practice.
struct PracticeModeBanner: View {
    let mode: PracticeMode
    let kicker: String
    let title: String
    let detail: String

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var pulse = false
    @State private var sheenX: CGFloat = -220
    @State private var sheenOpacity: Double = 0

    private var accent: Color {
        mode == .full ? AppTheme.violet : AppTheme.cyan
    }

    private var accentSoft: Color {
        mode == .full
            ? Color(red: 0.86, green: 0.74, blue: 1.0)
            : AppTheme.cyanGlow
    }

    private var icon: String {
        mode == .full ? "square.stack.3d.up.fill" : "bolt.fill"
    }

    var body: some View {
        ZStack {
            Color.black.opacity(0.48)
                .ignoresSafeArea()

            card
                .padding(.horizontal, 36)
        }
        .allowsHitTesting(false)
        .onAppear(perform: startMotion)
    }

    private var card: some View {
        VStack(spacing: 14) {
            iconBadge

            Text(kicker)
                .font(.system(size: 11, weight: .bold, design: .rounded))
                .tracking(2.6)
                .foregroundStyle(accentSoft.opacity(0.92))

            Text(title)
                .font(.system(size: 28, weight: .heavy, design: .rounded))
                .foregroundStyle(.white)
                .shadow(color: accent.opacity(0.55), radius: 12)

            Text(detail)
                .font(.system(size: 14, weight: .medium, design: .rounded))
                .foregroundStyle(AppTheme.textSecondary)
                .multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true)
        }
        .padding(.horizontal, 28)
        .padding(.top, 26)
        .padding(.bottom, 24)
        .frame(maxWidth: 312)
        .background(cardFill)
        .clipShape(RoundedRectangle(cornerRadius: 24, style: .continuous))
        .overlay(cardStroke)
        .overlay(sheenOverlay)
        .clipShape(RoundedRectangle(cornerRadius: 24, style: .continuous))
        .shadow(color: accent.opacity(0.42), radius: 28, y: 8)
        .shadow(color: .black.opacity(0.55), radius: 24, y: 14)
    }

    private var iconBadge: some View {
        ZStack {
            Circle()
                .stroke(accent.opacity(0.28), lineWidth: 1.5)
                .frame(width: 86, height: 86)
                .scaleEffect(pulse ? 1.22 : 0.88)
                .opacity(pulse ? 0 : 0.85)

            Circle()
                .fill(
                    RadialGradient(
                        colors: [accent.opacity(0.34), accent.opacity(0.06)],
                        center: .center,
                        startRadius: 2,
                        endRadius: 36
                    )
                )
                .frame(width: 68, height: 68)
                .overlay(
                    Circle()
                        .strokeBorder(accent.opacity(0.55), lineWidth: 1.2)
                )

            Image(systemName: icon)
                .font(.system(size: 28, weight: .bold))
                .foregroundStyle(accentSoft)
                .shadow(color: accent.opacity(0.9), radius: 10)
        }
        .frame(height: 92)
    }

    private var cardFill: some View {
        RoundedRectangle(cornerRadius: 24, style: .continuous)
            .fill(
                LinearGradient(
                    colors: [
                        Color(red: 0.08, green: 0.08, blue: 0.12).opacity(0.96),
                        Color(red: 0.04, green: 0.05, blue: 0.09).opacity(0.98),
                    ],
                    startPoint: .top,
                    endPoint: .bottom
                )
            )
            .overlay {
                RoundedRectangle(cornerRadius: 24, style: .continuous)
                    .fill(
                        RadialGradient(
                            colors: [accent.opacity(0.22), Color.clear],
                            center: .top,
                            startRadius: 8,
                            endRadius: 180
                        )
                    )
            }
    }

    private var cardStroke: some View {
        RoundedRectangle(cornerRadius: 24, style: .continuous)
            .strokeBorder(
                LinearGradient(
                    colors: [
                        accent.opacity(0.85),
                        Color.white.opacity(0.16),
                        accent.opacity(0.40),
                    ],
                    startPoint: .topLeading,
                    endPoint: .bottomTrailing
                ),
                lineWidth: 1.4
            )
    }

    private var sheenOverlay: some View {
        RoundedRectangle(cornerRadius: 24, style: .continuous)
            .fill(
                LinearGradient(
                    colors: [
                        Color.clear,
                        Color.white.opacity(0.18),
                        Color.clear,
                    ],
                    startPoint: .leading,
                    endPoint: .trailing
                )
            )
            .rotationEffect(.degrees(18))
            .offset(x: sheenX)
            .blendMode(.plusLighter)
            .allowsHitTesting(false)
            .opacity(reduceMotion ? 0 : sheenOpacity)
    }

    private func startMotion() {
        guard !reduceMotion else { return }
        withAnimation(.easeOut(duration: 0.9)) {
            pulse = true
        }
        sheenOpacity = 1
        withAnimation(.easeInOut(duration: 0.72).delay(0.06)) {
            sheenX = 240
        }
        Task { @MainActor in
            try? await Task.sleep(nanoseconds: 860_000_000)
            withAnimation(.easeOut(duration: 0.18)) {
                sheenOpacity = 0
            }
        }
    }
}
