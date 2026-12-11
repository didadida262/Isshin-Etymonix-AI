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
    var currentCard: ActiveCard?
    var showFinale = false
    var lastVerdict: String?
    /// True when the latest miss came from countdown expiry (for dock tip copy).
    var lastVerdictTimedOut = false
    var serverRoundId: String?
    var unitId: Int?
    var library: VocabLibrary = .weixiaolv

    var canJudge: Bool {
        active && currentCard != nil && !judgedThisRound && !showFinale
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
        round = 0
        judgedThisRound = false
        isJudging = false
        currentCard = nil
        showFinale = false
        lastVerdict = nil
        lastVerdictTimedOut = false
    }

    func stopSession() {
        serverRoundId = nil
        unitId = nil
        active = false
        round = 0
        maxRounds = AppConfig.maxSprintRounds
        practiceMode = .sprint
        judgedThisRound = false
        isJudging = false
        currentCard = nil
        showFinale = false
        lastVerdict = nil
        lastVerdictTimedOut = false
    }

    func beginRound(card: ActiveCard, round: Int) {
        self.round = round
        currentCard = card
        judgedThisRound = false
        isJudging = false
        lastVerdict = nil
        lastVerdictTimedOut = false
    }

    func setJudging(_ judging: Bool) {
        isJudging = judging
    }

    func recordVerdict(_ verdict: String, timedOut: Bool = false) {
        if verdict == "正确" {
            correct += 1
            lastVerdictTimedOut = false
        } else {
            wrong += 1
            lastVerdictTimedOut = timedOut
        }
        judgedThisRound = true
        lastVerdict = verdict
    }

    @discardableResult
    func completeSession() -> (serverRoundId: String?, correct: Int, wrong: Int) {
        active = false
        currentCard = nil
        showFinale = true
        return (serverRoundId, correct, wrong)
    }

    func dismissFinale() {
        serverRoundId = nil
        unitId = nil
        showFinale = false
        round = 0
        correct = 0
        wrong = 0
        judgedThisRound = false
        currentCard = nil
        lastVerdict = nil
        lastVerdictTimedOut = false
    }
}
