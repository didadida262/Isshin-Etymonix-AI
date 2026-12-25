import SwiftUI

/// Full-screen bootstrap gate after launch / session restore.
/// Visual language mirrors web `UnitsGridLoading` + auth particle mood.
struct AuthBootstrapLoadingView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    @State private var showParticles = false

    var body: some View {
        ZStack {
            AmbientBackground()

            if !reduceMotion, showParticles {
                LoadingParticleField()
                    .opacity(0.85)
                    .allowsHitTesting(false)
                    .transition(.opacity)
            }

            AppLoadingView(
                title: model.language.t("auth.boot.title"),
                hint: model.language.t("auth.boot.hint")
            )
        }
        .ignoresSafeArea()
        .task {
            guard !reduceMotion else { return }
            try? await Task.sleep(nanoseconds: 400_000_000)
            guard !Task.isCancelled else { return }
            withAnimation(.easeOut(duration: 0.35)) {
                showParticles = true
            }
        }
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
