import AppIntents
import HealthKit
import UIKit
import SwiftUI
import WidgetKit

// MARK: - Look (colours mirror WidgetStudio.jsx)

enum ThemeChoice: String, AppEnum {
    case app, midnight, violet, ocean, sunset, forest, light, white, black, custom, photo
    static var typeDisplayRepresentation: TypeDisplayRepresentation = "Background"
    static var caseDisplayRepresentations: [ThemeChoice: DisplayRepresentation] = [
        .app: "As set in Wellora", .midnight: "Midnight", .violet: "Violet", .ocean: "Ocean", .sunset: "Sunset",
        .forest: "Forest", .light: "Pearl", .white: "White", .black: "Black", .custom: "My colour", .photo: "My photo",
    ]
}

enum StyleChoice: String, AppEnum {
    case app, ring, bar, minimal
    static var typeDisplayRepresentation: TypeDisplayRepresentation = "Style"
    static var caseDisplayRepresentations: [StyleChoice: DisplayRepresentation] = [
        .app: "As set in Wellora", .ring: "Ring", .bar: "Bar", .minimal: "Minimal",
    ]
}

enum AccentChoice: String, AppEnum {
    case match, white, black, violet, blue, teal, green, yellow, orange, red, pink
    static var typeDisplayRepresentation: TypeDisplayRepresentation = "Ring colour"
    static var caseDisplayRepresentations: [AccentChoice: DisplayRepresentation] = [
        .match: "Match background", .white: "White", .black: "Black", .violet: "Violet", .blue: "Blue", .teal: "Teal",
        .green: "Green", .yellow: "Yellow", .orange: "Orange", .red: "Red", .pink: "Pink",
    ]
    var hex: String? {
        switch self {
        case .match: return nil
        case .white: return "#ffffff"
        case .black: return "#111111"
        case .violet: return "#a78bfa"
        case .blue: return "#3b82f6"
        case .teal: return "#2dd4bf"
        case .green: return "#4ade80"
        case .yellow: return "#facc15"
        case .orange: return "#fb923c"
        case .red: return "#f87171"
        case .pink: return "#f472b6"
        }
    }
}

enum TextChoice: String, AppEnum {
    case auto, light, dark
    static var typeDisplayRepresentation: TypeDisplayRepresentation = "Text"
    static var caseDisplayRepresentations: [TextChoice: DisplayRepresentation] = [.auto: "Automatic", .light: "Light", .dark: "Dark"]
}

struct StepsIntent: WidgetConfigurationIntent {
    static var title: LocalizedStringResource = "Steps widget"
    @Parameter(title: "Background", default: .app) var theme: ThemeChoice
    @Parameter(title: "Style", default: .app) var style: StyleChoice
    @Parameter(title: "Ring colour", default: .match) var accent: AccentChoice
    @Parameter(title: "Text", default: .auto) var text: TextChoice
    @Parameter(title: "My colour (hex, e.g. #1e3a5f)") var hex: String?
    @Parameter(title: "Step goal") var goal: Int?
}

struct Look {
    var from = Color(hex: "#1c1933"), to = Color(hex: "#08070f"), accent = Color(hex: "#a78bfa"), ink = Color.white
    var style = "ring"
    var goal = 6000.0
    var photo: UIImage?

    static func load(_ intent: StepsIntent) -> Look {
        let group = "group.app.wellora.ios"
        let json = UserDefaults(suiteName: group)?.string(forKey: "widget_config") ?? "{}"
        let cfg = (try? JSONSerialization.jsonObject(with: Data(json.utf8))) as? [String: Any] ?? [:]
        var look = Look()
        look.goal = max(1000, intent.goal.map(Double.init) ?? (cfg["goal"] as? NSNumber)?.doubleValue ?? 6000)
        look.style = intent.style == .app ? (cfg["style"] as? String ?? "ring") : intent.style.rawValue
        // typing a colour is enough to use it
        let typed = intent.hex.map { "#" + $0.trimmingCharacters(in: CharacterSet(charactersIn: "# ")) }
        let ownHex = typed.flatMap { $0.count == 7 && UInt64($0.dropFirst(), radix: 16) != nil ? $0 : nil }
        let theme = ownHex != nil && (intent.theme == .app || intent.theme == .custom)
            ? "custom" : intent.theme == .app ? (cfg["theme"] as? String ?? "midnight") : intent.theme.rawValue
        func use(_ from: String, _ to: String, _ accent: String) {
            look.from = Color(hex: from); look.to = Color(hex: to); look.accent = Color(hex: accent)
        }
        switch theme {
        case "violet": use("#8b5cf6", "#3b0f8c", "#ffffff")
        case "ocean": use("#0ea5e9", "#0b2a6b", "#a5f3fc")
        case "sunset": use("#fb7185", "#6d1f7e", "#ffe4b5")
        case "forest": use("#10b981", "#053b2e", "#d1fae5")
        case "light": use("#ffffff", "#e9e4f8", "#7c3aed"); look.ink = Color(hex: "#1b1630")
        case "white": use("#ffffff", "#ffffff", "#111111"); look.ink = Color(hex: "#1b1630")
        case "black": use("#000000", "#000000", "#ffffff")
        case "custom":
            let hex = ownHex ?? cfg["color"] as? String ?? "#334155"
            look.from = Color(hex: hex); look.to = Color(hex: hex, brightness: 0.4); look.accent = .white
        case "photo":
            if let file = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group)?.appendingPathComponent("widget_photo.jpg"),
               let image = UIImage(contentsOfFile: file.path) {
                look.photo = image; look.accent = .white
            }
        default: break
        }
        if intent.text != .auto {
            look.ink = intent.text == .light ? .white : Color(hex: "#1b1630")
        }
        if let hex = intent.accent.hex { look.accent = Color(hex: hex) }
        return look
    }
}

extension Color {
    init(hex: String, brightness: Double = 1) {
        let v = UInt64(hex.dropFirst(), radix: 16) ?? 0x334155
        self.init(red: Double((v >> 16) & 255) / 255 * brightness, green: Double((v >> 8) & 255) / 255 * brightness, blue: Double(v & 255) / 255 * brightness)
    }
}

struct StepsEntry: TimelineEntry {
    let date: Date
    let steps: Int?
    var look = Look()
}

struct StepsProvider: AppIntentTimelineProvider {
    private let cacheDay = "steps_day", cacheSteps = "steps_count"

    func placeholder(in context: Context) -> StepsEntry { StepsEntry(date: Date(), steps: 4280) }

    func snapshot(for configuration: StepsIntent, in context: Context) async -> StepsEntry {
        let steps = context.isPreview ? 4280 : await today()
        return StepsEntry(date: Date(), steps: steps, look: Look.load(configuration))
    }

    func timeline(for configuration: StepsIntent, in context: Context) async -> Timeline<StepsEntry> {
        let entry = StepsEntry(date: Date(), steps: await today(), look: Look.load(configuration))
        let midnight = Calendar.current.startOfDay(for: Date()).addingTimeInterval(86_400)
        return Timeline(entries: [entry], policy: .after(min(Date().addingTimeInterval(15 * 60), midnight)))
    }

    private func today() async -> Int? {
        await withCheckedContinuation { done in load { done.resume(returning: $0) } }
    }

    /// Today's steps from Apple Health (iPhone and Apple Watch, de-duplicated). Health cannot be read while the phone is
    /// locked, so the last number read today is kept and shown until it can.
    private func load(_ completion: @escaping (Int?) -> Void) {
        let start = Calendar.current.startOfDay(for: Date())
        let defaults = UserDefaults.standard
        let cached: Int? = defaults.double(forKey: cacheDay) == start.timeIntervalSince1970 ? defaults.integer(forKey: cacheSteps) : nil
        guard HKHealthStore.isHealthDataAvailable(), let type = HKQuantityType.quantityType(forIdentifier: .stepCount) else {
            completion(cached)
            return
        }
        let today = HKQuery.predicateForSamples(withStart: start, end: Date(), options: .strictStartDate)
        let query = HKStatisticsQuery(quantityType: type, quantitySamplePredicate: today, options: .cumulativeSum) { _, result, error in
            guard let sum = result?.sumQuantity() else {
                // "no data" means no steps yet; anything else (locked, no access) keeps the last known number
                let empty = (error as? HKError)?.code == .errorNoData
                completion(empty ? (cached ?? 0) : cached)
                return
            }
            let steps = Int(sum.doubleValue(for: .count()))
            defaults.set(start.timeIntervalSince1970, forKey: cacheDay)
            defaults.set(steps, forKey: cacheSteps)
            completion(steps)
        }
        HKHealthStore().execute(query)
    }
}

struct StepsWidgetView: View {
    @Environment(\.widgetFamily) private var family
    let entry: StepsEntry

    private var look: Look { entry.look }
    private var count: String { entry.steps.map { $0.formatted() } ?? "--" }
    private var progress: Double { min(1, Double(entry.steps ?? 0) / look.goal) }
    private var goalText: String { entry.steps == nil ? "Open Wellora" : "of \(Int(look.goal).formatted())" }

    var body: some View {
        switch family {
        case .accessoryCircular:
            Gauge(value: progress) { Image(systemName: "figure.walk") } currentValueLabel: {
                Text(count).minimumScaleFactor(0.5)
            }
            .gaugeStyle(.accessoryCircularCapacity)
        case .accessoryRectangular:
            VStack(alignment: .leading, spacing: 2) {
                Label("Steps", systemImage: "figure.walk").font(.caption)
                Text(count).font(.title2.bold())
                Gauge(value: progress) { EmptyView() }.gaugeStyle(.accessoryLinearCapacity)
            }
        default:
            home.foregroundStyle(look.ink)
        }
    }

    @ViewBuilder private var home: some View {
        switch look.style {
        case "bar":
            VStack(alignment: .leading, spacing: 6) {
                Text("STEPS").font(.caption2.weight(.bold)).tracking(2).foregroundStyle(look.accent)
                Spacer(minLength: 0)
                number(40, .bold)
                GeometryReader { g in
                    ZStack(alignment: .leading) {
                        Capsule().fill(look.ink.opacity(0.16))
                        Capsule().fill(look.accent).frame(width: progress > 0 ? max(7, g.size.width * progress) : 0)
                    }
                }
                .frame(height: 7)
                Text(goalText).font(.caption2).opacity(0.62)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        case "minimal":
            VStack(spacing: 8) {
                number(48, .light)
                Capsule().fill(look.accent).frame(width: 24, height: 3)
                Text(entry.steps == nil ? "Open Wellora" : "steps today").font(.caption2).opacity(0.62)
            }
        default:
            HStack(spacing: 18) {
                ZStack {
                    Circle().stroke(look.ink.opacity(0.16), lineWidth: 10)
                    Circle().trim(from: 0, to: progress)
                        .stroke(look.accent, style: StrokeStyle(lineWidth: 10, lineCap: .round))
                        .rotationEffect(.degrees(-90))
                    VStack(spacing: 1) {
                        number(30, .bold)
                        Text("STEPS").font(.system(size: 9, weight: .semibold)).tracking(2).opacity(0.62)
                    }
                    .padding(.horizontal, 14)
                }
                .aspectRatio(1, contentMode: .fit)
                .padding(5)
                if family == .systemMedium {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(progress, format: .percent.precision(.fractionLength(0)))
                            .font(.system(size: 34, weight: .bold, design: .rounded))
                        Text(goalText).font(.caption).opacity(0.62)
                    }
                    Spacer(minLength: 0)
                }
            }
        }
    }

    private func number(_ size: CGFloat, _ weight: Font.Weight) -> some View {
        Text(count).font(.system(size: size, weight: weight, design: .rounded)).minimumScaleFactor(0.4).lineLimit(1)
    }
}

struct StepsBackground: View {
    let look: Look

    var body: some View {
        if let photo = look.photo {
            Image(uiImage: photo).resizable().scaledToFill()
                .overlay(LinearGradient(colors: [.black.opacity(0.25), .black.opacity(0.75)], startPoint: .top, endPoint: .bottom))
        } else {
            LinearGradient(colors: [look.from, look.to], startPoint: .topLeading, endPoint: .bottomTrailing)
        }
    }
}

struct StepsWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: "WelloraSteps", intent: StepsIntent.self, provider: StepsProvider()) { entry in
            StepsWidgetView(entry: entry)
                .containerBackground(for: .widget) { StepsBackground(look: entry.look) }
        }
        .configurationDisplayName("Steps")
        .description("Today's steps from iPhone and Apple Watch.")
        .supportedFamilies([.systemSmall, .systemMedium, .accessoryCircular, .accessoryRectangular])
    }
}

@main
struct WelloraWidgets: WidgetBundle {
    var body: some Widget {
        MealsWidget()
        StepsWidget()
    }
}
