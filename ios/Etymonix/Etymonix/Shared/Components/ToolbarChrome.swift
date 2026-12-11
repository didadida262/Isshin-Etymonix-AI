import SwiftUI

/// Logo + title clustered like web `SiteBrand`.
struct BrandHeader: View {
    let title: String
    var logoSize: CGFloat = 40

    var body: some View {
        HStack(spacing: 8) {
            Image("BrandLogo")
                .resizable()
                .scaledToFit()
                .padding(logoSize * 0.06)
                .frame(width: logoSize, height: logoSize)
                .background(Color.black)
                .clipShape(RoundedRectangle(cornerRadius: logoSize * 0.22, style: .continuous))
                .overlay(
                    RoundedRectangle(cornerRadius: logoSize * 0.22, style: .continuous)
                        .strokeBorder(Color.white.opacity(0.18), lineWidth: 1)
                )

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
