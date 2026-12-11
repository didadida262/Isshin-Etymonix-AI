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

            GeometryReader { geo in
                ScrollView {
                    VStack(spacing: 28) {
                        brand
                        formCard
                    }
                    .padding(24)
                    .frame(maxWidth: 420)
                    .frame(maxWidth: .infinity)
                    .frame(minHeight: geo.size.height, alignment: .center)
                }
                .scrollDismissesKeyboard(.interactively)
            }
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
        .allowsHitTesting(false)
    }

    private var formCard: some View {
        let canSubmit = !busy && !email.isEmpty && password.count >= 6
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

            authField(
                SecureField(model.language.t("auth.password"), text: $password)
                    .textContentType(isRegister ? .newPassword : .password)
                    .focused($focusedField, equals: .password),
                focused: focusedField == .password,
                shape: fieldShape
            )

            if let err = model.auth.errorMessage {
                Text(err)
                    .font(.footnote)
                    .foregroundStyle(AppTheme.danger.opacity(0.95))
                    .frame(maxWidth: .infinity, alignment: .leading)
            }

            Button {
                focusedField = nil
                Task { await submit() }
            } label: {
                HStack(spacing: 8) {
                    if busy {
                        ProgressView().tint(Color.white.opacity(0.85))
                    }
                    Text(model.language.t(isRegister ? "auth.register" : "auth.login"))
                        .font(.subheadline.weight(.semibold))
                }
                .frame(maxWidth: .infinity)
                .padding(.vertical, 14)
                .foregroundStyle(canSubmit ? Color.white.opacity(0.95) : Color.white.opacity(0.40))
                .background(
                    fieldShape.fill(
                        canSubmit
                            ? Color(red: 0.14, green: 0.15, blue: 0.18)
                            : Color(red: 0.10, green: 0.10, blue: 0.12)
                    )
                )
                .overlay(
                    fieldShape.strokeBorder(
                        canSubmit ? Color.white.opacity(0.16) : Color.white.opacity(0.08),
                        lineWidth: 1
                    )
                )
            }
            .disabled(!canSubmit)
            .padding(.top, 4)

            Button {
                isRegister.toggle()
                model.auth.errorMessage = nil
            } label: {
                Text(model.language.t(isRegister ? "auth.switch.login" : "auth.switch.register"))
                    .font(.subheadline)
                    .foregroundStyle(Color.white.opacity(0.48))
            }
            .padding(.top, 2)
        }
        .padding(20)
        .background(
            cardShape.fill(
                LinearGradient(
                    colors: [
                        Color(red: 0.08, green: 0.08, blue: 0.10),
                        Color(red: 0.04, green: 0.04, blue: 0.05),
                    ],
                    startPoint: .top,
                    endPoint: .bottom
                )
            )
        )
        .overlay(cardShape.strokeBorder(Color.white.opacity(0.10), lineWidth: 1))
        .shadow(color: .black.opacity(0.55), radius: 20, y: 10)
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
            .animation(.easeOut(duration: 0.15), value: focused)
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
