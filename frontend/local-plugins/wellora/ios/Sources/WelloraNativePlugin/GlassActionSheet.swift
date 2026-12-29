import UIKit

/// A native Liquid Glass bottom sheet listing actions in grouped rows (used for Quick Log).
final class GlassActionSheet: UIView {
    var onEvent: (([String: Any]) -> Void)?

    private let scrim = UIVisualEffectView(effect: UIBlurEffect(style: .systemUltraThinMaterialDark))
    private let dim = UIView()
    private let sheet = UIView()
    private let glass = UIVisualEffectView()
    private let stack = UIStackView()
    private var sheetBottom: NSLayoutConstraint!
    private var presented = false

    override init(frame: CGRect) {
        super.init(frame: frame)
        translatesAutoresizingMaskIntoConstraints = false
        scrim.alpha = 0
        scrim.translatesAutoresizingMaskIntoConstraints = false
        scrim.addGestureRecognizer(UITapGestureRecognizer(target: self, action: #selector(closeTapped)))
        dim.backgroundColor = UIColor.black.withAlphaComponent(0.26)
        dim.translatesAutoresizingMaskIntoConstraints = false
        scrim.contentView.addSubview(dim)
        addSubview(scrim)
        sheet.translatesAutoresizingMaskIntoConstraints = false
        addSubview(sheet)
        glass.translatesAutoresizingMaskIntoConstraints = false
        sheet.addSubview(glass)
        stack.axis = .vertical; stack.spacing = 14
        stack.translatesAutoresizingMaskIntoConstraints = false
        glass.contentView.addSubview(stack)
        sheetBottom = sheet.bottomAnchor.constraint(equalTo: bottomAnchor, constant: 800)
        NSLayoutConstraint.activate([
            scrim.leadingAnchor.constraint(equalTo: leadingAnchor), scrim.trailingAnchor.constraint(equalTo: trailingAnchor),
            scrim.topAnchor.constraint(equalTo: topAnchor), scrim.bottomAnchor.constraint(equalTo: bottomAnchor),
            dim.leadingAnchor.constraint(equalTo: scrim.contentView.leadingAnchor), dim.trailingAnchor.constraint(equalTo: scrim.contentView.trailingAnchor),
            dim.topAnchor.constraint(equalTo: scrim.contentView.topAnchor), dim.bottomAnchor.constraint(equalTo: scrim.contentView.bottomAnchor),
            sheet.leadingAnchor.constraint(equalTo: leadingAnchor, constant: 8), sheet.trailingAnchor.constraint(equalTo: trailingAnchor, constant: -8), sheetBottom,
            glass.leadingAnchor.constraint(equalTo: sheet.leadingAnchor), glass.trailingAnchor.constraint(equalTo: sheet.trailingAnchor),
            glass.topAnchor.constraint(equalTo: sheet.topAnchor), glass.bottomAnchor.constraint(equalTo: sheet.bottomAnchor),
            stack.leadingAnchor.constraint(equalTo: glass.contentView.leadingAnchor, constant: 18), stack.trailingAnchor.constraint(equalTo: glass.contentView.trailingAnchor, constant: -18),
            stack.topAnchor.constraint(equalTo: glass.contentView.topAnchor, constant: 10), stack.bottomAnchor.constraint(equalTo: glass.contentView.bottomAnchor, constant: -18),
        ])
    }
    required init?(coder: NSCoder) { fatalError() }

    func attach(to host: UIView) {
        host.addSubview(self)
        NSLayoutConstraint.activate([leadingAnchor.constraint(equalTo: host.leadingAnchor), trailingAnchor.constraint(equalTo: host.trailingAnchor), topAnchor.constraint(equalTo: host.topAnchor), bottomAnchor.constraint(equalTo: host.bottomAnchor)])
    }

    @objc private func closeTapped() { onEvent?(["type": "close"]) }

    func present(_ vm: [String: Any]) {
        let light = (vm["light"] as? Bool) ?? false
        overrideUserInterfaceStyle = light ? .light : .dark
        if #available(iOS 26.0, *) {
            let g = UIGlassEffect(); g.tintColor = light ? UIColor(white: 1, alpha: 0.10) : UIColor(white: 0, alpha: 0.30)
            glass.effect = g
            glass.cornerConfiguration = .uniformCorners(radius: .fixed(34))
        } else {
            glass.effect = UIBlurEffect(style: light ? .systemMaterialLight : .systemThickMaterialDark)
            glass.layer.cornerRadius = 34; glass.layer.cornerCurve = .continuous; glass.clipsToBounds = true
        }
        build(vm)
        superview?.layoutIfNeeded(); layoutIfNeeded()
        presented = true
        let safe = superview?.safeAreaInsets.bottom ?? 0
        sheetBottom.constant = -max(8, safe - 10)
        UIView.animate(withDuration: 0.55, delay: 0, usingSpringWithDamping: 0.86, initialSpringVelocity: 0.2, options: [.allowUserInteraction]) {
            self.scrim.alpha = 0.55; self.layoutIfNeeded()
        }
    }

    func dismiss(completion: (() -> Void)? = nil) {
        guard presented else { completion?(); return }
        presented = false
        sheetBottom.constant = 800
        UIView.animate(withDuration: 0.32, delay: 0, options: [.curveEaseIn]) { self.scrim.alpha = 0; self.layoutIfNeeded() } completion: { _ in completion?() }
    }

    private func build(_ vm: [String: Any]) {
        let grab = UIView(); grab.backgroundColor = UIColor.label.withAlphaComponent(0.22); grab.layer.cornerRadius = 2.5
        grab.translatesAutoresizingMaskIntoConstraints = false
        let gw = UIView(); gw.addSubview(grab)
        NSLayoutConstraint.activate([grab.widthAnchor.constraint(equalToConstant: 38), grab.heightAnchor.constraint(equalToConstant: 5), grab.centerXAnchor.constraint(equalTo: gw.centerXAnchor), grab.topAnchor.constraint(equalTo: gw.topAnchor), grab.bottomAnchor.constraint(equalTo: gw.bottomAnchor)])
        stack.addArrangedSubview(gw)

        let title = UILabel(); title.text = vm["title"] as? String; title.font = .systemFont(ofSize: 24, weight: .bold)
        let close = UIButton(type: .system)
        close.setImage(UIImage(systemName: "xmark", withConfiguration: UIImage.SymbolConfiguration(pointSize: 13, weight: .bold)), for: .normal)
        close.tintColor = .secondaryLabel; close.backgroundColor = UIColor.label.withAlphaComponent(0.08); close.layer.cornerRadius = 17
        close.widthAnchor.constraint(equalToConstant: 34).isActive = true; close.heightAnchor.constraint(equalToConstant: 34).isActive = true
        close.addAction(UIAction { [weak self] _ in self?.onEvent?(["type": "close"]) }, for: .touchUpInside)
        let head = UIStackView(arrangedSubviews: [title, UIView(), close]); head.alignment = .center
        stack.addArrangedSubview(head)

        for group in (vm["groups"] as? [[[String: Any]]]) ?? [] {
            let card = UIView()
            card.backgroundColor = UIColor.label.withAlphaComponent(0.05)
            card.layer.cornerRadius = 20; card.layer.cornerCurve = .continuous
            card.layer.borderWidth = 0.5; card.layer.borderColor = UIColor.label.withAlphaComponent(0.12).cgColor
            card.clipsToBounds = true
            let col = UIStackView(); col.axis = .vertical
            col.translatesAutoresizingMaskIntoConstraints = false
            card.addSubview(col)
            NSLayoutConstraint.activate([col.leadingAnchor.constraint(equalTo: card.leadingAnchor), col.trailingAnchor.constraint(equalTo: card.trailingAnchor), col.topAnchor.constraint(equalTo: card.topAnchor), col.bottomAnchor.constraint(equalTo: card.bottomAnchor)])
            for (i, row) in group.enumerated() {
                if i > 0 { col.addArrangedSubview(divider()) }
                col.addArrangedSubview(rowView(row))
            }
            stack.addArrangedSubview(card)
        }
    }

    private func divider() -> UIView {
        let wrap = UIView(); let l = UIView(); l.backgroundColor = UIColor.label.withAlphaComponent(0.1)
        l.translatesAutoresizingMaskIntoConstraints = false; wrap.addSubview(l)
        NSLayoutConstraint.activate([l.leadingAnchor.constraint(equalTo: wrap.leadingAnchor, constant: 66), l.trailingAnchor.constraint(equalTo: wrap.trailingAnchor), l.topAnchor.constraint(equalTo: wrap.topAnchor), l.bottomAnchor.constraint(equalTo: wrap.bottomAnchor), l.heightAnchor.constraint(equalToConstant: 0.5)])
        return wrap
    }

    private func rowView(_ row: [String: Any]) -> UIView {
        let b = UIButton(type: .custom)
        // a prominent call-to-action row (centered label on a filled capsule feel)
        if (row["style"] as? String) == "primary" {
            let l = UILabel(); l.text = row["title"] as? String; l.font = .systemFont(ofSize: 17, weight: .bold); l.textColor = .white; l.textAlignment = .center
            l.translatesAutoresizingMaskIntoConstraints = false; b.addSubview(l)
            b.backgroundColor = UIColor(red: 0.36, green: 0.22, blue: 0.80, alpha: 1)
            NSLayoutConstraint.activate([l.leadingAnchor.constraint(equalTo: b.leadingAnchor, constant: 16), l.trailingAnchor.constraint(equalTo: b.trailingAnchor, constant: -16), l.topAnchor.constraint(equalTo: b.topAnchor, constant: 17), l.bottomAnchor.constraint(equalTo: b.bottomAnchor, constant: -17)])
            let pid = (row["id"] as? String) ?? ""
            b.addAction(UIAction { [weak self] _ in UIImpactFeedbackGenerator(style: .medium).impactOccurred(); self?.onEvent?(["type": "action", "id": pid]) }, for: .touchUpInside)
            return b
        }
        let isStatic = (row["static"] as? Bool) ?? false
        let icon = UIImageView(image: UIImage(systemName: (row["symbol"] as? String) ?? "circle", withConfiguration: UIImage.SymbolConfiguration(pointSize: 17, weight: .medium)))
        icon.tintColor = (row["tint"] as? String) == "water" ? .systemCyan : .label; icon.contentMode = .center
        let chip = UIView(); chip.backgroundColor = UIColor.label.withAlphaComponent(0.08); chip.layer.cornerRadius = 11; chip.layer.cornerCurve = .continuous
        chip.translatesAutoresizingMaskIntoConstraints = false; icon.translatesAutoresizingMaskIntoConstraints = false
        chip.addSubview(icon)
        NSLayoutConstraint.activate([chip.widthAnchor.constraint(equalToConstant: 36), chip.heightAnchor.constraint(equalToConstant: 36), icon.centerXAnchor.constraint(equalTo: chip.centerXAnchor), icon.centerYAnchor.constraint(equalTo: chip.centerYAnchor)])
        let t = UILabel(); t.text = row["title"] as? String; t.font = .systemFont(ofSize: 16, weight: .medium)
        let s = UILabel(); s.text = row["sub"] as? String; s.font = .systemFont(ofSize: 13); s.textColor = .secondaryLabel; s.numberOfLines = 0
        let tc = UIStackView(arrangedSubviews: [t, s]); tc.axis = .vertical; tc.spacing = 2
        var parts: [UIView] = [chip, tc]
        if isStatic {
            // informational row: no chevron, not tappable
        } else if let trailing = row["trailing"] as? String {
            let tl = UILabel(); tl.text = trailing; tl.font = .monospacedDigitSystemFont(ofSize: 14, weight: .medium); tl.textColor = .secondaryLabel
            parts.append(UIView()); parts.append(tl)
        } else {
            let chev = UIImageView(image: UIImage(systemName: "chevron.right", withConfiguration: UIImage.SymbolConfiguration(pointSize: 12, weight: .semibold)))
            chev.tintColor = .tertiaryLabel; parts.append(UIView()); parts.append(chev)
        }
        let h = UIStackView(arrangedSubviews: parts); h.spacing = 14; h.alignment = .center; h.isUserInteractionEnabled = false
        h.translatesAutoresizingMaskIntoConstraints = false
        b.addSubview(h)
        NSLayoutConstraint.activate([h.leadingAnchor.constraint(equalTo: b.leadingAnchor, constant: 16), h.trailingAnchor.constraint(equalTo: b.trailingAnchor, constant: -16), h.topAnchor.constraint(equalTo: b.topAnchor, constant: 10), h.bottomAnchor.constraint(equalTo: b.bottomAnchor, constant: -10)])
        let id = (row["id"] as? String) ?? ""
        if isStatic { b.isUserInteractionEnabled = false; return b }
        b.addAction(UIAction { [weak self] _ in UIImpactFeedbackGenerator(style: .light).impactOccurred(); self?.onEvent?(["type": "action", "id": id]) }, for: .touchUpInside)
        return b
    }
}
