import SwiftUI
import WidgetKit

// Today's three main meals: what is logged, and one tap to log what is missing.
// The app writes the numbers (setWidgetMeals in WelloraPlugin.swift); the widget only reads them.

struct MealsDay {
    static let slots = ["breakfast", "lunch", "dinner"]
    var goal = 2000
    var total = 0
    var logged: [String: Int] = [:]

    static func load(for date: Date) -> MealsDay {
        let json = UserDefaults(suiteName: "group.app.wellora.ios")?.string(forKey: "widget_meals") ?? "{}"
        let raw = (try? JSONSerialization.jsonObject(with: Data(json.utf8))) as? [String: Any] ?? [:]
        var day = MealsDay()
        day.goal = max(1, (raw["goal"] as? NSNumber)?.intValue ?? 2000)
        // numbers from another day mean nothing has been logged yet today
        let c = Calendar(identifier: .gregorian).dateComponents([.year, .month, .day], from: date)
        guard raw["date"] as? String == String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0) else { return day }
        day.total = (raw["total"] as? NSNumber)?.intValue ?? 0
        for (slot, kcal) in raw["slots"] as? [String: Any] ?? [:] { day.logged[slot] = (kcal as? NSNumber)?.intValue }
        return day
    }

    /// The meal for this time of day, else one missed earlier, else the next one coming up.
    func next(at date: Date) -> String? {
        let h = Double(Calendar.current.component(.hour, from: date)) + Double(Calendar.current.component(.minute, from: date)) / 60
        let current = h < 11 ? 0 : h < 16.5 ? 1 : 2
        let order = [current] + Array(0..<current) + Array((current + 1)..<3)
        return order.map { Self.slots[$0] }.first { logged[$0] == nil }
    }
}

struct MealsEntry: TimelineEntry {
    let date: Date
    let day: MealsDay
    var look = Look()
}

struct MealsProvider: TimelineProvider {
    private let sample = MealsDay(goal: 2000, total: 860, logged: ["breakfast": 320, "lunch": 540])

    func placeholder(in context: Context) -> MealsEntry { MealsEntry(date: Date(), day: sample) }

    func getSnapshot(in context: Context, completion: @escaping (MealsEntry) -> Void) {
        completion(MealsEntry(date: Date(), day: context.isPreview ? sample : .load(for: Date()), look: Look.load(StepsIntent())))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<MealsEntry>) -> Void) {
        let now = Date(), cal = Calendar.current
        let today = cal.startOfDay(for: now)
        let tomorrow = cal.date(byAdding: .day, value: 1, to: today) ?? now.addingTimeInterval(86_400)
        // redraw when the meal it asks for changes, and at midnight, when the day starts empty
        let turns = [cal.date(bySettingHour: 11, minute: 0, second: 0, of: now), cal.date(bySettingHour: 16, minute: 30, second: 0, of: now)]
            .compactMap { $0 }.filter { $0 > now }
        let look = Look.load(StepsIntent())
        completion(Timeline(entries: ([now] + turns + [tomorrow]).map { MealsEntry(date: $0, day: .load(for: $0), look: look) }, policy: .atEnd))
    }
}

struct MealsWidgetView: View {
    @Environment(\.widgetFamily) private var family
    let entry: MealsEntry

    private var look: Look { entry.look }
    private var day: MealsDay { entry.day }
    private var next: String? { day.next(at: entry.date) }
    private var count: Int { MealsDay.slots.filter { day.logged[$0] != nil }.count }
    private func link(_ slot: String?) -> URL { URL(string: "app.wellora.ios://log" + (slot.map { "?slot=" + $0 } ?? ""))! }

    var body: some View {
        switch family {
        case .accessoryCircular:
            Gauge(value: Double(count), in: 0...3) { Image(systemName: "fork.knife") } currentValueLabel: { Text("\(count)/3") }
                .gaugeStyle(.accessoryCircularCapacity)
                .accessibilityLabel("\(count) of 3 meals logged")
                .widgetURL(link(next))
        case .systemMedium:
            VStack(alignment: .leading, spacing: 12) {
                header
                HStack(spacing: 8) { ForEach(MealsDay.slots, id: \.self) { slot in Link(destination: link(slot)) { cell(slot) } } }
            }
            .foregroundStyle(look.ink)
        default:
            VStack(alignment: .leading, spacing: 0) {
                HStack(spacing: 5) {
                    ForEach(MealsDay.slots, id: \.self) { slot in
                        Capsule().fill(day.logged[slot] != nil ? look.accent : look.ink.opacity(0.18)).frame(height: 6)
                    }
                }
                Spacer(minLength: 8)
                Text(day.total.formatted()).font(.system(size: 34, weight: .bold, design: .rounded)).minimumScaleFactor(0.5).lineLimit(1)
                Text("of \(day.goal.formatted()) kcal").font(.caption2).opacity(0.62)
                Spacer(minLength: 8)
                HStack(spacing: 5) {
                    Image(systemName: next == nil ? "checkmark" : "plus").font(.system(size: 11, weight: .bold))
                    Text(next.map { "Log " + $0 } ?? "All 3 logged").font(.system(size: 13, weight: .semibold)).lineLimit(1).minimumScaleFactor(0.8)
                }
                .foregroundStyle(look.accent)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .foregroundStyle(look.ink)
            .accessibilityElement(children: .ignore)
            .accessibilityLabel("\(count) of 3 meals logged, \(day.total) of \(day.goal) calories. " + (next.map { "Log " + $0 } ?? ""))
            .widgetURL(link(next))
        }
    }

    private var header: some View {
        HStack(alignment: .firstTextBaseline, spacing: 5) {
            Text(day.total.formatted()).font(.system(size: 26, weight: .bold, design: .rounded))
            Text("of \(day.goal.formatted()) kcal").font(.caption).opacity(0.62)
        }
    }

    private func cell(_ slot: String) -> some View {
        let kcal = day.logged[slot]
        return VStack(alignment: .leading, spacing: 4) {
            Text(slot.capitalized).font(.system(size: 12, weight: .medium)).opacity(0.7).lineLimit(1).minimumScaleFactor(0.7)
            if let kcal {
                Text(kcal.formatted()).font(.system(size: 18, weight: .semibold, design: .rounded))
            } else {
                Label("Log", systemImage: "plus").labelStyle(.titleAndIcon).font(.system(size: 14, weight: .semibold)).foregroundStyle(look.accent).frame(height: 22)
            }
        }
        .padding(10)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(look.ink.opacity(slot == next ? 0.16 : 0.08)))
    }
}

struct MealsWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "WelloraMeals", provider: MealsProvider()) { entry in
            MealsWidgetView(entry: entry)
                .containerBackground(for: .widget) { StepsBackground(look: entry.look) }
        }
        .configurationDisplayName("Today's meals")
        .description("See what you have logged and add the next meal in one tap.")
        .supportedFamilies([.systemSmall, .systemMedium, .accessoryCircular])
    }
}
