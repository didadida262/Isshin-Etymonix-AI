import SwiftUI
import UIKit

/// Shared modal shell — matches web StudyLog / Settings dialogs:
/// neon frosted backdrop + bordered dark panel + title bar with close X.
struct AppModal<Content: View>: View {
    var title: String
    var maxHeight: CGFloat = 560
    var maxWidth: CGFloat? = nil
    var showsHeaderDivider: Bool = true
    /// When true, the panel hugs its content instead of stretching to `maxHeight`.
    var fitsContent: Bool = false
    var titleSize: CGFloat = 15
    var onClose: () -> Void
    @ViewBuilder var content: () -> Content

    @Environment(\.horizontalSizeClass) private var horizontalSizeClass
    @State private var appeared = false

    private var resolvedMaxWidth: CGFloat? {
        if let maxWidth { return maxWidth }
        return AppLayout.isRegular(horizontalSizeClass) ? AppLayout.modalMaxWidth : nil
    }

    var body: some View {
        ZStack {
            ModalGlassBackdrop(intensity: appeared ? 1 : 0)
                .ignoresSafeArea()
                .onTapGesture(perform: onClose)

            // Panel
            VStack(spacing: 0) {
                header
                if showsHeaderDivider {
                    Rectangle()
                        .fill(Color.white.opacity(0.08))
                        .frame(height: 1)
                }
                content()
                    .frame(
                        maxWidth: .infinity,
                        maxHeight: fitsContent ? nil : .infinity,
                        alignment: .top
                    )
            }
            .frame(maxWidth: resolvedMaxWidth ?? .infinity)
            .fixedSize(horizontal: false, vertical: fitsContent)
            .frame(maxHeight: fitsContent ? nil : maxHeight, alignment: .top)
            .background(panelBackground)
            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: 16, style: .continuous)
                    .strokeBorder(
                        LinearGradient(
                            colors: [
                                AppTheme.cyan.opacity(0.35),
                                Color.white.opacity(0.10),
                                AppTheme.violet.opacity(0.28),
                            ],
                            startPoint: .topLeading,
                            endPoint: .bottomTrailing
                        ),
                        lineWidth: 1
                    )
            )
            .shadow(color: AppTheme.cyan.opacity(0.18), radius: 28, y: 8)
            .shadow(color: .black.opacity(0.45), radius: 24, y: 12)
            .padding(.horizontal, 20)
            .scaleEffect(appeared ? 1 : 0.94)
            .opacity(appeared ? 1 : 0)
        }
        .onAppear {
            withAnimation(.spring(response: 0.32, dampingFraction: 0.86)) {
                appeared = true
            }
        }
    }

    private var header: some View {
        HStack(spacing: 10) {
            Text(title)
                .font(.system(size: titleSize, weight: .semibold, design: .rounded))
                .foregroundStyle(.white)
                .lineLimit(1)
            Spacer(minLength: 8)
            Button(action: onClose) {
                Image(systemName: "xmark")
                    .font(.system(size: 12, weight: .bold))
                    .foregroundStyle(Color(red: 0.63, green: 0.63, blue: 0.67))
                    .frame(width: 32, height: 32)
                    .background(
                        RoundedRectangle(cornerRadius: 8, style: .continuous)
                            .fill(Color.white.opacity(0.04))
                    )
                    .overlay(
                        RoundedRectangle(cornerRadius: 8, style: .continuous)
                            .strokeBorder(Color.white.opacity(0.10), lineWidth: 1)
                    )
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Close")
        }
        .padding(.horizontal, 16)
        .frame(height: 56)
    }

    private var panelBackground: some View {
        ZStack {
            Color(red: 0.035, green: 0.035, blue: 0.04) // zinc-950
            LinearGradient(
                colors: [
                    Color.white.opacity(0.04),
                    Color.clear,
                ],
                startPoint: .top,
                endPoint: .center
            )
        }
    }
}

/// Compact nested modal (e.g. study-log detail on top of list modal).
struct AppNestedModal<Content: View>: View {
    var title: String
    var maxHeight: CGFloat = 480
    var onClose: () -> Void
    @ViewBuilder var content: () -> Content

    @State private var appeared = false

    var body: some View {
        ZStack {
            ModalGlassBackdrop(intensity: appeared ? 0.85 : 0, compact: true)
                .ignoresSafeArea()
                .onTapGesture(perform: onClose)

            VStack(spacing: 0) {
                HStack(spacing: 10) {
                    Text(title)
                        .font(.system(size: 15, weight: .semibold, design: .rounded))
                        .foregroundStyle(.white)
                        .lineLimit(1)
                    Spacer(minLength: 8)
                    Button(action: onClose) {
                        Image(systemName: "xmark")
                            .font(.system(size: 12, weight: .bold))
                            .foregroundStyle(Color(red: 0.63, green: 0.63, blue: 0.67))
                            .frame(width: 32, height: 32)
                            .background(
                                RoundedRectangle(cornerRadius: 8, style: .continuous)
                                    .fill(Color.white.opacity(0.04))
                            )
                            .overlay(
                                RoundedRectangle(cornerRadius: 8, style: .continuous)
                                    .strokeBorder(Color.white.opacity(0.10), lineWidth: 1)
                            )
                    }
                    .buttonStyle(.plain)
                }
                .padding(.horizontal, 16)
                .frame(height: 52)

                Rectangle()
                    .fill(Color.white.opacity(0.08))
                    .frame(height: 1)

                content()
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
            }
            .frame(maxHeight: maxHeight)
            .background(Color(red: 0.045, green: 0.045, blue: 0.055))
            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: 16, style: .continuous)
                    .strokeBorder(Color.white.opacity(0.10), lineWidth: 1)
            )
            .shadow(color: .black.opacity(0.5), radius: 20, y: 8)
            .padding(.horizontal, 28)
            .scaleEffect(appeared ? 1 : 0.96)
            .opacity(appeared ? 1 : 0)
        }
        .onAppear {
            withAnimation(.spring(response: 0.28, dampingFraction: 0.88)) {
                appeared = true
            }
        }
    }
}

// MARK: - Cool neon glass backdrop

/// Real UIKit blur + cyan/violet wash — keeps scene visible, not a flat black veil.
private struct ModalGlassBackdrop: View {
    var intensity: Double
    var compact: Bool = false

    var body: some View {
        ZStack {
            // True Gaussian-style frost (shows units/grid through)
            UIKitFrostBlur(style: .systemUltraThinMaterialDark)

            // Soft lift so content isn't crushed flat
            Color.black.opacity(0.12)

            // Neon diagonal wash
            LinearGradient(
                colors: [
                    AppTheme.cyan.opacity(compact ? 0.10 : 0.16),
                    Color.clear,
                    AppTheme.violet.opacity(compact ? 0.10 : 0.15),
                ],
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            )

            // Center stays clearer; edges vignette
            RadialGradient(
                colors: [
                    Color.clear,
                    Color.black.opacity(0.22),
                ],
                center: .center,
                startRadius: compact ? 60 : 90,
                endRadius: compact ? 320 : 460
            )

            // Specular sheen
            LinearGradient(
                colors: [
                    Color.white.opacity(0.07),
                    Color.clear,
                ],
                startPoint: .top,
                endPoint: UnitPoint(x: 0.5, y: 0.45)
            )
        }
        .opacity(intensity)
        .allowsHitTesting(true)
        .animation(.easeOut(duration: 0.28), value: intensity)
    }
}

/// UIKit blur — SwiftUI Material alone looks muddy/opaque on this dark UI.
private struct UIKitFrostBlur: UIViewRepresentable {
    var style: UIBlurEffect.Style

    func makeUIView(context: Context) -> UIVisualEffectView {
        let view = UIVisualEffectView(effect: UIBlurEffect(style: style))
        view.isUserInteractionEnabled = false
        view.backgroundColor = .clear
        return view
    }

    func updateUIView(_ uiView: UIVisualEffectView, context: Context) {
        uiView.effect = UIBlurEffect(style: style)
    }
}
