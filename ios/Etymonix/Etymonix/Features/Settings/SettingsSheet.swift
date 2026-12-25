import SwiftUI

struct SettingsSheet: View {
    @Environment(AppModel.self) private var model
    @State private var baseUrl: String = ""
    @State private var modelName: String = ""
    @State private var testResult: TestResult?
    @State private var testing = false
    @State private var resultPulse = false

    private struct TestResult: Equatable {
        let ok: Bool
        let message: String
    }

    var body: some View {
        AppModal(
            title: model.language.t("settings.title"),
            maxHeight: 520,
            maxWidth: 420,
            fitsContent: true,
            onClose: { model.showSettings = false }
        ) {
            VStack(alignment: .leading, spacing: 14) {
                VStack(alignment: .leading, spacing: 6) {
                    HStack(alignment: .firstTextBaseline, spacing: 8) {
                        fieldLabel("LLM")
                        Text(model.language.t("settings.baseUrl"))
                            .font(.caption)
                            .foregroundStyle(AppTheme.textSecondary)
                    }
                    modalField(
                        title: model.language.t("settings.baseUrl"),
                        text: $baseUrl,
                        showsTitle: false
                    )
                }

                HStack {
                    Text(model.language.t("settings.apiKey"))
                        .font(.caption)
                        .foregroundStyle(AppTheme.textSecondary)
                    Spacer()
                    Text("••••••••")
                        .foregroundStyle(AppTheme.textSecondary)
                }
                .padding(12)
                .background(Color.white.opacity(0.04))
                .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
                .overlay(
                    RoundedRectangle(cornerRadius: 10, style: .continuous)
                        .strokeBorder(Color.white.opacity(0.08), lineWidth: 1)
                )

                modalField(
                    title: model.language.t("settings.model"),
                    text: $modelName
                )

                if let testResult {
                    testResultBanner(testResult)
                        .scaleEffect(resultPulse ? 1.02 : 1)
                        .opacity(resultPulse ? 1 : 0.92)
                        .transition(.move(edge: .top).combined(with: .opacity))
                }

                HStack(spacing: 12) {
                    Button {
                        Task { await runTest() }
                    } label: {
                        HStack(spacing: 6) {
                            if testing { AppLoadingIndicator(size: 16) }
                            Text(model.language.t("settings.test"))
                        }
                        .font(.subheadline.weight(.medium))
                        .foregroundStyle(AppTheme.textPrimary)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 12)
                        .background(Color.white.opacity(0.08))
                        .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
                        .overlay(
                            RoundedRectangle(cornerRadius: 10, style: .continuous)
                                .strokeBorder(Color.white.opacity(0.10), lineWidth: 1)
                        )
                    }
                    .buttonStyle(.plain)
                    .disabled(testing)

                    Button {
                        save()
                        model.showSettings = false
                    } label: {
                        Text(model.language.t("settings.save"))
                            .font(.subheadline.weight(.semibold))
                            .foregroundStyle(.black)
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 12)
                            .background(AppTheme.cyan)
                            .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
                    }
                    .buttonStyle(.plain)
                }
                .padding(.top, 2)
            }
            .padding(16)
            .animation(.spring(response: 0.32, dampingFraction: 0.82), value: testResult)
        }
        .onAppear {
            baseUrl = model.llm.settings.baseUrl
            modelName = model.llm.settings.model
        }
    }

    private func testResultBanner(_ result: TestResult) -> some View {
        let tint = result.ok ? AppTheme.success : AppTheme.danger
        return HStack(alignment: .top, spacing: 10) {
            Image(systemName: result.ok ? "checkmark.circle.fill" : "xmark.octagon.fill")
                .font(.system(size: 16, weight: .semibold))
                .foregroundStyle(tint)
                .padding(.top, 1)

            Text(result.message)
                .font(.footnote.weight(.medium))
                .foregroundStyle(tint)
                .frame(maxWidth: .infinity, alignment: .leading)
                .fixedSize(horizontal: false, vertical: true)
        }
        .padding(12)
        .background(tint.opacity(0.10))
        .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 10, style: .continuous)
                .strokeBorder(tint.opacity(0.40), lineWidth: 1)
        )
        .shadow(color: tint.opacity(0.22), radius: result.ok ? 10 : 8, y: 0)
    }

    private func fieldLabel(_ text: String) -> some View {
        Text(text)
            .font(.caption.weight(.semibold))
            .foregroundStyle(AppTheme.textSecondary)
            .textCase(.uppercase)
            .tracking(0.6)
    }

    private func modalField(
        title: String,
        text: Binding<String>,
        showsTitle: Bool = true
    ) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            if showsTitle {
                Text(title)
                    .font(.caption)
                    .foregroundStyle(AppTheme.textSecondary)
            }
            TextField(title, text: text)
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .foregroundStyle(AppTheme.textPrimary)
                .padding(12)
                .background(Color.white.opacity(0.04))
                .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
                .overlay(
                    RoundedRectangle(cornerRadius: 10, style: .continuous)
                        .strokeBorder(Color.white.opacity(0.08), lineWidth: 1)
                )
                .onChange(of: text.wrappedValue) { _, _ in
                    testResult = nil
                }
        }
    }

    private func save() {
        model.llm.update(baseUrl: baseUrl, model: modelName)
    }

    private func presentResult(_ result: TestResult) {
        withAnimation(.spring(response: 0.32, dampingFraction: 0.82)) {
            testResult = result
            resultPulse = true
        }
        UIImpactFeedbackGenerator(style: result.ok ? .medium : .heavy).impactOccurred()
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.28) {
            withAnimation(.easeOut(duration: 0.2)) {
                resultPulse = false
            }
        }
    }

    @MainActor
    private func runTest() async {
        testing = true
        testResult = nil
        defer { testing = false }
        save()
        do {
            let token = try await model.auth.getAccessToken()
            let reply = try await LlmAPI.testConnection(
                settings: model.llm.settings,
                accessToken: token
            )
            let preview = String(reply.trimmingCharacters(in: .whitespacesAndNewlines).prefix(80))
            let message: String = {
                if preview.isEmpty {
                    return model.language.t("settings.test.ok")
                }
                return String(
                    format: model.language.t("settings.test.ok.preview"),
                    preview
                )
            }()
            presentResult(TestResult(ok: true, message: message))
        } catch {
            let detail = error.localizedDescription.trimmingCharacters(in: .whitespacesAndNewlines)
            let message = detail.isEmpty
                ? model.language.t("settings.test.fail")
                : "\(model.language.t("settings.test.fail"))：\(detail)"
            presentResult(TestResult(ok: false, message: message))
        }
    }
}
