import SwiftUI
import UIKit

/// Circular user avatar. Defaults to `DefaultAvatar` until a custom photo exists.
struct UserAvatarView: View {
    @Environment(AppModel.self) private var model
    var size: CGFloat = 36

    var body: some View {
        Group {
            if let avatar = model.auth.avatarImage {
                Image(uiImage: avatar)
                    .resizable()
                    .scaledToFill()
            } else {
                Image("DefaultAvatar")
                    .resizable()
                    .scaledToFill()
            }
        }
            .frame(width: size, height: size)
            .clipShape(Circle())
            .overlay(
                Circle()
                    .strokeBorder(AppTheme.cyan.opacity(0.38), lineWidth: 1)
            )
            .accessibilityLabel(model.language.t("user.avatar"))
    }
}

/// Tappable avatar that opens / closes the left action rail.
struct UserAvatarButton: View {
    @Environment(AppModel.self) private var model
    var size: CGFloat = 36

    var body: some View {
        Button {
            withAnimation(.easeInOut(duration: 0.22)) {
                model.showSidebar.toggle()
            }
        } label: {
            UserAvatarView(size: size)
        }
        .buttonStyle(.plain)
        .accessibilityLabel(
            model.language.t(model.showSidebar ? "sidebar.close" : "sidebar.open")
        )
    }
}

/// Avatar + title for signed-in headers.
struct BrandHeader: View {
    let title: String
    var logoSize: CGFloat = 40

    var body: some View {
        HStack(spacing: 8) {
            UserAvatarButton(size: logoSize)

            Text(title)
                .font(.title3.weight(.semibold))
                .foregroundStyle(AppTheme.textPrimary)
                .lineLimit(1)
                .minimumScaleFactor(0.75)
        }
    }
}

/// Plain header bottom rule — visible, no neon gradient.
struct HeaderBottomRule: View {
    var body: some View {
        Rectangle()
            .fill(Color.white.opacity(0.22))
            .frame(height: 1)
    }
}

struct ChromeMenu: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        HStack(spacing: 6) {
            iconButton("person.crop.circle") {
                model.showUserMenu = true
            }
            iconButton("gearshape") {
                model.showSettings = true
            }
            Button {
                model.language.toggle()
            } label: {
                Text(model.language.lang == .zh ? "EN" : "中")
                    .font(.caption.bold())
                    .foregroundStyle(AppTheme.cyan)
                    .frame(width: 30, height: 30)
                    .background(AppTheme.cyan.opacity(0.12))
                    .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
            }
        }
    }

    private func iconButton(_ systemName: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Image(systemName: systemName)
                .font(.body)
                .foregroundStyle(AppTheme.textSecondary)
                .frame(width: 30, height: 30)
        }
    }
}
