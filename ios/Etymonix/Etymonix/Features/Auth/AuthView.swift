import SwiftUI

struct AuthView: View {
    @Environment(AppModel.self) private var model
    @State private var isRegister = false
    @State private var email = ""
    @State private var password = ""
    @State private var busy = false
    @State private var glow = false
    @FocusState private var focusedField: Field?

    private enum Field {
        case email, password
    }

    var body: some View {
        ZStack {
            AmbientBackground()

            ScrollView {
                VStack(spacing: 28) {
                    brand
                    formCard
                }
                .padding(24)
                .frame(maxWidth: 420)
                .frame(maxWidth: .infinity)
            }
            .scrollDismissesKeyboard(.interactively)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
        .onAppear {
            withAnimation(.easeInOut(duration: 2.2).repeatForever(autoreverses: true)) {
                glow = true
            }
        }
    }

    private var brand: some View {
        ZStack {
            RoundedRectangle(cornerRadius: 22, style: .continuous)
                .fill(AppTheme.surfaceDeep)
                .frame(width: 148, height: 148)
                .overlay(
                    RoundedRectangle(cornerRadius: 22, style: .continuous)
                        .stroke(
                            LinearGradient(
                                colors: [
                                    AppTheme.cyan.opacity(glow ? 0.95 : 0.45),
                                    AppTheme.violet.opacity(0.7),
                                    AppTheme.magenta.opacity(0.5),
                                ],
                                startPoint: .topLeading,
                                endPoint: .bottomTrailing
                            ),
                            lineWidth: 1.4
                        )
                )
                .shadow(color: AppTheme.cyan.opacity(glow ? 0.45 : 0.18), radius: glow ? 22 : 12, y: 0)
                .shadow(color: AppTheme.violet.opacity(0.25), radius: 18, y: 6)

            Image("BrandLogo")
                .resizable()
                .scaledToFit()
                .frame(width: 124, height: 124)
        }
        .padding(.top, 56)
        .allowsHitTesting(false)
    }

    private var formCard: some View {
        VStack(spacing: 14) {
            authField(
                TextField(model.language.t("auth.email"), text: $email)
                    .textContentType(.username)
                    .keyboardType(.emailAddress)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                    .focused($focusedField, equals: .email),
                focused: focusedField == .email
            )

            authField(
                SecureField(model.language.t("auth.password"), text: $password)
                    .textContentType(isRegister ? .newPassword : .password)
                    .focused($focusedField, equals: .password),
                focused: focusedField == .password
            )

            if let err = model.auth.errorMessage {
                Text(err)
                    .font(.footnote)
                    .foregroundStyle(AppTheme.danger)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }

            Button {
                focusedField = nil
                Task { await submit() }
            } label: {
                HStack {
                    if busy { ProgressView().tint(AppTheme.ink) }
                    Text(model.language.t(isRegister ? "auth.register" : "auth.login"))
                        .fontWeight(.bold)
                }
                .frame(maxWidth: .infinity)
                .padding(.vertical, 15)
                .background(
                    LinearGradient(
                        colors: [AppTheme.cyanGlow, AppTheme.cyan, AppTheme.violet.opacity(0.85)],
                        startPoint: .topLeading,
                        endPoint: .bottomTrailing
                    )
                    .opacity(busy ? 0.55 : 1)
                )
                .foregroundStyle(AppTheme.ink)
                .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                .shadow(color: AppTheme.cyan.opacity(0.55), radius: 16, y: 4)
                .shadow(color: AppTheme.violet.opacity(0.35), radius: 22, y: 8)
            }
            .disabled(busy || email.isEmpty || password.count < 6)

            Button {
                isRegister.toggle()
                model.auth.errorMessage = nil
            } label: {
                Text(model.language.t(isRegister ? "auth.switch.login" : "auth.switch.register"))
                    .font(.subheadline)
                    .foregroundStyle(AppTheme.cyan.opacity(0.9))
            }
            .padding(.top, 2)
        }
        .padding(22)
        .background(
            RoundedRectangle(cornerRadius: 24, style: .continuous)
                .fill(AppTheme.surface.opacity(0.88))
                .background(
                    .ultraThinMaterial.opacity(0.35),
                    in: RoundedRectangle(cornerRadius: 24, style: .continuous)
                )
        )
        .overlay(
            RoundedRectangle(cornerRadius: 24, style: .continuous)
                .stroke(
                    LinearGradient(
                        colors: [
                            AppTheme.cyan.opacity(0.75),
                            AppTheme.violet.opacity(0.45),
                            AppTheme.magenta.opacity(0.35),
                            AppTheme.cyan.opacity(0.2),
                        ],
                        startPoint: .topLeading,
                        endPoint: .bottomTrailing
                    ),
                    lineWidth: 1.3
                )
        )
        .shadow(color: AppTheme.cyan.opacity(0.15), radius: 28, y: 12)
    }

    private func authField<Content: View>(_ content: Content, focused: Bool) -> some View {
        content
            .foregroundStyle(AppTheme.textPrimary)
            .padding(14)
            .frame(maxWidth: .infinity, minHeight: 50, alignment: .leading)
            .background(AppTheme.surfaceDeep)
            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: 16, style: .continuous)
                    .stroke(
                        focused
                            ? AppTheme.cyan.opacity(0.95)
                            : AppTheme.cyan.opacity(0.22),
                        lineWidth: focused ? 1.4 : 1
                    )
            )
            .shadow(color: focused ? AppTheme.cyan.opacity(0.35) : .clear, radius: 8)
            .contentShape(Rectangle())
            .animation(.easeOut(duration: 0.18), value: focused)
    }

    @MainActor
    private func submit() async {
        busy = true
        defer { busy = false }
        if isRegister {
            await model.auth.register(email: email.trimmingCharacters(in: .whitespaces), password: password)
        } else {
            await model.auth.login(email: email.trimmingCharacters(in: .whitespaces), password: password)
        }
    }
}
