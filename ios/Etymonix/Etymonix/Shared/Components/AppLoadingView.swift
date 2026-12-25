import SwiftUI

/// PC `UnitsGridLoading` mark: counter-rotating rings, pulsing core, diamond, orbit dots.
struct AppLoadingMark: View {
    var size: CGFloat = 120

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var outerSpin = false
    @State private var innerSpin = false
    @State private var corePulse = false
    @State private var diamondSpin = false

    private var scale: CGFloat { size / 120 }

    var body: some View {
        ZStack {
            Circle()
                .strokeBorder(Color.clear, lineWidth: 2 * scale)
                .background {
                    Circle()
                        .fill(
                            AngularGradient(
                                colors: [
                                    .clear,
                                    AppTheme.cyan.opacity(0.55),
                                    .clear,
                                    AppTheme.violet.opacity(0.45),
                                    .clear,
                                    AppTheme.cyan.opacity(0.35),
                                    .clear,
                                ],
                                center: .center
                            )
                        )
                        .mask(Circle().strokeBorder(lineWidth: max(1.5, 2 * scale)))
                }
                .rotationEffect(.degrees(outerSpin ? 360 : 0))
                .frame(width: 112 * scale, height: 112 * scale)
                .overlay(
                    Circle()
                        .strokeBorder(AppTheme.cyan.opacity(0.18), lineWidth: max(0.6, scale))
                )

            Circle()
                .fill(
                    AngularGradient(
                        colors: [
                            .clear,
                            AppTheme.violet.opacity(0.50),
                            .clear,
                            AppTheme.cyan.opacity(0.40),
                            .clear,
                        ],
                        center: .center,
                        angle: .degrees(180)
                    )
                )
                .mask(Circle().strokeBorder(lineWidth: max(1.5, 2 * scale)))
                .rotationEffect(.degrees(innerSpin ? -360 : 0))
                .frame(width: 86 * scale, height: 86 * scale)
                .overlay(
                    Circle()
                        .strokeBorder(AppTheme.violet.opacity(0.16), lineWidth: max(0.6, scale))
                )

            Circle()
                .fill(
                    RadialGradient(
                        colors: [
                            AppTheme.cyan.opacity(0.35),
                            AppTheme.violet.opacity(0.22),
                            AppTheme.magenta.opacity(0.12),
                            .clear,
                        ],
                        center: .center,
                        startRadius: 2 * scale,
                        endRadius: 36 * scale
                    )
                )
                .frame(width: 56 * scale, height: 56 * scale)
                .scaleEffect(corePulse ? 1.06 : 0.92)
                .opacity(corePulse ? 1 : 0.65)
                .shadow(color: AppTheme.cyan.opacity(0.45), radius: 18 * scale)

            RoundedRectangle(cornerRadius: 3 * scale, style: .continuous)
                .fill(AppTheme.cyan.opacity(0.42))
                .overlay(
                    RoundedRectangle(cornerRadius: 3 * scale, style: .continuous)
                        .strokeBorder(AppTheme.cyan.opacity(0.75), lineWidth: max(0.6, scale))
                )
                .frame(width: 12 * scale, height: 12 * scale)
                .rotationEffect(.degrees(diamondSpin ? 225 : 45))
                .shadow(color: AppTheme.cyan.opacity(0.7), radius: 10 * scale)

            if !reduceMotion, size >= 36 {
                orbitDot(color: AppTheme.cyan, orbit: 112 * scale, spinning: outerSpin, atTop: true)
                orbitDot(color: AppTheme.violet, orbit: 86 * scale, spinning: !innerSpin, atTop: false)
            }
        }
        .frame(width: size, height: size)
        .onAppear(perform: startMotion)
        .accessibilityHidden(true)
    }

    private func orbitDot(color: Color, orbit: CGFloat, spinning: Bool, atTop: Bool) -> some View {
        Circle()
            .fill(color)
            .frame(width: max(3, 5 * scale), height: max(3, 5 * scale))
            .shadow(color: color.opacity(0.9), radius: 6 * scale)
            .offset(y: atTop ? -orbit / 2 : orbit / 2)
            .rotationEffect(.degrees(spinning ? 360 : 0))
    }

    private func startMotion() {
        guard !reduceMotion else { return }
        withAnimation(.linear(duration: 2.8).repeatForever(autoreverses: false)) {
            outerSpin = true
        }
        withAnimation(.linear(duration: 3.6).repeatForever(autoreverses: false)) {
            innerSpin = true
        }
        withAnimation(.easeInOut(duration: 1.8).repeatForever(autoreverses: true)) {
            corePulse = true
        }
        withAnimation(.easeInOut(duration: 2.4).repeatForever(autoreverses: true)) {
            diamondSpin = true
        }
    }
}

/// Compact branded spinner for buttons and inline waits.
struct AppLoadingIndicator: View {
    enum Tone {
        case brand
        case ink
    }

    var size: CGFloat = 18
    var tone: Tone = .brand

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var spinning = false

    var body: some View {
        Group {
            switch tone {
            case .brand:
                AppLoadingMark(size: size)
            case .ink:
                Circle()
                    .trim(from: 0.14, to: 0.92)
                    .stroke(
                        Color.black.opacity(0.78),
                        style: StrokeStyle(lineWidth: max(1.6, size * 0.12), lineCap: .round)
                    )
                    .rotationEffect(.degrees(spinning ? 360 : 0))
                    .frame(width: size, height: size)
                    .onAppear {
                        guard !reduceMotion else { return }
                        withAnimation(.linear(duration: 0.85).repeatForever(autoreverses: false)) {
                            spinning = true
                        }
                    }
            }
        }
        .accessibilityHidden(true)
    }
}

/// Full loading block matching PC `UnitsGridLoading`.
struct AppLoadingView: View {
    var title: String
    var hint: String? = nil
    var compact: Bool = false

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var barPhase = false

    var body: some View {
        VStack(spacing: compact ? 16 : 24) {
            AppLoadingMark(size: compact ? 88 : 120)

            VStack(spacing: 8) {
                Text(title)
                    .font(.system(size: compact ? 14 : 16, weight: .semibold, design: .rounded))
                    .foregroundStyle(Color(red: 0.88, green: 0.97, blue: 1.0).opacity(0.92))
                    .tracking(0.6)
                    .multilineTextAlignment(.center)

                if let hint, !hint.isEmpty {
                    Text(hint)
                        .font(.caption)
                        .foregroundStyle(Color.white.opacity(0.42))
                        .multilineTextAlignment(.center)
                }

                progressBar
                    .padding(.top, compact ? 4 : 10)
            }
        }
        .padding(.horizontal, 24)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .accessibilityElement(children: .combine)
        .accessibilityLabel(hint.map { "\(title). \($0)" } ?? title)
        .accessibilityAddTraits(.updatesFrequently)
        .onAppear {
            guard !reduceMotion else { return }
            withAnimation(.easeInOut(duration: 1.4).repeatForever(autoreverses: false)) {
                barPhase = true
            }
        }
    }

    private var progressBar: some View {
        GeometryReader { geo in
            let w = geo.size.width
            ZStack(alignment: .leading) {
                Capsule(style: .continuous)
                    .fill(Color.white.opacity(0.06))
                Capsule(style: .continuous)
                    .fill(
                        LinearGradient(
                            colors: [
                                .clear,
                                AppTheme.cyan,
                                AppTheme.violet,
                                .clear,
                            ],
                            startPoint: .leading,
                            endPoint: .trailing
                        )
                    )
                    .frame(width: w * 0.34)
                    .offset(x: barPhase ? w * 0.72 : -w * 0.34)
            }
        }
        .frame(width: compact ? 132 : 160, height: 3)
        .clipShape(Capsule(style: .continuous))
    }
}
