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
    private let dragThreshold: CGFloat = 6

    @AppStorage("judge-fab-offset-x") private var savedOffsetX: Double = 0
    @AppStorage("judge-fab-offset-y") private var savedOffsetY: Double = 0

    /// Settled offset from bottom-trailing rest position.
    @State private var offset: CGSize = .zero
    /// Offset captured at gesture begin — translation is applied relative to this.
    @State private var dragOrigin: CGSize?
    @State private var isDragging = false
    @State private var didLoad = false

    var body: some View {
        JudgeFabButton(connected: connected)
            .scaleEffect(isDragging ? 1.06 : 1)
            .shadow(
                color: Color(red: 0.39, green: 0.40, blue: 0.95).opacity(isDragging ? 0.55 : 0.40),
                radius: isDragging ? 14 : 10
            )
            .offset(x: offset.width, y: offset.height)
            .padding(.trailing, edgePad)
            .padding(.bottom, edgePad)
            .gesture(dragGesture)
            .animation(.interactiveSpring(response: 0.22, dampingFraction: 0.86), value: isDragging)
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
                if dragOrigin == nil {
                    dragOrigin = offset
                }
                let distance = hypot(value.translation.width, value.translation.height)
                guard distance >= dragThreshold || isDragging else { return }

                if !isDragging {
                    isDragging = true
                    UIImpactFeedbackGenerator(style: .light).impactOccurred()
                }

                let origin = dragOrigin ?? offset
                let proposed = CGSize(
                    width: origin.width + value.translation.width,
                    height: origin.height + value.translation.height
                )
                // Follow finger 1:1 with no implicit animation.
                var transaction = Transaction()
                transaction.disablesAnimations = true
                withTransaction(transaction) {
                    offset = clamp(proposed)
                }
            }
            .onEnded { value in
                let distance = hypot(value.translation.width, value.translation.height)
                let wasDragging = isDragging || distance >= dragThreshold
                let origin = dragOrigin ?? offset
                dragOrigin = nil
                isDragging = false

                if !wasDragging {
                    onTap()
                    return
                }

                let next = clamp(
                    CGSize(
                        width: origin.width + value.translation.width,
                        height: origin.height + value.translation.height
                    )
                )
                withAnimation(.interactiveSpring(response: 0.28, dampingFraction: 0.84)) {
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
        let minY = edgePad + fabSize / 2 + 48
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
