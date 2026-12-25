import SwiftUI

/// Left rail for account / settings / language — collapsed until the avatar opens it.
struct CollapsibleSidebar: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        ZStack(alignment: .leading) {
            Color.black.opacity(0.46)
                .ignoresSafeArea()
                .onTapGesture {
                    withAnimation(.easeInOut(duration: 0.22)) {
                        model.showSidebar = false
                    }
                }

            VStack(alignment: .leading, spacing: 10) {
                HStack {
                    Text(model.language.t("sidebar.open"))
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(AppTheme.textSecondary)
                    Spacer()
                    Button {
                        withAnimation(.easeInOut(duration: 0.22)) {
                            model.showSidebar = false
                        }
                    } label: {
                        Image(systemName: "xmark")
                            .font(.caption.weight(.bold))
                            .foregroundStyle(AppTheme.textSecondary)
                            .frame(width: 28, height: 28)
                    }
                    .accessibilityLabel(model.language.t("sidebar.close"))
                }
                .padding(.bottom, 6)

                if let email = model.auth.user?.email {
                    HStack(spacing: 10) {
                        UserAvatarView(size: 32)
                        Text(email)
                            .font(.caption.weight(.semibold))
                            .foregroundStyle(AppTheme.textSecondary)
                            .lineLimit(1)
                            .minimumScaleFactor(0.7)
                            .truncationMode(.middle)
                        Spacer(minLength: 0)
                    }
                    .padding(.horizontal, 10)
                    .padding(.vertical, 10)
                    .background(
                        RoundedRectangle(cornerRadius: 12, style: .continuous)
                            .fill(Color.white.opacity(0.04))
                    )
                }

                sidebarRow(
                    icon: "list.bullet.rectangle",
                    title: model.language.t("studyLog.title")
                ) {
                    model.showSidebar = false
                    model.showStudyLog = true
                }
                sidebarRow(
                    icon: "gearshape",
                    title: model.language.t("sidebar.settings")
                ) {
                    model.showSidebar = false
                    model.showSettings = true
                }

                Spacer(minLength: 0)

                HStack(spacing: 8) {
                    sidebarRow(
                        icon: "rectangle.portrait.and.arrow.right",
                        title: model.language.t("user.signOut"),
                        tint: AppTheme.danger
                    ) {
                        model.showSidebar = false
                        Task { await model.auth.signOut() }
                    }

                    Button {
                        model.language.toggle()
                    } label: {
                        Image(systemName: "globe")
                            .font(.body.weight(.semibold))
                            .foregroundStyle(AppTheme.cyan)
                            .frame(width: 48, height: 48)
                            .background(
                                RoundedRectangle(cornerRadius: 12, style: .continuous)
                                    .fill(Color.white.opacity(0.04))
                            )
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(model.language.t("sidebar.language"))
                }
            }
            .padding(.horizontal, 14)
            .padding(.top, 18)
            .padding(.bottom, 24)
            .frame(width: 248)
            .frame(maxHeight: .infinity, alignment: .top)
            .background(
                Color(red: 0.05, green: 0.06, blue: 0.08).opacity(0.96)
            )
            .overlay(alignment: .trailing) {
                Rectangle()
                    .fill(Color.white.opacity(0.10))
                    .frame(width: 1)
            }
            .transition(.move(edge: .leading).combined(with: .opacity))
        }
        .transition(.opacity)
    }

    private func sidebarRow(
        icon: String,
        title: String,
        tint: Color = AppTheme.cyan,
        action: @escaping () -> Void
    ) -> some View {
        Button(action: action) {
            HStack(spacing: 10) {
                Image(systemName: icon)
                    .font(.body.weight(.semibold))
                    .foregroundStyle(tint)
                    .frame(width: 28, height: 28)
                Text(title)
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(tint == AppTheme.danger ? AppTheme.danger : AppTheme.textPrimary)
                Spacer(minLength: 8)
            }
            .padding(.horizontal, 10)
            .padding(.vertical, 10)
            .background(
                RoundedRectangle(cornerRadius: 12, style: .continuous)
                    .fill(Color.white.opacity(0.04))
            )
        }
        .buttonStyle(.plain)
        .frame(maxWidth: .infinity)
    }
}
