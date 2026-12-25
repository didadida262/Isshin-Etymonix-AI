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
                    icon: "person.crop.circle",
                    title: model.language.t("sidebar.user")
                ) {
                    model.showSidebar = false
                    model.showUserMenu = true
                }
                sidebarRow(
                    icon: "gearshape",
                    title: model.language.t("sidebar.settings")
                ) {
                    model.showSidebar = false
                    model.showSettings = true
                }
                sidebarRow(
                    icon: "globe",
                    title: model.language.t("sidebar.language"),
                    trailing: model.language.lang == .zh ? "EN" : "中"
                ) {
                    model.language.toggle()
                }

                Spacer(minLength: 0)
            }
            .padding(.horizontal, 14)
            .padding(.top, 18)
            .padding(.bottom, 24)
            .frame(width: 220)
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
        trailing: String? = nil,
        action: @escaping () -> Void
    ) -> some View {
        Button(action: action) {
            HStack(spacing: 10) {
                Image(systemName: icon)
                    .font(.body.weight(.semibold))
                    .foregroundStyle(AppTheme.cyan)
                    .frame(width: 28, height: 28)
                Text(title)
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(AppTheme.textPrimary)
                Spacer(minLength: 8)
                if let trailing {
                    Text(trailing)
                        .font(.caption.bold())
                        .foregroundStyle(AppTheme.cyan)
                        .padding(.horizontal, 8)
                        .padding(.vertical, 4)
                        .background(AppTheme.cyan.opacity(0.12))
                        .clipShape(RoundedRectangle(cornerRadius: 7, style: .continuous))
                }
            }
            .padding(.horizontal, 10)
            .padding(.vertical, 10)
            .background(
                RoundedRectangle(cornerRadius: 12, style: .continuous)
                    .fill(Color.white.opacity(0.04))
            )
        }
        .buttonStyle(.plain)
    }
}
