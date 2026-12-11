import SwiftUI

struct UnitsView: View {
    @Environment(AppModel.self) private var model
    let library: VocabLibrary

    @State private var units: [UnitSummary] = []
    @State private var completedIds: Set<Int> = []
    @State private var loading = true
    @State private var error: String?

    private var title: String {
        library == .ielts
            ? model.language.t("units.ielts")
            : model.language.t("units.weixiaolv")
    }

    var body: some View {
        ZStack {
            AmbientBackground()
            VStack(spacing: 0) {
                header
                content
            }
        }
        .navigationBarHidden(true)
        .task { await reload() }
    }

    private var header: some View {
        HStack(spacing: 8) {
            Button {
                model.path.removeLast()
            } label: {
                Image(systemName: "chevron.left")
                    .font(.body.weight(.semibold))
                    .foregroundStyle(AppTheme.cyan)
                    .frame(width: 28, height: 32)
            }
            BrandHeader(title: title, logoSize: 36)
            Spacer(minLength: 8)
            ChromeMenu()
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 12)
        .background(Color.black.opacity(0.22))
        .overlay(alignment: .bottom) {
            HeaderBottomRule()
        }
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
            }
        }
    }

    private func unitCard(_ unit: UnitSummary) -> some View {
        // Study ids: IELTS = 1000+unitNo (= unit.id); 韦小绿 = unit_no.
        // Also accept bare unitNo so older iOS rounds still highlight on this device.
        let studyId = StudyUnitID.resolve(unitNo: unit.unitNo, library: library, contentId: unit.id)
        let done = completedIds.contains(unit.id)
            || completedIds.contains(studyId)
            || completedIds.contains(unit.unitNo)
        let locked = !unit.unlocked
        let minH: CGFloat = library == .ielts ? 118 : 108

        return Button {
            guard !locked else { return }
            model.path.append(.bombard(unitNo: unit.unitNo, library: library))
        } label: {
            NeonCard(locked: locked, completed: done, cornerRadius: 14, minHeight: minH) {
                ZStack(alignment: .topTrailing) {
                    VStack(spacing: 10) {
                        unitIcon(unit: unit, locked: locked, done: done)
                            .frame(height: 22)

                        Text(unit.title)
                            .font(.subheadline.weight(.semibold))
                            .foregroundStyle(
                                locked
                                    ? AppTheme.textSecondary
                                    : done
                                        ? Color(red: 0.88, green: 0.98, blue: 0.93)
                                        : AppTheme.textPrimary
                            )
                            .multilineTextAlignment(.center)
                            .lineLimit(2)
                            .minimumScaleFactor(0.85)
                            .frame(maxWidth: .infinity)

                        // Status line — completed only (keeps height stable)
                        Text(done && !locked ? model.language.t("units.completed") : " ")
                            .font(.system(size: 10, weight: .medium))
                            .tracking(0.6)
                            .textCase(.uppercase)
                            .foregroundStyle(done && !locked ? AppTheme.success.opacity(0.85) : .clear)
                            .frame(height: 14)

                        if library == .ielts && !locked {
                            Text("\(unit.wordCount) \(model.language.t("units.words"))")
                                .font(.system(size: 10, weight: .medium))
                                .foregroundStyle(
                                    done
                                        ? AppTheme.success.opacity(0.70)
                                        : AppTheme.textSecondary.opacity(0.85)
                                )
                        } else if locked {
                            Text(model.language.t("units.locked"))
                                .font(.system(size: 10, weight: .medium))
                                .textCase(.uppercase)
                                .foregroundStyle(AppTheme.textSecondary.opacity(0.75))
                        }
                    }

                    if done && !locked {
                        Image(systemName: "checkmark")
                            .font(.system(size: 8, weight: .bold))
                            .foregroundStyle(.white)
                            .frame(width: 16, height: 16)
                            .background(Circle().fill(AppTheme.success))
                            .offset(x: 2, y: -4)
                    }
                }
            }
        }
        .buttonStyle(PressScaleButtonStyle())
        .disabled(locked)
    }

    @ViewBuilder
    private func unitIcon(unit: UnitSummary, locked: Bool, done: Bool) -> some View {
        let color: Color = {
            if locked { return AppTheme.textSecondary.opacity(0.70) }
            if done { return AppTheme.success.opacity(0.90) }
            return AppTheme.textSecondary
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
            Image(systemName: done ? "checkmark.circle.fill" : "wand.and.stars")
                .font(.system(size: 16, weight: .semibold))
                .foregroundStyle(color)
        }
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
            completedIds = Set(completed?.unitIds ?? [])
        } catch {
            self.error = error.localizedDescription
        }
    }
}
