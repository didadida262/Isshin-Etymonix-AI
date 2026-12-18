import SwiftUI
import UIKit

/// Disables UINavigationController's edge swipe-to-pop.
/// Our full-screen `navigationSwipeGestures` owns back/forward; leaving the
/// system recognizer enabled causes double-pops and a desynced path.
struct NavigationInteractivePopDisable: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> UIViewController {
        Controller()
    }

    func updateUIViewController(_ uiViewController: UIViewController, context: Context) {
        (uiViewController as? Controller)?.disableInteractivePop()
    }

    private final class Controller: UIViewController {
        override func viewDidLoad() {
            super.viewDidLoad()
            view.isUserInteractionEnabled = false
            view.backgroundColor = .clear
        }

        override func viewWillAppear(_ animated: Bool) {
            super.viewWillAppear(animated)
            disableInteractivePop()
        }

        override func viewDidAppear(_ animated: Bool) {
            super.viewDidAppear(animated)
            disableInteractivePop()
        }

        override func viewDidLayoutSubviews() {
            super.viewDidLayoutSubviews()
            disableInteractivePop()
        }

        func disableInteractivePop() {
            navigationController?.interactivePopGestureRecognizer?.isEnabled = false
        }
    }
}

extension View {
    func disableNavigationInteractivePop() -> some View {
        background(
            NavigationInteractivePopDisable()
                .frame(width: 0, height: 0)
                .accessibilityHidden(true)
        )
    }
}
