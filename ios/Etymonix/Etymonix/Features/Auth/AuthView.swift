import SwiftUI
import UIKit

struct AuthView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.horizontalSizeClass) private var horizontalSizeClass
    @State private var isRegister = false
    @State private var email = ""
    @State private var password = ""
    @State private var confirmPassword = ""
    @State private var showPassword = false
    @State private var busy = false
    @FocusState private var focusedField: Field?

    private enum Field {
        case email, password, confirmPassword
    }

    private var isRegular: Bool { AppLayout.isRegular(horizontalSizeClass) }

    var body: some View {
        ZStack {
            LoginBackdropView()

            GeometryReader { geo in
                ScrollView {
                    VStack(spacing: isRegular ? 32 : 24) {
                        brand
                        formCard
                    }
                    .padding(.horizontal, isRegular ? 32 : 20)
                    .padding(.vertical, 28)
                    .frame(maxWidth: 448)
                    .frame(maxWidth: .infinity)
                    .frame(minHeight: geo.size.height, alignment: .center)
                }
                .scrollDismissesKeyboard(.interactively)
                .ignoresSafeArea(.keyboard)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)

            VStack {
                HStack {
                    Spacer()
                    languageButton
                }
                Spacer()
            }
            .padding(.top, 12)
            .padding(.trailing, isRegular ? 24 : 16)
        }
        .onChange(of: isRegister) { _, next in
            if !next {
                confirmPassword = ""
            }
            model.auth.errorMessage = nil
            focusedField = nil
        }
    }

    private var languageButton: some View {
        Button {
            model.language.toggle()
        } label: {
            Image(systemName: "globe")
                .font(.system(size: 15, weight: .semibold))
                .foregroundStyle(AppTheme.cyan)
                .frame(width: 36, height: 36)
                .background(
                    RoundedRectangle(cornerRadius: 8, style: .continuous)
                        .fill(Color.white.opacity(0.05))
                )
                .overlay(
                    RoundedRectangle(cornerRadius: 8, style: .continuous)
                        .strokeBorder(Color.white.opacity(0.10), lineWidth: 1)
                )
        }
        .buttonStyle(.plain)
        .accessibilityLabel(model.language.t("auth.language"))
    }

    private var brand: some View {
        let logoSize: CGFloat = isRegular ? 80 : 64
        // Keep the PC logo plate: dark square background, rounded corners, faint border.
        let logoRadius: CGFloat = 10.4
        return HStack(spacing: isRegular ? 12 : 10) {
            Image("SiteLogo")
                .resizable()
                .scaledToFit()
                .frame(width: logoSize, height: logoSize)
                .clipShape(RoundedRectangle(cornerRadius: logoRadius, style: .continuous))
                .overlay(
                    RoundedRectangle(cornerRadius: logoRadius, style: .continuous)
                        .strokeBorder(Color.white.opacity(0.08), lineWidth: 1)
                )

            Text(model.language.t("auth.brand"))
                .font(.system(size: isRegular ? 24 : 20, weight: .semibold))
                .foregroundStyle(
                    LinearGradient(
                        colors: [
                            Color(red: 0.65, green: 0.95, blue: 1.0),
                            .white,
                            Color(red: 0.86, green: 0.80, blue: 1.0),
                        ],
                        startPoint: .leading,
                        endPoint: .trailing
                    )
                )
                .lineLimit(2)
                .minimumScaleFactor(0.75)
        }
        .allowsHitTesting(false)
    }

    private var formCard: some View {
        VStack(alignment: .leading, spacing: 16) {
            modeTabs

            labeledField(model.language.t("auth.email")) {
                TextField(model.language.t("auth.email.placeholder"), text: $email)
                    .textContentType(.username)
                    .keyboardType(.emailAddress)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                    .focused($focusedField, equals: .email)
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
            }

            labeledField(model.language.t("auth.password")) {
                passwordInput(
                    text: $password,
                    field: .password,
                    isNewPassword: isRegister
                )
            }

            if isRegister {
                labeledField(model.language.t("auth.confirmPassword")) {
                    passwordInput(
                        text: $confirmPassword,
                        field: .confirmPassword,
                        isNewPassword: true
                    )
                }
            }

            if let errorMessage = model.auth.errorMessage {
                Text(errorMessage)
                    .font(.system(size: 14))
                    .foregroundStyle(Color(red: 0.99, green: 0.65, blue: 0.65))
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.horizontal, 12)
                    .padding(.vertical, 8)
                    .background(
                        RoundedRectangle(cornerRadius: 8, style: .continuous)
                            .fill(Color(red: 0.45, green: 0.08, blue: 0.10).opacity(0.40))
                    )
                    .overlay(
                        RoundedRectangle(cornerRadius: 8, style: .continuous)
                            .strokeBorder(Color.red.opacity(0.30), lineWidth: 1)
                    )
            }

            Button {
                Task { await submit() }
            } label: {
                HStack(spacing: 8) {
                    if busy {
                        AppLoadingIndicator(size: 16)
                    }
                    Text(submitTitle)
                        .font(.system(size: 14, weight: .semibold))
                        .tracking(0.3)
                }
                .frame(maxWidth: .infinity)
                .padding(.vertical, 12)
                .foregroundStyle(Color(red: 0.96, green: 0.96, blue: 0.97))
                .background(
                    RoundedRectangle(cornerRadius: 12, style: .continuous)
                        .fill(
                            LinearGradient(
                                colors: [
                                    Color(red: 0.25, green: 0.25, blue: 0.28).opacity(0.95),
                                    Color(red: 0.09, green: 0.09, blue: 0.11),
                                    Color.black,
                                ],
                                startPoint: .top,
                                endPoint: .bottom
                            )
                        )
                )
                .overlay(
                    RoundedRectangle(cornerRadius: 12, style: .continuous)
                        .strokeBorder(Color(red: 0.32, green: 0.32, blue: 0.36).opacity(0.90), lineWidth: 1)
                )
                .shadow(color: .black.opacity(0.35), radius: 8, y: 4)
            }
            .buttonStyle(.plain)
            .disabled(busy)
            .opacity(busy ? 0.60 : 1)

            Button {
                isRegister.toggle()
            } label: {
                Text(model.language.t(isRegister ? "auth.switch.login" : "auth.switch.register"))
                    .font(.system(size: 14))
                    .foregroundStyle(AppTheme.cyan)
                    .frame(maxWidth: .infinity)
            }
            .buttonStyle(.plain)
            .disabled(busy)
            .padding(.top, 4)
        }
        .padding(isRegular ? 32 : 24)
        .background { authCardBackground }
        .overlay(
            RoundedRectangle(cornerRadius: 16, style: .continuous)
                .strokeBorder(AppTheme.cyan.opacity(0.45), lineWidth: 1)
        )
        .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
        .shadow(color: AppTheme.cyan.opacity(0.22), radius: 22, y: 0)
        .shadow(color: AppTheme.violet.opacity(0.22), radius: 28, y: 8)
    }

    private var modeTabs: some View {
        HStack(spacing: 4) {
            modeTab(title: model.language.t("auth.login"), selected: !isRegister) {
                isRegister = false
            }
            modeTab(title: model.language.t("auth.register"), selected: isRegister) {
                isRegister = true
            }
        }
        .padding(4)
        .background(
            RoundedRectangle(cornerRadius: 12, style: .continuous)
                .fill(Color.black.opacity(0.20))
        )
        .overlay(
            RoundedRectangle(cornerRadius: 12, style: .continuous)
                .strokeBorder(Color.white.opacity(0.10), lineWidth: 1)
        )
    }

    private func modeTab(title: String, selected: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Text(title)
                .font(.system(size: 14, weight: .medium))
                .foregroundStyle(selected ? Color(red: 0.93, green: 0.99, blue: 1.0) : Color.white.opacity(0.42))
                .frame(maxWidth: .infinity)
                .padding(.vertical, 8)
                .background {
                    if selected {
                        RoundedRectangle(cornerRadius: 8, style: .continuous)
                            .fill(
                                LinearGradient(
                                    colors: [
                                        Color(red: 0.25, green: 0.25, blue: 0.28).opacity(0.90),
                                        Color(red: 0.09, green: 0.09, blue: 0.11).opacity(0.95),
                                        Color.black,
                                    ],
                                    startPoint: .top,
                                    endPoint: .bottom
                                )
                            )
                            .overlay(
                                RoundedRectangle(cornerRadius: 8, style: .continuous)
                                    .strokeBorder(AppTheme.cyan.opacity(0.35), lineWidth: 1)
                            )
                    }
                }
        }
        .buttonStyle(.plain)
        .disabled(busy)
    }

    private func labeledField<Content: View>(
        _ title: String,
        @ViewBuilder content: () -> Content
    ) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(title)
                .font(.system(size: 14, weight: .medium))
                .foregroundStyle(Color.white.opacity(0.55))
            content()
                .font(.system(size: 14))
                .foregroundStyle(Color.white.opacity(0.92))
                .tint(AppTheme.cyan.opacity(0.80))
                .padding(.horizontal, 12)
                .frame(maxWidth: .infinity, minHeight: 42, maxHeight: 42, alignment: .leading)
                .background(Color.black.opacity(0.25))
                .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
                .overlay(
                    RoundedRectangle(cornerRadius: 8, style: .continuous)
                        .strokeBorder(
                            focusedBorder(for: title),
                            lineWidth: 1
                        )
                )
        }
    }

    private func focusedBorder(for title: String) -> Color {
        let focused: Bool = {
            switch focusedField {
            case .email: return title == model.language.t("auth.email")
            case .password: return title == model.language.t("auth.password")
            case .confirmPassword: return title == model.language.t("auth.confirmPassword")
            case nil: return false
            }
        }()
        return focused ? AppTheme.cyan.opacity(0.50) : Color.white.opacity(0.10)
    }

    private func passwordInput(
        text: Binding<String>,
        field: Field,
        isNewPassword: Bool
    ) -> some View {
        ZStack(alignment: .trailing) {
            Group {
                if showPassword {
                    TextField("", text: text)
                        .textContentType(isNewPassword ? .newPassword : .password)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                        .focused($focusedField, equals: field)
                } else {
                    SecureField("", text: text)
                        .textContentType(isNewPassword ? .newPassword : .password)
                        .focused($focusedField, equals: field)
                }
            }
            .padding(.trailing, field == .password ? 28 : 0)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)

            if field == .password {
                Button {
                    showPassword.toggle()
                } label: {
                    Image(systemName: showPassword ? "eye.slash" : "eye")
                        .font(.system(size: 14, weight: .medium))
                        .foregroundStyle(Color.white.opacity(0.42))
                        .frame(width: 28, height: 28)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel(
                    model.language.t(showPassword ? "auth.hidePassword" : "auth.showPassword")
                )
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }

    private var authCardBackground: some View {
        ZStack {
            LinearGradient(
                colors: [
                    Color(red: 0.36, green: 0.18, blue: 0.62).opacity(0.45),
                    Color(red: 0.09, green: 0.09, blue: 0.11).opacity(0.95),
                    Color(red: 0.08, green: 0.28, blue: 0.34).opacity(0.45),
                ],
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            )
            LinearGradient(
                colors: [
                    Color.white.opacity(0.10),
                    Color.clear,
                    AppTheme.cyan.opacity(0.10),
                ],
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            )
            Circle()
                .fill(AppTheme.cyan.opacity(0.28))
                .frame(width: 144, height: 144)
                .blur(radius: 36)
                .offset(x: 120, y: -90)
            Circle()
                .fill(AppTheme.violet.opacity(0.32))
                .frame(width: 160, height: 160)
                .blur(radius: 40)
                .offset(x: -120, y: 110)
        }
    }

    private var submitTitle: String {
        if busy {
            return model.language.t(isRegister ? "auth.register.busy" : "auth.login.busy")
        }
        return model.language.t(isRegister ? "auth.register.submit" : "auth.login")
    }

    @MainActor
    private func submit() async {
        let trimmed = email.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.isEmpty {
            model.auth.errorMessage = model.language.t("auth.emailRequired")
            return
        }
        if password.count < 6 {
            model.auth.errorMessage = model.language.t("auth.passwordTooShort")
            return
        }
        if isRegister, password != confirmPassword {
            model.auth.errorMessage = model.language.t("auth.passwordMismatch")
            return
        }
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
