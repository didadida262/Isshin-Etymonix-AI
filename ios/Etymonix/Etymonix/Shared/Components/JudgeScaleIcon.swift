import SwiftUI

/// Justice balance scales — matches Font Awesome `faScaleBalanced` used on web ChatPanel.
struct JudgeScaleIcon: View {
    var color: Color = Color(red: 0.88, green: 0.97, blue: 1.0)
    var lineWidth: CGFloat = 1.8

    var body: some View {
        JudgeScaleShape()
            .stroke(color, style: StrokeStyle(lineWidth: lineWidth, lineCap: .round, lineJoin: .round))
            .aspectRatio(1, contentMode: .fit)
    }
}

private struct JudgeScaleShape: Shape {
    func path(in rect: CGRect) -> Path {
        let w = rect.width
        let h = rect.height
        var p = Path()

        // Fulcrum post
        let cx = w * 0.5
        p.move(to: CGPoint(x: cx, y: h * 0.18))
        p.addLine(to: CGPoint(x: cx, y: h * 0.72))

        // Base
        p.move(to: CGPoint(x: w * 0.28, y: h * 0.82))
        p.addLine(to: CGPoint(x: w * 0.72, y: h * 0.82))
        p.move(to: CGPoint(x: cx, y: h * 0.72))
        p.addLine(to: CGPoint(x: cx, y: h * 0.82))

        // Beam
        let beamY = h * 0.28
        p.move(to: CGPoint(x: w * 0.12, y: beamY))
        p.addLine(to: CGPoint(x: w * 0.88, y: beamY))

        // Left pan hangers
        let leftX = w * 0.22
        let rightX = w * 0.78
        let panY = h * 0.55
        p.move(to: CGPoint(x: leftX, y: beamY))
        p.addLine(to: CGPoint(x: leftX - w * 0.08, y: panY))
        p.move(to: CGPoint(x: leftX, y: beamY))
        p.addLine(to: CGPoint(x: leftX + w * 0.08, y: panY))

        // Right pan hangers
        p.move(to: CGPoint(x: rightX, y: beamY))
        p.addLine(to: CGPoint(x: rightX - w * 0.08, y: panY))
        p.move(to: CGPoint(x: rightX, y: beamY))
        p.addLine(to: CGPoint(x: rightX + w * 0.08, y: panY))

        // Left pan (arc)
        p.move(to: CGPoint(x: leftX - w * 0.12, y: panY))
        p.addQuadCurve(
            to: CGPoint(x: leftX + w * 0.12, y: panY),
            control: CGPoint(x: leftX, y: panY + h * 0.14)
        )

        // Right pan (arc)
        p.move(to: CGPoint(x: rightX - w * 0.12, y: panY))
        p.addQuadCurve(
            to: CGPoint(x: rightX + w * 0.12, y: panY),
            control: CGPoint(x: rightX, y: panY + h * 0.14)
        )

        // Top pivot diamond
        let top = h * 0.14
        p.move(to: CGPoint(x: cx, y: top))
        p.addLine(to: CGPoint(x: cx + w * 0.04, y: beamY))
        p.addLine(to: CGPoint(x: cx, y: beamY + h * 0.04))
        p.addLine(to: CGPoint(x: cx - w * 0.04, y: beamY))
        p.closeSubpath()

        return p
    }
}

/// Collapsed judge FAB chrome — mirrors web ChatPanel styles (no Button; parent owns gestures).
struct JudgeFabButton: View {
    var connected: Bool = true

    var body: some View {
        ZStack {
            Circle()
                .fill(
                    LinearGradient(
                        colors: [
                            Color(red: 0.31, green: 0.27, blue: 0.90).opacity(0.55),
                            Color(red: 0.49, green: 0.23, blue: 0.93).opacity(0.45),
                            Color(red: 0.05, green: 0.45, blue: 0.55).opacity(0.40),
                        ],
                        startPoint: .topLeading,
                        endPoint: .bottomTrailing
                    )
                )
                .overlay(
                    Circle()
                        .strokeBorder(Color(red: 0.51, green: 0.55, blue: 0.95).opacity(0.45), lineWidth: 1)
                )
                .shadow(color: Color(red: 0.39, green: 0.40, blue: 0.95).opacity(0.40), radius: 10)

            JudgeScaleIcon()
                .frame(width: 22, height: 22)

            Circle()
                .fill(connected ? AppTheme.success : Color.gray)
                .frame(width: 8, height: 8)
                .overlay(Circle().strokeBorder(Color.black.opacity(0.75), lineWidth: 1))
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topTrailing)
                .padding(4)
        }
        .frame(width: 52, height: 52)
        .contentShape(Circle())
    }
}
