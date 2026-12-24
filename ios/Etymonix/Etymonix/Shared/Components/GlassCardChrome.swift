import SwiftUI

enum GlassCardAccent {
    case violet
    case cyan
    case emerald

    var border: Color {
        switch self {
        case .violet: return Color(red: 0.76, green: 0.55, blue: 0.99).opacity(0.45)
        case .cyan: return Color(red: 0.40, green: 0.90, blue: 0.95).opacity(0.45)
        case .emerald: return AppTheme.success.opacity(0.55)
        }
    }

    var neonLine: Color {
        switch self {
        case .violet: return AppTheme.violet.opacity(0.55)
        case .cyan: return AppTheme.cyan.opacity(0.55)
        case .emerald: return AppTheme.success.opacity(0.55)
        }
    }

    var blobPrimary: Color {
        switch self {
        case .violet: return AppTheme.violet.opacity(0.35)
        case .cyan: return AppTheme.cyan.opacity(0.30)
        case .emerald: return AppTheme.success.opacity(0.38)
        }
    }

    var blobSecondary: Color {
        switch self {
        case .violet: return AppTheme.cyan.opacity(0.22)
        case .cyan: return AppTheme.violet.opacity(0.25)
        case .emerald: return AppTheme.cyan.opacity(0.22)
        }
    }
}

/// Layered glass chrome matching web LibraryCard / UnitCard backgrounds.
struct GlassCardChrome: View {
    var accent: GlassCardAccent
    var cornerRadius: CGFloat
    var gridSize: CGFloat
    var neonInset: CGFloat
    var compact: Bool

    init(
        accent: GlassCardAccent,
        cornerRadius: CGFloat = 24,
        gridSize: CGFloat = 22,
        neonInset: CGFloat = 24,
        compact: Bool = false
    ) {
        self.accent = accent
        self.cornerRadius = cornerRadius
        self.gridSize = gridSize
        self.neonInset = neonInset
        self.compact = compact
    }

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: cornerRadius, style: .continuous)

        ZStack {
            shape.fill(baseGradient)

            // Corner blobs
            Circle()
                .fill(accent.blobPrimary)
                .frame(width: compact ? 90 : 160, height: compact ? 90 : 160)
                .blur(radius: compact ? 18 : 28)
                .offset(
                    x: accent == .cyan ? 50 : -55,
                    y: compact ? -36 : -70
                )

            Circle()
                .fill(accent.blobSecondary)
                .frame(width: compact ? 100 : 150, height: compact ? 100 : 150)
                .blur(radius: compact ? 18 : 28)
                .offset(
                    x: accent == .cyan ? -45 : 50,
                    y: compact ? 40 : 70
                )

            // Specular glaze
            shape.fill(specular)

            // Micro-grid
            MicroGrid(size: gridSize)
                .opacity(0.28)
                .blendMode(.overlay)
                .clipShape(shape)

            // Bottom neon hairline
            VStack {
                Spacer()
                LinearGradient(
                    colors: [.clear, accent.neonLine, .clear],
                    startPoint: .leading,
                    endPoint: .trailing
                )
                .frame(height: 1)
                .padding(.horizontal, neonInset)
            }
        }
        .clipShape(shape)
        .overlay(
            shape.strokeBorder(
                accent == .emerald
                    ? AppTheme.success.opacity(0.55)
                    : Color.white.opacity(0.15),
                lineWidth: 1
            )
        )
    }

    private var baseGradient: LinearGradient {
        switch accent {
        case .violet:
            return LinearGradient(
                colors: [
                    Color(red: 0.10, green: 0.06, blue: 0.16),
                    Color(red: 0.035, green: 0.035, blue: 0.04),
                    Color(red: 0.04, green: 0.09, blue: 0.125),
                ],
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            )
        case .cyan:
            return LinearGradient(
                colors: [
                    Color(red: 0.02, green: 0.08, blue: 0.11),
                    Color(red: 0.035, green: 0.035, blue: 0.04),
                    Color(red: 0.08, green: 0.06, blue: 0.12),
                ],
                startPoint: .topTrailing,
                endPoint: .bottomLeading
            )
        case .emerald:
            // PC: from-emerald-600/25 via-zinc-900/80 to-cyan-600/20 + emerald-950/20
            return LinearGradient(
                colors: [
                    Color(red: 0.02, green: 0.28, blue: 0.18).opacity(0.55),
                    Color(red: 0.035, green: 0.035, blue: 0.04).opacity(0.92),
                    Color(red: 0.02, green: 0.22, blue: 0.28).opacity(0.40),
                ],
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            )
        }
    }

    private var specular: LinearGradient {
        LinearGradient(
            colors: [
                Color.white.opacity(accent == .emerald ? 0.12 : 0.10),
                Color.clear,
                Color.clear,
                (accent == .emerald
                    ? AppTheme.cyan
                    : (accent == .cyan ? AppTheme.violet : AppTheme.cyan)
                ).opacity(0.08),
            ],
            startPoint: .topLeading,
            endPoint: .bottomTrailing
        )
    }
}

struct MicroGrid: View {
    var size: CGFloat
    var color: Color = .white.opacity(0.045)

    var body: some View {
        Canvas { context, canvasSize in
            var path = Path()
            var x: CGFloat = 0
            while x <= canvasSize.width {
                path.move(to: CGPoint(x: x, y: 0))
                path.addLine(to: CGPoint(x: x, y: canvasSize.height))
                x += size
            }
            var y: CGFloat = 0
            while y <= canvasSize.height {
                path.move(to: CGPoint(x: 0, y: y))
                path.addLine(to: CGPoint(x: canvasSize.width, y: y))
                y += size
            }
            context.stroke(path, with: .color(color), lineWidth: 1)
        }
        .allowsHitTesting(false)
    }
}

/// Locked unit chrome — flat zinc look from web.
struct LockedCardChrome: View {
    var cornerRadius: CGFloat = 12

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: cornerRadius, style: .continuous)
        shape
            .fill(
                LinearGradient(
                    colors: [
                        Color(red: 0.15, green: 0.16, blue: 0.18).opacity(0.95),
                        Color(red: 0.09, green: 0.09, blue: 0.11).opacity(0.98),
                    ],
                    startPoint: .top,
                    endPoint: .bottom
                )
            )
            .overlay(shape.strokeBorder(Color.zinc600, lineWidth: 1))
            .overlay(alignment: .top) {
                LinearGradient(
                    colors: [Color.white.opacity(0.05), .clear],
                    startPoint: .top,
                    endPoint: .bottom
                )
                .frame(height: 20)
                .clipShape(shape)
            }
    }
}

private extension Color {
    static let zinc600 = Color(red: 0.45, green: 0.45, blue: 0.48).opacity(0.45)
}
