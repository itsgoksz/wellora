import Foundation

public struct WelloraConfig: Sendable {
    private static let keyBackendUrl = "wellora_backend_url"
    
    public static var backendURL: String {
        get {
            if let saved = UserDefaults.standard.string(forKey: keyBackendUrl), !saved.isEmpty, !saved.contains("192.168.1.100") {
                return saved
            }
            // The server is a developer tool. Release builds have no server, so nothing ever tries to reach a LAN address.
            #if DEBUG
            #if targetEnvironment(simulator)
            return "http://localhost:8000"
            #else
            return "http://192.168.1.6:8000"
            #endif
            #else
            return ""
            #endif
        }
        set {
            UserDefaults.standard.set(newValue, forKey: keyBackendUrl)
        }
    }
}
