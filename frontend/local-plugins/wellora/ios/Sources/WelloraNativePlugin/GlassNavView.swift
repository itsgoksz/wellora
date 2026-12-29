import UIKit

/// A native bottom tab bar drawn with Apple's Liquid Glass (iOS 26+) and a system blur on older iPhones.
/// It floats above the web view, so the web content scrolling underneath is refracted by the real glass.
final class GlassNavView: UIView {
    struct Item { let id: String; let symbol: String; let title: String; let isPrimary: Bool }

    var onTap: ((String) -> Void)?

    private let glass = UIVisualEffectView()
    private let darkBack = UIView()
    private let selection = UIVisualEffectView()
    private let stack = UIStackView()
    private var items: [Item] = []
    private var views: [String: UIView] = [:]
    private var labels: [UILabel] = []
    private(set) var activeId: String = ""
    private var compact = false

    private var widthC: NSLayoutConstraint!
    private var heightC: NSLayoutConstraint!
    private var bottomC: NSLayoutConstraint!

    override init(frame: CGRect) {
        super.init(frame: frame)
        translatesAutoresizingMaskIntoConstraints = false
        clipsToBounds = false

        darkBack.translatesAutoresizingMaskIntoConstraints = false
        darkBack.isUserInteractionEnabled = false
        darkBack.clipsToBounds = true
        addSubview(darkBack)
        glass.translatesAutoresizingMaskIntoConstraints = false
        glass.clipsToBounds = true
        addSubview(glass)
        NSLayoutConstraint.activate([darkBack.leadingAnchor.constraint(equalTo: leadingAnchor), darkBack.trailingAnchor.constraint(equalTo: trailingAnchor), darkBack.topAnchor.constraint(equalTo: topAnchor), darkBack.bottomAnchor.constraint(equalTo: bottomAnchor)])
        NSLayoutConstraint.activate([
            glass.leadingAnchor.constraint(equalTo: leadingAnchor), glass.trailingAnchor.constraint(equalTo: trailingAnchor),
            glass.topAnchor.constraint(equalTo: topAnchor), glass.bottomAnchor.constraint(equalTo: bottomAnchor),
        ])
        selection.isUserInteractionEnabled = false
        selection.clipsToBounds = true
        glass.contentView.addSubview(selection)

        stack.axis = .horizontal
        stack.distribution = .fillEqually
        stack.alignment = .fill
        stack.translatesAutoresizingMaskIntoConstraints = false
        glass.contentView.addSubview(stack)
        NSLayoutConstraint.activate([
            stack.leadingAnchor.constraint(equalTo: glass.contentView.leadingAnchor, constant: 6),
            stack.trailingAnchor.constraint(equalTo: glass.contentView.trailingAnchor, constant: -6),
            stack.topAnchor.constraint(equalTo: glass.contentView.topAnchor),
            stack.bottomAnchor.constraint(equalTo: glass.contentView.bottomAnchor),
        ])
        applyEffects(light: false)
    }
    required init?(coder: NSCoder) { fatalError() }

    func attach(to host: UIView) {
        host.addSubview(self)
        widthC = widthAnchor.constraint(equalToConstant: 360)
        heightC = heightAnchor.constraint(equalToConstant: 68)
        bottomC = bottomAnchor.constraint(equalTo: host.bottomAnchor, constant: -16)
        NSLayoutConstraint.activate([centerXAnchor.constraint(equalTo: host.centerXAnchor), widthC, heightC, bottomC])
        updateSize(host: host, animated: false)
    }

    // MARK: effects
    private func applyEffects(light: Bool) {
        overrideUserInterfaceStyle = light ? .light : .dark
        darkBack.backgroundColor = light ? .clear : UIColor(white: 0.0, alpha: 0.0)   // keeps the bar properly dark over bright content
        if #available(iOS 26.0, *) {
            let g = UIGlassEffect()
            g.isInteractive = true
            g.tintColor = light ? nil : UIColor(white: 0.0, alpha: 0.32)   // darker glass in dark mode, like Instagram's bar
            glass.effect = g
            let s = UIGlassEffect()
            s.tintColor = UIColor(white: 1, alpha: light ? 0.0 : 0.10)
            selection.effect = s
        } else {
            glass.effect = UIBlurEffect(style: light ? .systemThinMaterialLight : .systemThickMaterialDark)
            selection.effect = UIBlurEffect(style: light ? .systemChromeMaterialLight : .systemThinMaterialDark)
        }
    }

    // MARK: content
    func setItems(_ new: [Item], activeId: String, light: Bool) {
        applyEffects(light: light)
        guard new.map({ $0.id }) != items.map({ $0.id }) else { setActive(activeId, animated: false); return }
        items = new
        stack.arrangedSubviews.forEach { $0.removeFromSuperview() }
        views.removeAll(); labels.removeAll()
        for item in new {
            let v = item.isPrimary ? makePrimary(item) : makeTab(item)
            views[item.id] = v
            stack.addArrangedSubview(v)
        }
        self.activeId = activeId
        layoutIfNeeded()
        setActive(activeId, animated: false)
    }

    private func makeTab(_ item: Item) -> UIView {
        let b = UIButton(type: .custom)
        b.accessibilityLabel = item.title
        let img = UIImageView(image: UIImage(systemName: item.symbol, withConfiguration: UIImage.SymbolConfiguration(pointSize: 21, weight: .semibold)))
        img.contentMode = .scaleAspectFit
        img.tag = 11
        img.isUserInteractionEnabled = false
        let label = UILabel()
        label.text = item.title
        label.font = .systemFont(ofSize: 11, weight: .semibold)
        label.textAlignment = .center
        label.tag = 12
        label.isUserInteractionEnabled = false
        labels.append(label)
        let col = UIStackView(arrangedSubviews: [img, label])
        col.axis = .vertical; col.spacing = 3; col.alignment = .center
        col.isUserInteractionEnabled = false
        col.translatesAutoresizingMaskIntoConstraints = false
        b.addSubview(col)
        NSLayoutConstraint.activate([col.centerXAnchor.constraint(equalTo: b.centerXAnchor), col.centerYAnchor.constraint(equalTo: b.centerYAnchor)])
        b.addAction(UIAction { [weak self] _ in self?.tapped(item.id) }, for: .touchUpInside)
        return b
    }

    private func makePrimary(_ item: Item) -> UIView {
        let b = UIButton(type: .custom)
        b.accessibilityLabel = item.title
        let disc = UIView()
        disc.isUserInteractionEnabled = false
        disc.layer.cornerRadius = 22
        disc.translatesAutoresizingMaskIntoConstraints = false
        let grad = CAGradientLayer()
        grad.colors = [UIColor(red: 0.62, green: 0.42, blue: 1.0, alpha: 1).cgColor, UIColor(red: 0.40, green: 0.22, blue: 0.86, alpha: 1).cgColor]
        grad.startPoint = CGPoint(x: 0.2, y: 0); grad.endPoint = CGPoint(x: 0.8, y: 1)
        grad.frame = CGRect(x: 0, y: 0, width: 44, height: 44); grad.cornerRadius = 22
        disc.layer.addSublayer(grad)
        disc.layer.shadowColor = UIColor(red: 0.5, green: 0.3, blue: 1, alpha: 1).cgColor
        disc.layer.shadowOpacity = 0.55; disc.layer.shadowRadius = 10; disc.layer.shadowOffset = CGSize(width: 0, height: 4)
        let plus = UIImageView(image: UIImage(systemName: item.symbol, withConfiguration: UIImage.SymbolConfiguration(pointSize: 20, weight: .bold)))
        plus.tintColor = .white
        plus.translatesAutoresizingMaskIntoConstraints = false
        disc.addSubview(plus)
        b.addSubview(disc)
        NSLayoutConstraint.activate([
            disc.widthAnchor.constraint(equalToConstant: 44), disc.heightAnchor.constraint(equalToConstant: 44),
            disc.centerXAnchor.constraint(equalTo: b.centerXAnchor), disc.centerYAnchor.constraint(equalTo: b.centerYAnchor),
            plus.centerXAnchor.constraint(equalTo: disc.centerXAnchor), plus.centerYAnchor.constraint(equalTo: disc.centerYAnchor),
        ])
        b.addAction(UIAction { [weak self] _ in self?.tapped(item.id) }, for: .touchUpInside)
        return b
    }

    private func tapped(_ id: String) {
        UIImpactFeedbackGenerator(style: .light).impactOccurred()
        onTap?(id)
    }

    // MARK: state
    func setActive(_ id: String, animated: Bool) {
        activeId = id
        let light = traitCollection.userInterfaceStyle == .light
        for item in items where !item.isPrimary {
            guard let v = views[item.id], let col = v.subviews.first(where: { $0 is UIStackView }) as? UIStackView else { continue }
            let on = item.id == id
            let c: UIColor = on ? (light ? UIColor(red: 0.11, green: 0.09, blue: 0.19, alpha: 1) : .white) : (light ? UIColor(red: 0.42, green: 0.40, blue: 0.47, alpha: 1) : UIColor(white: 0.64, alpha: 1))
            (col.arrangedSubviews.first as? UIImageView)?.tintColor = c
            (col.arrangedSubviews.last as? UILabel)?.textColor = c
        }
        layoutIfNeeded()
        let target = views[id].flatMap { items.first(where: { $0.id == id })?.isPrimary == false ? $0 : nil }
        let move = {
            if let t = target {
                let f = self.stack.convert(t.frame, to: self.glass.contentView).insetBy(dx: 3, dy: 6)
                self.selection.frame = f
                self.selection.layer.cornerRadius = f.height / 2
                self.selection.alpha = self.compact ? 0 : 1
            } else { self.selection.alpha = 0 }
        }
        if animated { UIView.animate(withDuration: 0.5, delay: 0, usingSpringWithDamping: 0.78, initialSpringVelocity: 0.4, options: [.allowUserInteraction], animations: move) } else { move() }
    }

    func setHidden(_ hidden: Bool, compact: Bool) {
        let changedCompact = compact != self.compact
        self.compact = compact
        let h = superview?.bounds.height ?? 0
        UIView.animate(withDuration: 0.42, delay: 0, usingSpringWithDamping: 0.8, initialSpringVelocity: 0.3, options: [.allowUserInteraction]) {
            self.alpha = hidden ? 0 : 1
            self.transform = hidden ? CGAffineTransform(translationX: 0, y: 140) : .identity
            if changedCompact, let host = self.superview { self.updateSize(host: host, animated: false) }
            self.labels.forEach { $0.alpha = compact ? 0 : 1; $0.isHidden = compact }
            // keep every icon inside its own equal-width cell so none crowd the + button
            for item in self.items {
                guard let v = self.views[item.id] else { continue }
                v.subviews.forEach { $0.transform = compact ? CGAffineTransform(scaleX: 0.84, y: 0.84) : .identity }
            }
            self.superview?.layoutIfNeeded()
        }
        isUserInteractionEnabled = !hidden
        _ = h
        setActive(activeId, animated: true)
    }

    private func updateSize(host: UIView, animated: Bool) {
        let full = min(host.bounds.width - 32, 390)
        widthC.constant = compact ? 252 : full
        heightC.constant = compact ? 46 : 68
        let safe = host.safeAreaInsets.bottom   // same offsets as the web bar so it sits identically low
        bottomC.constant = -max(safe * 0.38 + 6, 14)   // same gap above the home indicator whether expanded or shrunk
        glass.layer.cornerRadius = heightC.constant / 2
        darkBack.layer.cornerRadius = heightC.constant / 2
        selection.alpha = compact ? 0 : selection.alpha
    }

    override func layoutSubviews() {
        super.layoutSubviews()
        glass.layer.cornerRadius = bounds.height / 2
        darkBack.layer.cornerRadius = bounds.height / 2
        if let host = superview, abs(widthC.constant - (compact ? 252 : min(host.bounds.width - 32, 390))) > 0.5 { updateSize(host: host, animated: false) }
        if let t = views[activeId], items.first(where: { $0.id == activeId })?.isPrimary == false {
            let f = stack.convert(t.frame, to: glass.contentView).insetBy(dx: 3, dy: 6)
            selection.frame = f; selection.layer.cornerRadius = f.height / 2
        }
    }
}
