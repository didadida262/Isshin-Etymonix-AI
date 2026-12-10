import SwiftUI

/// Shared modal shell — matches web StudyLog / Settings dialogs:
/// dimmed blur backdrop + bordered dark panel + title bar with close X.
struct AppModal<Content: View>: View {
    var title: String
    var maxHeight: CGFloat = 560
    var maxWidth: CGFloat? = nil
    var showsHeaderDivider: Bool = true
    var onClose: () -> Void
    @ViewBuilder var content: () -> Content

    @State private var appeared = false

    var body: some View {
        ZStack {
            // Backdrop — black/60 + light blur (match web)
            ZStack {
                Color.black.opacity(appeared ? 0.60 : 0)
                Rectangle()
                    .fill(.ultraThinMaterial)
                    .opacity(appeared ? 0.45 : 0)
            }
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
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
            }
            .frame(maxWidth: maxWidth ?? .infinity)
            .frame(maxHeight: maxHeight)
            .background(panelBackground)
            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: 16, style: .continuous)
                    .strokeBorder(Color.white.opacity(0.10), lineWidth: 1)
            )
            .shadow(color: .black.opacity(0.55), radius: 28, y: 12)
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
            Color.black.opacity(appeared ? 0.45 : 0)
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
