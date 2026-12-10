import XCTest

let appId = "com.lkurczab.patternly"

func attach(_ name: String, _ app: XCUIApplication? = nil, tree: Bool = false) {
    let shot = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
    shot.name = name; shot.lifetime = .keepAlways
    XCTContext.runActivity(named: name) { $0.add(shot) }
    if tree, let app = app {
        let t = XCTAttachment(string: app.debugDescription)
        t.name = name + "-tree"; t.lifetime = .keepAlways
        XCTContext.runActivity(named: name + "-tree") { $0.add(t) }
    }
}

class DeviceCase: XCTestCase {
    var app: XCUIApplication!
    override func setUp() {
        continueAfterFailure = false
        app = XCUIApplication(bundleIdentifier: appId)
        app.terminate()
        app.launch()
        _ = app.wait(for: .runningForeground, timeout: 30)
    }
    /// Element by exact accessibility identifier.
    func el(_ id: String) -> XCUIElement { app.descendants(matching: .any).matching(identifier: id).firstMatch }
    /// First element whose identifier starts with a prefix.
    func pre(_ prefix: String) -> XCUIElement {
        app.descendants(matching: .any).matching(NSPredicate(format: "identifier BEGINSWITH %@", prefix)).firstMatch
    }
    func text(_ s: String) -> XCUIElement {
        app.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS[c] %@", s)).firstMatch
    }
    @discardableResult func wait(_ e: XCUIElement, _ t: TimeInterval = 20) -> Bool { e.waitForExistence(timeout: t) }
    func tap(_ e: XCUIElement, _ t: TimeInterval = 20, file: StaticString = #filePath, line: UInt = #line) {
        XCTAssertTrue(e.waitForExistence(timeout: t), "missing \(e)", file: file, line: line)
        e.tap()
    }
    func scrollTo(_ e: XCUIElement, max: Int = 12) {
        var n = 0
        while !(e.exists && e.isHittable) && n < max { app.swipeUp(); n += 1 }
    }
    func dump(_ name: String) { attach(name, app, tree: true) }
    /// Gets past welcome/track selection to the tab bar as a guest.
    func ensureHome() {
        for _ in 0..<14 {
            if el("main-tab-bar-home").exists { return }
            let leave = pre("patternly:session:leave:")
            if leave.exists {
                leave.tap()
                let pause = pre("patternly:session:leave-and-resume:")
                if wait(pause, 5) { pause.tap() }
            }
            if el("account-guest").exists { el("account-guest").tap() }
            else if el("account-sign-in-guest").exists { el("account-sign-in-guest").tap() }
            else if el("patternly:home:select-track:continue").exists {
                let t = el("patternly:home:select-track:coding-interview-dsa-problem-solving")
                if t.exists { t.tap() }
                el("patternly:home:select-track:continue").tap()
            }
            sleep(2)
        }
        XCTAssertTrue(el("main-tab-bar-home").exists, "no home")
    }
}
