import SwiftUI

/// Full-screen horizontal swipe navigation (iOS-native direction).
/// - Swipe **right** → back
/// - Swipe **left** → forward (if history exists)
/// Vertical scrolls win when the drag is mostly vertical.
struct NavigationSwipeGesture: ViewModifier {
    @Environment(AppModel.self) private var model

    private let minDistance: CGFloat = 72
    private let horizontalDominance: CGFloat = 1.35

    func body(content: Content) -> some View {
        content.simultaneousGesture(
            DragGesture(minimumDistance: 28, coordinateSpace: .local)
                .onEnded { value in
                    // Gate covers overlays + post-navigation cooldown.
                    guard !model.blocksSwipeNavigation else { return }
                    let dx = value.translation.width
                    let dy = value.translation.height
                    guard abs(dx) >= minDistance else { return }
                    guard abs(dx) >= abs(dy) * horizontalDominance else { return }

                    // Prefer predicted end for flick swipes that end short.
                    let predictedDx = value.predictedEndTranslation.width
                    let useDx = abs(predictedDx) > abs(dx) ? predictedDx : dx

                    if useDx > 0 {
                        // 右滑 → 后退（与系统侧滑返回一致）
                        _ = model.goBack()
                    } else {
                        // 左滑 → 前进
                        _ = model.goForward()
                    }
                }
        )
    }
}

extension View {
    func navigationSwipeGestures() -> some View {
        modifier(NavigationSwipeGesture())
    }
}
