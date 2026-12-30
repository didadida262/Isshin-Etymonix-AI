import SwiftUI
import UIKit

struct StudyLogSheet: View {
    @Environment(AppModel.self) private var model
    @State private var rounds: [StudyRound] = []
    @State private var loading = true
    @State private var error: String?
    @State private var selected: StudyRound?
    @State private var answers: [AnswerLog] = []
    @State private var loadingAnswers = false
    @State private var exportingRoundId: String?
    @State private var exportHint: String?
    @State private var shareFile: ShareFile?

    var body: some View {
        ZStack {
            AppModal(
                title: model.language.t("studyLog.title"),
                maxHeight: 560,
                onClose: { model.showStudyLog = false }
            ) {
                Group {
                    if loading {
                        AppLoadingView(
                            title: model.language.t("studyLog.loading"),
                            hint: model.language.t("studyLog.loading.hint"),
                            compact: true
                        )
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
                        VStack(spacing: 0) {
                            if let exportHint {
                                Text(exportHint)
                                    .font(.system(size: 11))
                                    .foregroundStyle(Color(red: 0.99, green: 0.80, blue: 0.45))
                                    .frame(maxWidth: .infinity)
                                    .padding(.vertical, 6)
                            }
                            ScrollView {
                                LazyVStack(spacing: 10) {
                                    ForEach(rounds) { round in
                                        StudyRoundRow(
                                            round: round,
                                            lang: model.language.lang,
                                            exporting: exportingRoundId == round.id,
                                            onOpen: {
                                                selected = round
                                                Task { await loadAnswers(round.id) }
                                            },
                                            onExport: {
                                                Task { await exportWrong(round) }
                                            }
                                        )
                                    }
                                }
                                .padding(16)
                            }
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
                        AppLoadingView(
                            title: model.language.t("studyLog.loading"),
                            hint: model.language.t("studyLog.loading.hint"),
                            compact: true
                        )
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
        .sheet(item: $shareFile) { file in
            ActivityShareSheet(items: [file.url])
        }
    }

    @MainActor
    private func loadRounds() async {
        loading = true
        defer { loading = false }
        do {
            let token = try await model.auth.getAccessToken()
            let items = await StudyAPI.fetchRounds(accessToken: token)?.items ?? []
            // Hide unfinished rounds and 5-question practice runs.
            rounds = items.filter { $0.endedAt != nil && $0.maxRounds > 5 }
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

    @MainActor
    private func exportWrong(_ round: StudyRound) async {
        guard exportingRoundId == nil else { return }
        if round.wrongCount <= 0 {
            exportHint = model.language.t("studyLog.exportEmpty")
            return
        }
        exportingRoundId = round.id
        exportHint = nil
        defer { exportingRoundId = nil }
        do {
            let token = try await model.auth.getAccessToken()
            let lang = model.language.lang == .zh ? "zh" : "en"
            guard let url = await StudyAPI.downloadWrongWordsDoc(
                accessToken: token,
                roundId: round.id,
                lang: lang
            ) else {
                exportHint = model.language.t("studyLog.exportFailed")
                return
            }
            shareFile = ShareFile(url: url)
        } catch {
            exportHint = model.language.t("studyLog.exportFailed")
        }
    }
}

private struct ShareFile: Identifiable {
    let url: URL
    var id: String { url.absoluteString }
}

private struct ActivityShareSheet: UIViewControllerRepresentable {
    let items: [Any]

    func makeUIViewController(context: Context) -> UIActivityViewController {
        UIActivityViewController(activityItems: items, applicationActivities: nil)
    }

    func updateUIViewController(_ uiViewController: UIActivityViewController, context: Context) {}
}

// MARK: - Round row (PC RoundRow)

private struct StudyRoundRow: View {
    @Environment(AppModel.self) private var model
    let round: StudyRound
    let lang: AppLanguage
    let exporting: Bool
    let onOpen: () -> Void
    let onExport: () -> Void

    private var total: Int { round.correctCount + round.wrongCount }
    private var accuracyPct: Int? {
        guard total > 0 else { return nil }
        return Int((Double(round.correctCount) / Double(total) * 100).rounded())
    }
    private var canExport: Bool { round.wrongCount > 0 }

    private func unitTitle(_ unitNo: Int) -> String {
        lang == .zh ? "第\(unitNo)单元" : "Unit \(unitNo)"
    }

    var body: some View {
        VStack(spacing: 0) {
            Button(action: onOpen) {
                HStack(alignment: .center, spacing: 10) {
                    Text(unitTitle(StudyUnitID.displayNo(round.unitId)))
                        .font(.system(size: 20, weight: .bold, design: .rounded))
                        .foregroundStyle(Color(red: 0.65, green: 0.95, blue: 0.99))
                        .shadow(color: Color(red: 0.13, green: 0.83, blue: 0.93).opacity(0.50), radius: 8)
                        .frame(maxWidth: .infinity, alignment: .leading)

                    scoreBlock

                    if let pct = accuracyPct {
                        accuracyBlock(pct)
                    }
                }
                .padding(.horizontal, 14)
                .padding(.vertical, 12)
            }
            .buttonStyle(.plain)

            HStack(spacing: 8) {
                Button(action: onOpen) {
                    HStack {
                        Text("\(round.answerCount ?? total) \(model.language.t("studyLog.answers"))")
                        Spacer(minLength: 8)
                        Text(formatTime(round.startedAt))
                    }
                    .font(.system(size: 11))
                    .foregroundStyle(Color(red: 0.63, green: 0.63, blue: 0.67))
                    .padding(.leading, 14)
                    .padding(.vertical, 8)
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
                .buttonStyle(.plain)

                Button(action: onExport) {
                    Group {
                        if exporting {
                            AppLoadingIndicator(size: 16)
                        } else {
                            Image(systemName: "arrow.down.to.line")
                                .font(.system(size: 13, weight: .semibold))
                        }
                    }
                    .foregroundStyle(
                        canExport
                            ? Color(red: 0.13, green: 0.83, blue: 0.93)
                            : Color(red: 0.55, green: 0.55, blue: 0.58)
                    )
                    .frame(width: 28, height: 28)
                }
                .buttonStyle(.plain)
                .disabled(!canExport || exporting)
                .opacity(canExport ? 1 : 0.30)
                .padding(.trailing, 8)
                .accessibilityLabel(
                    canExport
                        ? model.language.t("studyLog.exportWrong")
                        : model.language.t("studyLog.exportEmpty")
                )
            }
            .overlay(alignment: .top) {
                Rectangle()
                    .fill(Color.white.opacity(0.08))
                    .frame(height: 1)
            }
        }
        .background(Color.white.opacity(0.04))
        .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 12, style: .continuous)
                .strokeBorder(Color.white.opacity(0.10), lineWidth: 1)
        )
    }

    private var scoreBlock: some View {
        HStack(spacing: 0) {
            VStack(spacing: 2) {
                Text("\(round.correctCount)")
                    .font(.system(size: 18, weight: .bold, design: .rounded))
                    .foregroundStyle(Color(red: 0.65, green: 0.95, blue: 0.82))
                    .monospacedDigit()
                Text(model.language.t("studyLog.hit"))
                    .font(.system(size: 10, weight: .medium))
                    .textCase(.uppercase)
                    .foregroundStyle(Color(red: 0.43, green: 0.91, blue: 0.72))
            }
            .frame(minWidth: 48)
            .padding(.vertical, 6)
            .padding(.horizontal, 8)
            .background(Color(red: 0.06, green: 0.73, blue: 0.51).opacity(0.25))

            Rectangle()
                .fill(Color(red: 0.20, green: 0.83, blue: 0.60).opacity(0.30))
                .frame(width: 1)

            VStack(spacing: 2) {
                Text("\(round.wrongCount)")
                    .font(.system(size: 18, weight: .bold, design: .rounded))
                    .foregroundStyle(Color(red: 1.0, green: 0.79, blue: 0.79))
                    .monospacedDigit()
                Text(model.language.t("studyLog.miss"))
                    .font(.system(size: 10, weight: .medium))
                    .textCase(.uppercase)
                    .foregroundStyle(Color(red: 0.99, green: 0.65, blue: 0.65))
            }
            .frame(minWidth: 48)
            .padding(.vertical, 6)
            .padding(.horizontal, 8)
            .background(Color(red: 0.94, green: 0.27, blue: 0.27).opacity(0.25))
        }
        .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 8, style: .continuous)
                .strokeBorder(Color.white.opacity(0.10), lineWidth: 1)
        )
        .background(
            RoundedRectangle(cornerRadius: 8, style: .continuous)
                .fill(Color(red: 0.035, green: 0.035, blue: 0.04).opacity(0.70))
        )
        .shadow(color: Color(red: 0.20, green: 0.83, blue: 0.60).opacity(0.28), radius: 8)
    }

    private func accuracyBlock(_ pct: Int) -> some View {
        let style = accuracyStyle(pct)
        return VStack(spacing: 2) {
            Text("\(pct)%")
                .font(.system(size: 18, weight: .bold, design: .rounded))
                .foregroundStyle(style.fg)
                .monospacedDigit()
            Text(model.language.t("studyLog.accuracy"))
                .font(.system(size: 9, weight: .medium))
                .textCase(.uppercase)
                .foregroundStyle(style.label)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
        }
        .frame(minWidth: 52)
        .padding(.vertical, 6)
        .padding(.horizontal, 6)
        .background(style.bg)
        .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 8, style: .continuous)
                .strokeBorder(style.border, lineWidth: 1)
        )
        .shadow(color: style.glow, radius: 8)
    }

    private func accuracyStyle(_ pct: Int) -> (fg: Color, label: Color, bg: Color, border: Color, glow: Color) {
        if pct >= 90 {
            return (
                Color(red: 0.65, green: 0.95, blue: 0.82),
                Color(red: 0.43, green: 0.91, blue: 0.72),
                Color(red: 0.06, green: 0.73, blue: 0.51).opacity(0.30),
                Color(red: 0.43, green: 0.91, blue: 0.72).opacity(0.70),
                Color(red: 0.20, green: 0.83, blue: 0.60).opacity(0.45)
            )
        }
        if pct >= 80 {
            return (
                Color(red: 0.65, green: 0.95, blue: 0.99),
                Color(red: 0.40, green: 0.91, blue: 0.98),
                Color(red: 0.02, green: 0.71, blue: 0.83).opacity(0.30),
                Color(red: 0.40, green: 0.91, blue: 0.98).opacity(0.70),
                Color(red: 0.13, green: 0.83, blue: 0.93).opacity(0.42)
            )
        }
        if pct >= 60 {
            return (
                Color(red: 1.0, green: 0.84, blue: 0.67),
                Color(red: 0.99, green: 0.73, blue: 0.45),
                Color(red: 0.98, green: 0.45, blue: 0.09).opacity(0.30),
                Color(red: 0.99, green: 0.73, blue: 0.45).opacity(0.70),
                Color(red: 0.98, green: 0.57, blue: 0.24).opacity(0.42)
            )
        }
        return (
            Color(red: 1.0, green: 0.80, blue: 0.84),
            Color(red: 0.99, green: 0.64, blue: 0.69),
            Color(red: 0.96, green: 0.25, blue: 0.37).opacity(0.30),
            Color(red: 0.99, green: 0.64, blue: 0.69).opacity(0.70),
            Color(red: 0.96, green: 0.25, blue: 0.37).opacity(0.42)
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
        .background(Color.white.opacity(0.04))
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
