import SwiftUI
import UIKit

/// UIKit field for bombard dock.
/// Keeps first-responder across rounds and avoids SwiftUI re-render on every keystroke
/// by holding text in UIKit; only reports emptiness + submit.
struct DockJudgeTextField: UIViewRepresentable {
    var placeholder: String
    /// When false, typing is ignored but keyboard stays up if `keepKeyboard` is true.
    var acceptsInput: Bool
    /// While true, never resign — only become if needed.
    var keepKeyboard: Bool
    /// Bump to clear the field (round change / session end) without Binding thrash.
    var clearToken: Int
    /// Bump to pull current text and submit (send button).
    var submitToken: Int
    /// Bump to (re)request keyboard focus — e.g. dock appear / session start.
    var focusToken: Int
    var onEmptyChanged: (Bool) -> Void
    var onSubmit: (String) -> Void

    func makeCoordinator() -> Coordinator {
        Coordinator(self)
    }

    func makeUIView(context: Context) -> UITextField {
        let field = UITextField(frame: .zero)
        field.delegate = context.coordinator
        field.borderStyle = .none
        field.backgroundColor = .clear
        field.textColor = UIColor.white.withAlphaComponent(0.95)
        field.tintColor = UIColor(red: 0.2, green: 0.9, blue: 0.95, alpha: 1)
        field.font = .systemFont(ofSize: 16, weight: .regular)
        field.autocapitalizationType = .none
        field.autocorrectionType = .no
        field.spellCheckingType = .no
        field.smartDashesType = .no
        field.smartQuotesType = .no
        field.returnKeyType = .send
        field.enablesReturnKeyAutomatically = true
        field.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
        field.addTarget(
            context.coordinator,
            action: #selector(Coordinator.editingChanged(_:)),
            for: .editingChanged
        )
        context.coordinator.field = field
        return field
    }

    func updateUIView(_ field: UITextField, context: Context) {
        context.coordinator.parent = self
        context.coordinator.field = field

        if context.coordinator.lastPlaceholder != placeholder {
            context.coordinator.lastPlaceholder = placeholder
            field.attributedPlaceholder = NSAttributedString(
                string: placeholder,
                attributes: [
                    .foregroundColor: UIColor.white.withAlphaComponent(0.35),
                    .font: UIFont.systemFont(ofSize: 16, weight: .regular),
                ]
            )
        }

        if context.coordinator.lastClearToken != clearToken {
            context.coordinator.lastClearToken = clearToken
            if field.text?.isEmpty == false {
                field.text = ""
            }
            context.coordinator.publishEmpty(true)
        }

        if context.coordinator.lastSubmitToken != submitToken {
            context.coordinator.lastSubmitToken = submitToken
            context.coordinator.submit(from: field)
        }

        // Keep enabled so we don't trigger resignFirstResponder / keyboard flicker.
        if !field.isEnabled {
            field.isEnabled = true
        }

        if keepKeyboard {
            let focusBump = context.coordinator.lastFocusToken != focusToken
            if focusBump {
                context.coordinator.lastFocusToken = focusToken
                context.coordinator.scheduleFocus(retries: 8)
            } else if !field.isFirstResponder, !context.coordinator.isFocusPending {
                // Recover if we lost first-responder mid-session (without cancelling in-flight retries).
                context.coordinator.scheduleFocus(retries: 5)
            }
        } else if field.isFirstResponder {
            context.coordinator.cancelFocus()
            context.coordinator.forceResign(field)
        }
    }

    static func dismantleUIView(_ uiView: UITextField, coordinator: Coordinator) {
        coordinator.cancelFocus()
        coordinator.forceResign(uiView)
        coordinator.field = nil
    }

    final class Coordinator: NSObject, UITextFieldDelegate {
        var parent: DockJudgeTextField
        weak var field: UITextField?
        var lastPlaceholder: String = ""
        var lastClearToken: Int = -1
        var lastSubmitToken: Int = 0
        var lastFocusToken: Int = -1
        var lastReportedEmpty: Bool = true
        /// Allows resign even while sticky keyboard would otherwise block it (session end / dismantle).
        private var allowResign = false
        private var focusWorkItem: DispatchWorkItem?
        var isFocusPending: Bool { focusWorkItem != nil }

        init(_ parent: DockJudgeTextField) {
            self.parent = parent
        }

        func cancelFocus() {
            focusWorkItem?.cancel()
            focusWorkItem = nil
        }

        func forceResign(_ field: UITextField) {
            allowResign = true
            field.resignFirstResponder()
            allowResign = false
            // Also clear any leftover keyboard if resign was ignored mid-teardown.
            UIApplication.shared.sendAction(
                #selector(UIResponder.resignFirstResponder),
                to: nil,
                from: nil,
                for: nil
            )
        }

        /// Retry becomeFirstResponder — overlay/transition often means window is nil on first pass.
        func scheduleFocus(retries: Int) {
            cancelFocus()
            guard parent.keepKeyboard, retries > 0 else { return }

            let delays: [TimeInterval] = [0.0, 0.05, 0.12, 0.22, 0.35, 0.5, 0.7, 1.0]
            let attemptCount = min(retries, delays.count)

            func attempt(_ index: Int) {
                guard index < attemptCount else { return }
                let work = DispatchWorkItem { [weak self] in
                    guard let self else { return }
                    guard self.parent.keepKeyboard else { return }
                    guard let field = self.field else {
                        attempt(index + 1)
                        return
                    }
                    // Must be in a window before keyboard will present.
                    guard field.window != nil else {
                        attempt(index + 1)
                        return
                    }
                    if field.isFirstResponder { return }
                    let ok = field.becomeFirstResponder()
                    if !ok {
                        attempt(index + 1)
                    }
                }
                focusWorkItem = work
                DispatchQueue.main.asyncAfter(deadline: .now() + delays[index], execute: work)
            }

            attempt(0)
        }

        func publishEmpty(_ empty: Bool) {
            guard lastReportedEmpty != empty else { return }
            lastReportedEmpty = empty
            parent.onEmptyChanged(empty)
        }

        func submit(from field: UITextField) {
            guard parent.acceptsInput else { return }
            let text = (field.text ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            guard !text.isEmpty else { return }
            field.text = ""
            publishEmpty(true)
            parent.onSubmit(text)
        }

        @objc func editingChanged(_ field: UITextField) {
            guard parent.acceptsInput else {
                // Revert typed chars while judging / between cards.
                if field.text?.isEmpty == false {
                    field.text = ""
                }
                publishEmpty(true)
                return
            }
            let empty = (field.text ?? "").trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            publishEmpty(empty)
        }

        func textField(
            _ textField: UITextField,
            shouldChangeCharactersIn range: NSRange,
            replacementString string: String
        ) -> Bool {
            parent.acceptsInput
        }

        func textFieldShouldReturn(_ textField: UITextField) -> Bool {
            submit(from: textField)
            return true
        }

        func textFieldShouldEndEditing(_ textField: UITextField) -> Bool {
            // Sticky keyboard: block accidental resign, but allow forced session-end resign.
            allowResign || !parent.keepKeyboard
        }
    }
}
