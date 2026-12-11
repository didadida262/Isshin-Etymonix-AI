import SwiftUI

/// Unified unit card chrome — clean dark surface, one border language.
/// Completed = soft emerald accent only (no blobs / grid / neon hairlines).
struct NeonCard<Content: View>: View {
    var locked: Bool = false
    var completed: Bool = false
    var cornerRadius: CGFloat = 12
    var minHeight: CGFloat? = 108
    @ViewBuilder var content: () -> Content

    private var shape: RoundedRectangle {
        RoundedRectangle(cornerRadius: cornerRadius, style: .continuous)
    }

    var body: some View {
        content()
            .padding(.horizontal, 12)
            .padding(.vertical, 16)
            .frame(maxWidth: .infinity, minHeight: minHeight, alignment: .center)
            .background { cardFill }
            .clipShape(shape)
            .overlay(shape.strokeBorder(borderColor, lineWidth: 1))
            .shadow(
                color: completed && !locked ? AppTheme.success.opacity(0.28) : .clear,
                radius: completed && !locked ? 10 : 0
            )
            .opacity(locked ? 0.85 : 1)
    }

    @ViewBuilder
    private var cardFill: some View {
        if locked {
            LockedCardChrome(cornerRadius: cornerRadius)
        } else if completed {
            shape.fill(
                LinearGradient(
                    colors: [
                        Color(red: 0.04, green: 0.14, blue: 0.10).opacity(0.95),
                        Color(red: 0.04, green: 0.05, blue: 0.06),
                    ],
                    startPoint: .top,
                    endPoint: .bottom
                )
            )
        } else {
            shape.fill(Color(red: 0.06, green: 0.07, blue: 0.09).opacity(0.92))
        }
    }

    private var borderColor: Color {
        if locked {
            return Color(red: 0.45, green: 0.45, blue: 0.48).opacity(0.35)
        }
        if completed {
            return AppTheme.success.opacity(0.50)
        }
        return Color.white.opacity(0.14)
    }
}

enum NeonCardAccent {
    case cyan
    case violet
    case magenta

    var primary: Color {
        switch self {
        case .cyan: return AppTheme.cyan
        case .violet: return AppTheme.violet
        case .magenta: return AppTheme.magenta
        }
    }

    var secondary: Color {
        switch self {
        case .cyan: return AppTheme.violet
        case .violet: return AppTheme.magenta
        case .magenta: return AppTheme.cyan
        }
    }

    static func cycling(index: Int) -> NeonCardAccent {
        switch index % 3 {
        case 0: return .cyan
        case 1: return .violet
        default: return .magenta
        }
    }
}
