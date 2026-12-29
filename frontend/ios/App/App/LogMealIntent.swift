import AppIntents
import Foundation
import WelloraNativePlugin

public struct LogMealIntent: AppIntent {
    public static var title: LocalizedStringResource = "Log Meal in Wellora"
    public static var description = IntentDescription("Log food or snacks in Wellora using Siri and Apple Intelligence")

    @Parameter(
        title: "Food Description",
        description: "Food items, quantity, or description",
        requestValueDialog: "What did you have to eat?"
    )
    public var foodDescription: String

    @Parameter(title: "Meal Type", description: "Breakfast, Lunch, Dinner, or Snack", default: "Meal")
    public var mealType: String?

    public static var parameterSummary: some ParameterSummary {
        Summary("Log \(\.$foodDescription) into Wellora")
    }

    public init() {}

    public init(foodDescription: String, mealType: String? = nil) {
        self.foodDescription = foodDescription
        self.mealType = mealType
    }

    @MainActor
    public func perform() async throws -> some IntentResult & ProvidesDialog {
        let baseURL = WelloraConfig.backendURL.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        guard !baseURL.isEmpty else {
            return .result(dialog: "Siri logging isn't available yet. Please log your meal in the Wellora app.")
        }
        guard let endpoint = URL(string: "\(baseURL)/chat/") else {
            return .result(dialog: "Wellora backend URL is invalid.")
        }

        var request = URLRequest(url: endpoint)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.timeoutInterval = 25.0

        let payload: [String: Any] = [
            "user_id": 1,
            "message": foodDescription
        ]

        guard let httpBody = try? JSONSerialization.data(withJSONObject: payload) else {
            return .result(dialog: "Could not create request for Wellora.")
        }
        request.httpBody = httpBody

        do {
            let (data, response) = try await URLSession.shared.data(for: request)
            guard let httpResponse = response as? HTTPURLResponse, (200...299).contains(httpResponse.statusCode) else {
                return .result(dialog: "Wellora server encountered an error while logging your meal.")
            }

            guard let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else {
                return .result(dialog: "Logged \(foodDescription), but received an unexpected response from Wellora.")
            }

            let reply = (json["reply"] as? String) ?? "Logged \(foodDescription) in Wellora 🌿"
            
            // Extract nutrients if present and sync with Apple HealthKit
            if let extractedData = json["extracted_data"] as? [String: Any] {
                let calories: Double = {
                    if let d = extractedData["energy_kcal"] as? Double { return d }
                    if let i = extractedData["energy_kcal"] as? Int { return Double(i) }
                    if let s = extractedData["energy_kcal"] as? String, let d = Double(s) { return d }
                    if let d = extractedData["calories"] as? Double { return d }
                    if let i = extractedData["calories"] as? Int { return Double(i) }
                    return 0.0
                }()

                let protein: Double = {
                    if let d = extractedData["protein_g"] as? Double { return d }
                    if let s = extractedData["protein_g"] as? String, let d = Double(s) { return d }
                    return 0.0
                }()

                let carbs: Double = {
                    if let d = extractedData["carb_g"] as? Double { return d }
                    if let s = extractedData["carb_g"] as? String, let d = Double(s) { return d }
                    return 0.0
                }()

                let fat: Double = {
                    if let d = extractedData["fat_g"] as? Double { return d }
                    if let s = extractedData["fat_g"] as? String, let d = Double(s) { return d }
                    return 0.0
                }()

                if calories > 0 {
                    Task {
                        try? await HealthKitManager.shared.saveDietaryMeal(
                            calories: calories,
                            protein: protein,
                            carbs: carbs,
                            fat: fat,
                            mealName: foodDescription
                        )
                    }
                }
            }

            return .result(dialog: "\(reply)")
        } catch {
            return .result(dialog: "Could not reach Wellora at \(baseURL). Please ensure your Tailscale or Wi-Fi connection is active.")
        }
    }
}
