import SwiftUI

/// Lightweight toast banner — fades in near the top, auto-dismisses.
struct AppToast: View {
    let message: String

    var body: some View {
        Text(message)
            .font(.subheadline.weight(.medium))
            .foregroundStyle(AppTheme.textPrimary)
            .multilineTextAlignment(.center)
            .padding(.horizontal, 16)
            .padding(.vertical, 12)
            .background(
                RoundedRectangle(cornerRadius: 12, style: .continuous)
                    .fill(Color(red: 0.06, green: 0.07, blue: 0.10).opacity(0.96))
            )
            .overlay(
                RoundedRectangle(cornerRadius: 12, style: .continuous)
                    .strokeBorder(Color.white.opacity(0.12), lineWidth: 1)
            )
            .shadow(color: .black.opacity(0.45), radius: 16, y: 6)
            .padding(.horizontal, 28)
            .allowsHitTesting(false)
    }
}

struct ToastHostModifier: ViewModifier {
    @Binding var message: String?

    func body(content: Content) -> some View {
        content.overlay(alignment: .top) {
            if let message {
                AppToast(message: message)
                    .padding(.top, 8)
                    .transition(.move(edge: .top).combined(with: .opacity))
                    .zIndex(200)
            }
        }
        .animation(.spring(response: 0.32, dampingFraction: 0.86), value: message)
    }
}

extension View {
    func appToast(_ message: Binding<String?>) -> some View {
        modifier(ToastHostModifier(message: message))
    }
}

@MainActor
enum ToastPresenter {
    static func show(_ text: String, into binding: Binding<String?>, seconds: Double = 2.0) {
        binding.wrappedValue = text
        Task {
            try? await Task.sleep(nanoseconds: UInt64(seconds * 1_000_000_000))
            if binding.wrappedValue == text {
                withAnimation {
                    binding.wrappedValue = nil
                }
            }
        }
    }
}
