import PhotosUI
import SwiftUI
import UIKit

struct UserMenuSheet: View {
    @Environment(AppModel.self) private var model
    @State private var pickerItem: PhotosPickerItem?
    @State private var savingAvatar = false
    @State private var avatarError: String?
    @State private var nicknameDraft = ""
    @State private var savingNickname = false
    @State private var nicknameError: String?

    var body: some View {
        AppModal(
            title: model.language.t("user.account"),
            maxHeight: 600,
            maxWidth: 380,
            onClose: { model.showUserMenu = false }
        ) {
            ScrollView {
                VStack(spacing: 16) {
                    avatarBlock

                    VStack(spacing: 10) {
                        nicknameEditor
                        detailRow(
                            label: model.language.t("user.email"),
                            value: model.auth.user?.email ?? "—"
                        )
                        detailRow(
                            label: model.language.t("user.registered"),
                            value: formatDate(model.auth.user?.createdAt)
                        )
                        detailRow(
                            label: model.language.t("user.lastLogin"),
                            value: formatDate(model.auth.user?.lastSignInAt)
                        )
                    }

                    if let nicknameError {
                        Text(nicknameError)
                            .font(.caption)
                            .foregroundStyle(AppTheme.danger)
                            .frame(maxWidth: .infinity, alignment: .leading)
                    }

                    if let avatarError {
                        Text(avatarError)
                            .font(.caption)
                            .foregroundStyle(AppTheme.danger)
                            .frame(maxWidth: .infinity, alignment: .leading)
                    }
                }
                .padding(16)
            }
        }
        .onAppear {
            nicknameDraft = model.auth.user?.displayName ?? ""
        }
        .onChange(of: pickerItem) { _, item in
            guard let item else { return }
            Task { await applyPickedAvatar(item) }
        }
    }

    private var nicknameEditor: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(model.language.t("user.nickname"))
                .font(.caption)
                .foregroundStyle(AppTheme.textSecondary)
            TextField(model.language.t("user.nickname"), text: $nicknameDraft)
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .foregroundStyle(AppTheme.textPrimary)
                .padding(12)
                .background(Color.white.opacity(0.04))
                .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
                .overlay(
                    RoundedRectangle(cornerRadius: 10, style: .continuous)
                        .strokeBorder(Color.white.opacity(0.08), lineWidth: 1)
                )
            Button {
                Task { await saveNickname() }
            } label: {
                HStack(spacing: 6) {
                    if savingNickname { AppLoadingIndicator(size: 14) }
                    Text(model.language.t("user.saveNickname"))
                }
                .font(.subheadline.weight(.semibold))
                .foregroundStyle(.black)
                .frame(maxWidth: .infinity)
                .padding(.vertical, 11)
                .background(AppTheme.cyan)
                .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
            }
            .buttonStyle(.plain)
            .disabled(savingNickname)
        }
        .padding(12)
        .background(Color.white.opacity(0.04))
        .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 10, style: .continuous)
                .strokeBorder(Color.white.opacity(0.08), lineWidth: 1)
        )
    }

    private var avatarBlock: some View {
        VStack(spacing: 12) {
            ZStack(alignment: .bottomTrailing) {
                UserAvatarView(size: 84)
                PhotosPicker(selection: $pickerItem, matching: .images) {
                    Group {
                        if savingAvatar {
                            AppLoadingIndicator(size: 12)
                        } else {
                            Image(systemName: "camera.fill")
                                .font(.system(size: 11, weight: .bold))
                                .foregroundStyle(.black)
                        }
                    }
                    .frame(width: 28, height: 28)
                    .background(AppTheme.cyan)
                    .clipShape(Circle())
                    .overlay(Circle().strokeBorder(Color.black.opacity(0.35), lineWidth: 1))
                }
                .disabled(savingAvatar)
                .offset(x: 2, y: 2)
                .accessibilityLabel(model.language.t("user.changeAvatar"))
            }

            if model.auth.user?.usesCustomAvatar == true {
                Button {
                    Task { await restoreDefaultAvatar() }
                } label: {
                    Text(model.language.t("user.resetAvatar"))
                        .font(.subheadline.weight(.medium))
                        .foregroundStyle(AppTheme.textPrimary)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 11)
                        .background(Color.white.opacity(0.08))
                        .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
                }
                .buttonStyle(.plain)
                .disabled(savingAvatar)
            }
        }
        .frame(maxWidth: .infinity)
        .padding(14)
        .background(Color.white.opacity(0.04))
        .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 12, style: .continuous)
                .strokeBorder(Color.white.opacity(0.08), lineWidth: 1)
        )
    }

    private func detailRow(label: String, value: String) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(label)
                .font(.caption)
                .foregroundStyle(AppTheme.textSecondary)
            Text(value)
                .font(.subheadline.weight(.medium))
                .foregroundStyle(AppTheme.textPrimary)
                .lineLimit(1)
                .minimumScaleFactor(0.75)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(12)
        .background(Color.white.opacity(0.04))
        .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 10, style: .continuous)
                .strokeBorder(Color.white.opacity(0.08), lineWidth: 1)
        )
    }

    private func formatDate(_ raw: String?) -> String {
        guard let raw, !raw.isEmpty else { return "—" }
        let parsed = Self.isoFractional.date(from: raw) ?? Self.iso.date(from: raw)
        guard let parsed else { return raw }
        return parsed.formatted(
            Date.FormatStyle(date: .abbreviated, time: .shortened)
                .locale(model.language.lang == .zh ? Locale(identifier: "zh_CN") : Locale(identifier: "en_US"))
        )
    }

    @MainActor
    private func saveNickname() async {
        savingNickname = true
        nicknameError = nil
        defer { savingNickname = false }
        let next = nicknameDraft.trimmingCharacters(in: .whitespacesAndNewlines)
        let fallback = model.auth.user?.email ?? next
        do {
            try await model.auth.updateNickname(next.isEmpty ? fallback : next)
            nicknameDraft = model.auth.user?.displayName ?? next
        } catch {
            nicknameError = model.language.t("user.nicknameFailed")
        }
    }

    @MainActor
    private func applyPickedAvatar(_ item: PhotosPickerItem) async {
        savingAvatar = true
        avatarError = nil
        defer {
            savingAvatar = false
            pickerItem = nil
        }
        do {
            guard let data = try await item.loadTransferable(type: Data.self),
                  let image = UIImage(data: data),
                  let jpeg = Self.jpegAvatarData(from: image)
            else {
                avatarError = model.language.t("user.avatarInvalid")
                return
            }
            try await model.auth.uploadAvatar(jpeg)
        } catch {
            avatarError = error.localizedDescription
        }
    }

    @MainActor
    private func restoreDefaultAvatar() async {
        savingAvatar = true
        avatarError = nil
        defer { savingAvatar = false }
        do {
            try await model.auth.resetAvatar()
        } catch {
            avatarError = error.localizedDescription
        }
    }

    private static func jpegAvatarData(from image: UIImage) -> Data? {
        let maxSide: CGFloat = 512
        let longest = max(image.size.width, image.size.height)
        let scale = longest > maxSide ? maxSide / longest : 1
        let size = CGSize(width: image.size.width * scale, height: image.size.height * scale)
        let renderer = UIGraphicsImageRenderer(size: size)
        let rendered = renderer.image { _ in
            image.draw(in: CGRect(origin: .zero, size: size))
        }
        return rendered.jpegData(compressionQuality: 0.86)
    }

    private static let isoFractional: ISO8601DateFormatter = {
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return formatter
    }()

    private static let iso: ISO8601DateFormatter = {
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime]
        return formatter
    }()
}
