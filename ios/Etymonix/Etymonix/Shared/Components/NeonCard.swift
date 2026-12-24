import SwiftUI

/// Unified unit card chrome — clean dark surface, one border language.
/// Sprint perfect = emerald; full-train pass (wrong ≤ ceil(5% of questions)) = amber.
struct NeonCard<Content: View>: View {
    var locked: Bool = false
    var completed: Bool = false
    /// When true, show the premium amber “full clear” chrome.
    var mastered: Bool = false
    var cornerRadius: CGFloat = 12
    var minHeight: CGFloat? = 108
    @ViewBuilder var content: () -> Content

    private var shape: RoundedRectangle {
        RoundedRectangle(cornerRadius: cornerRadius, style: .continuous)
    }

    private var showSprint: Bool { completed && !mastered && !locked }
    private var showFull: Bool { mastered && !locked }

    var body: some View {
        content()
            .padding(.horizontal, 12)
            .padding(.vertical, 16)
            .frame(maxWidth: .infinity, minHeight: minHeight, alignment: .center)
            .background {
                ZStack {
                    cardFill
                    MicroGrid(size: 14, color: gridColor)
                }
            }
            .clipShape(shape)
            .overlay(shape.strokeBorder(borderColor, lineWidth: showFull ? 1.2 : 1))
            .shadow(
                color: showFull
                    ? AppTheme.gold.opacity(0.42)
                    : showSprint
                        ? AppTheme.success.opacity(0.28)
                        : .clear,
                radius: showFull ? 14 : showSprint ? 10 : 0
            )
            .opacity(locked ? 0.85 : 1)
    }

    @ViewBuilder
    private var cardFill: some View {
        if locked {
            LockedCardChrome(cornerRadius: cornerRadius)
        } else if showFull {
            shape.fill(
                LinearGradient(
                    colors: [
                        Color(red: 0.18, green: 0.12, blue: 0.04).opacity(0.96),
                        Color(red: 0.04, green: 0.05, blue: 0.06),
                    ],
                    startPoint: .top,
                    endPoint: .bottom
                )
            )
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

    private var gridColor: Color {
        if locked {
            return Color.white.opacity(0.028)
        }
        if showFull {
            return Color(red: 1.0, green: 0.84, blue: 0.43).opacity(0.045)
        }
        if completed {
            return Color(red: 0.43, green: 1.0, blue: 0.77).opacity(0.04)
        }
        return Color(red: 0.73, green: 0.90, blue: 0.99).opacity(0.035)
    }

    private var borderColor: Color {
        if locked {
            return Color(red: 0.45, green: 0.45, blue: 0.48).opacity(0.35)
        }
        if showFull {
            return AppTheme.gold.opacity(0.70)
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
