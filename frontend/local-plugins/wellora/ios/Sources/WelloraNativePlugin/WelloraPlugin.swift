import Foundation
import UIKit
import Capacitor
import WidgetKit
import Vision
import AuthenticationServices

@objc(WelloraPlugin)
public class WelloraPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "WelloraPlugin"
    public let jsName = "Wellora"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "getBackendUrl", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setBackendUrl", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestHealthPermissions", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getTodayWatchMetrics", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "saveDietaryMeal", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "saveDietaryWater", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "saveBodyWeight", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "scanBarcodeLive", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "scanBarcodeFromImage", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "recognizeText", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "signInWithApple", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "showNativeNav", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setNativeNav", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "hideNativeNav", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "presentFoodSheet", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "updateFoodSheet", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "dismissFoodSheet", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "cropImage", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "presentActionSheet", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "dismissActionSheet", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setWidgetStyle", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setWidgetMeals", returnType: CAPPluginReturnPromise),
    ]

    private var foodSheet: GlassFoodSheet?
    private var actionSheet: GlassActionSheet?

    /// Native screenshot cropper. Resolves { cancelled, base64? }: a PNG of the chosen area, or the original when untouched.
    @objc public func cropImage(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let host = self.bridge?.viewController?.view,
                  let b64 = call.getString("base64"),
                  let data = Data(base64Encoded: b64.components(separatedBy: ",").last ?? b64),
                  let img = UIImage(data: data) else { call.resolve(["ok": false]); return }
            let v = NativeCropView(image: img)
            host.addSubview(v)
            NSLayoutConstraint.activate([v.leadingAnchor.constraint(equalTo: host.leadingAnchor), v.trailingAnchor.constraint(equalTo: host.trailingAnchor), v.topAnchor.constraint(equalTo: host.topAnchor), v.bottomAnchor.constraint(equalTo: host.bottomAnchor)])
            v.alpha = 0
            UIView.animate(withDuration: 0.2) { v.alpha = 1 }
            v.onFinish = { out, cancelled in
                UIView.animate(withDuration: 0.18, animations: { v.alpha = 0 }) { _ in v.removeFromSuperview() }
                if cancelled { call.resolve(["ok": true, "cancelled": true]); return }
                let png = out?.pngData()?.base64EncodedString()
                call.resolve(["ok": true, "cancelled": false, "base64": png ?? ""])
            }
        }
    }

    /// Saves the widget look chosen in Settings where the widget extension can read it.
    /// photo: a data URL to use, "" to remove, absent to leave alone.
    @objc public func setWidgetStyle(_ call: CAPPluginCall) {
        let group = "group.app.wellora.ios"
        guard let folder = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group),
              let shared = UserDefaults(suiteName: group) else { call.reject("Widget storage is not available"); return }
        shared.set(call.getString("config") ?? "{}", forKey: "widget_config")
        if let photo = call.getString("photo") {
            let file = folder.appendingPathComponent("widget_photo.jpg")
            if photo.isEmpty {
                try? FileManager.default.removeItem(at: file)
            } else if let data = Data(base64Encoded: photo.components(separatedBy: ",").last ?? photo) {
                do { try data.write(to: file, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication]) }
                catch { call.reject("Could not save the photo"); return }
            }
        }
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve()
    }

    /// Today's logged meals for the meals widget. Redraws it only when something changed, since iOS limits how often it may.
    @objc public func setWidgetMeals(_ call: CAPPluginCall) {
        guard let shared = UserDefaults(suiteName: "group.app.wellora.ios") else { call.reject("Widget storage is not available"); return }
        let state = call.getString("state") ?? "{}"
        if shared.string(forKey: "widget_meals") != state {
            shared.set(state, forKey: "widget_meals")
            WidgetCenter.shared.reloadTimelines(ofKind: "WelloraMeals")
        }
        call.resolve()
    }

    @objc public func presentActionSheet(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let host = self.bridge?.viewController?.view, let vm = call.getObject("vm") else { call.resolve(["ok": false]); return }
            self.actionSheet?.removeFromSuperview()
            let sheet = GlassActionSheet()
            sheet.attach(to: host)
            sheet.onEvent = { [weak self] e in self?.notifyListeners("actionSheet", data: e) }
            self.actionSheet = sheet
            sheet.present(vm)
            call.resolve(["ok": true])
        }
    }

    @objc public func dismissActionSheet(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let sheet = self.actionSheet else { call.resolve(["ok": true]); return }
            self.actionSheet = nil
            sheet.dismiss { sheet.removeFromSuperview() }
            call.resolve(["ok": true])
        }
    }

    @objc public func presentFoodSheet(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let host = self.bridge?.viewController?.view, let vm = call.getObject("vm") else { call.resolve(["ok": false]); return }
            self.foodSheet?.removeFromSuperview()
            let sheet = GlassFoodSheet()
            sheet.attach(to: host)
            sheet.presenter = { [weak self] in self?.bridge?.viewController }
            sheet.onEvent = { [weak self] e in self?.notifyListeners("foodSheet", data: e) }
            self.foodSheet = sheet
            sheet.present(vm)
            call.resolve(["ok": true])
        }
    }

    @objc public func updateFoodSheet(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let sheet = self.foodSheet, let vm = call.getObject("vm") else { call.resolve(["ok": false]); return }
            sheet.apply(vm)
            call.resolve(["ok": true])
        }
    }

    @objc public func dismissFoodSheet(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let sheet = self.foodSheet else { call.resolve(["ok": true]); return }
            self.foodSheet = nil
            sheet.dismiss { sheet.removeFromSuperview() }
            call.resolve(["ok": true])
        }
    }

    private var nativeNav: GlassNavView?

    @objc public func showNativeNav(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let host = self.bridge?.viewController?.view else { call.resolve(["ok": false]); return }
            let raw = call.getArray("items") as? [[String: Any]] ?? []
            let items = raw.compactMap { d -> GlassNavView.Item? in
                guard let id = d["id"] as? String, let sym = d["symbol"] as? String else { return nil }
                return GlassNavView.Item(id: id, symbol: sym, title: d["title"] as? String ?? "", isPrimary: d["primary"] as? Bool ?? false)
            }
            guard !items.isEmpty else { call.resolve(["ok": false]); return }
            let nav = self.nativeNav ?? GlassNavView()
            if self.nativeNav == nil {
                nav.attach(to: host)
                nav.onTap = { [weak self] id in self?.notifyListeners("navTap", data: ["id": id]) }
                self.nativeNav = nav
            }
            nav.setItems(items, activeId: call.getString("activeId") ?? "", light: call.getBool("light") ?? false)
            call.resolve(["ok": true])
        }
    }

    @objc public func setNativeNav(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let nav = self.nativeNav else { call.resolve(["ok": false]); return }
            if let id = call.getString("activeId") { nav.setActive(id, animated: true) }
            nav.setHidden(call.getBool("hidden") ?? false, compact: call.getBool("compact") ?? false)
            call.resolve(["ok": true])
        }
    }

    @objc public func hideNativeNav(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.nativeNav?.removeFromSuperview(); self.nativeNav = nil
            call.resolve(["ok": true])
        }
    }

    private var activeBarcodeCall: CAPPluginCall?
    private var activeAppleAuthCall: CAPPluginCall?

    @objc public func getBackendUrl(_ call: CAPPluginCall) {
        let url = WelloraConfig.backendURL
        call.resolve(["url": url])
    }

    @objc public func setBackendUrl(_ call: CAPPluginCall) {
        guard let url = call.getString("url"), !url.isEmpty else {
            call.reject("Must provide a non-empty URL")
            return
        }
        WelloraConfig.backendURL = url
        call.resolve(["success": true, "url": url])
    }

    @objc public func requestHealthPermissions(_ call: CAPPluginCall) {
        HealthKitManager.shared.requestAuthorization { success, error in
            if let error = error {
                call.reject("HealthKit authorization error: \(error.localizedDescription)")
            } else {
                call.resolve(["authorized": success])
            }
        }
    }

    @objc public func getTodayWatchMetrics(_ call: CAPPluginCall) {
        HealthKitManager.shared.requestAuthorization { success, error in
            guard success else {
                let errorMsg = error?.localizedDescription ?? "HealthKit permission not granted"
                print("[WelloraPlugin] HealthKit requestAuthorization denied or failed: \(errorMsg)")
                call.reject(errorMsg)
                return
            }

            var targetDate = Date()
            if let dateStr = call.getString("date"), !dateStr.isEmpty {
                let formatter = DateFormatter()
                formatter.dateFormat = "yyyy-MM-dd"
                formatter.locale = Locale(identifier: "en_US_POSIX")
                formatter.timeZone = TimeZone.current
                if let parsed = formatter.date(from: dateStr) {
                    targetDate = parsed
                }
            }

            HealthKitManager.shared.fetchWatchMetrics(for: targetDate) { metrics in
                call.resolve(metrics)
            }
        }
    }

    @objc public func saveDietaryMeal(_ call: CAPPluginCall) {
        let calories = call.getDouble("calories") ?? 0.0
        let protein = call.getDouble("protein") ?? 0.0
        let carbs = call.getDouble("carbs") ?? 0.0
        let fat = call.getDouble("fat") ?? 0.0
        let mealName = call.getString("mealName") ?? "Meal"

        HealthKitManager.shared.requestAuthorization { success, error in
            guard success else {
                call.reject(error?.localizedDescription ?? "HealthKit not authorized")
                return
            }

            Task {
                do {
                    try await HealthKitManager.shared.saveDietaryMeal(
                        calories: calories,
                        protein: protein,
                        carbs: carbs,
                        fat: fat,
                        mealName: mealName
                    )
                    call.resolve(["success": true])
                } catch {
                    call.reject("Failed to write meal to HealthKit: \(error.localizedDescription)")
                }
            }
        }
    }

    @objc public func saveDietaryWater(_ call: CAPPluginCall) {
        let volumeMl = call.getDouble("volumeMl") ?? 0.0

        HealthKitManager.shared.requestAuthorization { success, error in
            guard success else {
                call.reject(error?.localizedDescription ?? "HealthKit not authorized")
                return
            }

            Task {
                do {
                    try await HealthKitManager.shared.saveDietaryWater(volumeMl: volumeMl)
                    call.resolve(["success": true])
                } catch {
                    call.reject("Failed to write water to HealthKit: \(error.localizedDescription)")
                }
            }
        }
    }

    @objc public func saveBodyWeight(_ call: CAPPluginCall) {
        let weightKg = call.getDouble("weightKg") ?? 0.0
        guard weightKg > 0 else {
            call.reject("Weight must be greater than 0")
            return
        }

        HealthKitManager.shared.requestAuthorization { success, error in
            guard success else {
                call.reject(error?.localizedDescription ?? "HealthKit not authorized")
                return
            }

            Task {
                do {
                    try await HealthKitManager.shared.saveBodyWeight(weightKg: weightKg)
                    call.resolve(["success": true, "weightKg": weightKg])
                } catch {
                    call.reject("Failed to record weight to HealthKit: \(error.localizedDescription)")
                }
            }
        }
    }

    // MARK: - Native Barcode Scanning (AVFoundation & Apple Vision)

    @objc public func scanBarcodeLive(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            guard let self = self else { return }
            // A second request must not strand the first promise
            if let old = self.activeBarcodeCall { old.resolve(["cancelled": true, "barcode": ""]) }
            self.activeBarcodeCall = call

            let scannerVC = BarcodeScannerViewController()
            scannerVC.delegate = self
            scannerVC.modalPresentationStyle = .fullScreen

            var presenter = self.bridge?.viewController
            while let current = presenter?.presentedViewController {
                presenter = current
            }

            if let presenter = presenter {
                presenter.present(scannerVC, animated: true, completion: nil)
            } else {
                call.reject("Could not find view controller to present scanner")
            }
        }
    }

    /// On-device OCR (Apple Vision) for order screenshots. Returns text with one line per visual row,
    /// so an item on the left and its price on the right come back as a single line.
    @objc public func recognizeText(_ call: CAPPluginCall) {
        guard var base64String = call.getString("base64") else {
            call.reject("Missing image base64")
            return
        }
        if let range = base64String.range(of: "base64,") {
            base64String = String(base64String[range.upperBound...])
        }
        base64String = base64String.trimmingCharacters(in: .whitespacesAndNewlines)

        guard let data = Data(base64Encoded: base64String),
              let uiImage = UIImage(data: data),
              let cgImage = uiImage.cgImage else {
            call.reject("Invalid image data")
            return
        }

        let request = VNRecognizeTextRequest { request, error in
            if let error = error {
                call.reject("Vision text recognition error: \(error.localizedDescription)")
                return
            }
            let observations = (request.results as? [VNRecognizedTextObservation]) ?? []
            // Vision's origin is bottom-left: sort top-to-bottom, then group boxes that share a row.
            let items: [(text: String, box: CGRect)] = observations.compactMap { obs in
                guard let top = obs.topCandidates(1).first else { return nil }
                return (top.string, obs.boundingBox)
            }.sorted { $0.box.midY > $1.box.midY }

            var rows: [[(text: String, box: CGRect)]] = []
            for item in items {
                if var last = rows.last, let ref = last.first,
                   abs(item.box.midY - ref.box.midY) < max(item.box.height, ref.box.height) * 0.5 {
                    last.append(item)
                    rows[rows.count - 1] = last
                } else {
                    rows.append([item])
                }
            }
            let lines = rows.map { row in
                row.sorted { $0.box.minX < $1.box.minX }.map { $0.text }.joined(separator: "  ")
            }
            call.resolve(["text": lines.joined(separator: "\n")])
        }
        request.recognitionLevel = .accurate
        request.usesLanguageCorrection = true // fixes slips like "Chocol1te" -> "Chocolate"; stray price glyphs are cleaned in the parser
        request.recognitionLanguages = ["en-US"]

        let orientation = CGImagePropertyOrientation(uiImage.imageOrientation)
        let handler = VNImageRequestHandler(cgImage: cgImage, orientation: orientation, options: [:])
        DispatchQueue.global(qos: .userInitiated).async {
            do {
                try handler.perform([request])
            } catch {
                call.reject("Vision text recognition failed: \(error.localizedDescription)")
            }
        }
    }

    @objc public func scanBarcodeFromImage(_ call: CAPPluginCall) {
        guard var base64String = call.getString("base64") else {
            call.reject("Missing image base64")
            return
        }

        // Strip data:image/...;base64, prefix if present
        if let range = base64String.range(of: "base64,") {
            base64String = String(base64String[range.upperBound...])
        }

        base64String = base64String.trimmingCharacters(in: .whitespacesAndNewlines)

        guard let data = Data(base64Encoded: base64String),
              let uiImage = UIImage(data: data),
              let cgImage = uiImage.cgImage else {
            call.reject("Invalid image data")
            return
        }

        let request = VNDetectBarcodesRequest { request, error in
            if let error = error {
                call.reject("Vision barcode detection error: \(error.localizedDescription)")
                return
            }

            // Prefer product barcodes (EAN/UPC/Code 128) over QR codes and other symbologies in the same photo
            let productTypes: Set<VNBarcodeSymbology> = [.ean13, .ean8, .upce, .code128, .code39, .itf14]
            let observations = (request.results as? [VNBarcodeObservation]) ?? []
            let best = observations.first(where: { productTypes.contains($0.symbology) && $0.payloadStringValue != nil })
                ?? observations.first(where: { $0.payloadStringValue != nil })
            guard let payload = best?.payloadStringValue else {
                call.resolve(["found": false, "barcode": ""])
                return
            }

            call.resolve(["found": true, "barcode": payload])
        }

        let orientation = CGImagePropertyOrientation(uiImage.imageOrientation)
        let handler = VNImageRequestHandler(cgImage: cgImage, orientation: orientation, options: [:])

        DispatchQueue.global(qos: .userInitiated).async {
            do {
                try handler.perform([request])
            } catch {
                call.reject("Failed to perform barcode detection: \(error.localizedDescription)")
            }
        }
    }

    @objc public func signInWithApple(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            guard let self = self else { return }
            self.activeAppleAuthCall = call
            let provider = ASAuthorizationAppleIDProvider()
            let request = provider.createRequest()
            request.requestedScopes = [.fullName, .email]

            let controller = ASAuthorizationController(authorizationRequests: [request])
            controller.delegate = self
            controller.presentationContextProvider = self
            controller.performRequests()
        }
    }
}

// MARK: - ASAuthorizationControllerDelegate
extension WelloraPlugin: ASAuthorizationControllerDelegate, ASAuthorizationControllerPresentationContextProviding {
    public func presentationAnchor(for controller: ASAuthorizationController) -> ASPresentationAnchor {
        return self.bridge?.viewController?.view.window ?? UIApplication.shared.connectedScenes.compactMap { ($0 as? UIWindowScene)?.windows.first { $0.isKeyWindow } }.first ?? UIWindow()
    }

    public func authorizationController(controller: ASAuthorizationController, didCompleteWithAuthorization authorization: ASAuthorization) {
        guard let call = activeAppleAuthCall else { return }
        activeAppleAuthCall = nil

        guard let credential = authorization.credential as? ASAuthorizationAppleIDCredential,
              let tokenData = credential.identityToken,
              let identityToken = String(data: tokenData, encoding: .utf8) else {
            call.reject("Missing Apple identity token")
            return
        }

        let given = credential.fullName?.givenName ?? ""
        let family = credential.fullName?.familyName ?? ""
        let fullName = [given, family].filter { !$0.isEmpty }.joined(separator: " ")

        call.resolve([
            "identityToken": identityToken,
            "email": credential.email ?? "",
            "fullName": fullName,
            "user": credential.user
        ])
    }

    public func authorizationController(controller: ASAuthorizationController, didCompleteWithError error: Error) {
        guard let call = activeAppleAuthCall else { return }
        activeAppleAuthCall = nil
        call.reject("Apple Sign-In failed: \(error.localizedDescription)")
    }
}

// MARK: - BarcodeScannerDelegate
extension WelloraPlugin: BarcodeScannerDelegate {
    public func didScanBarcode(code: String) {
        if let call = activeBarcodeCall {
            call.resolve(["cancelled": false, "barcode": code])
            activeBarcodeCall = nil
        }
    }

    public func didCancelBarcodeScan() {
        if let call = activeBarcodeCall {
            call.resolve(["cancelled": true, "barcode": ""])
            activeBarcodeCall = nil
        }
    }
}

// MARK: - CGImagePropertyOrientation Helper
extension CGImagePropertyOrientation {
    init(_ uiOrientation: UIImage.Orientation) {
        switch uiOrientation {
        case .up: self = .up
        case .upMirrored: self = .upMirrored
        case .down: self = .down
        case .downMirrored: self = .downMirrored
        case .left: self = .left
        case .leftMirrored: self = .leftMirrored
        case .right: self = .right
        case .rightMirrored: self = .rightMirrored
        @unknown default: self = .up
        }
    }
}
