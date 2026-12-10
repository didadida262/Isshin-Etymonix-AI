import SwiftUI

struct HomeView: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        ZStack {
            AmbientBackground()

            VStack(spacing: 0) {
                header
                cardList
            }
        }
        .navigationBarHidden(true)
    }

    private var header: some View {
        HStack(spacing: 10) {
            BrandHeader(title: model.language.t("app.title"), logoSize: 44)
            Spacer(minLength: 8)
            ChromeMenu()
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 16)
        .frame(minHeight: 72)
        .background(Color.black.opacity(0.22))
        .overlay(alignment: .bottom) {
            HeaderBottomRule()
        }
    }

    private var cardList: some View {
        ScrollView {
            VStack(spacing: 16) {
                // Match web: Wei Xiao Lu = violet, IELTS = cyan
                libraryCard(
                    title: model.language.t("home.weixiaolv"),
                    subtitle: model.language.t("home.weixiaolv.desc"),
                    icon: "textformat.abc",
                    library: .weixiaolv,
                    accent: .violet
                )
                libraryCard(
                    title: model.language.t("home.ielts"),
                    subtitle: model.language.t("home.ielts.desc"),
                    icon: "book",
                    library: .ielts,
                    accent: .cyan
                )
            }
            .padding(.horizontal, 16)
            .padding(.top, 8)
            .padding(.bottom, 100)
            .frame(maxWidth: .infinity)
        }
    }

    private func libraryCard(
        title: String,
        subtitle: String,
        icon: String,
        library: VocabLibrary,
        accent: GlassCardAccent
    ) -> some View {
        Button {
            model.path.append(.units(library))
        } label: {
            VStack(spacing: 18) {
                Image(systemName: icon)
                    .font(.system(size: 28, weight: .semibold))
                    .foregroundStyle(accent == .violet ? AppTheme.violet : AppTheme.cyan)
                    .frame(width: 72, height: 72)
                    .background(
                        RoundedRectangle(cornerRadius: 18, style: .continuous)
                            .fill((accent == .violet ? AppTheme.violet : AppTheme.cyan).opacity(0.15))
                    )
                    .overlay(
                        RoundedRectangle(cornerRadius: 18, style: .continuous)
                            .strokeBorder(
                                (accent == .violet ? AppTheme.violet : AppTheme.cyan).opacity(0.30),
                                lineWidth: 1
                            )
                    )

                Text(title)
                    .font(.system(size: 28, weight: .semibold, design: .rounded))
                    .foregroundStyle(.white)
                    .shadow(color: .white.opacity(0.12), radius: 12)
                    .multilineTextAlignment(.center)
                    .lineLimit(2)
                    .minimumScaleFactor(0.8)

                Text(subtitle)
                    .font(.subheadline)
                    .foregroundStyle(Color(red: 0.63, green: 0.63, blue: 0.67))
                    .multilineTextAlignment(.center)
                    .lineLimit(2)
            }
            .padding(.horizontal, 24)
            .padding(.vertical, 36)
            .frame(maxWidth: .infinity, minHeight: 280)
            .background {
                GlassCardChrome(accent: accent, cornerRadius: 24, gridSize: 22, neonInset: 28)
            }
        }
        .buttonStyle(PressScaleButtonStyle())
    }
}

struct PressScaleButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed ? 0.985 : 1)
            .animation(.easeOut(duration: 0.15), value: configuration.isPressed)
    }
}
