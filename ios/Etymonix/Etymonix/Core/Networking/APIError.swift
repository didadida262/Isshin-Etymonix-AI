import Foundation

enum APIError: LocalizedError, Equatable {
    case invalidURL
    case http(status: Int, detail: String)
    case decoding(String)
    case transport(String)
    case unauthorized
    case emptyBody

    var errorDescription: String? {
        switch self {
        case .invalidURL: return "Invalid API URL"
        case .http(_, let detail): return detail
        case .decoding(let msg): return msg
        case .transport(let msg): return msg
        case .unauthorized: return "Unauthorized"
        case .emptyBody: return "Empty response"
        }
    }

    static func fromResponse(status: Int, data: Data) -> APIError {
        if let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any] {
            if let detail = formatDetail(json["detail"]) ?? formatDetail(json["message"]) {
                return .http(status: status, detail: detail)
            }
        }
        if let raw = String(data: data, encoding: .utf8), !raw.isEmpty {
            return .http(status: status, detail: raw)
        }
        return .http(status: status, detail: "Request failed (\(status))")
    }

    private static func formatDetail(_ detail: Any?) -> String? {
        guard let detail else { return nil }
        if let s = detail as? String, !s.isEmpty { return s }
        if let arr = detail as? [[String: Any]] {
            let parts = arr.compactMap { row -> String? in
                let msg = row["msg"] as? String ?? String(describing: row)
                if let loc = row["loc"] as? [Any] {
                    let where_ = loc.compactMap { $0 as? String }.filter { $0 != "body" }.joined(separator: ".")
                    return where_.isEmpty ? msg : "\(where_): \(msg)"
                }
                return msg
            }
            let joined = parts.joined(separator: "；")
            return joined.isEmpty ? nil : joined
        }
        return nil
    }
}
