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

                sidebarRow(
                    icon: "clock.arrow.circlepath",
                    title: model.language.t("studyLog.title")
                ) {
                    model.showSidebar = false
                    model.showStudyLog = true
                }

                Spacer(minLength: 0)

                HStack(spacing: 8) {
                    sidebarIconButton(
                        icon: "gearshape",
                        label: model.language.t("sidebar.settings")
                    ) {
                        model.showSidebar = false
                        model.showSettings = true
                    }
                    sidebarIconButton(
                        icon: "globe",
                        label: model.language.t("sidebar.language")
                    ) {
                        model.language.toggle()
                    }
                }

                HStack(spacing: 8) {
                    Button {
                        model.showSidebar = false
                        model.showUserMenu = true
                    } label: {
                        HStack(spacing: 8) {
                            if let user = model.auth.user {
                                UserAvatarView(size: 32)
                                Text(sidebarDisplayName(user.displayName))
                                    .font(.subheadline.weight(.semibold))
                                    .foregroundStyle(AppTheme.textSecondary)
                                    .lineLimit(1)
                                    .truncationMode(.tail)
                            }
                            Spacer(minLength: 4)
                        }
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(model.language.t("user.account"))
                    Button {
                        model.showSidebar = false
                        Task { await model.auth.signOut() }
                    } label: {
                        Image(systemName: "rectangle.portrait.and.arrow.right")
                            .font(.body.weight(.semibold))
                            .foregroundStyle(AppTheme.textSecondary)
                            .frame(width: 32, height: 32)
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(model.language.t("user.signOut"))
                }
                .padding(.horizontal, 10)
                .padding(.vertical, 10)
                .background(
                    RoundedRectangle(cornerRadius: 12, style: .continuous)
                        .fill(Color.white.opacity(0.04))
                )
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

    private func sidebarDisplayName(_ name: String) -> String {
        let limit = 12
        guard name.count > limit else { return name }
        let end = name.index(name.startIndex, offsetBy: limit)
        return String(name[..<end]) + "…"
    }

    private func sidebarIconButton(
        icon: String,
        label: String,
        action: @escaping () -> Void
    ) -> some View {
        Button(action: action) {
            Image(systemName: icon)
                .font(.body.weight(.semibold))
                .foregroundStyle(AppTheme.cyan)
                .frame(maxWidth: .infinity)
                .frame(height: 44)
                .background(
                    RoundedRectangle(cornerRadius: 12, style: .continuous)
                        .fill(Color.white.opacity(0.04))
                )
        }
        .buttonStyle(.plain)
        .frame(maxWidth: .infinity)
        .accessibilityLabel(label)
    }
}
