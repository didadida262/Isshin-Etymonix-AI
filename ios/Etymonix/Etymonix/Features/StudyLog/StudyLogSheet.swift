import SwiftUI

struct StudyLogSheet: View {
    @Environment(AppModel.self) private var model
    @State private var rounds: [StudyRound] = []
    @State private var loading = true
    @State private var error: String?
    @State private var selected: StudyRound?
    @State private var answers: [AnswerLog] = []
    @State private var loadingAnswers = false

    var body: some View {
        ZStack {
            AppModal(
                title: model.language.t("studyLog.title"),
                maxHeight: 560,
                onClose: { model.showStudyLog = false }
            ) {
                Group {
                    if loading {
                        ProgressView()
                            .tint(AppTheme.cyan)
                            .frame(maxWidth: .infinity, maxHeight: .infinity)
                    } else if let error {
                        Text(error)
                            .foregroundStyle(AppTheme.danger)
                            .padding()
                            .frame(maxWidth: .infinity, maxHeight: .infinity)
                    } else if rounds.isEmpty {
                        Text(model.language.t("studyLog.empty"))
                            .font(.subheadline)
                            .foregroundStyle(AppTheme.textSecondary)
                            .multilineTextAlignment(.center)
                            .padding(24)
                            .frame(maxWidth: .infinity, maxHeight: .infinity)
                    } else {
                        ScrollView {
                            LazyVStack(spacing: 10) {
                                ForEach(rounds) { round in
                                    StudyRoundRow(
                                        round: round,
                                        lang: model.language.lang
                                    ) {
                                        selected = round
                                        Task { await loadAnswers(round.id) }
                                    }
                                }
                            }
                            .padding(16)
                        }
                    }
                }
            }

            if let selected {
                AppNestedModal(
                    title: model.language.t("studyLog.detail"),
                    maxHeight: 520,
                    onClose: { self.selected = nil }
                ) {
                    if loadingAnswers {
                        ProgressView()
                            .tint(AppTheme.cyan)
                            .frame(maxWidth: .infinity, maxHeight: .infinity)
                    } else if answers.isEmpty {
                        Text(model.language.t("studyLog.emptyAnswers"))
                            .foregroundStyle(AppTheme.textSecondary)
                            .padding()
                            .frame(maxWidth: .infinity, maxHeight: .infinity)
                    } else {
                        ScrollView {
                            LazyVStack(alignment: .leading, spacing: 10) {
                                ForEach(answers) { a in
                                    StudyAnswerCard(answer: a, lang: model.language.lang)
                                }
                            }
                            .padding(16)
                        }
                    }
                }
            }
        }
        .task { await loadRounds() }
    }

    @MainActor
    private func loadRounds() async {
        loading = true
        defer { loading = false }
        do {
            let token = try await model.auth.getAccessToken()
            rounds = await StudyAPI.fetchRounds(accessToken: token)?.items ?? []
        } catch {
            self.error = error.localizedDescription
        }
    }

    @MainActor
    private func loadAnswers(_ roundId: String) async {
        loadingAnswers = true
        defer { loadingAnswers = false }
        do {
            let token = try await model.auth.getAccessToken()
            answers = await StudyAPI.fetchRoundAnswers(accessToken: token, roundId: roundId)?.items ?? []
        } catch {
            answers = []
        }
    }
}

// MARK: - Round row (PC RoundRow)

private struct StudyRoundRow: View {
    @Environment(AppModel.self) private var model
    let round: StudyRound
    let lang: AppLanguage
    let onOpen: () -> Void

    private var total: Int { round.correctCount + round.wrongCount }
    private var accuracyPct: Int? {
        guard total > 0 else { return nil }
        return Int((Double(round.correctCount) / Double(total) * 100).rounded())
    }

    var body: some View {
        Button(action: onOpen) {
            HStack(alignment: .center, spacing: 10) {
                VStack(alignment: .leading, spacing: 6) {
                    HStack(spacing: 6) {
                        Text(formatTime(round.startedAt))
                        Text("·")
                        Text("Unit \(round.unitId)")
                    }
                    .font(.system(size: 11))
                    .foregroundStyle(Color(red: 0.45, green: 0.45, blue: 0.48))
                    .lineLimit(1)

                    Text("\(round.answerCount ?? total) \(model.language.t("studyLog.answers"))")
                        .font(.system(size: 12))
                        .foregroundStyle(Color(red: 0.45, green: 0.45, blue: 0.48))
                }
                .frame(maxWidth: .infinity, alignment: .leading)

                scoreBlock

                if let pct = accuracyPct {
                    accuracyBlock(pct)
                }

                Image(systemName: "chevron.right")
                    .font(.system(size: 11, weight: .bold))
                    .foregroundStyle(Color(red: 0.45, green: 0.45, blue: 0.48))
            }
            .padding(14)
            .background(Color.white.opacity(0.03))
            .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: 12, style: .continuous)
                    .strokeBorder(Color.white.opacity(0.10), lineWidth: 1)
            )
        }
        .buttonStyle(.plain)
    }

    private var scoreBlock: some View {
        HStack(spacing: 0) {
            VStack(spacing: 2) {
                Text("\(round.correctCount)")
                    .font(.system(size: 18, weight: .bold, design: .rounded))
                    .foregroundStyle(Color(red: 0.55, green: 0.95, blue: 0.70))
                    .monospacedDigit()
                Text(model.language.t("studyLog.hit"))
                    .font(.system(size: 10, weight: .medium))
                    .textCase(.uppercase)
                    .foregroundStyle(AppTheme.success.opacity(0.80))
            }
            .frame(minWidth: 48)
            .padding(.vertical, 6)
            .padding(.horizontal, 8)
            .background(AppTheme.success.opacity(0.10))

            Rectangle()
                .fill(Color.white.opacity(0.10))
                .frame(width: 1)

            VStack(spacing: 2) {
                Text("\(round.wrongCount)")
                    .font(.system(size: 18, weight: .bold, design: .rounded))
                    .foregroundStyle(Color(red: 1.0, green: 0.55, blue: 0.55))
                    .monospacedDigit()
                Text(model.language.t("studyLog.miss"))
                    .font(.system(size: 10, weight: .medium))
                    .textCase(.uppercase)
                    .foregroundStyle(AppTheme.danger.opacity(0.80))
            }
            .frame(minWidth: 48)
            .padding(.vertical, 6)
            .padding(.horizontal, 8)
            .background(AppTheme.danger.opacity(0.10))
        }
        .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 12, style: .continuous)
                .strokeBorder(Color.white.opacity(0.10), lineWidth: 1)
        )
        .background(
            RoundedRectangle(cornerRadius: 12, style: .continuous)
                .fill(Color(red: 0.035, green: 0.035, blue: 0.04).opacity(0.80))
        )
    }

    private func accuracyBlock(_ pct: Int) -> some View {
        let style = accuracyStyle(pct)
        return VStack(spacing: 2) {
            Text("\(pct)%")
                .font(.system(size: 16, weight: .bold, design: .rounded))
                .foregroundStyle(style.fg)
                .monospacedDigit()
            Text(model.language.t("studyLog.accuracy"))
                .font(.system(size: 9, weight: .medium))
                .textCase(.uppercase)
                .foregroundStyle(style.fg.opacity(0.9))
                .lineLimit(1)
                .minimumScaleFactor(0.7)
        }
        .frame(minWidth: 52)
        .padding(.vertical, 6)
        .padding(.horizontal, 6)
        .background(style.bg)
        .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 12, style: .continuous)
                .strokeBorder(style.border, lineWidth: 1)
        )
        .shadow(color: style.glow, radius: 8)
    }

    private func accuracyStyle(_ pct: Int) -> (fg: Color, bg: Color, border: Color, glow: Color) {
        if pct >= 100 {
            return (
                Color(red: 0.99, green: 0.88, blue: 0.55),
                Color(red: 0.96, green: 0.75, blue: 0.15).opacity(0.20),
                Color(red: 0.96, green: 0.75, blue: 0.15).opacity(0.55),
                Color(red: 0.98, green: 0.75, blue: 0.15).opacity(0.35)
            )
        }
        if pct < 60 {
            return (
                Color(red: 1.0, green: 0.75, blue: 0.80),
                Color(red: 0.95, green: 0.25, blue: 0.40).opacity(0.20),
                Color(red: 0.95, green: 0.35, blue: 0.45).opacity(0.55),
                Color(red: 0.95, green: 0.25, blue: 0.40).opacity(0.30)
            )
        }
        return (
            Color(red: 0.55, green: 0.95, blue: 0.70),
            AppTheme.success.opacity(0.15),
            AppTheme.success.opacity(0.45),
            .clear
        )
    }

    private func formatTime(_ iso: String) -> String {
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        var date = formatter.date(from: iso)
        if date == nil {
            formatter.formatOptions = [.withInternetDateTime]
            date = formatter.date(from: iso)
        }
        guard let date else { return iso }
        let out = DateFormatter()
        out.locale = Locale(identifier: lang == .zh ? "zh_CN" : "en_US")
        out.dateFormat = lang == .zh ? "M月d日 HH:mm" : "MMM d, HH:mm"
        return out.string(from: date)
    }
}

// MARK: - Answer card (PC AnswerCard)

private struct StudyAnswerCard: View {
    @Environment(AppModel.self) private var model
    let answer: AnswerLog
    let lang: AppLanguage

    private var ok: Bool {
        answer.verdict.contains("正确") || answer.verdict.lowercased().contains("correct")
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(spacing: 6) {
                Text(lang == .zh ? "第 \(answer.roundNo) 题" : "Q\(answer.roundNo)")
                Text("·")
                Text(formatTime(answer.createdAt))
                Spacer(minLength: 4)
                Text(ok ? model.language.t("studyLog.correct") : model.language.t("studyLog.wrong"))
                    .font(.system(size: 10, weight: .medium))
                    .foregroundStyle(ok ? Color(red: 0.55, green: 0.95, blue: 0.70) : Color(red: 1.0, green: 0.55, blue: 0.55))
                    .padding(.horizontal, 6)
                    .padding(.vertical, 2)
                    .background(
                        RoundedRectangle(cornerRadius: 6, style: .continuous)
                            .fill(ok ? AppTheme.success.opacity(0.10) : AppTheme.danger.opacity(0.10))
                    )
                    .overlay(
                        RoundedRectangle(cornerRadius: 6, style: .continuous)
                            .strokeBorder(
                                ok ? AppTheme.success.opacity(0.35) : AppTheme.danger.opacity(0.35),
                                lineWidth: 1
                            )
                    )
            }
            .font(.system(size: 11))
            .foregroundStyle(Color(red: 0.45, green: 0.45, blue: 0.48))

            Text(answer.word)
                .font(.system(size: 16, weight: .semibold, design: .rounded))
                .foregroundStyle(Color(red: 0.90, green: 0.98, blue: 1.0))

            if !answer.root.isEmpty {
                Text("\(model.language.t("studyLog.root")): \(answer.root)\(answer.rootMeaning.isEmpty ? "" : " · \(answer.rootMeaning)")")
                    .font(.caption)
                    .foregroundStyle(AppTheme.cyan.opacity(0.90))
            }

            if !answer.definition.isEmpty {
                Text("\(model.language.t("studyLog.definition")): \(answer.definition)")
                    .font(.caption)
                    .foregroundStyle(Color(red: 0.45, green: 0.45, blue: 0.48))
            }

            Rectangle()
                .fill(Color.white.opacity(0.06))
                .frame(height: 1)
                .padding(.top, 4)

            VStack(alignment: .leading, spacing: 8) {
                VStack(alignment: .leading, spacing: 2) {
                    Text(model.language.t("studyLog.yourAnswer"))
                        .font(.system(size: 10))
                        .textCase(.uppercase)
                        .tracking(0.6)
                        .foregroundStyle(Color(red: 0.38, green: 0.38, blue: 0.40))
                    Text(answer.userExplanation.isEmpty ? "—" : answer.userExplanation)
                        .font(.subheadline)
                        .foregroundStyle(Color(red: 0.90, green: 0.90, blue: 0.92))
                }

                if !answer.feedback.isEmpty {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(model.language.t("studyLog.feedback"))
                            .font(.system(size: 10))
                            .textCase(.uppercase)
                            .tracking(0.6)
                            .foregroundStyle(Color(red: 0.38, green: 0.38, blue: 0.40))
                        Text(answer.feedback)
                            .font(.subheadline)
                            .foregroundStyle(Color(red: 0.82, green: 0.82, blue: 0.85))
                    }
                }
            }
        }
        .padding(14)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Color.white.opacity(0.03))
        .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 12, style: .continuous)
                .strokeBorder(Color.white.opacity(0.10), lineWidth: 1)
        )
    }

    private func formatTime(_ iso: String) -> String {
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        var date = formatter.date(from: iso)
        if date == nil {
            formatter.formatOptions = [.withInternetDateTime]
            date = formatter.date(from: iso)
        }
        guard let date else { return iso }
        let out = DateFormatter()
        out.locale = Locale(identifier: lang == .zh ? "zh_CN" : "en_US")
        out.dateFormat = lang == .zh ? "M月d日 HH:mm" : "MMM d, HH:mm"
        return out.string(from: date)
    }
}
