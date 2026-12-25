import SwiftUI

struct WordNoteDraft: Identifiable, Hashable {
    let word: String
    let definition: String
    var id: String { NoteAPI.wordKey(word) }
}

struct WordNoteSheet: View {
    @Environment(AppModel.self) private var model
    let draft: WordNoteDraft
    let initialExplanation: String
    var saving: Bool
    var error: String?
    var onClose: () -> Void
    var onSave: (String) -> Void

    @State private var text: String = ""
    @FocusState private var focused: Bool

    private let maxLen = 50

    var body: some View {
        AppModal(
            title: draft.word,
            maxHeight: 520,
            fitsContent: true,
            titleSize: 22,
            onClose: {
                if !saving { onClose() }
            }
        ) {
            VStack(alignment: .leading, spacing: 12) {
                if !draft.definition.isEmpty {
                    VStack(alignment: .leading, spacing: 4) {
                        Text(model.language.t("note.official"))
                            .font(.caption2.weight(.semibold))
                            .foregroundStyle(AppTheme.textSecondary)
                            .textCase(.uppercase)
                        Text(draft.definition)
                            .font(.footnote)
                            .foregroundStyle(AppTheme.textSecondary)
                            .lineLimit(4)
                    }
                }

                ZStack(alignment: .bottomTrailing) {
                    TextEditor(text: $text)
                        .focused($focused)
                        .scrollContentBackground(.hidden)
                        .font(.body)
                        .foregroundStyle(AppTheme.textPrimary)
                        .padding(.horizontal, 10)
                        .padding(.top, 10)
                        .padding(.bottom, 22)
                        .frame(minHeight: 84)
                        .background(
                            RoundedRectangle(cornerRadius: 12, style: .continuous)
                                .fill(Color.black.opacity(0.35))
                        )
                        .overlay(
                            RoundedRectangle(cornerRadius: 12, style: .continuous)
                                .strokeBorder(Color.white.opacity(0.10), lineWidth: 1)
                        )
                        .onChange(of: text) { _, next in
                            if next.count > maxLen {
                                text = String(next.prefix(maxLen))
                            }
                        }

                    Text(error ?? "\(text.trimmingCharacters(in: .whitespacesAndNewlines).count)/\(maxLen)")
                        .font(.caption2)
                        .foregroundStyle(error == nil ? AppTheme.textSecondary : AppTheme.danger)
                        .padding(.trailing, 10)
                        .padding(.bottom, 8)
                        .allowsHitTesting(false)
                }

                HStack(spacing: 10) {
                    Spacer()
                    Button {
                        if !saving { onClose() }
                    } label: {
                        Text(model.language.t("note.cancel"))
                            .font(.subheadline.weight(.medium))
                            .foregroundStyle(AppTheme.textPrimary)
                            .padding(.horizontal, 14)
                            .padding(.vertical, 8)
                            .background(
                                RoundedRectangle(cornerRadius: 10, style: .continuous)
                                    .fill(Color.white.opacity(0.04))
                            )
                            .overlay(
                                RoundedRectangle(cornerRadius: 10, style: .continuous)
                                    .strokeBorder(Color.white.opacity(0.10), lineWidth: 1)
                            )
                    }
                    .buttonStyle(.plain)
                    .disabled(saving)

                    Button {
                        onSave(String(text.prefix(maxLen)))
                    } label: {
                        HStack(spacing: 6) {
                            if saving {
                                AppLoadingIndicator(size: 16)
                            }
                            Text(model.language.t(saving ? "note.saving" : "note.save"))
                        }
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(Color(red: 0.90, green: 0.98, blue: 1.0))
                        .padding(.horizontal, 14)
                        .padding(.vertical, 8)
                        .background(
                            RoundedRectangle(cornerRadius: 10, style: .continuous)
                                .fill(AppTheme.cyan.opacity(0.18))
                        )
                    }
                    .buttonStyle(.plain)
                    .disabled(saving)
                }
            }
            .padding(16)
        }
        .onAppear {
            text = String(initialExplanation.prefix(maxLen))
            focused = true
        }
    }
}
