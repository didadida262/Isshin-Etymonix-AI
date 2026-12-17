import SwiftUI

/// Full-screen bootstrap gate after launch / session restore.
/// Visual language mirrors web `UnitsGridLoading` + auth particle mood.
struct AuthBootstrapLoadingView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    @State private var outerSpin = false
    @State private var innerSpin = false
    @State private var corePulse = false
    @State private var diamondSpin = false
    @State private var barPhase = false
    @State private var appeared = false
    @State private var showParticles = false

    var body: some View {
        ZStack {
            AmbientBackground()

            // Soft particle field — deferred so first paint isn't blocked by Canvas/Metal.
            if !reduceMotion, showParticles {
                LoadingParticleField()
                    .opacity(0.85)
                    .allowsHitTesting(false)
                    .transition(.opacity)
            }

            VStack(spacing: 28) {
                brandMark

                spinnerStack

                VStack(spacing: 8) {
                    Text(model.language.t("auth.boot.title"))
                        .font(.system(size: 16, weight: .semibold, design: .rounded))
                        .foregroundStyle(Color(red: 0.88, green: 0.97, blue: 1.0).opacity(0.92))
                        .tracking(0.6)

                    Text(model.language.t("auth.boot.hint"))
                        .font(.caption)
                        .foregroundStyle(Color.white.opacity(0.42))

                    progressBar
                        .padding(.top, 10)
                }
            }
            .padding(.horizontal, 32)
            // Keep content visible immediately — starting at opacity 0 looked like a black screen
            // when bootstrap network was slow or the appear animation never committed.
            .scaleEffect(appeared ? 1 : 0.98)
            .opacity(1)
        }
        .ignoresSafeArea()
        .onAppear {
            appeared = true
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
            withAnimation(.easeInOut(duration: 1.4).repeatForever(autoreverses: false)) {
                barPhase = true
            }
        }
        .task {
            guard !reduceMotion else { return }
            try? await Task.sleep(nanoseconds: 400_000_000)
            guard !Task.isCancelled else { return }
            withAnimation(.easeOut(duration: 0.35)) {
                showParticles = true
            }
        }
    }

    private var brandMark: some View {
        Image("BrandLogo")
            .resizable()
            .scaledToFit()
            .frame(height: 72)
            .shadow(color: AppTheme.cyan.opacity(0.35), radius: 18, y: 0)
            .shadow(color: AppTheme.violet.opacity(0.22), radius: 28, y: 6)
    }

    private var spinnerStack: some View {
        ZStack {
            // Outer conic ring
            Circle()
                .strokeBorder(Color.clear, lineWidth: 2)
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
                        .mask(
                            Circle().strokeBorder(lineWidth: 2)
                        )
                }
                .rotationEffect(.degrees(outerSpin ? 360 : 0))
                .frame(width: 112, height: 112)
                .overlay(
                    Circle()
                        .strokeBorder(AppTheme.cyan.opacity(0.18), lineWidth: 1)
                )

            // Inner reverse ring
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
                .mask(Circle().strokeBorder(lineWidth: 2))
                .rotationEffect(.degrees(innerSpin ? -360 : 0))
                .frame(width: 86, height: 86)
                .overlay(
                    Circle()
                        .strokeBorder(AppTheme.violet.opacity(0.16), lineWidth: 1)
                )

            // Core glow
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
                        startRadius: 2,
                        endRadius: 36
                    )
                )
                .frame(width: 56, height: 56)
                .scaleEffect(corePulse ? 1.06 : 0.92)
                .opacity(corePulse ? 1 : 0.65)
                .shadow(color: AppTheme.cyan.opacity(0.45), radius: 18)

            // Center diamond
            RoundedRectangle(cornerRadius: 3, style: .continuous)
                .fill(AppTheme.cyan.opacity(0.42))
                .overlay(
                    RoundedRectangle(cornerRadius: 3, style: .continuous)
                        .strokeBorder(AppTheme.cyan.opacity(0.75), lineWidth: 1)
                )
                .frame(width: 12, height: 12)
                .rotationEffect(.degrees(diamondSpin ? 225 : 45))
                .shadow(color: AppTheme.cyan.opacity(0.7), radius: 10)

            // Orbit dots
            if !reduceMotion {
                orbitDot(color: AppTheme.cyan, size: 112, spinning: outerSpin, atTop: true)
                orbitDot(color: AppTheme.violet, size: 86, spinning: !innerSpin, atTop: false)
            }
        }
        .frame(width: 120, height: 120)
    }

    private func orbitDot(color: Color, size: CGFloat, spinning: Bool, atTop: Bool) -> some View {
        Circle()
            .fill(color)
            .frame(width: 5, height: 5)
            .shadow(color: color.opacity(0.9), radius: 6)
            .offset(y: atTop ? -size / 2 : size / 2)
            .rotationEffect(.degrees(spinning ? 360 : 0))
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
        .frame(width: 160, height: 3)
        .clipShape(Capsule(style: .continuous))
    }
}

// MARK: - Soft particle field

private struct LoadingParticleField: View {
    var body: some View {
        TimelineView(.animation(minimumInterval: 1 / 30)) { timeline in
            Canvas { context, size in
                let t = timeline.date.timeIntervalSinceReferenceDate
                let count = 28
                for i in 0..<count {
                    let seed = Double(i + 1) * 12.9898
                    let nx = fract(sin(seed) * 43758.5453)
                    let ny = fract(sin(seed * 1.37) * 24634.8571)
                    let speed = 0.15 + fract(sin(seed * 2.1) * 9642.1) * 0.35
                    let drift = sin(t * speed + seed) * 18
                    let x = nx * size.width + cos(t * speed * 0.7 + seed) * 12
                    let y = (ny * size.height + drift).truncatingRemainder(dividingBy: size.height)
                    let r = 0.8 + nx * 1.4
                    let cyan = i % 2 == 0
                    let color = cyan
                        ? Color(red: 0.13, green: 0.83, blue: 0.93).opacity(0.35 + ny * 0.35)
                        : Color(red: 0.65, green: 0.55, blue: 0.98).opacity(0.28 + nx * 0.35)
                    let rect = CGRect(x: x - r, y: y - r, width: r * 2, height: r * 2)
                    context.fill(Path(ellipseIn: rect), with: .color(color))

                    // Occasional short links
                    if i % 4 == 0 {
                        let j = (i + 7) % count
                        let seed2 = Double(j + 1) * 12.9898
                        let nx2 = fract(sin(seed2) * 43758.5453)
                        let ny2 = fract(sin(seed2 * 1.37) * 24634.8571)
                        let x2 = nx2 * size.width + cos(t * 0.2 + seed2) * 12
                        let y2 = (ny2 * size.height + sin(t * 0.25 + seed2) * 18)
                            .truncatingRemainder(dividingBy: size.height)
                        var link = Path()
                        link.move(to: CGPoint(x: x, y: y))
                        link.addLine(to: CGPoint(x: x2, y: y2))
                        context.stroke(
                            link,
                            with: .color(Color.cyan.opacity(0.08)),
                            lineWidth: 0.6
                        )
                    }
                }
            }
        }
        .ignoresSafeArea()
    }

    private func fract(_ x: Double) -> Double {
        x - floor(x)
    }
}
