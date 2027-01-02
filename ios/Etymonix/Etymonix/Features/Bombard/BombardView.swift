import SwiftUI
import UIKit

private struct FlatCard: Hashable {
    let rootIdx: Int
    let wordIdx: Int
    let root: RootGroup
    let word: WordItem

    var key: String { "\(rootIdx)-\(wordIdx)" }
}

struct BombardView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.horizontalSizeClass) private var horizontalSizeClass
    let unitNo: Int
    let library: VocabLibrary

    private var isRegular: Bool { AppLayout.isRegular(horizontalSizeClass) }
    private var pagePadding: CGFloat { AppLayout.pagePadding(for: horizontalSizeClass) }

    @State private var payload: UnitPayload?
    @State private var loading = true
    @State private var error: String?
    @State private var practiceMode: PracticeMode = {
        let raw = UserDefaults.standard.string(forKey: "etymonix-practice-mode")
        if raw == "strike" || raw == "sprint" { return .strike }
        if let raw, let mode = PracticeMode(rawValue: raw) { return mode }
        return .full
    }()
    @State private var starting = false
    @State private var secondsLeft = AppConfig.revealSeconds
    @State private var timerTask: Task<Void, Never>?
    @State private var usedKeys = Set<String>()
    @State private var deck: [FlatCard] = []
    @State private var sessionDeck: [FlatCard] = []
    @State private var strikeWordKeys: Set<String> = []
    @State private var strikeCount = 0
    @State private var flipped = false
    @State private var showDefinition = false
    @State private var previewFlipped: Set<String> = []
    @State private var modeBanner: PracticeMode?
    @State private var modeBannerEpoch = 0
    /// Round 1: hold countdown until dock keyboard is actually up.
    @State private var awaitingFirstKeyboard = false
    /// Session boot gate is on AppModel/MainShell — track local arming only.
    @State private var sessionBootStartedAt: Date?
    @State private var sessionBootKeyboardReady = false
    @State private var wordNotes: [String: String] = [:]
    @State private var noteEditor: WordNoteDraft?
    @State private var noteSaving = false
    @State private var noteError: String?
    @State private var previewWidth: CGFloat = 390

    /// Shared header tool chip size.
    private let headerToolSize: CGFloat = 30

    private var game: GameSessionStore { model.game }

    /// Study API unit_id — must match PC (`1000 + unitNo` for IELTS).
    private var studyUnitId: Int {
        StudyUnitID.resolve(unitNo: unitNo, library: library, contentId: payload?.id)
    }

    var body: some View {
        ZStack {
            AmbientBackground()
            VStack(spacing: 0) {
                header
                if loading {
                    AppLoadingView(
                        title: model.language.t("bombard.open.title"),
                        hint: model.language.t("bombard.open.hint")
                    )
                } else if let error {
                    Spacer()
                    Text(error).foregroundStyle(AppTheme.danger).padding()
                    Spacer()
                } else {
                    mainContent
                }
            }

            if game.showFinale {
                FinaleView(
                    correct: game.correct,
                    wrong: game.wrong,
                    practiceMode: game.practiceMode,
                    onAgain: {
                        KeyboardDismiss.resign()
                        restartSession()
                    },
                    onDone: {
                        // Stay on this unit's word-card preview (don't pop to units grid).
                        timerTask?.cancel()
                        awaitingFirstKeyboard = false
                        model.bombardSessionLoading = false
                        game.releaseDockKeyboard()
                        KeyboardDismiss.resign()
                        game.dismissFinale()
                        model.chatExpanded = false
                        DispatchQueue.main.async { KeyboardDismiss.resign() }
                    }
                )
            }
        }
        .navigationBarHidden(true)
        .overlay {
            if let modeBanner {
                PracticeModeBanner(
                    mode: modeBanner,
                    kicker: model.language.t(
                        modeBanner == .full
                            ? "bombard.mode.banner.full.kicker"
                            : "bombard.mode.banner.strike.kicker"
                    ),
                    title: model.language.t(
                        modeBanner == .full ? "bombard.full" : "bombard.strike"
                    ),
                    detail: model.language.t(
                        modeBanner == .full
                            ? "bombard.mode.banner.full.detail"
                            : "bombard.mode.banner.strike.detail"
                    )
                )
                .transition(
                    .asymmetric(
                        insertion: .opacity.combined(with: .scale(scale: 0.92)),
                        removal: .opacity.combined(with: .scale(scale: 1.04))
                    )
                )
                .zIndex(220)
            }
        }
        .overlay {
            if let noteEditor {
                WordNoteSheet(
                    draft: noteEditor,
                    initialExplanation: wordNotes[NoteAPI.wordKey(noteEditor.word)] ?? "",
                    saving: noteSaving,
                    error: noteError,
                    onClose: {
                        if !noteSaving {
                            self.noteEditor = nil
                            noteError = nil
                        }
                    },
                    onSave: { text in
                        Task { await saveNote(text) }
                    }
                )
                .zIndex(240)
            }
        }
        .animation(.spring(response: 0.34, dampingFraction: 0.82), value: modeBanner)
        .task {
            await loadUnit()
        }
        .onChange(of: game.lastVerdict) { _, verdict in
            guard let verdict, game.active else { return }
            // Inline tip lives on the dock input bar (ChatOverlay) — keep keyboard up.
            timerTask?.cancel()
            timerTask = nil
            let ok = verdict == "正确"
            if !ok {
                // Reveal authored meaning and the personal note; never the model feedback.
                showDefinition = true
            }
            UIImpactFeedbackGenerator(style: ok ? .medium : .rigid).impactOccurred()
            Task { @MainActor in
                // Wrong answers need longer hold so the card feedback is readable.
                let holdNs: UInt64 = ok ? 850_000_000 : 4_000_000_000
                try? await Task.sleep(nanoseconds: holdNs)
                guard game.active, game.judgedThisRound else { return }
                advanceOrFinish()
            }
        }
        .onChange(of: game.dockKeyboardReadyEpoch) { _, epoch in
            guard epoch > 0, model.bombardSessionLoading || awaitingFirstKeyboard else { return }
            sessionBootKeyboardReady = true
            tryFinishSessionBoot()
        }
        .onDisappear {
            timerTask?.cancel()
            awaitingFirstKeyboard = false
            sessionBootStartedAt = nil
            sessionBootKeyboardReady = false
            model.bombardSessionLoading = false
            if game.active, let rid = game.serverRoundId {
                Task {
                    if let token = try? await model.auth.getAccessToken() {
                        _ = await StudyAPI.abandonRound(accessToken: token, roundId: rid)
                    }
                }
                game.stopSession()
            }
        }
    }

    private var header: some View {
        HStack(spacing: 8) {
            UserAvatarButton(size: 32)

            Text(headerTitle)
                .font(.headline)
                .foregroundStyle(AppTheme.textPrimary)
                .lineLimit(1)
                .minimumScaleFactor(0.65)
                .layoutPriority(1)

            Spacer(minLength: 6)

            if game.active {
                sessionStats
                    .fixedSize()
            } else {
                HStack(spacing: 8) {
                    if strikeCount > 0 {
                        modeToggleButton
                    }
                    revealAllButton
                }
                .fixedSize()
            }
        }
        .padding(.horizontal, pagePadding)
        .padding(.vertical, 12)
        .background(Color.black.opacity(0.22))
        .overlay(alignment: .bottom) {
            HeaderBottomRule()
        }
    }

    private var sessionStats: some View {
        HStack(spacing: 6) {
            if game.practiceMode == .full {
                let allow = AppConfig.fullWrongTolerance(game.maxRounds)
                let over = game.wrong > allow
                scoreTag(
                    text: "\(model.language.t("bombard.tolerance")) \(allow)",
                    fg: over ? AppTheme.danger : AppTheme.gold,
                    bg: (over ? AppTheme.danger : AppTheme.gold).opacity(0.16)
                )
                .accessibilityLabel("\(model.language.t("bombard.tolerance")) \(allow)")
            }
            scoreTag(
                text: "\(game.correct) ✓",
                fg: AppTheme.success,
                bg: AppTheme.success.opacity(0.16)
            )
            scoreTag(
                text: "\(game.wrong) ✗",
                fg: AppTheme.danger,
                bg: AppTheme.danger.opacity(0.16)
            )
            scoreTag(
                text: "\(game.round)/\(game.maxRounds)",
                fg: AppTheme.cyan,
                bg: AppTheme.cyan.opacity(0.14)
            )
        }
    }

    private var headerTitle: String {
        let prefix = "\(model.language.t("bombard.unitPrefix")) \(unitNo)"
        let name = payload?.title.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        guard !name.isEmpty, name != prefix else { return prefix }
        return "\(prefix) \(name)"
    }

    private func scoreTag(text: String, fg: Color, bg: Color) -> some View {
        Text(text)
            .font(.system(size: 11, weight: .semibold, design: .rounded))
            .foregroundStyle(fg)
            .padding(.horizontal, 8)
            .padding(.vertical, 3)
            .background(Capsule(style: .continuous).fill(bg))
            .overlay(
                Capsule(style: .continuous)
                    .strokeBorder(fg.opacity(0.35), lineWidth: 1)
            )
    }

    private var modeToggleButton: some View {
        let isFull = practiceMode == .full
        return Button {
            guard strikeCount > 0 else { return }
            let next: PracticeMode = isFull ? .strike : .full
            withAnimation(.easeInOut(duration: 0.2)) {
                practiceMode = next
                UserDefaults.standard.set(next.rawValue, forKey: "etymonix-practice-mode")
            }
            UIImpactFeedbackGenerator(style: .medium).impactOccurred()
            showModeBanner(next)
        } label: {
            headerToolIcon(isFull ? "list.number" : "bolt.fill", active: isFull)
        }
        .buttonStyle(.plain)
        .disabled(starting || deck.isEmpty)
        .opacity(starting || deck.isEmpty ? 0.5 : 1)
        .accessibilityLabel(isFull ? model.language.t("bombard.full") : model.language.t("bombard.strike"))
    }

    private func showModeBanner(_ mode: PracticeMode) {
        modeBannerEpoch += 1
        let epoch = modeBannerEpoch
        withAnimation(.spring(response: 0.34, dampingFraction: 0.82)) {
            modeBanner = mode
        }
        Task { @MainActor in
            try? await Task.sleep(nanoseconds: 1_850_000_000)
            guard modeBannerEpoch == epoch else { return }
            withAnimation(.easeOut(duration: 0.22)) {
                modeBanner = nil
            }
        }
    }

    private var revealAllButton: some View {
        let visible = previewDeck
        let allOpen = !visible.isEmpty && visible.allSatisfy { previewFlipped.contains($0.key) }
        return Button {
            withAnimation(WordFlipCard.flipAnimation(opening: !allOpen)) {
                if allOpen {
                    previewFlipped.removeAll()
                } else {
                    previewFlipped = Set(visible.map(\.key))
                }
            }
        } label: {
            headerToolIcon(allOpen ? "eye.slash.fill" : "eye.fill", active: allOpen)
        }
        .buttonStyle(.plain)
        .disabled(visible.isEmpty)
        .opacity(visible.isEmpty ? 0.5 : 1)
        .accessibilityLabel(allOpen ? model.language.t("bombard.restore") : model.language.t("bombard.reveal"))
    }

    private func headerToolIcon(_ name: String, active: Bool) -> some View {
        Image(systemName: name)
            .font(.system(size: 13, weight: .semibold))
            .foregroundStyle(active ? AppTheme.cyan : AppTheme.textSecondary)
            .frame(width: headerToolSize, height: headerToolSize)
            .background(
                RoundedRectangle(cornerRadius: 8, style: .continuous)
                    .fill(active ? AppTheme.cyan.opacity(0.20) : Color.white.opacity(0.05))
            )
            .overlay(
                RoundedRectangle(cornerRadius: 8, style: .continuous)
                    .strokeBorder(
                        active ? AppTheme.cyan.opacity(0.45) : Color.white.opacity(0.10),
                        lineWidth: 1
                    )
            )
    }

    private var mainContent: some View {
        ZStack(alignment: .bottom) {
            if !game.active {
                ScrollView {
                    previewCardGrid
                        .padding(.horizontal, pagePadding)
                        .padding(.top, 8)
                        .padding(.bottom, 160)
                        .frame(maxWidth: AppLayout.contentMaxWidth)
                        .frame(maxWidth: .infinity)
                        .background(
                            GeometryReader { geo in
                                Color.clear
                                    .onAppear { previewWidth = geo.size.width }
                                    .onChange(of: geo.size.width) { _, width in
                                        previewWidth = width
                                    }
                            }
                        )
                }
            } else {
                // Center card in the visible band between timer and docked input
                // (dock is a MainShell overlay — reserve its height so layout isn't optically low).
                GeometryReader { geo in
                    let dockReserve: CGFloat = 78
                    let timerReserve: CGFloat = 60
                    let band = max(geo.size.height - dockReserve - timerReserve, 120)
                    let cardMaxHeight = min(isRegular ? 380 : 280, band * 0.78)
                    VStack(spacing: 0) {
                        timerBar
                            .padding(.horizontal, pagePadding)
                            .padding(.top, 8)
                            .frame(height: timerReserve, alignment: .top)

                        Spacer(minLength: 0)

                        cardFace
                            .padding(.horizontal, isRegular ? 28 : 20)
                            .frame(maxWidth: isRegular ? AppLayout.bombardCardMaxWidth : .infinity)
                            .frame(maxWidth: .infinity)
                            .frame(maxHeight: cardMaxHeight)

                        Spacer(minLength: 0)
                    }
                    .padding(.bottom, dockReserve)
                    .frame(width: geo.size.width, height: geo.size.height, alignment: .top)
                }
            }

            if !game.active {
                bottomDock
            }
        }
    }

    private var bottomDock: some View {
        startButton
            .padding(.horizontal, pagePadding)
            .padding(.top, 12)
            .padding(.bottom, 12)
            .frame(maxWidth: isRegular ? AppLayout.startButtonMaxWidth : .infinity)
            .frame(maxWidth: .infinity)
            .background {
                ZStack {
                    Rectangle()
                        .fill(Color.black.opacity(0.78))
                    Rectangle()
                        .fill(.ultraThinMaterial)
                        .opacity(0.45)
                }
                .ignoresSafeArea(edges: .bottom)
                .overlay(alignment: .top) {
                    Rectangle()
                        .fill(Color.white.opacity(0.08))
                        .frame(height: 1)
                }
            }
    }

    private var startButton: some View {
        Button {
            Task { await startBombard() }
        } label: {
            HStack(spacing: 8) {
                if starting {
                    AppLoadingIndicator(size: 18)
                } else {
                    Image(systemName: practiceMode == .strike ? "bolt.fill" : "play.fill")
                        .font(.system(size: 14, weight: .semibold))
                }
                Text(
                    starting
                        ? model.language.t("bombard.starting")
                        : model.language.t(practiceMode == .strike ? "bombard.start.strike" : "bombard.start")
                )
                    .font(.subheadline.weight(.semibold))
                    .tracking(0.4)
            }
            .foregroundStyle(Color(red: 0.92, green: 0.99, blue: 0.95))
            .frame(maxWidth: .infinity)
            .frame(height: 48)
            .background(
                RoundedRectangle(cornerRadius: 12, style: .continuous)
                    .fill(
                        LinearGradient(
                            colors: startButtonFill,
                            startPoint: .top,
                            endPoint: .bottom
                        )
                    )
            )
            .overlay(
                RoundedRectangle(cornerRadius: 12, style: .continuous)
                    .strokeBorder(startButtonAccent.opacity(starting ? 0.40 : 0.50), lineWidth: 1)
            )
            .shadow(color: startButtonAccent.opacity(starting ? 0.28 : 0.42), radius: 14, y: 2)
        }
        .buttonStyle(.plain)
        .disabled(starting || previewDeck.isEmpty)
        .opacity(previewDeck.isEmpty ? 0.5 : 1)
    }

    private var startButtonAccent: Color {
        practiceMode == .strike ? AppTheme.cyan : AppTheme.success
    }

    private var startButtonFill: [Color] {
        if practiceMode == .strike {
            return starting
                ? [
                    Color(red: 0.04, green: 0.32, blue: 0.42).opacity(0.55),
                    Color(red: 0.02, green: 0.14, blue: 0.20).opacity(0.80),
                ]
                : [
                    Color(red: 0.05, green: 0.42, blue: 0.52).opacity(0.78),
                    Color(red: 0.02, green: 0.16, blue: 0.22).opacity(0.92),
                ]
        }
        return starting
            ? [
                Color(red: 0.02, green: 0.35, blue: 0.25).opacity(0.55),
                Color(red: 0.01, green: 0.18, blue: 0.14).opacity(0.80),
            ]
            : [
                Color(red: 0.02, green: 0.42, blue: 0.30).opacity(0.70),
                Color(red: 0.01, green: 0.16, blue: 0.14).opacity(0.90),
            ]
    }

    private var previewDeck: [FlatCard] {
        practiceMode == .strike && strikeCount > 0 ? strikeSessionDeck() : deck
    }

    @ViewBuilder
    private var previewCardGrid: some View {
        if let payload {
            LazyVStack(alignment: .leading, spacing: 18) {
                ForEach(Array(payload.roots.enumerated()), id: \.offset) { ri, root in
                    let visibleWords = root.words.enumerated().filter { _, word in
                        practiceMode != .strike
                            || strikeCount == 0
                            || strikeWordKeys.contains(Self.strikeWordKey(word.word))
                    }
                    if !visibleWords.isEmpty {
                    VStack(alignment: .leading, spacing: 10) {
                        if library != .ielts, !root.root.isEmpty {
                            HStack(spacing: 8) {
                                Text(root.root)
                                    .font(.subheadline.bold())
                                    .foregroundStyle(AppTheme.cyan)
                                if !root.meaning.isEmpty {
                                    Text(root.meaning)
                                        .font(.caption)
                                        .foregroundStyle(AppTheme.textSecondary)
                                        .lineLimit(1)
                                }
                            }
                        }

                        LazyVGrid(
                            columns: Array(
                                repeating: GridItem(.flexible(), spacing: 12),
                                count: AppLayout.previewColumnCount(for: previewWidth)
                            ),
                            spacing: 12
                        ) {
                            ForEach(visibleWords, id: \.offset) { wi, word in
                                let key = "\(ri)-\(wi)"
                                WordFlipCard(
                                    word: word.word,
                                    definition: word.definition,
                                    flipped: previewFlipped.contains(key),
                                    compact: true,
                                    userNote: wordNotes[NoteAPI.wordKey(word.word)] ?? "",
                                    canEditNote: previewFlipped.contains(key) && !game.active,
                                    editNoteLabel: model.language.t("note.edit"),
                                    copyHint: model.language.t("word.copy"),
                                    copiedHint: model.language.t("word.copied"),
                                    onEditNote: {
                                        noteError = nil
                                        noteEditor = WordNoteDraft(
                                            word: word.word,
                                            definition: word.definition
                                        )
                                    }
                                )
                            }
                        }
                    }
                    }
                }
            }
        }
    }

    private var timerBar: some View {
        let warning = !game.paused && secondsLeft > 0 && secondsLeft <= 10
        // Match PC header: timer + stop + pause as one centered cluster.
        return HStack {
            Spacer(minLength: 0)
            HStack(spacing: 10) {
                Text("\(secondsLeft)s")
                    .font(.system(.title3, design: .monospaced).bold())
                    .foregroundStyle(
                        game.paused
                            ? Color(red: 1.0, green: 0.92, blue: 0.72)
                            : (warning ? AppTheme.danger : AppTheme.cyan)
                    )
                    .frame(minWidth: 56)
                    .padding(.vertical, 10)
                    .padding(.horizontal, 10)
                    .background(
                        RoundedRectangle(cornerRadius: 12, style: .continuous)
                            .fill(
                                game.paused
                                    ? LinearGradient(
                                        colors: [
                                            Color(red: 0.42, green: 0.30, blue: 0.06).opacity(0.78),
                                            Color(red: 0.10, green: 0.09, blue: 0.06).opacity(0.95),
                                        ],
                                        startPoint: .top,
                                        endPoint: .bottom
                                    )
                                    : warning
                                        ? LinearGradient(
                                            colors: [
                                                Color(red: 0.55, green: 0.12, blue: 0.12).opacity(0.90),
                                                Color(red: 0.25, green: 0.05, blue: 0.05).opacity(0.95),
                                            ],
                                            startPoint: .top,
                                            endPoint: .bottom
                                        )
                                        : LinearGradient(
                                            colors: [
                                                Color(red: 0.02, green: 0.35, blue: 0.42).opacity(0.70),
                                                Color(red: 0.01, green: 0.12, blue: 0.18).opacity(0.95),
                                            ],
                                            startPoint: .top,
                                            endPoint: .bottom
                                        )
                            )
                    )
                    .overlay(
                        RoundedRectangle(cornerRadius: 12, style: .continuous)
                            .strokeBorder(
                                game.paused
                                    ? Color(red: 0.96, green: 0.72, blue: 0.20).opacity(0.40)
                                    : (warning ? AppTheme.danger.opacity(0.55) : AppTheme.cyan.opacity(0.45)),
                                lineWidth: 1
                            )
                    )

                // PC amber stop button
                Button {
                    stopIfNeeded()
                } label: {
                    HStack(spacing: 5) {
                        Image(systemName: "stop.fill")
                            .font(.system(size: 11, weight: .semibold))
                        Text(model.language.t("bombard.stop.short"))
                            .font(.subheadline.weight(.semibold))
                    }
                    .foregroundStyle(Color(red: 1.0, green: 0.96, blue: 0.88))
                    .padding(.horizontal, 12)
                    .frame(height: 44)
                    .background(
                        RoundedRectangle(cornerRadius: 12, style: .continuous)
                            .fill(
                                LinearGradient(
                                    colors: [
                                        Color(red: 0.45, green: 0.28, blue: 0.04).opacity(0.75),
                                        Color(red: 0.22, green: 0.12, blue: 0.02).opacity(0.90),
                                    ],
                                    startPoint: .top,
                                    endPoint: .bottom
                                )
                            )
                    )
                    .overlay(
                        RoundedRectangle(cornerRadius: 12, style: .continuous)
                            .strokeBorder(Color(red: 0.96, green: 0.72, blue: 0.20).opacity(0.50), lineWidth: 1)
                    )
                    .shadow(color: Color(red: 0.98, green: 0.75, blue: 0.15).opacity(0.35), radius: 12, y: 2)
                }
                .buttonStyle(.plain)
                .accessibilityLabel(model.language.t("bombard.stop"))

                // PC sky/emerald pause · resume
                Button {
                    togglePause()
                } label: {
                    HStack(spacing: 5) {
                        Image(systemName: game.paused ? "play.fill" : "pause.fill")
                            .font(.system(size: 11, weight: .semibold))
                        Text(model.language.t(game.paused ? "bombard.resume" : "bombard.pause"))
                            .font(.subheadline.weight(.semibold))
                    }
                    .foregroundStyle(
                        game.paused
                            ? Color(red: 0.88, green: 0.99, blue: 0.94)
                            : Color(red: 0.88, green: 0.97, blue: 1.0)
                    )
                    .padding(.horizontal, 12)
                    .frame(height: 44)
                    .background(
                        RoundedRectangle(cornerRadius: 12, style: .continuous)
                            .fill(
                                game.paused
                                    ? LinearGradient(
                                        colors: [
                                            Color(red: 0.02, green: 0.42, blue: 0.30).opacity(0.70),
                                            Color(red: 0.01, green: 0.16, blue: 0.14).opacity(0.90),
                                        ],
                                        startPoint: .top,
                                        endPoint: .bottom
                                    )
                                    : LinearGradient(
                                        colors: [
                                            Color(red: 0.04, green: 0.32, blue: 0.48).opacity(0.78),
                                            Color(red: 0.04, green: 0.10, blue: 0.18).opacity(0.92),
                                        ],
                                        startPoint: .top,
                                        endPoint: .bottom
                                    )
                            )
                    )
                    .overlay(
                        RoundedRectangle(cornerRadius: 12, style: .continuous)
                            .strokeBorder(
                                game.paused
                                    ? AppTheme.success.opacity(0.50)
                                    : Color(red: 0.35, green: 0.75, blue: 0.95).opacity(0.45),
                                lineWidth: 1
                            )
                    )
                    .shadow(
                        color: (game.paused ? AppTheme.success : Color(red: 0.22, green: 0.74, blue: 0.97))
                            .opacity(0.38),
                        radius: 12,
                        y: 2
                    )
                }
                .buttonStyle(.plain)
                .disabled(game.isJudging)
                .opacity(game.isJudging ? 0.5 : 1)
            }
            Spacer(minLength: 0)
        }
        .padding(.vertical, 4)
    }

    private var cardFace: some View {
        Group {
            if let card = game.currentCard {
                let wrongReveal = game.judgedThisRound && game.lastVerdict == "错误"
                let authoredMeaning = card.definition.trimmingCharacters(in: .whitespacesAndNewlines)
                let noteText = wordNotes[NoteAPI.wordKey(card.word)] ?? ""
                let bodyText = (showDefinition || wrongReveal) ? authoredMeaning : ""
                WordFlipCard(
                    word: card.word,
                    definition: bodyText,
                    root: card.root,
                    rootMeaning: (showDefinition || wrongReveal) ? card.rootMeaning : "",
                    flipped: flipped,
                    compact: false,
                    emphasizedBody: wrongReveal && (!authoredMeaning.isEmpty || !noteText.isEmpty),
                    userNote: wrongReveal ? noteText : "",
                    copyHint: model.language.t("word.copy"),
                    copiedHint: model.language.t("word.copied")
                )
                .frame(maxWidth: .infinity, maxHeight: .infinity)
            }
        }
    }

    @MainActor
    private func loadUnit() async {
        loading = true
        error = nil
        strikeWordKeys = []
        strikeCount = 0
        defer { loading = false }
        do {
            let data: UnitPayload
            if let cached = model.takePrefetchedUnit(unitNo: unitNo, library: library) {
                data = cached
            } else {
                let token = try await model.auth.getAccessToken()
                data = try await UnitLoader.load(
                    unitNo: unitNo,
                    accessToken: token,
                    library: library,
                    lang: model.language.lang
                )
            }
            applyPayload(data)
            await loadNotes()
            await refreshStrikePool()
        } catch {
            self.error = error.localizedDescription
        }
    }

    @MainActor
    private func loadNotes() async {
        guard let token = try? await model.auth.getAccessToken() else {
            wordNotes = [:]
            return
        }
        let payload = await NoteAPI.fetchNotes(accessToken: token)
        var next: [String: String] = [:]
        for item in payload?.items ?? [] {
            let key = NoteAPI.wordKey(item.word)
            let text = item.explanation.trimmingCharacters(in: .whitespacesAndNewlines)
            if !key.isEmpty, !text.isEmpty {
                next[key] = item.explanation
            }
        }
        wordNotes = next
    }

    @MainActor
    private func saveNote(_ explanation: String) async {
        guard let editor = noteEditor else { return }
        noteSaving = true
        noteError = nil
        defer { noteSaving = false }
        guard let token = try? await model.auth.getAccessToken() else {
            noteError = model.language.t("note.saveFailed")
            return
        }
        guard let saved = await NoteAPI.saveNote(
            accessToken: token,
            word: editor.word,
            explanation: explanation
        ) else {
            noteError = model.language.t("note.saveFailed")
            return
        }
        let key = NoteAPI.wordKey(editor.word)
        if saved.explanation.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            wordNotes.removeValue(forKey: key)
        } else {
            wordNotes[key] = saved.explanation
        }
        noteEditor = nil
    }

    @MainActor
    private func applyPayload(_ data: UnitPayload) {
        payload = data
        var flat: [FlatCard] = []
        for (ri, root) in data.roots.enumerated() {
            for (wi, word) in root.words.enumerated() {
                flat.append(FlatCard(rootIdx: ri, wordIdx: wi, root: root, word: word))
            }
        }
        deck = flat
    }

    @MainActor
    private func applyStrikePool(_ words: [String]) {
        let keys = Set(words.map { Self.strikeWordKey($0) }.filter { !$0.isEmpty })
        strikeWordKeys = keys
        strikeCount = strikeSessionDeck().count
        if strikeCount == 0, practiceMode == .strike {
            practiceMode = .full
            UserDefaults.standard.set(PracticeMode.full.rawValue, forKey: "etymonix-practice-mode")
        }
    }

    @MainActor
    private func refreshStrikePool() async {
        guard let token = try? await model.auth.getAccessToken() else { return }
        guard let pool = await StudyAPI.fetchWrongPool(accessToken: token, unitId: studyUnitId) else {
            return
        }
        applyStrikePool(pool.words)
    }

    private static func strikeWordKey(_ word: String) -> String {
        word.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
    }

    private func strikeSessionDeck() -> [FlatCard] {
        deck.filter { strikeWordKeys.contains(Self.strikeWordKey($0.word.word)) }
    }

    @MainActor
    private func startBombard() async {
        starting = true
        usedKeys.removeAll()
        previewFlipped.removeAll()
        sessionBootKeyboardReady = false
        sessionBootStartedAt = Date()

        await refreshStrikePool()
        if practiceMode == .strike, strikeCount == 0 {
            practiceMode = .full
        }
        sessionDeck = practiceMode == .strike ? strikeSessionDeck() : deck
        guard !sessionDeck.isEmpty else {
            starting = false
            return
        }

        // MainShell mounts this above the dock — must be set before startSession.
        model.bombardSessionLoadingTitle = payload?.title
        model.bombardSessionLoading = true

        let maxRounds = max(sessionDeck.count, 1)
        let studyId = studyUnitId
        let modeName = practiceMode == .strike ? "strike" : "full"

        var serverRoundId: String?
        if let token = try? await model.auth.getAccessToken() {
            serverRoundId = await StudyAPI.createRound(
                accessToken: token,
                unitId: studyId,
                maxRounds: maxRounds,
                mode: modeName
            )?.id
            if practiceMode == .strike, serverRoundId == nil {
                model.bombardSessionLoading = false
                starting = false
                return
            }
        } else if practiceMode == .strike {
            model.bombardSessionLoading = false
            starting = false
            return
        }

        // Start UI under the gate — keyboard arms while loading covers the hitch.
        game.startSession(
            unitId: studyId,
            serverRoundId: serverRoundId,
            library: library,
            maxRounds: maxRounds,
            practiceMode: practiceMode
        )
        model.chatExpanded = true
        dealNext(round: 1)
        starting = false

        // Min visible time so the gate is actually noticeable; also fallback if focus never reports.
        Task { @MainActor in
            try? await Task.sleep(nanoseconds: 700_000_000)
            guard model.bombardSessionLoading, game.active else { return }
            tryFinishSessionBoot(force: true)
        }
    }

    /// Dismiss boot gate once keyboard is ready *and* a minimum time has elapsed.
    @MainActor
    private func tryFinishSessionBoot(force: Bool = false) {
        guard model.bombardSessionLoading, game.active else { return }
        let elapsed = Date().timeIntervalSince(sessionBootStartedAt ?? .distantPast)
        let minHold: TimeInterval = 0.65
        if !force {
            guard sessionBootKeyboardReady, elapsed >= minHold else {
                if sessionBootKeyboardReady, elapsed < minHold {
                    let remain = minHold - elapsed
                    Task { @MainActor in
                        try? await Task.sleep(nanoseconds: UInt64(remain * 1_000_000_000))
                        tryFinishSessionBoot(force: true)
                    }
                }
                return
            }
        }

        if awaitingFirstKeyboard {
            awaitingFirstKeyboard = false
            if !game.paused { startTimer() }
        } else if !game.judgedThisRound, !game.paused, timerTask == nil {
            startTimer()
        }

        withAnimation(.easeOut(duration: 0.22)) {
            model.bombardSessionLoading = false
        }
        sessionBootStartedAt = nil
        sessionBootKeyboardReady = false
    }

    @MainActor
    private func dealNext(round: Int) {
        guard !sessionDeck.isEmpty else { return }
        let card = pickCard(round: round)
        usedKeys.insert(card.key)
        let mode = library == .ielts || card.root.root.isEmpty ? "words" : "roots"
        let active = ActiveCard(
            word: card.word.word,
            definition: card.word.definition,
            root: card.root.root,
            rootMeaning: card.root.meaning,
            mode: mode
        )
        game.beginRound(card: active, round: round)
        flipped = false
        showDefinition = false
        secondsLeft = AppConfig.revealSeconds
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.05) {
            withAnimation(WordFlipCard.flipAnimation(opening: true)) {
                flipped = true
            }
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 20) {
            if game.active, game.round == round {
                showDefinition = true
            }
        }
        // Round 1: wait for keyboard so countdown doesn't burn during focus lag.
        // Later rounds: keyboard already sticky — start immediately (unless paused).
        if round == 1 {
            awaitingFirstKeyboard = true
            // Timer starts when keyboard ready or session-loading fallback fires.
        } else {
            awaitingFirstKeyboard = false
            if !game.paused {
                startTimer()
            }
        }
    }

    /// Full and strike follow session deck order, same as PC.
    private func pickCard(round: Int) -> FlatCard {
        let index = min(max(round - 1, 0), sessionDeck.count - 1)
        return sessionDeck[index]
    }

    private func startTimer(reset: Bool = true) {
        timerTask?.cancel()
        if reset {
            secondsLeft = AppConfig.revealSeconds
        }
        guard !game.paused else { return }
        let roundAtStart = game.round
        timerTask = Task { @MainActor in
            while !Task.isCancelled {
                try? await Task.sleep(nanoseconds: 1_000_000_000)
                if Task.isCancelled { break }
                if game.paused { continue }
                if game.isJudging { continue }
                if !game.active || game.judgedThisRound { break }
                if game.round != roundAtStart { break }
                if secondsLeft <= 1 {
                    secondsLeft = 0
                    showDefinition = true
                    await handleTimeoutMiss(forRound: roundAtStart)
                    break
                }
                secondsLeft -= 1
            }
        }
    }

    @MainActor
    private func togglePause() {
        guard game.active, !game.isJudging else { return }
        if !game.paused {
            timerTask?.cancel()
            timerTask = nil
            game.setPaused(true)
            return
        }
        game.setPaused(false)
        guard !game.judgedThisRound else { return }
        let remaining = max(secondsLeft, 0)
        if remaining > 0 {
            startTimer(reset: false)
        } else {
            secondsLeft = AppConfig.revealSeconds
            startTimer(reset: true)
        }
    }

    /// Countdown hit 0 with no answer → mark wrong, tip, then auto-advance via lastVerdict.
    @MainActor
    private func handleTimeoutMiss(forRound round: Int) async {
        guard game.active, game.round == round, !game.judgedThisRound, !game.isJudging, !game.paused else { return }
        guard let card = game.currentCard else { return }

        let explanation = model.language.t("bombard.timeout.explanation")
        let feedback = model.language.t("bombard.timeout.feedback")

        if let rid = game.serverRoundId, let unitId = game.unitId,
           let token = try? await model.auth.getAccessToken() {
            _ = await StudyAPI.recordAnswer(
                accessToken: token,
                roundId: rid,
                unitId: unitId,
                roundNo: game.round,
                word: card.word,
                definition: card.definition,
                root: card.root,
                rootMeaning: card.rootMeaning,
                userExplanation: explanation,
                verdict: "错误",
                feedback: feedback
            )
        }

        // Tip + card feedback + advance are handled by onChange(of: lastVerdict).
        game.recordVerdict("错误", timedOut: true, feedback: feedback)
    }

    @MainActor
    private func advanceOrFinish() {
        if game.round >= game.maxRounds {
            finishSession()
        } else {
            dealNext(round: game.round + 1)
        }
    }

    @MainActor
    private func finishSession() {
        timerTask?.cancel()
        awaitingFirstKeyboard = false
        model.bombardSessionLoading = false
        // 1) Kill sticky so updateUIView / retries stop reclaiming focus.
        game.releaseDockKeyboard()
        KeyboardDismiss.resign()
        // 2) Tear down session (removes dock). chatExpanded must stay false
        //    or free ChatOverlay TextField can steal the keyboard.
        let snapshot = game.completeSession()
        model.chatExpanded = false
        KeyboardDismiss.resign()
        DispatchQueue.main.async { KeyboardDismiss.resign() }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.08) {
            KeyboardDismiss.resign()
        }
        Task {
            if let rid = snapshot.serverRoundId,
               let token = try? await model.auth.getAccessToken() {
                _ = await StudyAPI.endRound(
                    accessToken: token,
                    roundId: rid,
                    correctCount: snapshot.correct,
                    wrongCount: snapshot.wrong
                )
            }
            await refreshStrikePool()
        }
    }

    @MainActor
    private func stopIfNeeded() {
        timerTask?.cancel()
        awaitingFirstKeyboard = false
        model.bombardSessionLoading = false
        if game.active {
            if let rid = game.serverRoundId {
                Task {
                    if let token = try? await model.auth.getAccessToken() {
                        _ = await StudyAPI.abandonRound(accessToken: token, roundId: rid)
                    }
                }
            }
            game.stopSession()
            model.chatExpanded = false
            KeyboardDismiss.resign()
            DispatchQueue.main.async { KeyboardDismiss.resign() }
        }
    }

    @MainActor
    private func restartSession() {
        if game.practiceMode == .strike, strikeCount == 0 {
            timerTask?.cancel()
            awaitingFirstKeyboard = false
            model.bombardSessionLoading = false
            game.releaseDockKeyboard()
            KeyboardDismiss.resign()
            game.dismissFinale()
            model.chatExpanded = false
            return
        }
        game.dismissFinale()
        Task { await startBombard() }
    }
}

struct WordFlipCard: View {
    let word: String
    let definition: String
    var root: String = ""
    var rootMeaning: String = ""
    var flipped: Bool
    var compact: Bool
    var highlighted: Bool = false
    /// Wrong-answer judge feedback — slightly warmer text + scrollable body.
    var emphasizedBody: Bool = false
    var userNote: String = ""
    var canEditNote: Bool = false
    var editNoteLabel: String = "Edit note"
    var copyHint: String = "Click to copy"
    var copiedHint: String = "Copied"
    var onEditNote: (() -> Void)? = nil
    @State private var copied = false

    /// Match web FLIP_OPEN_MS / FLIP_CLOSE_MS + ease [0.4, 0, 0.2, 1]
    static func flipAnimation(opening: Bool) -> Animation {
        .timingCurve(0.4, 0, 0.2, 1, duration: opening ? 0.48 : 0.38)
    }

    private var radius: CGFloat { compact ? 12 : 16 }
    private var cardBg: Color { Color(red: 0.02, green: 0.04, blue: 0.06) } // #050a0f

    var body: some View {
        // No overflow clip on the rotating parent (same constraint as web preserve-3d).
        ZStack {
            faceChrome(borderOpacity: highlighted ? 0.60 : 0.35) {
                backFaceContent
            }
            .modifier(CardFlipSide(angle: flipped ? 180 : 0))

            faceChrome(borderOpacity: highlighted ? 0.60 : 0.30) {
                frontFaceContent
            }
            .modifier(CardFlipSide(angle: flipped ? 0 : -180))
        }
        .aspectRatio(2 / 3, contentMode: .fit)
        .shadow(
            color: Color(red: 0, green: 0.95, blue: 1).opacity(highlighted ? 0.38 : 0.12),
            radius: highlighted ? 14 : (compact ? 8 : 12)
        )
    }

    private func faceChrome<Content: View>(
        borderOpacity: Double,
        @ViewBuilder content: () -> Content
    ) -> some View {
        let shape = RoundedRectangle(cornerRadius: radius, style: .continuous)
        return content()
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(cardBg)
            .clipShape(shape)
            .overlay(shape.strokeBorder(AppTheme.cyan.opacity(borderOpacity), lineWidth: 1))
    }

    private var backFaceContent: some View {
        ZStack {
            CardDotGrid()
                .opacity(0.9)

            CardCornerMarks(inset: compact ? 10 : 12, arm: compact ? 10 : 12)

            Image("BrainLogo")
                .resizable()
                .scaledToFit()
                .padding(compact ? 14 : 22)
                .shadow(color: AppTheme.cyan.opacity(0.35), radius: 12)
        }
    }

    private var frontFaceContent: some View {
        ZStack {
            RadialGradient(
                colors: [AppTheme.cyan.opacity(0.07), .clear],
                center: .top,
                startRadius: 0,
                endRadius: 120
            )

            Image("BrainLogo")
                .resizable()
                .scaledToFit()
                .opacity(0.14)
                .brightness(-0.25)
                .saturation(0.5)
                .padding(compact ? 18 : 28)
                .offset(y: compact ? 8 : 14)
                .allowsHitTesting(false)

            VStack(alignment: .leading, spacing: compact ? 6 : 10) {
                if !root.isEmpty {
                    Text(root)
                        .font(compact ? .system(size: 9, weight: .bold) : .caption.bold())
                        .foregroundStyle(AppTheme.cyan.opacity(0.85))
                        .lineLimit(1)
                }

                Button {
                    UIPasteboard.general.string = word
                    copied = true
                    DispatchQueue.main.asyncAfter(deadline: .now() + 1.4) {
                        copied = false
                    }
                } label: {
                    HStack(alignment: .firstTextBaseline, spacing: 6) {
                        Text(word)
                            .font(
                                compact
                                    ? .system(size: 13, weight: .semibold, design: .rounded)
                                    : .system(size: 28, weight: .semibold, design: .rounded)
                            )
                            .foregroundStyle(Color(red: 0.90, green: 0.98, blue: 1.0))
                            .multilineTextAlignment(.leading)
                            .minimumScaleFactor(0.65)
                            .lineLimit(compact ? 3 : 4)
                        if copied {
                            Text(copiedHint)
                                .font(.system(size: compact ? 9 : 11, weight: .medium))
                                .foregroundStyle(AppTheme.cyan.opacity(0.9))
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
                .buttonStyle(.plain)
                .accessibilityLabel(copied ? copiedHint : "\(copyHint): \(word)")

                if !definition.isEmpty || !rootMeaning.isEmpty {
                    Rectangle()
                        .fill(
                            emphasizedBody
                                ? AppTheme.danger.opacity(0.35)
                                : AppTheme.cyan.opacity(0.20)
                        )
                        .frame(height: 1)
                }

                if !definition.isEmpty {
                    if compact {
                        Text(definition)
                            .font(.system(size: 10))
                            .foregroundStyle(Color(red: 0.82, green: 0.82, blue: 0.85))
                            .multilineTextAlignment(.leading)
                            .lineLimit(5)
                            .minimumScaleFactor(0.75)
                            .frame(maxWidth: .infinity, alignment: .leading)
                    } else {
                        ScrollView(.vertical, showsIndicators: false) {
                            Text(definition)
                                .font(.subheadline)
                                .foregroundStyle(
                                    emphasizedBody
                                        ? Color(red: 1.0, green: 0.88, blue: 0.88)
                                        : Color(red: 0.82, green: 0.82, blue: 0.85)
                                )
                                .multilineTextAlignment(.leading)
                                .frame(maxWidth: .infinity, alignment: .leading)
                        }
                        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
                    }
                }

                if !rootMeaning.isEmpty {
                    Text(rootMeaning)
                        .font(compact ? .system(size: 8) : .footnote)
                        .foregroundStyle(AppTheme.cyan.opacity(0.75))
                        .lineLimit(2)
                }

                if !userNote.isEmpty {
                    Text(userNote)
                        .font(compact ? .system(size: 10) : .subheadline)
                        .foregroundStyle(Color(red: 0.78, green: 0.96, blue: 1.0).opacity(0.88))
                        .multilineTextAlignment(.leading)
                        .lineLimit(compact ? 4 : 8)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .padding(.top, definition.isEmpty ? 2 : 6)
                }

                // Pin content to top — ZStack otherwise centers the VStack in the tall card.
                Spacer(minLength: 0)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .padding(compact ? 10 : 16)
            .padding(.bottom, canEditNote ? (compact ? 18 : 22) : 0)

            if flipped, canEditNote, let onEditNote {
                VStack {
                    Spacer(minLength: 0)
                    HStack {
                        Spacer(minLength: 0)
                        Button(action: onEditNote) {
                            Image(systemName: "pencil")
                                .font(.system(size: compact ? 10 : 12, weight: .semibold))
                                .foregroundStyle(Color(red: 0.82, green: 0.97, blue: 1.0))
                                .frame(width: compact ? 22 : 26, height: compact ? 22 : 26)
                                .background(
                                    Circle()
                                        .fill(AppTheme.cyan.opacity(userNote.isEmpty ? 0.20 : 0.28))
                                )
                                .overlay(
                                    Circle()
                                        .strokeBorder(AppTheme.cyan.opacity(0.60), lineWidth: 1)
                                )
                                .shadow(color: AppTheme.cyan.opacity(0.40), radius: 6)
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel(editNoteLabel)
                    }
                }
                .padding(compact ? 8 : 12)
            }
        }
    }
}

/// 3D Y-flip side with mid-flip backface hide — mirrors web rotateY + backface-visibility.
private struct CardFlipSide: ViewModifier, Animatable {
    var angle: Double

    var animatableData: Double {
        get { angle }
        set { angle = newValue }
    }

    func body(content: Content) -> some View {
        content
            .rotation3DEffect(
                .degrees(angle),
                axis: (x: 0, y: 1, z: 0),
                perspective: 0.55
            )
            .opacity(isFacingCamera ? 1 : 0)
    }

    private var isFacingCamera: Bool {
        let n = ((angle.truncatingRemainder(dividingBy: 360)) + 360).truncatingRemainder(dividingBy: 360)
        return n <= 90 || n >= 270
    }
}

/// Radial 1px dot grid matching web bombard cards.
private struct CardDotGrid: View {
    var body: some View {
        Canvas { context, size in
            let step: CGFloat = 18
            let color = Color(red: 0.10, green: 0.23, blue: 0.32).opacity(0.9)
            var y: CGFloat = step / 2
            while y < size.height {
                var x: CGFloat = step / 2
                while x < size.width {
                    let r = CGRect(x: x - 0.5, y: y - 0.5, width: 1, height: 1)
                    context.fill(Path(ellipseIn: r), with: .color(color))
                    x += step
                }
                y += step
            }
        }
        .allowsHitTesting(false)
    }
}

/// Cyan L-corner marks matching web CARD_CORNER.
private struct CardCornerMarks: View {
    var inset: CGFloat
    var arm: CGFloat

    var body: some View {
        GeometryReader { geo in
            let w = geo.size.width
            let h = geo.size.height
            let c = AppTheme.cyan.opacity(0.70)

            // Top-left
            Path { p in
                p.move(to: CGPoint(x: inset, y: inset + arm))
                p.addLine(to: CGPoint(x: inset, y: inset))
                p.addLine(to: CGPoint(x: inset + arm, y: inset))
            }.stroke(c, lineWidth: 1)

            // Top-right
            Path { p in
                p.move(to: CGPoint(x: w - inset - arm, y: inset))
                p.addLine(to: CGPoint(x: w - inset, y: inset))
                p.addLine(to: CGPoint(x: w - inset, y: inset + arm))
            }.stroke(c, lineWidth: 1)

            // Bottom-left
            Path { p in
                p.move(to: CGPoint(x: inset, y: h - inset - arm))
                p.addLine(to: CGPoint(x: inset, y: h - inset))
                p.addLine(to: CGPoint(x: inset + arm, y: h - inset))
            }.stroke(c, lineWidth: 1)

            // Bottom-right
            Path { p in
                p.move(to: CGPoint(x: w - inset - arm, y: h - inset))
                p.addLine(to: CGPoint(x: w - inset, y: h - inset))
                p.addLine(to: CGPoint(x: w - inset, y: h - inset - arm))
            }.stroke(c, lineWidth: 1)
        }
        .allowsHitTesting(false)
        .shadow(color: AppTheme.cyan.opacity(0.45), radius: 3)
    }
}

struct FinaleView: View {
    @Environment(AppModel.self) private var model
    let correct: Int
    let wrong: Int
    var practiceMode: PracticeMode = .full
    let onAgain: () -> Void
    let onDone: () -> Void

    @State private var appeared = false

    private var grade: ScoreGrade {
        ScoreGrade.calc(correct: correct, total: correct + wrong, lang: model.language.lang)
    }

    private var cardShape: RoundedRectangle {
        RoundedRectangle(cornerRadius: 24, style: .continuous)
    }

    var body: some View {
        ZStack {
            Color.black.opacity(0.78)
                .ignoresSafeArea()

            VStack(spacing: 18) {
                Text(grade.label)
                    .font(.system(size: 34, weight: .bold, design: .rounded))
                    .foregroundStyle(grade.color)
                    .shadow(color: grade.glow.opacity(0.55), radius: 14)

                Text("\(grade.score)%")
                    .font(.system(size: 56, weight: .bold, design: .rounded))
                    .foregroundStyle(.white)
                    .shadow(color: grade.glow.opacity(0.40), radius: 18)

                Text(grade.subtitle)
                    .font(.subheadline)
                    .foregroundStyle(Color.white.opacity(0.72))
                    .multilineTextAlignment(.center)
                    .padding(.horizontal, 8)

                HStack(spacing: 10) {
                    finaleTag(
                        text: "\(correct) ✓",
                        fg: AppTheme.success,
                        bg: AppTheme.success.opacity(0.18)
                    )
                    finaleTag(
                        text: "\(wrong) ✗",
                        fg: AppTheme.danger,
                        bg: AppTheme.danger.opacity(0.18)
                    )
                }
                .padding(.top, 4)

                VStack(spacing: 10) {
                    if !(practiceMode == .strike && wrong == 0) {
                        Button(action: onAgain) {
                            Text(model.language.t("bombard.again"))
                                .font(.subheadline.weight(.semibold))
                                .foregroundStyle(.white)
                                .frame(maxWidth: .infinity)
                                .frame(height: 48)
                                .background(
                                    RoundedRectangle(cornerRadius: 14, style: .continuous)
                                        .fill(
                                            LinearGradient(
                                                colors: [
                                                    grade.color.opacity(0.95),
                                                    grade.color.opacity(0.65),
                                                ],
                                                startPoint: .topLeading,
                                                endPoint: .bottomTrailing
                                            )
                                        )
                                )
                                .overlay(
                                    RoundedRectangle(cornerRadius: 14, style: .continuous)
                                        .strokeBorder(Color.white.opacity(0.22), lineWidth: 1)
                                )
                                .shadow(color: grade.glow.opacity(0.45), radius: 14, y: 4)
                        }
                        .buttonStyle(.plain)
                    }

                    Button(action: onDone) {
                        Text(model.language.t("bombard.done"))
                            .font(.subheadline.weight(.semibold))
                            .foregroundStyle(
                                practiceMode == .strike && wrong == 0
                                    ? Color.white
                                    : Color.white.opacity(0.88)
                            )
                            .frame(maxWidth: .infinity)
                            .frame(height: practiceMode == .strike && wrong == 0 ? 48 : 46)
                            .background(
                                RoundedRectangle(cornerRadius: 14, style: .continuous)
                                    .fill(
                                        practiceMode == .strike && wrong == 0
                                            ? AnyShapeStyle(
                                                LinearGradient(
                                                    colors: [
                                                        grade.color.opacity(0.95),
                                                        grade.color.opacity(0.65),
                                                    ],
                                                    startPoint: .topLeading,
                                                    endPoint: .bottomTrailing
                                                )
                                            )
                                            : AnyShapeStyle(Color.white.opacity(0.08))
                                    )
                            )
                            .overlay(
                                RoundedRectangle(cornerRadius: 14, style: .continuous)
                                    .strokeBorder(Color.white.opacity(0.16), lineWidth: 1)
                            )
                    }
                    .buttonStyle(.plain)
                }
                .padding(.top, 10)
            }
            .padding(.horizontal, 26)
            .padding(.vertical, 30)
            .frame(maxWidth: 360)
            .background {
                cardShape.fill(
                    LinearGradient(
                        colors: grade.cardColors,
                        startPoint: .topLeading,
                        endPoint: .bottomTrailing
                    )
                )
            }
            .overlay(
                cardShape.strokeBorder(
                    LinearGradient(
                        colors: [
                            grade.color.opacity(0.85),
                            grade.color.opacity(0.25),
                            Color.white.opacity(0.18),
                        ],
                        startPoint: .topLeading,
                        endPoint: .bottomTrailing
                    ),
                    lineWidth: 1.4
                )
            )
            .shadow(color: grade.glow.opacity(0.55), radius: 28, y: 10)
            .shadow(color: .black.opacity(0.55), radius: 24, y: 12)
            .padding(24)
            .scaleEffect(appeared ? 1 : 0.88)
            .opacity(appeared ? 1 : 0)
        }
        .onAppear {
            model.game.releaseDockKeyboard()
            model.chatExpanded = false
            KeyboardDismiss.resign()
            DispatchQueue.main.async { KeyboardDismiss.resign() }
            withAnimation(.spring(response: 0.42, dampingFraction: 0.82)) {
                appeared = true
            }
        }
    }

    private func finaleTag(text: String, fg: Color, bg: Color) -> some View {
        Text(text)
            .font(.system(size: 14, weight: .semibold, design: .rounded))
            .foregroundStyle(fg)
            .padding(.horizontal, 14)
            .padding(.vertical, 7)
            .background(Capsule(style: .continuous).fill(bg))
            .overlay(
                Capsule(style: .continuous)
                    .strokeBorder(fg.opacity(0.40), lineWidth: 1)
            )
    }
}
