import SwiftUI

enum AppToastStyle: Equatable {
    case neutral
    case success
    case danger

    var tint: Color {
        switch self {
        case .neutral: return Color.white.opacity(0.90)
        case .success: return AppTheme.success
        case .danger: return AppTheme.danger
        }
    }

    var fill: Color {
        switch self {
        case .neutral:
            return Color(red: 0.06, green: 0.07, blue: 0.10).opacity(0.96)
        case .success:
            return Color(red: 0.04, green: 0.18, blue: 0.12).opacity(0.96)
        case .danger:
            return Color(red: 0.22, green: 0.06, blue: 0.08).opacity(0.96)
        }
    }

    var icon: String? {
        switch self {
        case .neutral: return nil
        case .success: return "checkmark.circle.fill"
        case .danger: return "xmark.circle.fill"
        }
    }
}

struct AppToastPayload: Equatable {
    var message: String
    var style: AppToastStyle = .neutral
}

/// Lightweight toast banner — fades in near the top, auto-dismisses.
struct AppToast: View {
    let message: String
    var style: AppToastStyle = .neutral

    var body: some View {
        HStack(spacing: 10) {
            if let icon = style.icon {
                Image(systemName: icon)
                    .font(.system(size: style == .neutral ? 16 : 22, weight: .bold))
                    .foregroundStyle(style.tint)
            }
            Text(message)
                .font(style == .neutral ? .subheadline.weight(.medium) : .title3.weight(.bold))
                .foregroundStyle(style == .neutral ? AppTheme.textPrimary : style.tint)
                .multilineTextAlignment(.leading)
                .lineLimit(2)
        }
        .padding(.horizontal, style == .neutral ? 16 : 20)
        .padding(.vertical, style == .neutral ? 12 : 14)
        .background(
            RoundedRectangle(cornerRadius: 14, style: .continuous)
                .fill(style.fill)
        )
        .overlay(
            RoundedRectangle(cornerRadius: 14, style: .continuous)
                .strokeBorder(style.tint.opacity(style == .neutral ? 0.12 : 0.55), lineWidth: style == .neutral ? 1 : 1.5)
        )
        .shadow(color: style.tint.opacity(style == .neutral ? 0.0 : 0.45), radius: 16, y: 4)
        .shadow(color: .black.opacity(0.45), radius: 16, y: 6)
        .padding(.horizontal, 24)
        .allowsHitTesting(false)
    }
}

struct ToastHostModifier: ViewModifier {
    @Binding var payload: AppToastPayload?

    func body(content: Content) -> some View {
        content.overlay(alignment: .top) {
            if let payload {
                AppToast(message: payload.message, style: payload.style)
                    .padding(.top, 10)
                    .transition(.move(edge: .top).combined(with: .opacity))
                    .zIndex(200)
            }
        }
        .animation(.spring(response: 0.32, dampingFraction: 0.86), value: payload)
    }
}

extension View {
    func appToast(_ payload: Binding<AppToastPayload?>) -> some View {
        modifier(ToastHostModifier(payload: payload))
    }

    /// Convenience for plain string toasts (mode-switch etc.).
    func appToast(_ message: Binding<String?>) -> some View {
        modifier(LegacyStringToastHost(message: message))
    }
}

private struct LegacyStringToastHost: ViewModifier {
    @Binding var message: String?
    @State private var payload: AppToastPayload?

    func body(content: Content) -> some View {
        content
            .appToast($payload)
            .onChange(of: message) { _, newValue in
                if let newValue {
                    payload = AppToastPayload(message: newValue, style: .neutral)
                } else {
                    payload = nil
                }
            }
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

    static func show(
        _ text: String,
        style: AppToastStyle,
        into binding: Binding<AppToastPayload?>,
        seconds: Double = 1.2
    ) {
        let next = AppToastPayload(message: text, style: style)
        binding.wrappedValue = next
        Task {
            try? await Task.sleep(nanoseconds: UInt64(seconds * 1_000_000_000))
            if binding.wrappedValue == next {
                withAnimation {
                    binding.wrappedValue = nil
                }
            }
        }
    }
}
