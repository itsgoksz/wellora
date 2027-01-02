import UIKit
import Capacitor
import WidgetKit

public class ViewController: CAPBridgeViewController {
    private var cover: UIImageView?
    private var loading: NSKeyValueObservation?

    override open func viewDidLoad() {
        super.viewDidLoad()
        showCover()
    }

    /// Keeps the opening screen up until the page has loaded, so there is no blank flash in between.
    private func showCover() {
        let image = UIImageView(image: UIImage(named: "Splash"))
        image.contentMode = .center
        image.backgroundColor = UIColor(named: "SplashBackground")
        image.frame = view.bounds
        image.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        view.addSubview(image)
        cover = image
        loading = webView?.observe(\.estimatedProgress, options: [.new]) { [weak self] _, change in
            guard (change.newValue ?? 0) >= 1 else { return }
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.15) { self?.hideCover() }
        }
        // never leave it up if the page fails to load
        DispatchQueue.main.asyncAfter(deadline: .now() + 5) { [weak self] in self?.hideCover() }
    }

    private func hideCover() {
        loading = nil
        guard let image = cover else { return }
        cover = nil
        UIView.animate(withDuration: 0.25, animations: { image.alpha = 0 }, completion: { _ in image.removeFromSuperview() })
    }
}

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }

    // leaving the app is when the step widget should catch up
    func sceneDidEnterBackground(_ scene: UIScene) {
        WidgetCenter.shared.reloadAllTimelines()
    }
}
