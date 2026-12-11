import UIKit

enum KeyboardDismiss {
    /// Hard dismiss for sticky bombard dock / orphaned keyboards after navigation.
    @MainActor
    static func resign() {
        UIApplication.shared.sendAction(
            #selector(UIResponder.resignFirstResponder),
            to: nil,
            from: nil,
            for: nil
        )
        for scene in UIApplication.shared.connectedScenes {
            guard let windowScene = scene as? UIWindowScene else { continue }
            for window in windowScene.windows {
                window.endEditing(true)
                resignFirstResponder(in: window)
            }
        }
    }

    private static func resignFirstResponder(in view: UIView) {
        if view.isFirstResponder {
            view.resignFirstResponder()
        }
        for sub in view.subviews {
            resignFirstResponder(in: sub)
        }
    }
}
