import SwiftUI

/// TextFlow `LoginBackdrop` port: void base, drifting blooms, perspective grid,
/// neon particle field with proximity links. Only the background moves — not UI chrome.
///
/// First paint is always the cheap static backdrop so login chrome can appear
/// immediately on device; the Canvas field starts after a short deferral.
struct LoginBackdropView: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var engine = LoginParticleEngine()
    @State private var showMotion = false

    /// TextFlow accent `#00ff66`
    private let accent = Color(red: 0, green: 1, blue: 102.0 / 255.0)

    var body: some View {
        ZStack {
            staticBackdrop

            if !reduceMotion, showMotion {
                TimelineView(.animation(minimumInterval: 1.0 / 24.0)) { context in
                    Canvas { ctx, size in
                        let t = context.date.timeIntervalSinceReferenceDate
                        engine.ensure(size: size)
                        engine.step(size: size)
                        draw(
                            context: ctx,
                            size: size,
                            t: t,
                            particles: engine.particles
                        )
                    }
                }
                .transition(.opacity)
            }
        }
        .ignoresSafeArea()
        .allowsHitTesting(false)
        .accessibilityHidden(true)
        .task {
            guard !reduceMotion else { return }
            // Let AuthView chrome commit a frame before Metal/Canvas warms up.
            try? await Task.sleep(nanoseconds: 350_000_000)
            guard !Task.isCancelled else { return }
            withAnimation(.easeOut(duration: 0.45)) {
                showMotion = true
            }
        }
    }

    private var staticBackdrop: some View {
        ZStack {
            Color(red: 0.02, green: 0.02, blue: 0.02)
            RadialGradient(
                colors: [accent.opacity(0.12), .clear],
                center: UnitPoint(x: 0.28, y: 0.32),
                startRadius: 0,
                endRadius: 280
            )
            RadialGradient(
                colors: [Color(red: 0.07, green: 0.14, blue: 0.25).opacity(0.4), .clear],
                center: UnitPoint(x: 0.78, y: 0.70),
                startRadius: 0,
                endRadius: 260
            )
            RadialGradient(
                colors: [.clear, Color.black.opacity(0.72)],
                center: .center,
                startRadius: 100,
                endRadius: 520
            )
        }
    }

    private func draw(
        context: GraphicsContext,
        size: CGSize,
        t: Double,
        particles: [LoginParticleEngine.Particle]
    ) {
        let w = size.width
        let h = size.height
        guard w > 1, h > 1 else { return }

        // Base void (#050505)
        context.fill(
            Path(CGRect(origin: .zero, size: size)),
            with: .color(Color(red: 0.02, green: 0.02, blue: 0.02))
        )

        let bloomR = max(w, h)
        let bloomA = CGPoint(
            x: w * (0.28 + sin(t * 0.18) * 0.08),
            y: h * (0.32 + cos(t * 0.14) * 0.07)
        )
        let bloomB = CGPoint(
            x: w * (0.74 + cos(t * 0.12) * 0.07),
            y: h * (0.68 + sin(t * 0.16) * 0.08)
        )
        let bloomC = CGPoint(
            x: w * 0.5 + sin(t * 0.09) * w * 0.12,
            y: h * 0.9
        )

        drawBloom(context: context, size: size, center: bloomA, radius: bloomR * 0.42, color: accent.opacity(0.13))
        drawBloom(
            context: context,
            size: size,
            center: bloomB,
            radius: bloomR * 0.38,
            color: Color(red: 18 / 255, green: 36 / 255, blue: 64 / 255).opacity(0.40)
        )
        drawBloom(
            context: context,
            size: size,
            center: bloomC,
            radius: bloomR * 0.50,
            color: Color(red: 0, green: 80 / 255, blue: 40 / 255).opacity(0.12)
        )

        // Faint perspective grid
        var grid = context
        grid.opacity = 0.035
        let horizon = h * 0.55
        let vanishX = w * 0.5 + sin(t * 0.07) * 40
        for i in -6 ... 6 {
            var line = Path()
            line.move(to: CGPoint(x: vanishX, y: horizon - 40))
            line.addLine(to: CGPoint(x: vanishX + CGFloat(i) * w * 0.12, y: h + 20))
            grid.stroke(line, with: .color(.white), lineWidth: 1)
        }
        for j in 0 ..< 8 {
            let p = Double(j) / 8.0
            let y = horizon + CGFloat(pow(p, 1.6)) * (h - horizon)
            var line = Path()
            line.move(to: CGPoint(x: 0, y: y))
            line.addLine(to: CGPoint(x: w, y: y))
            grid.stroke(line, with: .color(.white), lineWidth: 1)
        }

        // Links (particle count is capped so full pairwise scan stays cheap)
        let linkDist: CGFloat = 120
        for i in 0 ..< particles.count {
            let a = particles[i]
            for j in (i + 1) ..< particles.count {
                let b = particles[j]
                let dx = a.x - b.x
                let dy = a.y - b.y
                let dist = hypot(dx, dy)
                guard dist < linkDist else { continue }
                let alpha = (1 - dist / linkDist) * 0.22
                var line = Path()
                line.move(to: CGPoint(x: a.x, y: a.y))
                line.addLine(to: CGPoint(x: b.x, y: b.y))
                context.stroke(line, with: .color(accent.opacity(alpha)), lineWidth: 1)
            }
        }

        // Nodes
        for p in particles {
            let pulse = 0.65 + sin(t * 2 + p.x * 0.01) * 0.35
            let r = p.r
            let rect = CGRect(x: p.x - r, y: p.y - r, width: r * 2, height: r * 2)
            context.fill(Path(ellipseIn: rect), with: .color(accent.opacity(p.a * pulse)))
        }

        // Soft vignette
        context.fill(
            Path(CGRect(origin: .zero, size: size)),
            with: .radialGradient(
                Gradient(stops: [
                    .init(color: .clear, location: 0.35),
                    .init(color: Color.black.opacity(0.72), location: 1.0),
                ]),
                center: CGPoint(x: w / 2, y: h / 2),
                startRadius: min(w, h) * 0.25,
                endRadius: max(w, h) * 0.72
            )
        )
    }

    private func drawBloom(
        context: GraphicsContext,
        size: CGSize,
        center: CGPoint,
        radius: CGFloat,
        color: Color
    ) {
        context.fill(
            Path(CGRect(origin: .zero, size: size)),
            with: .radialGradient(
                Gradient(colors: [color, .clear]),
                center: center,
                startRadius: 0,
                endRadius: radius
            )
        )
    }
}

// MARK: - Particle engine (matches TextFlow drift + wrap)

final class LoginParticleEngine {
    struct Particle {
        var x: CGFloat
        var y: CGFloat
        var vx: CGFloat
        var vy: CGFloat
        var r: CGFloat
        var a: Double
    }

    private(set) var particles: [Particle] = []
    private var seededFor: CGSize = .zero

    func ensure(size: CGSize) {
        let w = max(size.width, 1)
        let h = max(size.height, 1)
        let changed =
            abs(seededFor.width - w) > 40 || abs(seededFor.height - h) > 40 || particles.isEmpty
        guard changed else { return }
        seededFor = CGSize(width: w, height: h)
        // Cap lower on phone so first Canvas frames stay cheap under the debugger.
        let count = max(36, min(64, Int((w * h) / 22_000)))
        particles = (0 ..< count).map { _ in
            Particle(
                x: CGFloat.random(in: 0 ... w),
                y: CGFloat.random(in: 0 ... h),
                vx: CGFloat.random(in: -0.35 ... 0.35),
                vy: CGFloat.random(in: -0.35 ... 0.35),
                r: CGFloat.random(in: 0.8 ... 2.6),
                a: Double.random(in: 0.25 ... 0.80)
            )
        }
    }

    func step(size: CGSize) {
        let w = size.width
        let h = size.height
        for i in particles.indices {
            particles[i].x += particles[i].vx
            particles[i].y += particles[i].vy
            if particles[i].x < -20 { particles[i].x = w + 20 }
            if particles[i].x > w + 20 { particles[i].x = -20 }
            if particles[i].y < -20 { particles[i].y = h + 20 }
            if particles[i].y > h + 20 { particles[i].y = -20 }
        }
    }
}
