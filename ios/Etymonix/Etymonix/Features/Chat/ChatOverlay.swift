import SwiftUI

struct ChatOverlay: View {
    @Environment(AppModel.self) private var model
    @Environment(\.horizontalSizeClass) private var horizontalSizeClass
    @State private var draft = ""
    /// Dock input lives in UIKit — only track emptiness for the send button.
    @State private var dockHasText = false
    @State private var dockClearToken = 0
    @State private var dockSubmitToken = 0
    /// Bumped when dock appears / session starts so UIKit can claim first responder.
    @State private var dockFocusToken = 0
    @State private var error: String?
    @State private var dockTip: DockVerdictTip?

    private var game: GameSessionStore { model.game }
    private var isDocked: Bool { game.active }
    /// Explicit sticky flag from the game store (cleared before dock teardown).
    private var keepKeyboard: Bool { game.dockKeyboardSticky && game.active }

    private struct DockVerdictTip: Equatable {
        var ok: Bool
        var text: String
    }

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
                model.chatExpanded = true
                draft = ""
                dockHasText = false
                dockClearToken += 1
                dockFocusToken += 1
                error = nil
                dockTip = nil
            } else {
                model.chatExpanded = false
                draft = ""
                dockHasText = false
                dockClearToken += 1
                error = nil
                dockTip = nil
                KeyboardDismiss.resign()
            }
        }
        .onChange(of: game.round) { _, _ in
            if isDocked {
                dockHasText = false
                dockClearToken += 1
                error = nil
                // Keep keyboard — do not resign between cards.
                // Keep chat history for the whole session across words.
            }
        }
        .onChange(of: game.serverRoundId) { _, _ in
            // New bombard session only — keep messages across words in the same run
            model.chatMessages = []
            error = nil
        }
        .onChange(of: game.lastVerdict) { _, verdict in
            guard isDocked, let verdict else { return }
            let ok = verdict == "正确"
            let text: String = {
                if ok { return model.language.t("bombard.tip.correct") }
                if game.lastVerdictTimedOut {
                    return model.language.t("bombard.tip.timeout")
                }
                return model.language.t("bombard.tip.wrong")
            }()
            let word = game.currentCard?.word ?? ""
            withAnimation(.spring(response: 0.28, dampingFraction: 0.86)) {
                dockTip = DockVerdictTip(
                    ok: ok,
                    text: word.isEmpty ? text : "\(text) · \(word)"
                )
            }
            Task { @MainActor in
                try? await Task.sleep(nanoseconds: 900_000_000)
                withAnimation(.easeOut(duration: 0.2)) {
                    if dockTip?.text == (word.isEmpty ? text : "\(text) · \(word)") {
                        dockTip = nil
                    }
                }
            }
        }
    }

    /// Bombard dock: input + send + inline verdict tip. Keyboard stays open.
    private var dockedInputBar: some View {
        let accepting = game.canJudge && !model.chatBusy
        let placeholder: String = {
            if model.chatBusy {
                return model.language.t("chat.judging")
            }
            if dockTip != nil {
                return model.language.t("chat.placeholder.nextCard")
            }
            if game.paused {
                return model.language.t("chat.placeholder.paused")
            }
            if !game.canJudge {
                return model.language.t("chat.placeholder.nextCard")
            }
            return model.language.t("chat.dock.placeholder")
        }()
        let canSend = dockHasText && accepting

        return VStack(spacing: 0) {
            if let tip = dockTip {
                HStack(spacing: 8) {
                    Image(systemName: tip.ok ? "checkmark.circle.fill" : "xmark.circle.fill")
                        .font(.system(size: 16, weight: .bold))
                    Text(tip.text)
                        .font(.subheadline.weight(.semibold))
                        .lineLimit(1)
                    Spacer(minLength: 0)
                }
                .foregroundStyle(tip.ok ? AppTheme.success : AppTheme.danger)
                .padding(.horizontal, 14)
                .padding(.vertical, 8)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background((tip.ok ? AppTheme.success : AppTheme.danger).opacity(0.12))
                .transition(.move(edge: .bottom).combined(with: .opacity))
            }

            if let error {
                Text(error)
                    .font(.caption2)
                    .foregroundStyle(AppTheme.danger)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.horizontal, 16)
                    .padding(.top, 6)
            }

            HStack(spacing: 10) {
                DockJudgeTextField(
                    placeholder: placeholder,
                    acceptsInput: accepting,
                    keepKeyboard: keepKeyboard,
                    clearToken: dockClearToken,
                    submitToken: dockSubmitToken,
                    focusToken: dockFocusToken,
                    stickyGeneration: game.dockStickyGeneration,
                    onEmptyChanged: { empty in
                        dockHasText = !empty
                    },
                    onSubmit: { text in
                        Task { await sendDock(text) }
                    },
                    onFocused: {
                        model.game.noteDockKeyboardReady()
                    }
                )
                .padding(.horizontal, 14)
                .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
                .background(Color.white.opacity(0.08))
                .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                .overlay(
                    RoundedRectangle(cornerRadius: 12, style: .continuous)
                        .strokeBorder(
                            keepKeyboard ? AppTheme.cyan.opacity(0.45) : Color.white.opacity(0.12),
                            lineWidth: 1
                        )
                )

                Button {
                    dockSubmitToken += 1
                } label: {
                    Group {
                        if model.chatBusy {
                            AppLoadingIndicator(size: 18, tone: .ink)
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
            .padding(.top, dockTip == nil ? 10 : 8)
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
        // Overlay is inserted after `game.active` flips — onChange may miss; force focus here.
        .onAppear {
            dockFocusToken += 1
        }
    }

    private var freePanel: some View {
        panelChrome(showClose: true, maxHeight: AppLayout.isRegular(horizontalSizeClass) ? 440 : 360) {
            inputBar()
        }
        .frame(maxWidth: AppLayout.isRegular(horizontalSizeClass) ? 560 : .infinity)
        .padding(.horizontal, 12)
        .padding(.bottom, 12)
        .frame(maxWidth: .infinity)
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
                            AppLoadingIndicator(size: 22)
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
                        AppLoadingIndicator(size: 18, tone: .ink)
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
        return Group {
            if !isUser, let parsed = Self.parseJudgeVerdict(msg.content) {
                VStack(alignment: .leading, spacing: 8) {
                    HStack(spacing: 8) {
                        Image(systemName: parsed.ok ? "checkmark.circle.fill" : "xmark.circle.fill")
                            .font(.system(size: 14, weight: .bold))
                            .foregroundStyle(parsed.ok ? AppTheme.success : AppTheme.danger)
                            .shadow(
                                color: (parsed.ok ? AppTheme.success : AppTheme.danger).opacity(0.55),
                                radius: 4
                            )
                        Text(parsed.word)
                            .font(.system(size: 16, weight: .bold, design: .rounded))
                            .foregroundStyle(parsed.ok ? Color(red: 0.86, green: 1.0, blue: 0.92) : Color(red: 1.0, green: 0.86, blue: 0.88))
                    }
                    if !parsed.rest.isEmpty {
                        Text(parsed.rest)
                            .font(.subheadline)
                            .foregroundStyle(AppTheme.textPrimary.opacity(0.88))
                    }
                }
            } else {
                Text(msg.content)
                    .font(.subheadline)
                    .foregroundStyle(AppTheme.textPrimary)
            }
        }
        .padding(10)
        .background(isUser ? AppTheme.cyan.opacity(0.18) : Color.white.opacity(0.06))
        .clipShape(RoundedRectangle(cornerRadius: 12))
        .frame(maxWidth: .infinity, alignment: isUser ? .trailing : .leading)
    }

    private static func parseJudgeVerdict(_ content: String) -> (ok: Bool, word: String, rest: String)? {
        let parts = content.split(separator: "\n", maxSplits: 1, omittingEmptySubsequences: false)
        let first = parts.first.map(String.init)?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        let ok: Bool
        let word: String
        if first.hasPrefix("✅ ") {
            ok = true
            word = String(first.dropFirst(2)).trimmingCharacters(in: .whitespaces)
        } else if first.hasPrefix("❌ ") {
            ok = false
            word = String(first.dropFirst(2)).trimmingCharacters(in: .whitespaces)
        } else {
            return nil
        }
        guard !word.isEmpty else { return nil }
        let rest = parts.count > 1
            ? String(parts[1]).trimmingCharacters(in: .newlines)
            : ""
        return (ok, word, rest)
    }

    @MainActor
    private func sendDock(_ text: String) async {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return }
        dockHasText = false
        error = nil
        model.chatBusy = true
        defer { model.chatBusy = false }

        if game.canJudge, let card = game.currentCard {
            await sendJudge(text: trimmed, card: card, docked: true)
        } else {
            await sendChat(text: trimmed)
        }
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

            // Dock tip + card feedback + auto-advance handled via lastVerdict observers.
            game.recordVerdict(result.verdict, feedback: feedback)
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
