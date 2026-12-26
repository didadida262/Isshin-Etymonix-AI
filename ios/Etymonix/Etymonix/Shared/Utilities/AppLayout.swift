import SwiftUI

/// Width-based layout for iPhone compact vs iPad / regular canvases.
enum AppLayout {
    static func isRegular(_ sizeClass: UserInterfaceSizeClass?) -> Bool {
        sizeClass == .regular
    }

    static func unitColumnCount(for width: CGFloat) -> Int {
        if width >= 1000 { return 4 }
        if width >= 640 { return 3 }
        return 2
    }

    static func previewColumnCount(for width: CGFloat) -> Int {
        if width >= 980 { return 5 }
        if width >= 700 { return 4 }
        return 3
    }

    static func pagePadding(for sizeClass: UserInterfaceSizeClass?) -> CGFloat {
        isRegular(sizeClass) ? 24 : 16
    }

    static let contentMaxWidth: CGFloat = 1100
    static let modalMaxWidth: CGFloat = 560
    static let bombardCardMaxWidth: CGFloat = 440
    static let startButtonMaxWidth: CGFloat = 360
}
