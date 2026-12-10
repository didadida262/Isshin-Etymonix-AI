import SwiftUI

struct ChatOverlay: View {
    @Environment(AppModel.self) private var model
    @State private var draft = ""
    @State private var error: String?

    private var game: GameSessionStore { model.game }
    private var isDocked: Bool { game.active }

    var body: some View {
        Group {
            if isDocked {
                // Rendered from MainShell `.overlay(alignment: .bottom)` so size is intrinsic.
                dockedPanel
            } else if model.chatExpanded {
                ZStack(alignment: .bottom) {
                    Color.black.opacity(0.40)
                        .ignoresSafeArea()
                        .onTapGesture { model.chatExpanded = false }
                    freePanel
                }
            }
        }
        .animation(.spring(response: 0.35, dampingFraction: 0.86), value: isDocked)
        .animation(.spring(response: 0.35, dampingFraction: 0.86), value: model.chatExpanded)
        .onChange(of: game.active) { _, active in
            if active {
                model.chatExpanded = true
            }
        }
    }

    /// Docked judge sheet — compact so the active word card stays fully visible.
    private var dockedPanel: some View {
        panelChrome(showClose: false, compact: true, maxHeight: 88) {
            inputBar(judgeMode: true, compact: true)
        }
        .padding(.horizontal, 10)
        .padding(.bottom, 6)
    }

    private var freePanel: some View {
        panelChrome(showClose: true, compact: false, maxHeight: 360) {
            inputBar(judgeMode: false, compact: false)
        }
        .padding(.horizontal, 12)
        .padding(.bottom, 12)
    }

    private func panelChrome<Footer: View>(
        showClose: Bool,
        compact: Bool,
        maxHeight: CGFloat,
        @ViewBuilder footer: () -> Footer
    ) -> some View {
        VStack(spacing: 0) {
            HStack(spacing: 8) {
                JudgeScaleIcon(color: AppTheme.cyan, lineWidth: 1.6)
                    .frame(width: 16, height: 16)
                Text(model.language.t("chat.title"))
                    .font(compact ? .subheadline.weight(.semibold) : .headline)
                    .foregroundStyle(AppTheme.textPrimary)

                if isDocked, let card = game.currentCard {
                    Text(card.word)
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(AppTheme.cyan)
                        .padding(.horizontal, 8)
                        .padding(.vertical, 2)
                        .background(AppTheme.cyan.opacity(0.12))
                        .clipShape(Capsule())
                        .lineLimit(1)
                }

                Spacer(minLength: 4)

                if game.active {
                    Text("\(game.correct) ✓  \(game.wrong) ✗")
                        .font(.caption.monospacedDigit())
                        .foregroundStyle(AppTheme.textSecondary)
                }

                if showClose {
                    Button {
                        model.chatExpanded = false
                    } label: {
                        Image(systemName: "chevron.down")
                            .foregroundStyle(AppTheme.textSecondary)
                    }
                }
            }
            .padding(.horizontal, 12)
            .padding(.vertical, compact ? 8 : 12)

            Rectangle()
                .fill(Color.white.opacity(0.08))
                .frame(height: 1)

            ScrollViewReader { proxy in
                ScrollView {
                    LazyVStack(alignment: .leading, spacing: compact ? 6 : 10) {
                        ForEach(Array(model.chatMessages.enumerated()), id: \.offset) { idx, msg in
                            bubble(msg)
                                .id(idx)
                        }
                        if model.chatBusy {
                            ProgressView()
                                .tint(AppTheme.cyan)
                                .frame(maxWidth: .infinity, alignment: .leading)
                        }
                    }
                    .padding(compact ? 10 : 14)
                }
                .onChange(of: model.chatMessages.count) { _, _ in
                    if let last = model.chatMessages.indices.last {
                        withAnimation { proxy.scrollTo(last, anchor: .bottom) }
                    }
                }
                .onChange(of: model.chatMessages.last?.content) { _, _ in
                    if let last = model.chatMessages.indices.last {
                        proxy.scrollTo(last, anchor: .bottom)
                    }
                }
            }
            .frame(maxHeight: maxHeight)

            if let error {
                Text(error)
                    .font(.caption)
                    .foregroundStyle(AppTheme.danger)
                    .padding(.horizontal, 12)
                    .padding(.bottom, 4)
            }

            footer()
        }
        .background(.ultraThinMaterial)
        .background(AppTheme.bg.opacity(0.94))
        .overlay(
            RoundedRectangle(cornerRadius: compact ? 16 : 20, style: .continuous)
                .strokeBorder(AppTheme.cyan.opacity(0.35), lineWidth: 1)
        )
        .clipShape(RoundedRectangle(cornerRadius: compact ? 16 : 20, style: .continuous))
        .shadow(color: .black.opacity(0.4), radius: compact ? 12 : 20, y: 8)
    }

    private func inputBar(judgeMode: Bool, compact: Bool) -> some View {
        let placeholder: String = {
            if judgeMode {
                if !game.canJudge {
                    return model.language.t("chat.placeholder.afterJudge")
                }
                let isWords = game.currentCard?.mode == "words"
                return model.language.t(isWords ? "bombard.placeholder.word" : "bombard.placeholder")
            }
            return model.language.t("chat.placeholder")
        }()
        let canSend = !draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            && !model.chatBusy
            && (!judgeMode || game.canJudge)
        let sendSize: CGFloat = compact ? 36 : 44

        return HStack(alignment: .bottom, spacing: 8) {
            TextField(placeholder, text: $draft, axis: .vertical)
                .lineLimit(1...(compact ? 2 : 4))
                .padding(compact ? 8 : 10)
                .background(AppTheme.panel)
                .clipShape(RoundedRectangle(cornerRadius: 10))
                .disabled(model.chatBusy || (judgeMode && !game.canJudge))

            Button {
                Task { await send() }
            } label: {
                Group {
                    if model.chatBusy {
                        ProgressView().tint(.black)
                    } else {
                        Image(systemName: "paperplane.fill")
                    }
                }
                .foregroundStyle(.black)
                .frame(width: sendSize, height: sendSize)
                .background(AppTheme.cyan.opacity(canSend ? 1 : 0.4))
                .clipShape(Circle())
            }
            .disabled(!canSend)
        }
        .padding(compact ? 10 : 14)
    }

    private func bubble(_ msg: ChatMessagePayload) -> some View {
        let isUser = msg.role == "user"
        return Text(msg.content)
            .font(.subheadline)
            .foregroundStyle(AppTheme.textPrimary)
            .padding(10)
            .background(isUser ? AppTheme.cyan.opacity(0.18) : Color.white.opacity(0.06))
            .clipShape(RoundedRectangle(cornerRadius: 12))
            .frame(maxWidth: .infinity, alignment: isUser ? .trailing : .leading)
    }

    @MainActor
    private func send() async {
        let text = draft.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty else { return }
        draft = ""
        error = nil
        model.chatBusy = true
        defer { model.chatBusy = false }

        if game.canJudge, let card = game.currentCard {
            await sendJudge(text: text, card: card)
        } else {
            await sendChat(text: text)
        }
    }

    @MainActor
    private func sendJudge(text: String, card: ActiveCard) async {
        game.setJudging(true)
        defer { game.setJudging(false) }

        model.chatMessages.append(ChatMessagePayload(role: "user", content: text))
        model.chatMessages.append(ChatMessagePayload(role: "assistant", content: ""))
        let assistantIndex = model.chatMessages.count - 1

        do {
            let token = try await model.auth.getAccessToken()
            let result = try await LlmAPI.sendJudgeStream(
                word: card.word,
                definition: card.definition,
                root: card.root,
                rootMeaning: card.rootMeaning,
                userExplanation: text,
                mode: card.mode,
                settings: model.llm.settings,
                accessToken: token
            ) { delta in
                Task { @MainActor in
                    guard model.chatMessages.indices.contains(assistantIndex) else { return }
                    model.chatMessages[assistantIndex].content += delta
                }
            }

            let mark = result.verdict == "正确" ? "✅" : "❌"
            let label = result.verdict == "正确"
                ? model.language.t("bombard.correct")
                : model.language.t("bombard.wrong")
            let feedback = result.feedback.isEmpty
                ? model.chatMessages[assistantIndex].content
                : result.feedback
            model.chatMessages[assistantIndex].content =
                "\(mark) \(model.language.t("bombard.verdict"))\(label)\n\n\(feedback)"

            if let rid = game.serverRoundId, let unitId = game.unitId {
                _ = await StudyAPI.recordAnswer(
                    accessToken: token,
                    roundId: rid,
                    unitId: unitId,
                    roundNo: game.round,
                    word: card.word,
                    definition: card.definition,
                    root: card.root,
                    rootMeaning: card.rootMeaning,
                    userExplanation: text,
                    verdict: result.verdict,
                    feedback: feedback
                )
            }

            game.recordVerdict(result.verdict)
        } catch {
            self.error = error.localizedDescription
            if model.chatMessages.indices.contains(assistantIndex) {
                model.chatMessages[assistantIndex].content = "⚠️ \(error.localizedDescription)"
            }
        }
    }

    @MainActor
    private func sendChat(text: String) async {
        let history = model.chatMessages
        model.chatMessages.append(ChatMessagePayload(role: "user", content: text))
        model.chatMessages.append(ChatMessagePayload(role: "assistant", content: ""))
        let assistantIndex = model.chatMessages.count - 1

        do {
            let token = try await model.auth.getAccessToken()
            try await LlmAPI.sendChatStream(
                message: text,
                history: history,
                settings: model.llm.settings,
                accessToken: token
            ) { delta in
                Task { @MainActor in
                    guard model.chatMessages.indices.contains(assistantIndex) else { return }
                    model.chatMessages[assistantIndex].content += delta
                }
            }
        } catch {
            self.error = error.localizedDescription
            if model.chatMessages.indices.contains(assistantIndex),
               model.chatMessages[assistantIndex].content.isEmpty {
                model.chatMessages.remove(at: assistantIndex)
            }
        }
    }
}
