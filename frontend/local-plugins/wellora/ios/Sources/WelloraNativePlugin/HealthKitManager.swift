import Foundation
import HealthKit

public final class HealthKitManager: @unchecked Sendable {
    public static let shared = HealthKitManager()
    private let healthStore = HKHealthStore()

    public var isHealthDataAvailable: Bool {
        return HKHealthStore.isHealthDataAvailable()
    }

    public func requestAuthorization(completion: @escaping (Bool, Error?) -> Void) {
        guard isHealthDataAvailable else {
            completion(false, nil)
            return
        }

        var typesToRead = Set<HKObjectType>()
        if let stepType = HKQuantityType.quantityType(forIdentifier: .stepCount) { typesToRead.insert(stepType) }
        if let energyBurned = HKQuantityType.quantityType(forIdentifier: .activeEnergyBurned) { typesToRead.insert(energyBurned) }
        if let heartRate = HKQuantityType.quantityType(forIdentifier: .heartRate) { typesToRead.insert(heartRate) }
        if let restingHr = HKQuantityType.quantityType(forIdentifier: .restingHeartRate) { typesToRead.insert(restingHr) }
        if let hrv = HKQuantityType.quantityType(forIdentifier: .heartRateVariabilitySDNN) { typesToRead.insert(hrv) }
        if let distance = HKQuantityType.quantityType(forIdentifier: .distanceWalkingRunning) { typesToRead.insert(distance) }
        if let sleep = HKCategoryType.categoryType(forIdentifier: .sleepAnalysis) { typesToRead.insert(sleep) }
        if #available(iOS 18.0, *) {
            if let effort = HKQuantityType.quantityType(forIdentifier: .workoutEffortScore) {
                typesToRead.insert(effort)
            }
            if let estEffort = HKQuantityType.quantityType(forIdentifier: .estimatedWorkoutEffortScore) {
                typesToRead.insert(estEffort)
            }
        }

        var typesToWrite = Set<HKSampleType>()
        if let dietEnergy = HKQuantityType.quantityType(forIdentifier: .dietaryEnergyConsumed) {
            typesToRead.insert(dietEnergy)
            typesToWrite.insert(dietEnergy)
        }
        if let dietProtein = HKQuantityType.quantityType(forIdentifier: .dietaryProtein) {
            typesToRead.insert(dietProtein)
            typesToWrite.insert(dietProtein)
        }
        if let dietCarbs = HKQuantityType.quantityType(forIdentifier: .dietaryCarbohydrates) {
            typesToRead.insert(dietCarbs)
            typesToWrite.insert(dietCarbs)
        }
        if let dietFat = HKQuantityType.quantityType(forIdentifier: .dietaryFatTotal) {
            typesToRead.insert(dietFat)
            typesToWrite.insert(dietFat)
        }
        if let dietWater = HKQuantityType.quantityType(forIdentifier: .dietaryWater) {
            typesToRead.insert(dietWater)
            typesToWrite.insert(dietWater)
        }
        if let bodyMass = HKQuantityType.quantityType(forIdentifier: .bodyMass) {
            typesToRead.insert(bodyMass)
            typesToWrite.insert(bodyMass)
        }
        if let height = HKQuantityType.quantityType(forIdentifier: .height) {
            typesToRead.insert(height)
        }
        if let bodyFat = HKQuantityType.quantityType(forIdentifier: .bodyFatPercentage) {
            typesToRead.insert(bodyFat)
        }
        if let leanMass = HKQuantityType.quantityType(forIdentifier: .leanBodyMass) {
            typesToRead.insert(leanMass)
        }
        typesToRead.insert(HKObjectType.workoutType())

        healthStore.requestAuthorization(toShare: typesToWrite, read: typesToRead) { success, error in
            if let error = error {
                print("[HealthKitManager] Auth error: \(error.localizedDescription)")
            }
            completion(success, error)
        }
    }

    public func fetchTodayWatchMetrics(completion: @escaping ([String: Any]) -> Void) {
        fetchWatchMetrics(for: Date(), completion: completion)
    }

    public func fetchWatchMetrics(for targetDate: Date = Date(), completion: @escaping ([String: Any]) -> Void) {
        guard isHealthDataAvailable else {
            completion([:])
            return
        }

        let calendar = Calendar.current
        let startOfDay = calendar.startOfDay(for: targetDate)
        let isToday = calendar.isDateInToday(targetDate)
        let endOfDay: Date
        if isToday {
            endOfDay = Date()
        } else {
            endOfDay = calendar.date(byAdding: DateComponents(day: 1, second: -1), to: startOfDay) ?? startOfDay.addingTimeInterval(86399)
        }
        let dayPredicate = HKQuery.predicateForSamples(withStart: startOfDay, end: endOfDay, options: [])

        var metrics: [String: Any] = [
            "device_name": "Apple Health",
            "device_model": "Apple Health",
            "is_apple_watch": false,
            "source": "apple_health",
            "steps": 0,
            "active_calories": 0.0,
            "resting_heart_rate": NSNull(),
            "current_heart_rate": NSNull(),
            "peak_heart_rate": NSNull(),
            "sleep_hours": NSNull(),
            "hrv_ms": NSNull(),
            "distance_km": 0.0,
            "workouts": [] as [[String: Any]],
            "gym_detected": false
        ]

        let group = DispatchGroup()
        let lockQueue = DispatchQueue(label: "app.wellora.healthkit.metrics")

        // Helper to update detected device
        func registerDevice(from sample: HKSample) {
            let info = parseDeviceInformation(from: sample)
            lockQueue.async {
                let currentIsWatch = metrics["is_apple_watch"] as? Bool ?? false
                if info.isWatch || !currentIsWatch {
                    metrics["device_name"] = info.name
                    metrics["device_model"] = info.model
                    metrics["is_apple_watch"] = info.isWatch
                    if info.isWatch {
                        metrics["source"] = "apple_watch"
                    }
                }
            }
        }

        // 0. Query Registered Sources to find connected Apple Watch
        if let energyType = HKQuantityType.quantityType(forIdentifier: .activeEnergyBurned) {
            group.enter()
            let sourceQuery = HKSourceQuery(sampleType: energyType, samplePredicate: nil) { _, sources, _ in
                defer { group.leave() }
                if let watchSource = sources?.first(where: { 
                    $0.name.localizedCaseInsensitiveContains("Watch") || 
                    $0.bundleIdentifier.localizedCaseInsensitiveContains("watch") 
                }) {
                    lockQueue.async {
                        metrics["device_name"] = watchSource.name
                        metrics["device_model"] = "Apple Watch"
                        metrics["is_apple_watch"] = true
                        metrics["source"] = "apple_watch"
                    }
                }
            }
            healthStore.execute(sourceQuery)
        }

        // 1. Steps
        if let stepType = HKQuantityType.quantityType(forIdentifier: .stepCount) {
            group.enter()
            let query = HKStatisticsQuery(quantityType: stepType, quantitySamplePredicate: dayPredicate, options: .cumulativeSum) { _, result, _ in
                defer { group.leave() }
                if let sum = result?.sumQuantity() {
                    let count = Int(sum.doubleValue(for: .count()))
                    lockQueue.async { metrics["steps"] = count }
                }
            }
            healthStore.execute(query)
        }

        // 2. Active Calories (with device detection)
        if let energyType = HKQuantityType.quantityType(forIdentifier: .activeEnergyBurned) {
            group.enter()
            let query = HKStatisticsQuery(quantityType: energyType, quantitySamplePredicate: dayPredicate, options: .cumulativeSum) { _, result, _ in
                defer { group.leave() }
                if let sum = result?.sumQuantity() {
                    let kcal = sum.doubleValue(for: .kilocalorie())
                    lockQueue.async { metrics["active_calories"] = round(kcal * 10) / 10 }
                }
            }
            healthStore.execute(query)

            // Inspect latest sample for device identity
            group.enter()
            let sort = NSSortDescriptor(key: HKSampleSortIdentifierEndDate, ascending: false)
            let sampleQuery = HKSampleQuery(sampleType: energyType, predicate: dayPredicate, limit: 1, sortDescriptors: [sort]) { _, samples, _ in
                defer { group.leave() }
                if let sample = samples?.first {
                    registerDevice(from: sample)
                }
            }
            healthStore.execute(sampleQuery)
        }

        // 3. Distance Walking / Running
        if let distType = HKQuantityType.quantityType(forIdentifier: .distanceWalkingRunning) {
            group.enter()
            let query = HKStatisticsQuery(quantityType: distType, quantitySamplePredicate: dayPredicate, options: .cumulativeSum) { _, result, _ in
                defer { group.leave() }
                if let sum = result?.sumQuantity() {
                    let km = sum.doubleValue(for: .meter()) / 1000.0
                    lockQueue.async { metrics["distance_km"] = round(km * 100) / 100 }
                }
            }
            healthStore.execute(query)
        }

        // 4. Heart Rate samples for today (used for current/peak HR + per-workout HR curves)
        var dayHeartRateSamples: [(date: Date, bpm: Double)] = []
        if let hrType = HKQuantityType.quantityType(forIdentifier: .heartRate) {
            group.enter()
            let sort = NSSortDescriptor(key: HKSampleSortIdentifierEndDate, ascending: false)
            let query = HKSampleQuery(sampleType: hrType, predicate: dayPredicate, limit: HKObjectQueryNoLimit, sortDescriptors: [sort]) { _, samples, _ in
                defer { group.leave() }
                guard let qtySamples = samples as? [HKQuantitySample], !qtySamples.isEmpty else { return }
                let unit = HKUnit.count().unitDivided(by: .minute())
                let pairs: [(date: Date, bpm: Double)] = qtySamples.map {
                    ($0.startDate, $0.quantity.doubleValue(for: unit))
                }
                let latestBpm = pairs.first!.bpm
                let peakBpm = pairs.map { $0.bpm }.max() ?? latestBpm
                let elevatedCount = pairs.filter { $0.bpm >= 125.0 }.count
                lockQueue.async {
                    dayHeartRateSamples = pairs
                    if isToday {
                        metrics["current_heart_rate"] = round(latestBpm)
                    }
                    metrics["peak_heart_rate"] = round(peakBpm)
                    if elevatedCount >= 3 {
                        metrics["gym_detected"] = true
                    }
                }
                registerDevice(from: qtySamples.first!)
            }
            healthStore.execute(query)
        }

        // 4c. Auto-Detected Workouts (Apple Watch / HealthKit)
        var rawWorkouts: [HKWorkout] = []
        // Heart rate that Apple associates with each workout (what Fitness charts): samples, plus its own max/avg
        var workoutHrSamples: [UUID: [(date: Date, bpm: Double)]] = [:]
        var workoutHrStats: [UUID: (avg: Double?, max: Double?)] = [:]
        // Effort ratings Apple relates to each workout (what the Fitness app shows). Matching by the workout's own
        // relationship, not by overlapping times, so an edited rating wins and neighbouring workouts never borrow it.
        var relatedManualEffort: [UUID: [(start: Date, end: Date, score: Int, src: String)]] = [:]
        var relatedEstimatedEffort: [UUID: [(start: Date, end: Date, score: Int, src: String)]] = [:]

        group.enter()
        let workoutSort = NSSortDescriptor(key: HKSampleSortIdentifierEndDate, ascending: false)
        let workoutQuery = HKSampleQuery(sampleType: HKObjectType.workoutType(), predicate: dayPredicate, limit: 20, sortDescriptors: [workoutSort]) { _, samples, _ in
            defer { group.leave() }
            guard let workouts = samples as? [HKWorkout], !workouts.isEmpty else { return }
            lockQueue.async {
                rawWorkouts = workouts
            }
            if let hrType = HKQuantityType.quantityType(forIdentifier: .heartRate) {
                let bpmUnit = HKUnit.count().unitDivided(by: .minute())
                for w in workouts {
                    let wid = w.uuid
                    let assoc = HKQuery.predicateForObjects(from: w)
                    if #available(iOS 18.0, *) {
                        let effortUnit = HKUnit.appleEffortScore()
                        let related = HKQuery.predicateForWorkoutEffortSamplesRelated(workout: w, activity: nil)
                        for (identifier, isManual) in [(HKQuantityTypeIdentifier.workoutEffortScore, true), (HKQuantityTypeIdentifier.estimatedWorkoutEffortScore, false)] {
                            guard let effortType = HKQuantityType.quantityType(forIdentifier: identifier) else { continue }
                            group.enter()
                            // An anchored query returns samples in the order Health stored them. When a rating is changed
                            // later (7, then 2) both can remain on the workout with the same dates; the one stored last wins.
                            let eq = HKAnchoredObjectQuery(type: effortType, predicate: related, anchor: nil, limit: HKObjectQueryNoLimit) { _, samples, _, _, _ in
                                defer { group.leave() }
                                let ordered = ((samples as? [HKQuantitySample]) ?? []).enumerated().map { (i, smp) in (i, smp) }
                                    .sorted { l, r in
                                        if l.1.endDate != r.1.endDate { return l.1.endDate > r.1.endDate }
                                        return l.0 > r.0
                                    }
                                let mapped = ordered.map { (_, smp) in
                                    (start: smp.startDate, end: smp.endDate, score: max(1, min(10, Int(round(smp.quantity.doubleValue(for: effortUnit))))), src: smp.sourceRevision.source.name)
                                }
                                lockQueue.async {
                                    if isManual { relatedManualEffort[wid] = mapped } else { relatedEstimatedEffort[wid] = mapped }
                                }
                            }
                            self.healthStore.execute(eq)
                        }
                    }
                    group.enter()
                    let sq = HKSampleQuery(sampleType: hrType, predicate: assoc, limit: HKObjectQueryNoLimit, sortDescriptors: [NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: true)]) { _, samples, _ in
                        defer { group.leave() }
                        // Only heart rate Apple associates with the workout (like Fitness). A workout tracked by the
                        // iPhone has none, and must not borrow the watch's background readings.
                        let q = (samples as? [HKQuantitySample]) ?? []
                        let pairs = q.map { (date: $0.startDate, bpm: $0.quantity.doubleValue(for: bpmUnit)) }
                        lockQueue.async { workoutHrSamples[wid] = pairs }
                    }
                    self.healthStore.execute(sq)
                    group.enter()
                    let stq = HKStatisticsQuery(quantityType: hrType, quantitySamplePredicate: assoc, options: [.discreteAverage, .discreteMax]) { _, stats, _ in
                        defer { group.leave() }
                        let a = stats?.averageQuantity()?.doubleValue(for: bpmUnit)
                        let m = stats?.maximumQuantity()?.doubleValue(for: bpmUnit)
                        lockQueue.async { workoutHrStats[wid] = (a, m) }
                    }
                    self.healthStore.execute(stq)
                }
            }
            if let first = workouts.first {
                registerDevice(from: first)
            }
        }
        healthStore.execute(workoutQuery)

        // 4b. Body Composition (Fitdays / Smart Scale via Apple HealthKit)
        let upToTargetPredicate = HKQuery.predicateForSamples(withStart: nil, end: endOfDay, options: .strictEndDate)
        let latestSort = NSSortDescriptor(key: HKSampleSortIdentifierEndDate, ascending: false)

        if let weightType = HKQuantityType.quantityType(forIdentifier: .bodyMass) {
            group.enter()
            let q = HKSampleQuery(sampleType: weightType, predicate: upToTargetPredicate, limit: 1, sortDescriptors: [latestSort]) { _, samples, _ in
                defer { group.leave() }
                if let sample = samples?.first as? HKQuantitySample {
                    let kg = sample.quantity.doubleValue(for: .gramUnit(with: .kilo))
                    let src = sample.sourceRevision.source.name
                    lockQueue.async {
                        metrics["weight_kg"] = round(kg * 10) / 10
                        metrics["weight_source"] = src
                    }
                }
            }
            healthStore.execute(q)
        }

        if let fatType = HKQuantityType.quantityType(forIdentifier: .bodyFatPercentage) {
            group.enter()
            let q = HKSampleQuery(sampleType: fatType, predicate: upToTargetPredicate, limit: 1, sortDescriptors: [latestSort]) { _, samples, _ in
                defer { group.leave() }
                if let sample = samples?.first as? HKQuantitySample {
                    let pct = sample.quantity.doubleValue(for: .percent()) * 100.0
                    lockQueue.async {
                        metrics["body_fat_pct"] = round(pct * 10) / 10
                    }
                }
            }
            healthStore.execute(q)
        }

        if let leanType = HKQuantityType.quantityType(forIdentifier: .leanBodyMass) {
            group.enter()
            let q = HKSampleQuery(sampleType: leanType, predicate: upToTargetPredicate, limit: 1, sortDescriptors: [latestSort]) { _, samples, _ in
                defer { group.leave() }
                if let sample = samples?.first as? HKQuantitySample {
                    let kg = sample.quantity.doubleValue(for: .gramUnit(with: .kilo))
                    lockQueue.async {
                        metrics["lean_mass_kg"] = round(kg * 10) / 10
                    }
                }
            }
            healthStore.execute(q)
        }

        // 5. Resting Heart Rate
        if let restingType = HKQuantityType.quantityType(forIdentifier: .restingHeartRate) {
            group.enter()
            let sort = NSSortDescriptor(key: HKSampleSortIdentifierEndDate, ascending: false)
            let restingPredicate = HKQuery.predicateForSamples(withStart: startOfDay, end: endOfDay, options: [])
            let query = HKSampleQuery(sampleType: restingType, predicate: restingPredicate, limit: 1, sortDescriptors: [sort]) { _, samples, _ in
                defer { group.leave() }
                if let sample = samples?.first as? HKQuantitySample {
                    let bpm = sample.quantity.doubleValue(for: HKUnit.count().unitDivided(by: .minute()))
                    lockQueue.async { metrics["resting_heart_rate"] = round(bpm) }
                    registerDevice(from: sample)
                }
            }
            healthStore.execute(query)
        }

        // 6. Heart Rate Variability (SDNN)
        if let hrvType = HKQuantityType.quantityType(forIdentifier: .heartRateVariabilitySDNN) {
            group.enter()
            let sort = NSSortDescriptor(key: HKSampleSortIdentifierEndDate, ascending: false)
            let hrvPredicate = HKQuery.predicateForSamples(withStart: startOfDay, end: endOfDay, options: [])
            let query = HKSampleQuery(sampleType: hrvType, predicate: hrvPredicate, limit: 1, sortDescriptors: [sort]) { _, samples, _ in
                defer { group.leave() }
                if let sample = samples?.first as? HKQuantitySample {
                    let ms = sample.quantity.doubleValue(for: HKUnit.secondUnit(with: .milli))
                    lockQueue.async { metrics["hrv_ms"] = round(ms * 10) / 10 }
                    registerDevice(from: sample)
                }
            }
            healthStore.execute(query)
        }

        // 7. Sleep Analysis (Sleep session ending on the requested date)
        if let sleepType = HKCategoryType.categoryType(forIdentifier: .sleepAnalysis) {
            group.enter()
            let sleepStart = startOfDay.addingTimeInterval(-14 * 3600)
            let sleepEnd = isToday ? Date() : startOfDay.addingTimeInterval(14 * 3600)
            let sleepPredicate = HKQuery.predicateForSamples(withStart: sleepStart, end: sleepEnd, options: [])
            let sort = NSSortDescriptor(key: HKSampleSortIdentifierEndDate, ascending: false)
            let query = HKSampleQuery(sampleType: sleepType, predicate: sleepPredicate, limit: HKObjectQueryNoLimit, sortDescriptors: [sort]) { _, samples, _ in
                defer { group.leave() }
                if let catSamples = samples as? [HKCategorySample] {
                    var totalSeconds: TimeInterval = 0
                    for s in catSamples {
                        if s.value != HKCategoryValueSleepAnalysis.awake.rawValue {
                            totalSeconds += s.endDate.timeIntervalSince(s.startDate)
                        }
                    }
                    if totalSeconds > 0 {
                        let hours = totalSeconds / 3600.0
                        lockQueue.async { metrics["sleep_hours"] = round(hours * 10) / 10 }
                    }
                    if let first = catSamples.first {
                        registerDevice(from: first)
                    }
                }
            }
            healthStore.execute(query)
        }

        group.notify(queue: .main) {
            lockQueue.sync {
                if !rawWorkouts.isEmpty {
                    let formatter = ISO8601DateFormatter()
                    let mapped: [[String: Any]] = rawWorkouts
                        .sorted { $0.startDate > $1.startDate }
                        .map { w in
                        let isIndoor = w.metadata?[HKMetadataKeyIndoorWorkout] as? Bool
                        let label = Self.workoutActivityLabel(w.workoutActivityType, isIndoor: isIndoor)
                        // Apple Fitness truncates workout time to whole seconds; round() made ours +1s
                        let durationSec = max(60, Int(floor(w.duration)))
                        let durationMin = max(1, Int(round(w.duration / 60.0)))
                        let distKm = (w.totalDistance?.doubleValue(for: .meter()) ?? 0.0) / 1000.0
                        var activeKcal = 0.0
                        if #available(iOS 16.0, *),
                           let activeType = HKQuantityType.quantityType(forIdentifier: .activeEnergyBurned),
                           let stats = w.statistics(for: activeType)?.sumQuantity() {
                            activeKcal = stats.doubleValue(for: .kilocalorie())
                        } else if let burned = w.totalEnergyBurned {
                            activeKcal = burned.doubleValue(for: .kilocalorie())
                        }
                        var totalKcal = activeKcal
                        if #available(iOS 16.0, *),
                           let basalType = HKQuantityType.quantityType(forIdentifier: .basalEnergyBurned),
                           let basalStats = w.statistics(for: basalType)?.sumQuantity() {
                            totalKcal += basalStats.doubleValue(for: .kilocalorie())
                        } else if activeKcal > 0 {
                            totalKcal += Double(durationMin) * 1.25
                        }

                        let windowSamples = workoutHrSamples[w.uuid] ?? []
                        let windowHr = windowSamples.map { Int(round($0.bpm)) }
                        var avgHr: Int? = windowHr.isEmpty ? nil : Int(round(Double(windowHr.reduce(0, +)) / Double(windowHr.count)))
                        var peakHr: Int? = windowHr.max()
                        // Apple's own statistics over the workout's samples match what Fitness shows
                        if let st = workoutHrStats[w.uuid] {
                            if let a = st.avg { avgHr = Int(round(a)) }
                            if let m = st.max { peakHr = Int(round(m)) }
                        }

                        // HR curve: average the samples inside equal time slices so the shape follows the workout
                        var hrSeries: [Int] = []
                        if !windowSamples.isEmpty {
                            let targetPoints = 28
                            let span = max(1.0, w.endDate.timeIntervalSince(w.startDate))
                            var buckets = [[Double]](repeating: [], count: targetPoints)
                            for smp in windowSamples {
                                let idx = min(targetPoints - 1, Int(smp.date.timeIntervalSince(w.startDate) / span * Double(targetPoints)))
                                buckets[max(0, idx)].append(smp.bpm)
                            }
                            var last = Int(round(windowSamples.first!.bpm))
                            for b in buckets {
                                if !b.isEmpty { last = Int(round(b.reduce(0, +) / Double(b.count))) }
                                hrSeries.append(last)
                            }
                        }

                        var effortScore: Int? = nil
                        var effortSource = "derived"
                        if let manualMatch = relatedManualEffort[w.uuid]?.first {
                            effortScore = manualMatch.score
                            effortSource = "rated"
                        } else if let estMatch = relatedEstimatedEffort[w.uuid]?.first {
                            effortScore = estMatch.score
                            effortSource = "estimated"
                        } else if let metaEffort = w.metadata?["HKWorkoutEffortScore"] as? NSNumber {
                            effortScore = max(1, min(10, Int(round(metaEffort.doubleValue))))
                            effortSource = "metadata"
                        } else if w.workoutActivityType == .walking || w.workoutActivityType == .yoga {
                            if let avg = avgHr {
                                effortScore = avg >= 125 ? 4 : (avg >= 108 ? 3 : 2)
                            } else {
                                effortScore = 2
                            }
                        } else if let avg = avgHr {
                            let peakBonus = (peakHr ?? avg) >= 152 ? 1.5 : 0.0
                            let durBonus = durationMin >= 40 ? 1.0 : 0.0
                            effortScore = max(2, min(10, Int(round((Double(avg - 95) / 9.0) + peakBonus + durBonus))))
                        } else {
                            effortScore = (w.workoutActivityType == .traditionalStrengthTraining || w.workoutActivityType == .functionalStrengthTraining) ? 7 : 5
                        }

                        var item: [String: Any] = [
                            "id": w.uuid.uuidString,
                            "activity_type": Int(w.workoutActivityType.rawValue),
                            "label": label,
                            "duration_sec": durationSec,
                            "duration_min": durationMin,
                            // Apple Fitness truncates (floors) workout kcal for display; round() made ours +1
                            "active_kcal": floor(activeKcal),
                            "total_kcal": floor(totalKcal),
                            "start_time": formatter.string(from: w.startDate),
                            "end_time": formatter.string(from: w.endDate),
                            "source": w.sourceRevision.source.name,
                            "hr_series": hrSeries
                        ]
                        if let a = avgHr { item["avg_hr"] = a }
                        if let p = peakHr { item["peak_hr"] = p }
                        if let e = effortScore { item["effort_score"] = e }
                        item["effort_source"] = effortSource
                        if let all = relatedManualEffort[w.uuid], all.count > 1 { item["effort_rated_count"] = all.count }
                        // Shown in the app so a wrong effort can be traced to the exact Health samples
                        let dbg = { (xs: [(start: Date, end: Date, score: Int, src: String)]?) -> String in
                            (xs ?? []).map { "\($0.score) (\($0.src))" }.joined(separator: ", ")
                        }
                        item["effort_debug"] = "rated: [\(dbg(relatedManualEffort[w.uuid]))] estimated: [\(dbg(relatedEstimatedEffort[w.uuid]))]"

                        if distKm > 0.01 { item["distance_km"] = floor(distKm * 100 + 1e-6) / 100 }
                        return item
                    }
                    metrics["workouts"] = mapped
                    metrics["gym_detected"] = true
                }
                completion(metrics)
            }
        }
    }

    private func parseDeviceInformation(from sample: HKSample) -> (name: String, model: String, isWatch: Bool) {
        let source = sample.sourceRevision.source
        let productType = sample.sourceRevision.productType
        let dev = sample.device

        let isWatch = (productType?.contains("Watch") == true) || 
                      (dev?.model?.contains("Watch") == true) || 
                      (dev?.name?.contains("Watch") == true) || 
                      (source.name.localizedCaseInsensitiveContains("Watch"))

        let friendlyModel = decodeProductType(productType) ?? dev?.model ?? (isWatch ? "Apple Watch" : "iPhone")

        var name = source.name
        if name.isEmpty || name == "Health" || name == "Wellora" {
            name = dev?.name ?? friendlyModel
        }

        return (name: name, model: friendlyModel, isWatch: isWatch)
    }

    private func decodeProductType(_ productType: String?) -> String? {
        guard let pt = productType else { return nil }
        // Exact identifiers: a prefix test would read "Watch7,13" as "Watch7,1".
        let models: [String: [String]] = [
            "Series 4": ["4,1", "4,2", "4,3", "4,4"],
            "Series 5": ["5,1", "5,2", "5,3", "5,4"],
            "SE": ["5,9", "5,10", "5,11", "5,12"],
            "Series 6": ["6,1", "6,2", "6,3", "6,4"],
            "Series 7": ["6,6", "6,7", "6,8", "6,9"],
            "SE (2nd Gen)": ["6,10", "6,11", "6,12", "6,13"],
            "Series 8": ["6,14", "6,15", "6,16", "6,17"],
            "Ultra": ["6,18"],
            "Series 9": ["7,1", "7,2", "7,3", "7,4"],
            "Ultra 2": ["7,5"],
            "Series 10": ["7,8", "7,9", "7,10", "7,11"],
            "Ultra 3": ["7,12"],
            "SE 3": ["7,13", "7,14", "7,15", "7,16"],
            "Series 11": ["7,17", "7,18", "7,19", "7,20"]
        ]
        if pt.starts(with: "Watch") {
            let id = String(pt.dropFirst("Watch".count))
            let name = models.first(where: { $0.value.contains(id) })?.key
            return name.map { "Apple Watch \($0)" } ?? "Apple Watch"
        } else if pt.starts(with: "iPhone") {
            return "iPhone (Apple Health)"
        }
        return nil
    }

    public func saveDietaryMeal(calories: Double, protein: Double = 0, carbs: Double = 0, fat: Double = 0, date: Date = Date(), mealName: String = "Meal") async throws {
        guard isHealthDataAvailable else { return }

        var samples: [HKQuantitySample] = []
        let metadata: [String: Any] = [
            HKMetadataKeyFoodType: mealName,
            HKMetadataKeySyncIdentifier: UUID().uuidString,
            HKMetadataKeySyncVersion: 1
        ]

        if calories > 0, let energyType = HKQuantityType.quantityType(forIdentifier: .dietaryEnergyConsumed) {
            let energyQuantity = HKQuantity(unit: .kilocalorie(), doubleValue: calories)
            let sample = HKQuantitySample(type: energyType, quantity: energyQuantity, start: date, end: date, metadata: metadata)
            samples.append(sample)
        }

        if protein > 0, let proteinType = HKQuantityType.quantityType(forIdentifier: .dietaryProtein) {
            let proteinQuantity = HKQuantity(unit: .gram(), doubleValue: protein)
            let sample = HKQuantitySample(type: proteinType, quantity: proteinQuantity, start: date, end: date, metadata: metadata)
            samples.append(sample)
        }

        if carbs > 0, let carbType = HKQuantityType.quantityType(forIdentifier: .dietaryCarbohydrates) {
            let carbQuantity = HKQuantity(unit: .gram(), doubleValue: carbs)
            let sample = HKQuantitySample(type: carbType, quantity: carbQuantity, start: date, end: date, metadata: metadata)
            samples.append(sample)
        }

        if fat > 0, let fatType = HKQuantityType.quantityType(forIdentifier: .dietaryFatTotal) {
            let fatQuantity = HKQuantity(unit: .gram(), doubleValue: fat)
            let sample = HKQuantitySample(type: fatType, quantity: fatQuantity, start: date, end: date, metadata: metadata)
            samples.append(sample)
        }

        guard !samples.isEmpty else { return }
        try await healthStore.save(samples)
    }

    public func saveDietaryWater(volumeMl: Double, date: Date = Date()) async throws {
        guard isHealthDataAvailable, volumeMl > 0 else { return }
        guard let waterType = HKQuantityType.quantityType(forIdentifier: .dietaryWater) else { return }

        let waterQuantity = HKQuantity(unit: .literUnit(with: .milli), doubleValue: volumeMl)
        let sample = HKQuantitySample(
            type: waterType,
            quantity: waterQuantity,
            start: date,
            end: date,
            metadata: [
                HKMetadataKeySyncIdentifier: UUID().uuidString,
                HKMetadataKeySyncVersion: 1
            ]
        )
        try await healthStore.save([sample])
    }

    public func saveBodyWeight(weightKg: Double, date: Date = Date()) async throws {
        guard isHealthDataAvailable, weightKg > 0 else { return }
        guard let weightType = HKQuantityType.quantityType(forIdentifier: .bodyMass) else { return }

        let weightQuantity = HKQuantity(unit: .gramUnit(with: .kilo), doubleValue: weightKg)
        let sample = HKQuantitySample(
            type: weightType,
            quantity: weightQuantity,
            start: date,
            end: date,
            metadata: [
                HKMetadataKeySyncIdentifier: "wellora_weight_\(Int(date.timeIntervalSince1970))",
                HKMetadataKeySyncVersion: 1
            ]
        )
        try await healthStore.save([sample])
        print("[HealthKitManager] Successfully recorded body weight: \(weightKg) kg")
    }

    private static func workoutActivityLabel(_ type: HKWorkoutActivityType, isIndoor: Bool? = nil) -> String {
        switch type {
        case .traditionalStrengthTraining: return "Traditional Strength Training"
        case .functionalStrengthTraining: return "Functional Strength Training"
        case .highIntensityIntervalTraining: return "HIIT"
        case .running: return (isIndoor == true) ? "Indoor Run" : "Outdoor Run"
        case .walking: return (isIndoor == true) ? "Indoor Walk" : "Outdoor Walk"
        case .cycling: return (isIndoor == true) ? "Indoor Cycle" : "Outdoor Cycle"
        case .crossTraining: return "Cross Training"
        case .coreTraining: return "Core"
        case .yoga: return "Yoga"
        case .badminton: return "Badminton"
        case .cricket: return "Cricket"
        case .swimming: return "Swim"
        case .elliptical: return "Elliptical"
        case .rowing: return "Rowing"
        case .stairClimbing: return "Stairs"
        default: return "Workout"
        }
    }
}
