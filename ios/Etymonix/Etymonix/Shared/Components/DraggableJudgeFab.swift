import SwiftUI
import UIKit

/// Floating, draggable Judge FAB.
/// Sized to the button only — place via `.overlay(alignment: .bottomTrailing)` so it
/// never covers the screen or steals taps from unit cards underneath.
struct DraggableJudgeFab: View {
    var connected: Bool = true
    var onTap: () -> Void

    private let fabSize: CGFloat = 52
    private let edgePad: CGFloat = 16
    private let dragThreshold: CGFloat = 8

    @AppStorage("judge-fab-offset-x") private var savedOffsetX: Double = 0
    @AppStorage("judge-fab-offset-y") private var savedOffsetY: Double = 0

    @State private var offset: CGSize = .zero
    @State private var dragTranslation: CGSize = .zero
    @State private var isDragging = false
    @State private var didLoad = false

    var body: some View {
        JudgeFabButton(connected: connected)
            .offset(
                x: offset.width + dragTranslation.width,
                y: offset.height + dragTranslation.height
            )
            .padding(.trailing, edgePad)
            .padding(.bottom, edgePad)
            // minimumDistance 0 so pure taps always reach onEnded (tap → open Judge).
            .gesture(dragGesture)
            .onAppear {
                if !didLoad {
                    offset = clamp(CGSize(width: savedOffsetX, height: savedOffsetY))
                    didLoad = true
                }
            }
            .accessibilityAddTraits(.isButton)
            .accessibilityAction { onTap() }
    }

    private var dragGesture: some Gesture {
        DragGesture(minimumDistance: 0, coordinateSpace: .global)
            .onChanged { value in
                let distance = hypot(value.translation.width, value.translation.height)
                if distance >= dragThreshold {
                    isDragging = true
                    dragTranslation = value.translation
                }
            }
            .onEnded { value in
                let distance = hypot(value.translation.width, value.translation.height)
                let wasDragging = isDragging || distance >= dragThreshold
                dragTranslation = .zero
                isDragging = false

                if !wasDragging {
                    onTap()
                    return
                }

                let next = clamp(
                    CGSize(
                        width: offset.width + value.translation.width,
                        height: offset.height + value.translation.height
                    )
                )
                withAnimation(.spring(response: 0.28, dampingFraction: 0.82)) {
                    offset = next
                }
                savedOffsetX = next.width
                savedOffsetY = next.height
            }
    }

    /// Offset is relative to bottom-trailing rest position.
    private func clamp(_ proposed: CGSize) -> CGSize {
        let size = screenSize
        guard size.width > 0, size.height > 0 else { return proposed }

        let restX = size.width - edgePad - fabSize / 2
        let restY = size.height - edgePad - fabSize / 2

        let minX = edgePad + fabSize / 2
        let maxX = size.width - edgePad - fabSize / 2
        let minY = edgePad + fabSize / 2 + 48 // keep below status/nav roughly
        let maxY = size.height - edgePad - fabSize / 2

        let targetX = restX + proposed.width
        let targetY = restY + proposed.height

        return CGSize(
            width: min(max(targetX, minX), maxX) - restX,
            height: min(max(targetY, minY), maxY) - restY
        )
    }

    private var screenSize: CGSize {
        UIApplication.shared.connectedScenes
            .compactMap { $0 as? UIWindowScene }
            .flatMap(\.windows)
            .first(where: \.isKeyWindow)?
            .bounds.size
            ?? UIScreen.main.bounds.size
    }
}
