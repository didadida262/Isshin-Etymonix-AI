import SwiftUI
import UIKit

/// UIKit field for bombard dock.
/// Text stays in UIKit (no per-keystroke SwiftUI churn). Sticky focus is opt-in via
/// `keepKeyboard` and is recovered only from `updateUIView` — never from
/// `textFieldDidEndEditing` (that path was re-claiming focus after session end
/// and leaving the keyboard up on the units list).
struct DockJudgeTextField: UIViewRepresentable {
    var placeholder: String
    var acceptsInput: Bool
    /// While true, `updateUIView` may re-focus. Must be set false *before* teardown.
    var keepKeyboard: Bool
    var clearToken: Int
    var submitToken: Int
    var focusToken: Int
    /// Invalidates in-flight focus retries when the session ends.
    var stickyGeneration: Int
    var onEmptyChanged: (Bool) -> Void
    var onSubmit: (String) -> Void
    var onFocused: (() -> Void)?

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
        let coordinator = context.coordinator
        coordinator.parent = self
        coordinator.field = field

        if coordinator.lastPlaceholder != placeholder {
            coordinator.lastPlaceholder = placeholder
            field.attributedPlaceholder = NSAttributedString(
                string: placeholder,
                attributes: [
                    .foregroundColor: UIColor.white.withAlphaComponent(0.35),
                    .font: UIFont.systemFont(ofSize: 16, weight: .regular),
                ]
            )
        }

        if coordinator.lastClearToken != clearToken {
            coordinator.lastClearToken = clearToken
            if field.text?.isEmpty == false {
                field.text = ""
            }
            coordinator.publishEmpty(true)
        }

        if coordinator.lastSubmitToken != submitToken {
            coordinator.lastSubmitToken = submitToken
            coordinator.submit(from: field)
        }

        if !field.isEnabled {
            field.isEnabled = true
        }

        if coordinator.lastStickyGeneration != stickyGeneration {
            coordinator.lastStickyGeneration = stickyGeneration
            coordinator.cancelFocus()
        }

        if keepKeyboard {
            let focusBump = coordinator.lastFocusToken != focusToken
            if focusBump {
                coordinator.lastFocusToken = focusToken
                coordinator.scheduleFocus(retries: 6)
            } else if !field.isFirstResponder, !coordinator.isFocusPending {
                coordinator.scheduleFocus(retries: 4)
            }
        } else {
            coordinator.cancelFocus()
            if field.isFirstResponder {
                field.resignFirstResponder()
            }
        }
    }

    static func dismantleUIView(_ uiView: UITextField, coordinator: Coordinator) {
        coordinator.cancelFocus()
        // Ensure no late retry / re-focus can revive the keyboard.
        var dead = coordinator.parent
        dead.keepKeyboard = false
        coordinator.parent = dead
        coordinator.field = nil
        uiView.delegate = nil
        uiView.resignFirstResponder()
        KeyboardDismiss.resign()
    }

    final class Coordinator: NSObject, UITextFieldDelegate {
        var parent: DockJudgeTextField
        weak var field: UITextField?
        var lastPlaceholder: String = ""
        var lastClearToken: Int = -1
        var lastSubmitToken: Int = 0
        var lastFocusToken: Int = -1
        var lastStickyGeneration: Int = -1
        var lastReportedEmpty: Bool = true
        private var focusWorkItem: DispatchWorkItem?
        private var didNotifyFocused = false
        var isFocusPending: Bool { focusWorkItem != nil }

        init(_ parent: DockJudgeTextField) {
            self.parent = parent
        }

        func cancelFocus() {
            focusWorkItem?.cancel()
            focusWorkItem = nil
        }

        func scheduleFocus(retries: Int) {
            cancelFocus()
            guard parent.keepKeyboard, retries > 0 else { return }
            let generation = parent.stickyGeneration

            let delays: [TimeInterval] = [0.0, 0.02, 0.06, 0.12, 0.22, 0.35]
            let attemptCount = min(retries, delays.count)

            func attempt(_ index: Int) {
                guard index < attemptCount else { return }
                let work = DispatchWorkItem { [weak self] in
                    guard let self else { return }
                    guard self.parent.keepKeyboard else { return }
                    guard self.parent.stickyGeneration == generation else { return }
                    guard let field = self.field else {
                        attempt(index + 1)
                        return
                    }
                    guard field.window != nil else {
                        attempt(index + 1)
                        return
                    }
                    if field.isFirstResponder {
                        self.notifyFocusedIfNeeded()
                        return
                    }
                    if field.becomeFirstResponder() {
                        self.notifyFocusedIfNeeded()
                    } else {
                        attempt(index + 1)
                    }
                }
                focusWorkItem = work
                DispatchQueue.main.asyncAfter(deadline: .now() + delays[index], execute: work)
            }

            attempt(0)
        }

        private func notifyFocusedIfNeeded() {
            guard !didNotifyFocused else { return }
            didNotifyFocused = true
            parent.onFocused?()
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

        func textFieldShouldEndEditing(_ textField: UITextField) -> Bool { true }

        // Intentionally NO didEndEditing re-focus — that left the keyboard stuck
        // on the units list after finale / navigation.

        func textFieldDidBeginEditing(_ textField: UITextField) {
            notifyFocusedIfNeeded()
        }
    }
}
