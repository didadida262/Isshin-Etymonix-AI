import SwiftUI

/// PC `TransitionPhase`: idle → disappearing → moving → whiteout → navigate.
private enum UnitOpenPhase: Equatable {
    case idle
    case disappearing
    case moving
    case whiteout
}

struct UnitsView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    let library: VocabLibrary

    @State private var units: [UnitSummary] = []
    @State private var sprintIds: Set<Int> = []
    @State private var fullIds: Set<Int> = []
    @State private var perfectCounts: [Int: Int] = [:]
    @State private var loading = true
    @State private var error: String?

    @State private var selectedUnit: UnitSummary?
    @State private var openPhase: UnitOpenPhase = .idle
    @State private var openTask: Task<Void, Never>?
    @State private var displayedTotal = 0
    @State private var countTask: Task<Void, Never>?

    private var isTransitioning: Bool { openPhase != .idle }

    private var title: String {
        library == .ielts
            ? model.language.t("units.ielts")
            : model.language.t("units.weixiaolv")
    }

    private var totalWords: Int {
        units.reduce(0) { $0 + $1.wordCount }
    }

    private var totalWordsLabel: String {
        formatWordCount(totalWords)
    }

    private var displayedTotalLabel: String {
        formatWordCount(displayedTotal)
    }

    private func formatWordCount(_ value: Int) -> String {
        let formatter = NumberFormatter()
        formatter.numberStyle = .decimal
        formatter.locale = Locale(identifier: model.language.lang == .zh ? "zh_CN" : "en_US")
        return formatter.string(from: NSNumber(value: value)) ?? "\(value)"
    }

    var body: some View {
        ZStack {
            AmbientBackground()
            VStack(spacing: 0) {
                header
                content
            }

            // Dim + centered card (PC `moving` / `whiteout`)
            if openPhase == .moving || openPhase == .whiteout, let unit = selectedUnit {
                Color.black.opacity(0.80)
                    .ignoresSafeArea()
                    .transition(.opacity)
                SelectedUnitCenterCard(
                    unit: unit,
                    library: library,
                    tier: completionTier(unit),
                    isWhiteout: openPhase == .whiteout
                )
                .transition(
                    .scale(scale: 0.82).combined(with: .opacity)
                )
            }

            // Full white flash (PC whiteout)
            if openPhase == .whiteout {
                Color.white
                    .ignoresSafeArea()
                    .transition(.opacity)
                    .allowsHitTesting(true)
            }
        }
        .animation(.easeInOut(duration: 0.5), value: openPhase == .moving || openPhase == .whiteout)
        .animation(.easeInOut(duration: 1.2), value: openPhase == .whiteout)
        .navigationBarHidden(true)
        .task { await reload() }
        .onChange(of: loading) { _, isLoading in
            if !isLoading { startTotalCountAnimation() }
        }
        .onAppear {
            // Returning via swipe/back must never keep a stale whiteout/moving overlay.
            resetOpenTransition()
            if !loading { startTotalCountAnimation() }
            // Orphan keyboard from bombard dock must not survive on this page.
            model.game.releaseDockKeyboard()
            model.chatExpanded = false
            KeyboardDismiss.resign()
            DispatchQueue.main.async { KeyboardDismiss.resign() }
        }
        .onDisappear {
            // Cancelled tasks never reach the post-push reset — clear here too.
            resetOpenTransition()
            countTask?.cancel()
            countTask = nil
        }
    }

    private var header: some View {
        HStack(spacing: 8) {
            Button {
                guard !isTransitioning else { return }
                _ = model.goBack()
            } label: {
                Image(systemName: "chevron.left")
                    .font(.body.weight(.semibold))
                    .foregroundStyle(AppTheme.cyan)
                    .frame(width: 28, height: 32)
            }
            .disabled(isTransitioning)

            BrandHeader(title: title, logoSize: 36)
            Spacer(minLength: 8)
            if !loading && totalWords > 0 {
                wordTotalBadge
            }
            ChromeMenu()
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 12)
        .background(Color.black.opacity(0.22))
        .overlay(alignment: .bottom) {
            HeaderBottomRule()
        }
        .opacity(openPhase == .whiteout ? 0 : 1)
    }

    private var wordTotalBadge: some View {
        HStack(alignment: .firstTextBaseline, spacing: 5) {
            Text(model.language.t("units.collected"))
                .font(.system(size: 10, weight: .semibold))
                .tracking(1.1)
                .textCase(.uppercase)
                .foregroundStyle(AppTheme.cyan.opacity(0.80))
            Text(displayedTotalLabel)
                .font(.system(size: 22, weight: .bold, design: .rounded).monospacedDigit())
                .foregroundStyle(Color(red: 1.0, green: 0.84, blue: 0.25))
                .shadow(color: Color(red: 1.0, green: 0.77, blue: 0.19).opacity(0.95), radius: 8)
                .contentTransition(.numericText())
            Text(model.language.t("units.words"))
                .font(.system(size: 10, weight: .semibold))
                .tracking(0.8)
                .textCase(.uppercase)
                .foregroundStyle(AppTheme.cyan.opacity(0.75))
        }
        .padding(.horizontal, 10)
        .padding(.vertical, 5)
        .background(
            RoundedRectangle(cornerRadius: 12, style: .continuous)
                .fill(
                    LinearGradient(
                        colors: [
                            AppTheme.cyan.opacity(0.16),
                            Color.black.opacity(0.55),
                            AppTheme.violet.opacity(0.16),
                        ],
                        startPoint: .topLeading,
                        endPoint: .bottomTrailing
                    )
                )
        )
        .overlay(
            RoundedRectangle(cornerRadius: 12, style: .continuous)
                .strokeBorder(AppTheme.cyan.opacity(0.38), lineWidth: 1)
        )
        .shadow(color: AppTheme.cyan.opacity(0.28), radius: 10)
        .accessibilityLabel(
            "\(model.language.t("units.collected")) \(totalWordsLabel) \(model.language.t("units.words"))"
        )
    }

    @ViewBuilder
    private var content: some View {
        if loading {
            Spacer()
            ProgressView(model.language.t("units.loading"))
                .tint(AppTheme.cyan)
            Spacer()
        } else if let error {
            Spacer()
            VStack(spacing: 12) {
                Text(error).foregroundStyle(AppTheme.danger)
                Button(model.language.t("common.retry")) {
                    Task { await reload() }
                }
            }
            Spacer()
        } else if units.isEmpty {
            Spacer()
            Text(model.language.t("units.empty"))
                .foregroundStyle(AppTheme.textSecondary)
            Spacer()
        } else {
            ScrollView {
                LazyVGrid(
                    columns: [GridItem(.flexible(), spacing: 10), GridItem(.flexible(), spacing: 10)],
                    spacing: 10
                ) {
                    ForEach(units) { unit in
                        unitCard(unit)
                    }
                }
                .padding(16)
                .padding(.bottom, 100)
                // PC: grid fades during disappearing / moving / whiteout
                .opacity(isTransitioning ? 0 : 1)
                .animation(
                    .easeOut(duration: reduceMotion ? 0.15 : 0.8),
                    value: isTransitioning
                )
                .allowsHitTesting(!isTransitioning)
            }
        }
    }

    private func unitCard(_ unit: UnitSummary) -> some View {
        let tier = completionTier(unit)
        let done = tier != .none
        let mastered = tier == .full
        let locked = !unit.unlocked
        let minH: CGFloat = library == .ielts ? 118 : 108
        let accent = mastered ? AppTheme.gold : AppTheme.success

        return Button {
            openUnit(unit)
        } label: {
            NeonCard(
                locked: locked,
                completed: done,
                mastered: mastered,
                cornerRadius: 14,
                minHeight: minH
            ) {
                ZStack {
                    VStack(spacing: 8) {
                        unitIcon(unit: unit, locked: locked, tier: tier)
                            .frame(height: 22)

                        Text(displayTitle(unit))
                            .font(.subheadline.weight(.semibold))
                            .foregroundStyle(
                                locked
                                    ? AppTheme.textSecondary
                                    : mastered
                                        ? Color(red: 1.0, green: 0.96, blue: 0.88)
                                        : done
                                            ? Color(red: 0.88, green: 0.98, blue: 0.93)
                                            : AppTheme.textPrimary
                            )
                            .multilineTextAlignment(.center)
                            .lineLimit(2)
                            .minimumScaleFactor(0.85)
                            .frame(maxWidth: .infinity)

                        if locked {
                            Text(model.language.t("units.locked"))
                                .font(.system(size: 10, weight: .medium))
                                .textCase(.uppercase)
                                .foregroundStyle(AppTheme.textSecondary.opacity(0.75))
                                .frame(height: 14)
                        } else if done {
                            let count = perfectCount(for: unit)
                            HStack(spacing: 6) {
                                Text(
                                    model.language.t(
                                        mastered ? "units.fullCompleted" : "units.completed"
                                    )
                                )
                                .font(.system(size: 10, weight: .medium))
                                .tracking(0.6)
                                .textCase(.uppercase)
                                .foregroundStyle(accent.opacity(0.90))

                                if count > 1 {
                                    Text("×\(count)")
                                        .font(.system(size: 13, weight: .bold, design: .rounded))
                                        .foregroundStyle(Color.black.opacity(0.88))
                                        .padding(.horizontal, 6)
                                        .padding(.vertical, 2)
                                        .background(
                                            Capsule(style: .continuous)
                                                .fill(accent)
                                                .shadow(color: accent.opacity(0.45), radius: 4, y: 1)
                                        )
                                }
                            }
                            .frame(height: 18)
                        } else {
                            Text(" ")
                                .font(.system(size: 10, weight: .medium))
                                .frame(height: 18)
                        }
                    }
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .center)

                    if library == .ielts {
                        Text("\(model.language.t("units.cardNo")) \(String(format: "%02d", unit.unitNo))")
                            .font(.system(size: 12, weight: .bold).monospacedDigit())
                            .tracking(0.4)
                            .foregroundStyle(
                                locked
                                    ? AppTheme.textSecondary
                                    : done
                                        ? accent
                                        : AppTheme.cyan
                            )
                            .shadow(
                                color: locked
                                    ? .clear
                                    : done
                                        ? accent.opacity(0.75)
                                        : AppTheme.cyan.opacity(0.80),
                                radius: 6
                            )
                            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                            .accessibilityLabel(
                                model.language.lang == .zh
                                    ? "第\(unit.unitNo)单元"
                                    : "Unit \(unit.unitNo)"
                            )
                    }

                    if library == .ielts && !locked {
                        Text("\(unit.wordCount) \(model.language.t("units.words"))")
                            .font(.system(size: 10, weight: .medium))
                            .foregroundStyle(
                                done
                                    ? accent.opacity(0.75)
                                    : AppTheme.textSecondary.opacity(0.85)
                            )
                            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottomTrailing)
                    }

                    if done && !locked {
                        Image(systemName: mastered ? "trophy.fill" : "checkmark")
                            .font(.system(size: mastered ? 7 : 8, weight: .bold))
                            .foregroundStyle(.white)
                            .frame(width: 16, height: 16)
                            .background(
                                Circle().fill(
                                    mastered
                                        ? LinearGradient(
                                            colors: [
                                                Color(red: 1.0, green: 0.78, blue: 0.25),
                                                Color(red: 0.95, green: 0.45, blue: 0.12),
                                            ],
                                            startPoint: .topLeading,
                                            endPoint: .bottomTrailing
                                        )
                                        : LinearGradient(
                                            colors: [AppTheme.success, AppTheme.success],
                                            startPoint: .top,
                                            endPoint: .bottom
                                        )
                                )
                            )
                            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topTrailing)
                            .offset(x: 2, y: -4)
                    }
                }
            }
        }
        .buttonStyle(PressScaleButtonStyle())
        .disabled(locked || isTransitioning)
    }

    @ViewBuilder
    private func unitIcon(unit: UnitSummary, locked: Bool, tier: UnitCompletionTier) -> some View {
        let color: Color = {
            if locked { return AppTheme.textSecondary.opacity(0.70) }
            switch tier {
            case .full: return AppTheme.gold.opacity(0.95)
            case .sprint: return AppTheme.success.opacity(0.90)
            case .none: return AppTheme.textSecondary
            }
        }()
        if locked {
            Image(systemName: "lock.fill")
                .font(.system(size: 16, weight: .semibold))
                .foregroundStyle(color)
        } else if library == .ielts {
            Image(systemName: IeltsUnitIcon.systemName(for: unit.unitNo))
                .font(.system(size: 16, weight: .semibold))
                .foregroundStyle(color)
        } else {
            Image(systemName: tier == .none ? "wand.and.stars" : tier == .full ? "trophy.fill" : "checkmark.circle.fill")
                .font(.system(size: 16, weight: .semibold))
                .foregroundStyle(color)
        }
    }

    private func displayTitle(_ unit: UnitSummary) -> String {
        guard library == .ielts else { return unit.title }
        return IeltsUnitTitle.display(
            unitNo: unit.unitNo,
            fallback: unit.title,
            lang: model.language.lang
        )
    }

    private func idsContain(_ set: Set<Int>, unit: UnitSummary) -> Bool {
        let studyId = StudyUnitID.resolve(unitNo: unit.unitNo, library: library, contentId: unit.id)
        return set.contains(unit.id) || set.contains(studyId) || set.contains(unit.unitNo)
    }

    private func completionTier(_ unit: UnitSummary) -> UnitCompletionTier {
        if idsContain(fullIds, unit: unit) { return .full }
        if idsContain(sprintIds, unit: unit) { return .sprint }
        return .none
    }

    private func perfectCount(for unit: UnitSummary) -> Int {
        let studyId = StudyUnitID.resolve(unitNo: unit.unitNo, library: library, contentId: unit.id)
        return perfectCounts[unit.id]
            ?? perfectCounts[studyId]
            ?? perfectCounts[unit.unitNo]
            ?? 0
    }

    /// PC timings: disappear 0 → move 800ms → whiteout 1800ms → navigate 3000ms.
    @MainActor
    private func openUnit(_ unit: UnitSummary) {
        guard unit.unlocked, !isTransitioning else { return }
        openTask?.cancel()
        selectedUnit = unit
        openPhase = .disappearing
        // Overlap network with the transition so BombardView rarely waits.
        model.prefetchUnit(unitNo: unit.unitNo, library: library)

        let disappearNs: UInt64 = reduceMotion ? 80_000_000 : 800_000_000
        let moveNs: UInt64 = reduceMotion ? 160_000_000 : 1_800_000_000
        let navigateNs: UInt64 = reduceMotion ? 280_000_000 : 3_000_000_000

        openTask = Task { @MainActor in
            try? await Task.sleep(nanoseconds: disappearNs)
            guard !Task.isCancelled else { return }
            withAnimation(.spring(response: 0.55, dampingFraction: 0.82)) {
                openPhase = .moving
            }

            try? await Task.sleep(nanoseconds: moveNs - disappearNs)
            guard !Task.isCancelled else { return }
            withAnimation(.easeInOut(duration: reduceMotion ? 0.2 : 1.2)) {
                openPhase = .whiteout
            }

            try? await Task.sleep(nanoseconds: navigateNs - moveNs)
            guard !Task.isCancelled else { return }

            var tx = Transaction()
            tx.disablesAnimations = true
            withTransaction(tx) {
                model.pushRoute(.bombard(unitNo: unit.unitNo, library: library))
            }

            // Reset immediately. Waiting after push is unsafe: onDisappear cancels
            // this task, leaving whiteout stuck — swipe-back then shows a blank page.
            resetOpenTransition(cancelTask: false)
        }
    }

    @MainActor
    private func resetOpenTransition(cancelTask: Bool = true) {
        if cancelTask {
            openTask?.cancel()
            openTask = nil
        }
        openPhase = .idle
        selectedUnit = nil
    }

    @MainActor
    private func reload() async {
        loading = true
        error = nil
        defer { loading = false }
        do {
            let token = try await model.auth.getAccessToken()
            async let list = ContentAPI.fetchUnits(accessToken: token, library: library)
            async let today = StudyAPI.fetchTodayCompletedUnits(accessToken: token)
            let (unitList, completed) = try await (list, today)
            units = unitList.items
            if let completed {
                let sprint = completed.sprintUnitIds
                let full = completed.fullUnitIds
                if sprint.isEmpty && full.isEmpty && !completed.unitIds.isEmpty {
                    sprintIds = Set(completed.unitIds)
                    fullIds = []
                } else {
                    sprintIds = Set(sprint)
                    fullIds = Set(full)
                }
                perfectCounts = completed.unitPerfectCounts
            } else {
                sprintIds = []
                fullIds = []
                perfectCounts = [:]
            }
        } catch {
            self.error = error.localizedDescription
        }
    }

    @MainActor
    private func startTotalCountAnimation() {
        countTask?.cancel()
        let target = totalWords
        guard target > 0 else {
            displayedTotal = 0
            return
        }
        if reduceMotion {
            displayedTotal = target
            return
        }
        displayedTotal = 0
        countTask = Task { @MainActor in
            let steps = 42
            let stepNs: UInt64 = 1_400_000_000 / UInt64(steps)
            for step in 1...steps {
                try? await Task.sleep(nanoseconds: stepNs)
                if Task.isCancelled { return }
                let t = Double(step) / Double(steps)
                let eased = 1 - pow(1 - t, 3)
                displayedTotal = Int((Double(target) * eased).rounded())
            }
            displayedTotal = target
        }
    }
}

/// PC `SelectedCardCenter` — large neon card floating in the middle.
private struct SelectedUnitCenterCard: View {
    let unit: UnitSummary
    let library: VocabLibrary
    let tier: UnitCompletionTier
    let isWhiteout: Bool

    @Environment(AppModel.self) private var model
    @State private var pulse = false

    var body: some View {
        VStack(spacing: 12) {
            centerIcon
                .font(.system(size: 32, weight: .semibold))
                .foregroundStyle(AppTheme.cyan)

            if library == .ielts {
                Text("\(model.language.t("units.cardNo")) \(String(format: "%02d", unit.unitNo))")
                    .font(.system(size: 13, weight: .bold).monospacedDigit())
                    .tracking(0.4)
                    .foregroundStyle(AppTheme.cyan)
                    .shadow(color: AppTheme.cyan.opacity(0.80), radius: 8)
            }

            Text(
                library == .ielts
                    ? IeltsUnitTitle.display(
                        unitNo: unit.unitNo,
                        fallback: unit.title,
                        lang: model.language.lang
                    )
                    : unit.title
            )
                .font(.title3.weight(.bold))
                .foregroundStyle(.white)
                .multilineTextAlignment(.center)
                .lineLimit(3)
                .minimumScaleFactor(0.8)
                .shadow(
                    color: isWhiteout
                        ? .white.opacity(0.95)
                        : AppTheme.cyan.opacity(pulse ? 0.75 : 0.35),
                    radius: isWhiteout ? 24 : (pulse ? 18 : 10)
                )
        }
        .padding(24)
        .frame(width: 176, height: 176)
        .background {
            RoundedRectangle(cornerRadius: 20, style: .continuous)
                .fill(
                    LinearGradient(
                        colors: [
                            Color(red: 0.18, green: 0.08, blue: 0.32).opacity(0.85),
                            Color(red: 0.04, green: 0.04, blue: 0.06).opacity(0.95),
                            Color(red: 0.02, green: 0.18, blue: 0.22).opacity(0.80),
                        ],
                        startPoint: .topLeading,
                        endPoint: .bottomTrailing
                    )
                )
        }
        .overlay(
            RoundedRectangle(cornerRadius: 20, style: .continuous)
                .strokeBorder(AppTheme.cyan.opacity(0.60), lineWidth: 1.2)
        )
        .shadow(color: AppTheme.cyan.opacity(0.45), radius: 28, y: 0)
        .shadow(color: AppTheme.violet.opacity(0.35), radius: 40, y: 8)
        .scaleEffect(1.12)
        .onAppear {
            withAnimation(.easeInOut(duration: 1.5).repeatForever(autoreverses: true)) {
                pulse = true
            }
        }
    }

    @ViewBuilder
    private var centerIcon: some View {
        if library == .ielts {
            Image(systemName: IeltsUnitIcon.systemName(for: unit.unitNo))
        } else {
            switch tier {
            case .full:
                Image(systemName: "trophy.fill")
            case .sprint:
                Image(systemName: "checkmark.circle.fill")
            case .none:
                Image(systemName: "wand.and.stars")
            }
        }
    }
}
