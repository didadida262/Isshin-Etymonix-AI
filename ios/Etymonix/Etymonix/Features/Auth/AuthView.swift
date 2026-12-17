import SwiftUI
import UIKit

struct AuthView: View {
    @Environment(AppModel.self) private var model
    @State private var isRegister = false
    @State private var email = ""
    @State private var password = ""
    @State private var confirmPassword = ""
    @State private var showPassword = false
    @State private var showConfirmPassword = false
    @State private var busy = false
    @FocusState private var focusedField: Field?

    private enum Field {
        case email, password, confirmPassword
    }

    private var passwordsMatch: Bool {
        !isRegister || password == confirmPassword
    }

    private var formReady: Bool {
        guard !email.trimmingCharacters(in: .whitespaces).isEmpty, password.count >= 6 else {
            return false
        }
        if isRegister {
            return confirmPassword.count >= 6 && passwordsMatch
        }
        return true
    }

    /// Tap enabled only when form is valid and not already submitting.
    private var canSubmit: Bool { formReady && !busy }

    /// Keep the neon active look while loading so the spinner is visible.
    private var submitLooksActive: Bool { formReady || busy }

    var body: some View {
        ZStack {
            // Only TextFlow-style background motion — UI chrome stays still.
            LoginBackdropView()

            GeometryReader { geo in
                ScrollView {
                    VStack(spacing: 24) {
                        brand
                        formCard
                    }
                    .padding(24)
                    .frame(maxWidth: 420)
                    .frame(maxWidth: .infinity)
                    .frame(minHeight: geo.size.height, alignment: .center)
                }
                .scrollDismissesKeyboard(.interactively)
                // Don't let keyboard show/hide resize the centered card — that jump reads as a flash.
                .ignoresSafeArea(.keyboard)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
        .onChange(of: isRegister) { _, next in
            if !next {
                confirmPassword = ""
                showConfirmPassword = false
            }
            model.auth.errorMessage = nil
            focusedField = nil
        }
    }

    private var brand: some View {
        let plate = RoundedRectangle(cornerRadius: 22, style: .continuous)
        return Image("BrandLogo")
            .resizable()
            .scaledToFit()
            .frame(width: 96, height: 96)
            .padding(14)
            .background(
                plate.fill(
                    LinearGradient(
                        colors: [
                            Color(red: 0.08, green: 0.08, blue: 0.10).opacity(0.94),
                            Color(red: 0.04, green: 0.04, blue: 0.05).opacity(0.94),
                        ],
                        startPoint: .top,
                        endPoint: .bottom
                    )
                )
            )
            .overlay(plate.strokeBorder(Color.white.opacity(0.10), lineWidth: 1))
            .shadow(color: AppTheme.cyan.opacity(0.18), radius: 18, y: 0)
            .shadow(color: .black.opacity(0.45), radius: 16, y: 8)
            .allowsHitTesting(false)
    }

    private var formCard: some View {
        let cardShape = RoundedRectangle(cornerRadius: 20, style: .continuous)
        let fieldShape = RoundedRectangle(cornerRadius: 12, style: .continuous)

        return VStack(spacing: 12) {
            authField(
                TextField(model.language.t("auth.email"), text: $email)
                    .textContentType(.username)
                    .keyboardType(.emailAddress)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                    .focused($focusedField, equals: .email),
                focused: focusedField == .email,
                shape: fieldShape
            )

            passwordField(
                text: $password,
                placeholder: model.language.t("auth.password"),
                visible: $showPassword,
                field: .password,
                isNewPassword: isRegister,
                shape: fieldShape
            )

            if isRegister {
                passwordField(
                    text: $confirmPassword,
                    placeholder: model.language.t("auth.confirmPassword"),
                    visible: $showConfirmPassword,
                    field: .confirmPassword,
                    isNewPassword: true,
                    shape: fieldShape
                )
            }

            // Always reserve error space so show/hide doesn't reflow the button.
            Text(model.auth.errorMessage ?? " ")
                .font(.footnote)
                .foregroundStyle(AppTheme.danger.opacity(0.95))
                .frame(maxWidth: .infinity, minHeight: 36, alignment: .topLeading)
                .lineLimit(3)
                .opacity(model.auth.errorMessage == nil ? 0 : 1)
                .accessibilityHidden(model.auth.errorMessage == nil)

            Button {
                Task { await submit() }
            } label: {
                HStack(spacing: 8) {
                    if busy {
                        ProgressView()
                            .controlSize(.small)
                            .tint(Color.black.opacity(0.82))
                    }
                    Text(
                        model.language.t(
                            busy
                                ? (isRegister ? "auth.register.busy" : "auth.login.busy")
                                : (isRegister ? "auth.register" : "auth.login")
                        )
                    )
                    .font(.subheadline.weight(.semibold))
                }
                .frame(maxWidth: .infinity)
                .padding(.vertical, 14)
                .foregroundStyle(submitLooksActive ? Color.black.opacity(0.92) : Color.white.opacity(0.35))
                .background(
                    fieldShape.fill(
                        submitLooksActive
                            ? LinearGradient(
                                colors: [
                                    Color(red: 0.15, green: 1.0, blue: 0.55),
                                    Color(red: 0.0, green: 0.92, blue: 0.72),
                                ],
                                startPoint: .topLeading,
                                endPoint: .bottomTrailing
                            )
                            : LinearGradient(
                                colors: [
                                    Color(red: 0.12, green: 0.12, blue: 0.14),
                                    Color(red: 0.10, green: 0.10, blue: 0.12),
                                ],
                                startPoint: .top,
                                endPoint: .bottom
                            )
                    )
                )
                .overlay(
                    fieldShape.strokeBorder(
                        submitLooksActive ? Color.white.opacity(0.22) : Color.white.opacity(0.08),
                        lineWidth: 1
                    )
                )
                .shadow(
                    color: submitLooksActive
                        ? Color(red: 0.0, green: 1.0, blue: 0.55).opacity(busy ? 0.22 : 0.35)
                        : .clear,
                    radius: submitLooksActive ? 14 : 0,
                    y: 0
                )
            }
            .disabled(!canSubmit)
            .padding(.top, 4)

            Button {
                isRegister.toggle()
            } label: {
                Text(model.language.t(isRegister ? "auth.switch.login" : "auth.switch.register"))
                    .font(.subheadline)
                    .foregroundStyle(Color.white.opacity(busy ? 0.28 : 0.48))
            }
            .disabled(busy)
            .padding(.top, 2)
        }
        .padding(20)
        .background(
            cardShape.fill(
                LinearGradient(
                    colors: [
                        Color(red: 0.08, green: 0.08, blue: 0.10).opacity(0.94),
                        Color(red: 0.04, green: 0.04, blue: 0.05).opacity(0.94),
                    ],
                    startPoint: .top,
                    endPoint: .bottom
                )
            )
        )
        .overlay(cardShape.strokeBorder(Color.white.opacity(0.10), lineWidth: 1))
        .shadow(color: .black.opacity(0.55), radius: 20, y: 10)
    }

    private func passwordField(
        text: Binding<String>,
        placeholder: String,
        visible: Binding<Bool>,
        field: Field,
        isNewPassword: Bool,
        shape: RoundedRectangle
    ) -> some View {
        let focused = focusedField == field
        return HStack(spacing: 8) {
            Group {
                if visible.wrappedValue {
                    TextField(placeholder, text: text)
                        .textContentType(isNewPassword ? .newPassword : .password)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                        .focused($focusedField, equals: field)
                } else {
                    SecureField(placeholder, text: text)
                        .textContentType(isNewPassword ? .newPassword : .password)
                        .focused($focusedField, equals: field)
                }
            }
            .foregroundStyle(Color.white.opacity(0.92))
            .tint(Color.white.opacity(0.70))

            Button {
                visible.wrappedValue.toggle()
            } label: {
                Image(systemName: visible.wrappedValue ? "eye.slash.fill" : "eye.fill")
                    .font(.system(size: 15, weight: .medium))
                    .foregroundStyle(Color.white.opacity(0.45))
                    .frame(width: 28, height: 28)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel(
                model.language.t(visible.wrappedValue ? "auth.hidePassword" : "auth.showPassword")
            )
        }
        .padding(.leading, 14)
        .padding(.trailing, 10)
        .padding(.vertical, 14)
        .frame(maxWidth: .infinity, minHeight: 48, alignment: .leading)
        .background(Color.black.opacity(0.55))
        .clipShape(shape)
        .overlay(
            shape.strokeBorder(
                focused ? Color.white.opacity(0.28) : Color.white.opacity(0.10),
                lineWidth: 1
            )
        )
        .contentShape(Rectangle())
    }

    private func authField<Content: View>(
        _ content: Content,
        focused: Bool,
        shape: RoundedRectangle
    ) -> some View {
        content
            .foregroundStyle(Color.white.opacity(0.92))
            .tint(Color.white.opacity(0.70))
            .padding(14)
            .frame(maxWidth: .infinity, minHeight: 48, alignment: .leading)
            .background(Color.black.opacity(0.55))
            .clipShape(shape)
            .overlay(
                shape.strokeBorder(
                    focused ? Color.white.opacity(0.28) : Color.white.opacity(0.10),
                    lineWidth: 1
                )
            )
            .contentShape(Rectangle())
    }

    @MainActor
    private func submit() async {
        let trimmed = email.trimmingCharacters(in: .whitespacesAndNewlines)
        if isRegister, password != confirmPassword {
            model.auth.errorMessage = model.language.t("auth.passwordMismatch")
            return
        }
        // Cheap client check — avoids a fast failed round-trip that flashes busy→error.
        guard trimmed.contains("@"), trimmed.contains("."), trimmed.count >= 5 else {
            model.auth.errorMessage = model.language.t("auth.invalidEmail")
            return
        }
        busy = true
        defer { busy = false }
        if isRegister {
            await model.auth.register(email: trimmed, password: password)
        } else {
            await model.auth.login(email: trimmed, password: password)
        }
    }
}
