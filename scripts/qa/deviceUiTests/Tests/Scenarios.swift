import XCTest

final class Scenarios: DeviceCase {
    func test00_boot() {
        ensureHome()
        sleep(2)
        dump("00-home")
    }
    func test01_ui08_complaint_sheet() {
        ensureHome()
        tap(el("main-tab-bar-settings"))
        scrollTo(el("settings-legal-information"))
        tap(el("settings-legal-information"))
        scrollTo(el("legal-request-complaint"))
        tap(el("legal-request-complaint"))
        XCTAssertTrue(wait(el("legal-request-create-complaint")))
        sleep(1)
        tap(el("legal-request-create-complaint"))
        sleep(2)
        let region = el("settings-bottom-sheet-drag-region")
        XCTAssertTrue(wait(region))
        // Pristine sheet: gesture closes without warning.
        func dragDown() {
            let a = region.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.3))
            a.press(forDuration: 0.1, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.98)))
        }
        tap(el("legal-request-narrative"))
        app.typeText("Device check")
        attach("01a-sheet-with-text", app)
        app.keyboards.buttons["return"].tap()
        dragDown()
        XCTAssertTrue(wait(text("Discard changes"), 10), "no discard warning")
        attach("01b-discard-warning", app, tree: true)
        // Keep editing: sheet stays with the text.
        let keep = app.buttons.matching(NSPredicate(format: "label CONTAINS[c] 'Keep editing'")).firstMatch
        tap(keep)
        sleep(1)
        XCTAssertTrue(el("legal-request-narrative").exists, "sheet closed after Keep editing")
        attach("01c-after-keep-editing", app)
        dragDown()
        XCTAssertTrue(wait(text("Discard changes"), 10))
        let discard = app.buttons.matching(NSPredicate(format: "label == 'Discard' OR label CONTAINS[c] 'Discard' AND NOT label CONTAINS[c] 'changes'")).firstMatch
        tap(discard)
        sleep(2)
        XCTAssertFalse(el("legal-request-narrative").exists, "sheet still open after Discard")
        XCTAssertTrue(el("legal-request-create-complaint").exists)
        attach("01d-after-discard", app)
    }

    func startPracticeSession() {
        tap(el("main-tab-bar-practice"))
        tap(el("patternly:practice:start-session"))
        XCTAssertTrue(wait(pre("patternly:session:option:"), 40))
    }

    func test02_ui25_conflict_dialog() {
        ensureHome()
        startPracticeSession()
        tap(pre("patternly:session:leave:"))
        tap(pre("patternly:session:leave-and-resume:"))
        XCTAssertTrue(wait(el("main-tab-bar-practice"), 20))
        tap(el("main-tab-bar-practice"))
        tap(el("patternly:practice:mode-card:coding-interview-guided-practice"))
        XCTAssertTrue(wait(text("is in progress"), 10), "no conflict dialog")
        for b in ["Resume", "End and start", "Cancel"] {
            XCTAssertTrue(app.buttons.matching(NSPredicate(format: "label CONTAINS[c] %@", b)).firstMatch.exists, "missing button \(b)")
        }
        attach("02a-conflict-dialog", app, tree: true)
        tap(app.buttons["Cancel"])
        sleep(1)
        XCTAssertFalse(text("is in progress").exists)
        XCTAssertTrue(el("patternly:practice:start-session").exists, "Cancel should stay on Practice")
        attach("02b-after-cancel", app)
    }

    func test03_ui23_result_and_answers() {
        ensureHome()
        startPracticeSession()
        // Answer until one answer is wrong (max 6 questions), then end early.
        var wrong = 0
        for i in 0..<6 {
            XCTAssertTrue(wait(pre("patternly:session:option:"), 30))
            let opts = app.descendants(matching: .any).matching(NSPredicate(format: "identifier BEGINSWITH 'patternly:session:option:'"))
            opts.element(boundBy: i % 4 == 0 ? 1 : 0).tap()
            tap(pre("patternly:session:submit:"))
            sleep(2)
            if i == 0 { attach("03a-feedback", app) }
            if text("Incorrect").exists || text("Not quite").exists { wrong += 1 }
            let cont = pre("patternly:session:continue:")
            if wrong >= 1 { break }
            if wait(cont, 5) { cont.tap() }
        }
        tap(pre("patternly:session:leave:"))
        tap(pre("patternly:session:abandon:"))
        XCTAssertTrue(wait(pre("patternly:summary:root:"), 30))
        sleep(2)
        attach("03b-result", app, tree: true)
        let review = app.buttons.matching(NSPredicate(format: "label CONTAINS[c] 'Review mistakes'")).firstMatch
        if wrong > 0 { XCTAssertTrue(review.exists, "no Review mistakes action although \(wrong) wrong") }
        tap(pre("patternly:summary:review-answers:"))
        sleep(2)
        attach("03c-answer-list", app, tree: true)
    }

    func test04_doc7_today_after_slot() {
        ensureHome()
        tap(el("main-tab-bar-home"))
        let set = el("patternly:home:guest-goal-onboarding:set-goal")
        if wait(set, 10) {
            set.tap()
            tap(el("patternly:goal:type:prepare_for_an_interview"))
            scrollTo(el("goal-target-date-open"))
            tap(el("goal-target-date-open"))
            sleep(1)
            let f = DateFormatter(); f.dateFormat = "yyyy-MM-dd"; f.locale = Locale(identifier: "en_US_POSIX")
            let target = Calendar.current.date(byAdding: .day, value: 20, to: Date())!
            if Calendar.current.component(.month, from: target) != Calendar.current.component(.month, from: Date()) {
                tap(el("goal-calendar-next-month")); sleep(1)
            }
            tap(el("goal-calendar-date-" + f.string(from: target)))
            tap(el("goal-target-date-set"))
            sleep(1)
            app.swipeUp()
            let m = app.buttons.matching(NSPredicate(format: "label CONTAINS '30 min'")).firstMatch
            if m.exists { m.tap() }
            scrollTo(el("patternly:goal:save"))
            tap(el("patternly:goal:save"))
            tap(el("patternly:learning-plan:accept"), 40)
            // Goal edit path (11.12.2026): accepting returns to the goal summary.
            XCTAssertTrue(wait(el("patternly:goal:summary:edit"), 40))
            for _ in 0..<5 where !el("main-tab-bar-home").exists {
                let b = el("patternly:navigation:back"); if b.exists { b.tap() }; sleep(1)
            }
            tap(el("main-tab-bar-home"))
        }
        sleep(3)
        attach("04a-today", app, tree: true)
        XCTAssertTrue(text("still possible today").exists, "no 'still possible today' on Today")
        attach("04b-today-slot", app)
    }

    /// D-T2 on an existing plan: ensures today is a slot day (taps only if not selected yet, so reruns are idempotent) at 00:30 (already passed), returns to Today and expects the "still possible today" line.
    /// Never starts or abandons a session (that would turn the day into "skipped").
    func test05_dt2_edit_schedule_then_today() {
        ensureHome()
        tap(el("main-tab-bar-progress"))
        // Goal edit path (11.12.2026): Progress has one goal entry; the schedule is the goal screen's "Practice time" row.
        let goal = el("patternly:progress:goal")
        scrollTo(goal)
        dump("05a-progress")
        tap(goal)
        let practiceTime = el("patternly:goal:summary:practice-time")
        scrollTo(practiceTime)
        tap(practiceTime)
        let ready = el("patternly:learning-plan:editor:state:ready")
        XCTAssertTrue(wait(ready, 20), "editor not ready")
        dump("05b-editor")
        let days = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"]
        let today = days[Calendar.current.component(.weekday, from: Date()) - 1]
        let dayBtn = el("patternly:learning-plan:editor:day:" + today)
        scrollTo(dayBtn)
        // Idempotent: the day button exposes accessibilityState.selected (isSelected). Tap only when today is not yet in the schedule,
        // so a repeated run never toggles the day back out of the plan.
        if !dayBtn.isSelected { dayBtn.tap(); sleep(1) }
        XCTAssertTrue(dayBtn.isSelected, "today is not selected in the schedule editor")
        // UI-09: one shared time by default; per-day times sit behind the "Different time per day" switch.
        let time = el("patternly:learning-plan:editor:time:" + today)
        if !time.exists {
            let separate = el("patternly:learning-plan:editor:separate-times")
            scrollTo(separate)
            tap(separate)
            sleep(1)
        }
        scrollTo(time)
        tap(time)
        let current = (time.value as? String) ?? ""
        time.typeText(String(repeating: XCUIKeyboardKey.delete.rawValue, count: max(current.count, 5)) + "00:30")
        dump("05c-editor-time")
        app.keyboards.buttons["return"].tap()
        let save = el("patternly:learning-plan:editor:commit")
        scrollTo(save)
        tap(save)
        sleep(3)
        dump("05d-after-save")
        for _ in 0..<5 where !el("main-tab-bar-home").exists {
            let b = el("patternly:navigation:back"); if b.exists { b.tap() }; sleep(1)
        }
        tap(el("main-tab-bar-home"))
        sleep(3)
        dump("05e-today")
        XCTAssertTrue(text("still possible today").exists, "no 'still possible today' on Today")
    }
}
