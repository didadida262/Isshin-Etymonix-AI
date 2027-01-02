import Foundation
import Observation

enum AppLanguage: String, CaseIterable {
    case zh
    case en
}

@Observable
final class LanguageStore {
    var lang: AppLanguage {
        didSet { UserDefaults.standard.set(lang.rawValue, forKey: "app-language") }
    }

    init() {
        if let raw = UserDefaults.standard.string(forKey: "app-language"),
           let value = AppLanguage(rawValue: raw) {
            lang = value
        } else {
            lang = .en
        }
    }

    func toggle() {
        lang = lang == .zh ? .en : .zh
    }

    func t(_ key: String) -> String {
        L10n.string(key, lang: lang)
    }
}

enum L10n {
    static func string(_ key: String, lang: AppLanguage) -> String {
        table[key]?[lang] ?? key
    }

    private static let table: [String: [AppLanguage: String]] = [
        // Home — match frontend HomePage.tsx
        "app.title": [.zh: "Isshin 词库", .en: "Isshin Libraries"],
        "home.weixiaolv": [.zh: "韦小绿", .en: "Wei Xiao Lu"],
        "home.weixiaolv.desc": [.zh: "词根体系 · 轰炸记忆", .en: "Root system · Bombard drills"],
        "home.ielts": [.zh: "雅思核心词库", .en: "IELTS Core"],
        "home.ielts.desc": [.zh: "主题单元 · 单词轰炸", .en: "Topic units · Word bombard"],
        "home.enter": [.zh: "进入", .en: "Enter"],
        "sidebar.open": [.zh: "菜单", .en: "Menu"],
        "sidebar.close": [.zh: "收起菜单", .en: "Close menu"],
        "sidebar.user": [.zh: "用户", .en: "Account"],
        "user.avatar": [.zh: "用户头像", .en: "User avatar"],
        "sidebar.settings": [.zh: "设置", .en: "Settings"],
        "sidebar.language": [.zh: "语言", .en: "Language"],

        // Units list headers — match RootBombardPage / IeltsUnitsPage
        "units.weixiaolv": [.zh: "Isshin 英文词根斩", .en: "Isshin English Root Kill"],
        "units.ielts": [.zh: "雅思核心词库", .en: "IELTS Core"],
        "units.back": [.zh: "返回", .en: "Back"],
        "units.locked": [.zh: "锁定", .en: "LOCKED"],
        "units.completed": [.zh: "完成", .en: "Done"],
        "units.fullCompleted": [.zh: "全通", .en: "Full"],
        "units.words": [.zh: "词", .en: "words"],
        "units.collected": [.zh: "收录", .en: "Collected"],
        "units.cardNo": [.zh: "单元", .en: "Unit"],
        "units.loading": [.zh: "加载中…", .en: "Loading…"],
        "units.sync.title": [.zh: "同步词库", .en: "Syncing arsenal"],
        "units.sync.hint": [.zh: "正在拉取单元与解锁状态…", .en: "Fetching units and unlock state…"],
        "units.empty": [.zh: "暂无单元", .en: "No units"],

        // Bombard — match BombardPage BOMBARD_UI + chatUiI18n
        "bombard.unitPrefix": [.zh: "单元", .en: "Unit"],
        "bombard.start": [.zh: "开始轰炸", .en: "Start Bombard"],
        "bombard.start.strike": [.zh: "开始直击", .en: "Start Strike"],
        "bombard.starting": [.zh: "启动中…", .en: "Starting…"],
        "bombard.loading": [.zh: "正在进入轰炸…", .en: "Entering bombard…"],
        "bombard.loading.hint": [.zh: "准备输入与计时", .en: "Arming input & timer"],
        "bombard.open.title": [.zh: "进入单元", .en: "Opening unit"],
        "bombard.open.hint": [.zh: "正在加载词库…", .en: "Loading words…"],
        "bombard.stop": [.zh: "停止轰炸", .en: "Stop Bombard"],
        "bombard.stop.short": [.zh: "停止", .en: "Stop"],
        "bombard.pause": [.zh: "暂停", .en: "Pause"],
        "bombard.resume": [.zh: "继续", .en: "Resume"],
        "bombard.strike": [.zh: "直击要害", .en: "Strike"],
        "bombard.full": [.zh: "全量练习", .en: "Full"],
        "bombard.tolerance": [.zh: "容错", .en: "Allow"],
        "bombard.mode.strike": [.zh: "直击要害：按顺序练完本月错词", .en: "Strike: practice this month’s misses in order"],
        "bombard.mode.full": [.zh: "全量练习：按顺序练完本单元全部词", .en: "Full: practice every word in order"],
        "bombard.mode.banner.strike.kicker": [.zh: "直击模式", .en: "STRIKE"],
        "bombard.mode.banner.full.kicker": [.zh: "全量模式", .en: "FULL RUN"],
        "bombard.mode.banner.strike.detail": [.zh: "按顺序练完本月错词", .en: "Practice this month’s misses in order"],
        "bombard.mode.banner.full.detail": [.zh: "按顺序练完本单元全部词", .en: "Practice every word in order"],
        "bombard.suffix": [.zh: "词根斩", .en: "Root Kill"],
        "bombard.suffix.ielts": [.zh: "雅思核心", .en: "IELTS Core"],
        "bombard.submit": [.zh: "发送阅卷", .en: "Submit"],
        "bombard.placeholder": [.zh: "请在此输入词根解释，发送后阅卷", .en: "Enter your root explanation and submit"],
        "bombard.placeholder.word": [.zh: "请在此输入单词释义，发送后阅卷", .en: "Enter the word meaning and submit"],
        "bombard.tip.correct": [.zh: "回答正确", .en: "Correct"],
        "bombard.tip.wrong": [.zh: "回答错误", .en: "Incorrect"],
        "bombard.tip.timeout": [.zh: "超时未答", .en: "Timed out"],
        "bombard.timeout.explanation": [.zh: "（超时未作答）", .en: "(timed out — no answer)"],
        "bombard.timeout.feedback": [.zh: "倒计时结束，未提交释义，记为错误。", .en: "Time ran out with no answer — marked wrong."],
        "bombard.correct": [.zh: "正确", .en: "Correct"],
        "bombard.wrong": [.zh: "错误", .en: "Incorrect"],
        "bombard.verdict": [.zh: "【裁决】", .en: "[Verdict]"],
        "bombard.again": [.zh: "再来一局", .en: "Play again"],
        "bombard.done": [.zh: "返回词卡", .en: "Back to cards"],
        "bombard.reveal": [.zh: "全开", .en: "Reveal all"],
        "bombard.restore": [.zh: "还原", .en: "Restore"],

        "note.official": [.zh: "标准释义", .en: "Definition"],
        "note.placeholder": [.zh: "写下你自己对这个词的理解…", .en: "Write your own understanding of this word…"],
        "note.save": [.zh: "保存", .en: "Save"],
        "note.saving": [.zh: "保存中…", .en: "Saving…"],
        "note.cancel": [.zh: "取消", .en: "Cancel"],
        "note.saveFailed": [.zh: "保存失败，请稍后重试", .en: "Could not save. Please try again."],
        "note.edit": [.zh: "编辑我的理解", .en: "Edit my understanding"],
        "word.copy": [.zh: "点击复制", .en: "Click to copy"],
        "word.copied": [.zh: "已复制", .en: "Copied"],

        // Judge chat — match chatUiI18n
        "chat.title": [.zh: "判官", .en: "Judge"],
        "chat.placeholder": [.zh: "输入消息，Enter 发送", .en: "Message…"],
        "chat.placeholder.afterJudge": [.zh: "本轮已阅卷，可继续向判官提问", .en: "Round graded — ask the Judge anything"],
        "chat.placeholder.nextCard": [.zh: "判定完成，即将下一张…", .en: "Graded — next card…"],
        "chat.dock.placeholder": [.zh: "输入释义后发送", .en: "Type meaning, then send"],
        "chat.placeholder.paused": [.zh: "已暂停，继续后再作答", .en: "Paused — resume to answer"],
        "chat.judging": [.zh: "判官阅卷中…", .en: "Judge is grading…"],
        "chat.send": [.zh: "发送", .en: "Send"],

        "auth.brand": [.zh: "Isshin 英文词根斩", .en: "Isshin English Root Kill"],
        "auth.login": [.zh: "登录", .en: "Sign in"],
        "auth.register": [.zh: "注册", .en: "Sign up"],
        "auth.login.busy": [.zh: "登录中…", .en: "Signing in…"],
        "auth.register.busy": [.zh: "注册中…", .en: "Creating account…"],
        "auth.register.submit": [.zh: "创建账号", .en: "Create account"],
        "auth.email": [.zh: "邮箱", .en: "Email"],
        "auth.email.placeholder": [.zh: "you@example.com", .en: "you@example.com"],
        "auth.password": [.zh: "密码", .en: "Password"],
        "auth.confirmPassword": [.zh: "确认密码", .en: "Confirm password"],
        "auth.passwordMismatch": [.zh: "两次输入的密码不一致", .en: "Passwords do not match"],
        "auth.passwordTooShort": [.zh: "密码至少 6 位", .en: "Password must be at least 6 characters"],
        "auth.emailRequired": [.zh: "请填写邮箱", .en: "Email is required"],
        "auth.invalidEmail": [.zh: "请输入有效的邮箱地址", .en: "Enter a valid email address"],
        "auth.showPassword": [.zh: "显示密码", .en: "Show password"],
        "auth.hidePassword": [.zh: "隐藏密码", .en: "Hide password"],
        "auth.switch.register": [.zh: "还没有账号？注册", .en: "No account? Sign up"],
        "auth.switch.login": [.zh: "已有账号？登录", .en: "Already have an account? Sign in"],
        "auth.language": [.zh: "切换到英文", .en: "Switch to Chinese"],
        "auth.boot.title": [.zh: "正在进入词库", .en: "Entering arsenal"],
        "auth.boot.hint": [.zh: "校验会话 · 同步偏好设置…", .en: "Restoring session · syncing prefs…"],

        "settings.title": [.zh: "设置", .en: "Settings"],
        "settings.baseUrl": [.zh: "Base URL", .en: "Base URL"],
        "settings.model": [.zh: "模型", .en: "Model"],
        "settings.apiKey": [.zh: "API Key（内置）", .en: "API Key (built-in)"],
        "settings.test": [.zh: "测试连通性", .en: "Test connection"],
        "settings.save": [.zh: "保存", .en: "Save"],
        "settings.test.ok": [.zh: "连接成功，模型已正常响应", .en: "Connected — model responded"],
        "settings.test.ok.preview": [.zh: "连接成功，模型回复：%@", .en: "Connected — reply: %@"],
        "settings.test.fail": [.zh: "连接失败", .en: "Connection failed"],

        // Study log — match StudyLogModal COPY
        "studyLog.loading": [.zh: "同步记录", .en: "Syncing history"],
        "studyLog.loading.hint": [.zh: "正在同步作答记录…", .en: "Syncing answer history…"],
        "studyLog.title": [.zh: "挑战记录", .en: "Challenge log"],
        "studyLog.empty": [.zh: "还没有练习轮次。开始一轮轰炸测试后会出现在这里。", .en: "No practice rounds yet. They appear after a bombard round."],
        "studyLog.emptyAnswers": [.zh: "这一轮还没有答词记录。", .en: "No answers in this round yet."],
        "studyLog.finished": [.zh: "已结束", .en: "Finished"],
        "studyLog.inProgress": [.zh: "进行中", .en: "In progress"],
        "studyLog.answers": [.zh: "题", .en: "answers"],
        "studyLog.hit": [.zh: "对", .en: "OK"],
        "studyLog.miss": [.zh: "错", .en: "NG"],
        "studyLog.accuracy": [.zh: "正确率", .en: "Accuracy"],
        "studyLog.root": [.zh: "词根", .en: "Root"],
        "studyLog.definition": [.zh: "标准释义", .en: "Definition"],
        "studyLog.yourAnswer": [.zh: "你的回答", .en: "Your answer"],
        "studyLog.feedback": [.zh: "评语", .en: "Feedback"],
        "studyLog.correct": [.zh: "正确", .en: "Correct"],
        "studyLog.wrong": [.zh: "错误", .en: "Wrong"],
        "studyLog.detail": [.zh: "本轮详情", .en: "Round detail"],
        "studyLog.exportWrong": [.zh: "导出错误词", .en: "Export wrong words"],
        "studyLog.exportEmpty": [.zh: "本轮没有错误词", .en: "No wrong words in this round"],
        "studyLog.exportFailed": [.zh: "导出失败，请稍后重试", .en: "Export failed. Please try again."],

        "user.signOut": [.zh: "退出登录", .en: "Sign out"],
        "user.account": [.zh: "账户信息", .en: "Account"],
        "user.email": [.zh: "邮箱", .en: "Email"],
        "user.nickname": [.zh: "昵称", .en: "Nickname"],
        "user.editNickname": [.zh: "编辑昵称", .en: "Edit nickname"],
        "user.confirmNickname": [.zh: "确定", .en: "Confirm"],
        "user.cancelNickname": [.zh: "取消", .en: "Cancel"],
        "user.saveNickname": [.zh: "保存昵称", .en: "Save nickname"],
        "user.nicknameFailed": [.zh: "昵称保存失败，请稍后重试", .en: "Could not save nickname. Please try again."],
        "user.registered": [.zh: "注册时间", .en: "Registered"],
        "user.lastLogin": [.zh: "上次登录", .en: "Last sign-in"],
        "user.changeAvatar": [.zh: "修改头像", .en: "Change avatar"],
        "user.resetAvatar": [.zh: "恢复默认", .en: "Reset"],
        "user.avatarInvalid": [.zh: "无法读取这张图片", .en: "Could not read that image"],
        "common.error": [.zh: "出错了", .en: "Something went wrong"],
        "common.retry": [.zh: "重试", .en: "Retry"],
        "common.close": [.zh: "关闭", .en: "Close"],
    ]
}
