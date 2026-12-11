import SwiftUI

struct ChatOverlay: View {
    @Environment(AppModel.self) private var model
    @State private var draft = ""
    @State private var error: String?
    @FocusState private var dockFocused: Bool

    private var game: GameSessionStore { model.game }
    private var isDocked: Bool { game.active }

    var body: some View {
        Group {
            if isDocked {
                // Compact input-only dock — no history (phone viewport).
                dockedInputBar
            } else if model.chatExpanded {
                ZStack(alignment: .bottom) {
                    Color.black.opacity(0.40)
                        .ignoresSafeArea()
                        .onTapGesture { model.chatExpanded = false }
                    freePanel
                }
            }
        }
        .animation(.spring(response: 0.35, dampingFraction: 0.86), value: model.chatExpanded && !isDocked)
        .onChange(of: game.active) { _, active in
            if active {
                // Docked judge during bombard.
                model.chatExpanded = true
                draft = ""
                error = nil
                focusDockSoon()
            } else {
                // Stop / finale: collapse free Judge sheet — don't leave it open over unit grid.
                dockFocused = false
                model.chatExpanded = false
                draft = ""
                error = nil
            }
        }
        .onChange(of: game.round) { _, _ in
            if isDocked {
                draft = ""
                error = nil
                focusDockSoon()
            }
        }
        .onChange(of: game.canJudge) { _, can in
            if isDocked, can {
                focusDockSoon()
            }
        }
    }

    /// Bombard dock: bare input + send. Word is on the card — no chip / chrome box.
    private var dockedInputBar: some View {
        let placeholder: String = {
            if model.chatBusy {
                return model.language.t("chat.judging")
            }
            if !game.canJudge {
                return model.language.t("chat.placeholder.nextCard")
            }
            return model.language.t("chat.dock.placeholder")
        }()
        let canSend = !draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            && !model.chatBusy
            && game.canJudge
        let canEdit = game.canJudge && !model.chatBusy

        return VStack(spacing: 0) {
            if let error {
                Text(error)
                    .font(.caption2)
                    .foregroundStyle(AppTheme.danger)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.horizontal, 16)
                    .padding(.top, 6)
            }

            HStack(spacing: 10) {
                TextField(placeholder, text: $draft)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                    .submitLabel(.send)
                    .focused($dockFocused)
                    .onSubmit {
                        guard canSend else { return }
                        Task { await send() }
                    }
                    // Prefer opacity over .disabled — disabled fields often need a second tap.
                    .opacity(canEdit ? 1 : 0.55)
                    .allowsHitTesting(canEdit)
                    .padding(.horizontal, 14)
                    .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
                    .background(Color.white.opacity(0.08))
                    .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                    .overlay(
                        RoundedRectangle(cornerRadius: 12, style: .continuous)
                            .strokeBorder(
                                dockFocused ? AppTheme.cyan.opacity(0.55) : Color.white.opacity(0.12),
                                lineWidth: 1
                            )
                    )

                Button {
                    Task { await send() }
                } label: {
                    Group {
                        if model.chatBusy {
                            ProgressView().tint(.white)
                        } else {
                            Image(systemName: "arrow.up")
                                .font(.system(size: 14, weight: .bold))
                                .foregroundStyle(canSend ? .black : Color.white.opacity(0.45))
                        }
                    }
                    .frame(width: 44, height: 44)
                    .background(
                        RoundedRectangle(cornerRadius: 12, style: .continuous)
                            .fill(
                                canSend || model.chatBusy
                                    ? AppTheme.cyan
                                    : Color.white.opacity(0.10)
                            )
                    )
                }
                .buttonStyle(.plain)
                .disabled(!canSend)
            }
            .padding(.horizontal, 16)
            .padding(.top, 10)
            .padding(.bottom, 10)
        }
        .frame(maxWidth: .infinity)
        .background {
            Rectangle()
                .fill(Color.black.opacity(0.82))
                .overlay(alignment: .top) {
                    Rectangle()
                        .fill(Color.white.opacity(0.10))
                        .frame(height: 1)
                }
                .ignoresSafeArea(edges: .bottom)
        }
    }

    private func focusDockSoon() {
        guard isDocked, game.canJudge, !model.chatBusy else { return }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.15) {
            dockFocused = true
        }
    }

    private var freePanel: some View {
        panelChrome(showClose: true, maxHeight: 360) {
            inputBar()
        }
        .padding(.horizontal, 12)
        .padding(.bottom, 12)
    }

    private func panelChrome<Footer: View>(
        showClose: Bool,
        maxHeight: CGFloat,
        @ViewBuilder footer: () -> Footer
    ) -> some View {
        VStack(spacing: 0) {
            HStack(spacing: 8) {
                JudgeScaleIcon(color: AppTheme.cyan, lineWidth: 1.6)
                    .frame(width: 16, height: 16)
                Text(model.language.t("chat.title"))
                    .font(.headline)
                    .foregroundStyle(AppTheme.textPrimary)

                Spacer(minLength: 4)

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
            .padding(.vertical, 12)

            Rectangle()
                .fill(Color.white.opacity(0.08))
                .frame(height: 1)

            ScrollViewReader { proxy in
                ScrollView {
                    LazyVStack(alignment: .leading, spacing: 10) {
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
                    .padding(14)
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
            RoundedRectangle(cornerRadius: 20, style: .continuous)
                .strokeBorder(AppTheme.cyan.opacity(0.35), lineWidth: 1)
        )
        .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
        .shadow(color: .black.opacity(0.4), radius: 20, y: 8)
    }

    private func inputBar() -> some View {
        let canSend = !draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            && !model.chatBusy

        return HStack(alignment: .bottom, spacing: 8) {
            TextField(model.language.t("chat.placeholder"), text: $draft, axis: .vertical)
                .lineLimit(1...4)
                .padding(10)
                .background(AppTheme.panel)
                .clipShape(RoundedRectangle(cornerRadius: 10))
                .disabled(model.chatBusy)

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
                .frame(width: 44, height: 44)
                .background(AppTheme.cyan.opacity(canSend ? 1 : 0.4))
                .clipShape(Circle())
            }
            .disabled(!canSend)
        }
        .padding(14)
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
            await sendJudge(text: text, card: card, docked: isDocked)
        } else {
            await sendChat(text: text)
        }
    }

    @MainActor
    private func sendJudge(text: String, card: ActiveCard, docked: Bool) async {
        game.setJudging(true)
        defer { game.setJudging(false) }

        var streamed = ""
        var assistantIndex: Int?

        if !docked {
            model.chatMessages.append(ChatMessagePayload(role: "user", content: text))
            model.chatMessages.append(ChatMessagePayload(role: "assistant", content: ""))
            assistantIndex = model.chatMessages.count - 1
        }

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
                    streamed += delta
                    if let assistantIndex,
                       model.chatMessages.indices.contains(assistantIndex) {
                        model.chatMessages[assistantIndex].content += delta
                    }
                }
            }

            let feedback = result.feedback.isEmpty ? streamed : result.feedback

            if let assistantIndex, model.chatMessages.indices.contains(assistantIndex) {
                let mark = result.verdict == "正确" ? "✅" : "❌"
                model.chatMessages[assistantIndex].content =
                    "\(mark) \(card.word)\n\n\(feedback)"
            }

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

            // Toast is shown by BombardView on lastVerdict; then auto-advances.
            game.recordVerdict(result.verdict)
        } catch {
            self.error = error.localizedDescription
            if let assistantIndex, model.chatMessages.indices.contains(assistantIndex) {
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
