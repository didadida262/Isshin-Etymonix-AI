import SwiftUI

struct UserMenuSheet: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        AppModal(
            title: model.language.t("user.account"),
            maxHeight: 340,
            maxWidth: 380,
            onClose: { model.showUserMenu = false }
        ) {
            VStack(spacing: 10) {
                if let email = model.auth.user?.email {
                    HStack(spacing: 12) {
                        Image(systemName: "person.crop.circle.fill")
                            .font(.title2)
                            .foregroundStyle(AppTheme.cyan)
                        Text(email)
                            .font(.subheadline)
                            .foregroundStyle(AppTheme.textSecondary)
                            .lineLimit(1)
                        Spacer(minLength: 0)
                    }
                    .padding(14)
                    .background(Color.white.opacity(0.04))
                    .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                    .overlay(
                        RoundedRectangle(cornerRadius: 12, style: .continuous)
                            .strokeBorder(Color.white.opacity(0.08), lineWidth: 1)
                    )
                }

                menuRow(
                    icon: "list.bullet.rectangle",
                    title: model.language.t("studyLog.title"),
                    tint: AppTheme.cyan
                ) {
                    model.showUserMenu = false
                    model.showStudyLog = true
                }

                menuRow(
                    icon: "rectangle.portrait.and.arrow.right",
                    title: model.language.t("user.signOut"),
                    tint: AppTheme.danger
                ) {
                    model.showUserMenu = false
                    Task { await model.auth.signOut() }
                }

                Spacer(minLength: 0)
            }
            .padding(16)
        }
    }

    private func menuRow(
        icon: String,
        title: String,
        tint: Color,
        action: @escaping () -> Void
    ) -> some View {
        Button(action: action) {
            HStack(spacing: 12) {
                Image(systemName: icon)
                    .font(.body.weight(.semibold))
                    .foregroundStyle(tint)
                    .frame(width: 28)
                Text(title)
                    .font(.body.weight(.medium))
                    .foregroundStyle(tint == AppTheme.danger ? AppTheme.danger : AppTheme.textPrimary)
                Spacer()
                Image(systemName: "chevron.right")
                    .font(.caption.weight(.bold))
                    .foregroundStyle(AppTheme.textSecondary.opacity(0.55))
            }
            .padding(14)
            .background(Color.white.opacity(0.04))
            .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: 12, style: .continuous)
                    .strokeBorder(tint.opacity(0.22), lineWidth: 1)
            )
        }
        .buttonStyle(.plain)
    }
}
