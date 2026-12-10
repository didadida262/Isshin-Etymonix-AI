import Foundation

struct SSEEvent {
    var content: String?
    var error: String?
    var verdict: String?
    var feedback: String?
}

enum SSEClient {
    static func stream(
        path: String,
        body: Data,
        accessToken: String,
        timeout: TimeInterval = AppConfig.chatTimeoutSeconds,
        onEvent: @escaping @Sendable (SSEEvent) -> Void
    ) async throws {
        let base = AppConfig.apiBaseURL.absoluteString.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        let cleanPath = path.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        guard let url = URL(string: "\(base)/\(cleanPath)") else {
            throw APIError.invalidURL
        }

        var request = URLRequest(url: url, timeoutInterval: timeout)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue("Bearer \(accessToken)", forHTTPHeaderField: "Authorization")
        request.setValue("text/event-stream", forHTTPHeaderField: "Accept")
        request.httpBody = body

        let (bytes, response) = try await URLSession.shared.bytes(for: request)
        guard let http = response as? HTTPURLResponse else {
            throw APIError.transport("Invalid response")
        }
        if http.statusCode == 401 {
            throw APIError.unauthorized
        }
        guard (200..<300).contains(http.statusCode) else {
            var data = Data()
            for try await byte in bytes {
                data.append(byte)
            }
            throw APIError.fromResponse(status: http.statusCode, data: data)
        }

        var lineBuffer = ""
        for try await line in bytes.lines {
            if Task.isCancelled { break }
            lineBuffer = line
            guard lineBuffer.hasPrefix("data: ") else { continue }
            let payload = String(lineBuffer.dropFirst(6)).trimmingCharacters(in: .whitespacesAndNewlines)
            if payload == "[DONE]" { continue }
            guard let data = payload.data(using: .utf8),
                  let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any]
            else { continue }

            var event = SSEEvent()
            if let err = json["error"] {
                event.error = String(describing: err)
                onEvent(event)
                throw APIError.http(status: 500, detail: event.error ?? "Request failed")
            }
            if let content = json["content"] as? String {
                event.content = content
            }
            if let verdict = json["verdict"] as? String {
                event.verdict = verdict
                event.feedback = json["feedback"] as? String ?? ""
            }
            onEvent(event)
        }
    }
}
