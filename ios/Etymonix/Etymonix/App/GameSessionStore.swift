import Foundation
import Observation

struct ActiveCard: Equatable {
    var word: String
    var definition: String
    var root: String
    var rootMeaning: String
    var mode: String // roots | words
}

enum PracticeMode: String {
    case sprint
    case full
}

@Observable
final class GameSessionStore {
    var active = false
    var round = 0
    var maxRounds = AppConfig.maxSprintRounds
    var practiceMode: PracticeMode = .sprint
    var correct = 0
    var wrong = 0
    var judgedThisRound = false
    var isJudging = false
    /// User pause — freezes countdown and grading (matches web `paused`).
    var paused = false
    var currentCard: ActiveCard?
    var showFinale = false
    var lastVerdict: String?
    /// Judge / timeout feedback shown on the card when wrong (dock has no chat panel).
    var lastFeedback: String?
    /// True when the latest miss came from countdown expiry (for dock tip copy).
    var lastVerdictTimedOut = false
    var serverRoundId: String?
    var unitId: Int?
    var library: VocabLibrary = .weixiaolv
    /// Bumped when dock input successfully focuses — BombardView arms round-1 timer.
    var dockKeyboardReadyEpoch: Int = 0
    /// Explicit sticky flag — cleared *before* `active = false` so the field
    /// stops re-focusing before the dock is removed from the hierarchy.
    var dockKeyboardSticky = false
    /// Bumped whenever sticky is released — cancels in-flight becomeFirstResponder retries.
    var dockStickyGeneration = 0

    var canJudge: Bool {
        active && currentCard != nil && !judgedThisRound && !showFinale && !paused
    }

    func startSession(
        unitId: Int?,
        serverRoundId: String?,
        library: VocabLibrary,
        maxRounds: Int,
        practiceMode: PracticeMode
    ) {
        correct = 0
        wrong = 0
        self.serverRoundId = serverRoundId
        self.unitId = unitId
        self.library = library
        self.maxRounds = maxRounds > 0 ? maxRounds : AppConfig.maxSprintRounds
        self.practiceMode = practiceMode
        active = true
        dockKeyboardSticky = true
        round = 0
        judgedThisRound = false
        isJudging = false
        paused = false
        currentCard = nil
        showFinale = false
        lastVerdict = nil
        lastFeedback = nil
        lastVerdictTimedOut = false
        dockKeyboardReadyEpoch = 0
    }

    func setPaused(_ value: Bool) {
        paused = value
    }

    func noteDockKeyboardReady() {
        dockKeyboardReadyEpoch += 1
    }

    /// Call before tearing down the dock / showing finale.
    func releaseDockKeyboard() {
        dockKeyboardSticky = false
        dockStickyGeneration += 1
        dockKeyboardReadyEpoch = 0
    }

    func stopSession() {
        releaseDockKeyboard()
        serverRoundId = nil
        unitId = nil
        active = false
        round = 0
        maxRounds = AppConfig.maxSprintRounds
        practiceMode = .sprint
        judgedThisRound = false
        isJudging = false
        paused = false
        currentCard = nil
        showFinale = false
        lastVerdict = nil
        lastFeedback = nil
        lastVerdictTimedOut = false
    }

    func beginRound(card: ActiveCard, round: Int) {
        self.round = round
        currentCard = card
        judgedThisRound = false
        isJudging = false
        lastVerdict = nil
        lastFeedback = nil
        lastVerdictTimedOut = false
    }

    func setJudging(_ judging: Bool) {
        isJudging = judging
    }

    func recordVerdict(_ verdict: String, timedOut: Bool = false, feedback: String? = nil) {
        if verdict == "正确" {
            correct += 1
            lastVerdictTimedOut = false
        } else {
            wrong += 1
            lastVerdictTimedOut = timedOut
        }
        judgedThisRound = true
        lastFeedback = feedback?.trimmingCharacters(in: .whitespacesAndNewlines).nilIfEmpty
        lastVerdict = verdict
    }

    @discardableResult
    func completeSession() -> (serverRoundId: String?, correct: Int, wrong: Int) {
        releaseDockKeyboard()
        active = false
        currentCard = nil
        paused = false
        showFinale = true
        return (serverRoundId, correct, wrong)
    }

    func dismissFinale() {
        releaseDockKeyboard()
        serverRoundId = nil
        unitId = nil
        showFinale = false
        round = 0
        correct = 0
        wrong = 0
        judgedThisRound = false
        paused = false
        currentCard = nil
        lastVerdict = nil
        lastFeedback = nil
        lastVerdictTimedOut = false
    }
}

private extension String {
    var nilIfEmpty: String? { isEmpty ? nil : self }
}
