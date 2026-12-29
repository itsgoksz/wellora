import AppIntents

public struct WelloraShortcuts: AppShortcutsProvider {
    public static var appShortcuts: [AppShortcut] {
        AppShortcut(
            intent: LogMealIntent(),
            phrases: [
                "Log food in \(.applicationName)",
                "Add meal to \(.applicationName)",
                "Track meal in \(.applicationName)",
                "Log what I ate in \(.applicationName)"
            ],
            shortTitle: "Log Meal",
            systemImageName: "fork.knife"
        )
    }
}
