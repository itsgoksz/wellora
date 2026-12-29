import UIKit

/// A native food-log sheet in Apple's Liquid Glass. The web app owns every number and choice; this view only
/// draws what it is given and reports taps back, so the food logic is never duplicated in Swift.
final class GlassFoodSheet: UIView {
    var onEvent: (([String: Any]) -> Void)?
    var presenter: (() -> UIViewController?)?

    private let scrim = UIVisualEffectView(effect: UIBlurEffect(style: .systemUltraThinMaterialDark))
    private let dim = UIView()
    private let sheet = UIView()
    private let glass = UIVisualEffectView()
    private let scroll = UIScrollView()
    /// The Log button stays in view however long the sheet is (a drink has powder, milk and sugar above it).
    private let footer = UIStackView()
    private let stack = UIStackView()
    private var sheetHeight: NSLayoutConstraint!
    private var sheetBottom: NSLayoutConstraint!
    private var vm: [String: Any] = [:]
    private var presented = false

    override init(frame: CGRect) {
        super.init(frame: frame)
        translatesAutoresizingMaskIntoConstraints = false
        dim.backgroundColor = UIColor.black.withAlphaComponent(0.26)
        dim.translatesAutoresizingMaskIntoConstraints = false
        scrim.contentView.addSubview(dim)
        NSLayoutConstraint.activate([dim.leadingAnchor.constraint(equalTo: scrim.contentView.leadingAnchor), dim.trailingAnchor.constraint(equalTo: scrim.contentView.trailingAnchor), dim.topAnchor.constraint(equalTo: scrim.contentView.topAnchor), dim.bottomAnchor.constraint(equalTo: scrim.contentView.bottomAnchor)])
        scrim.alpha = 0
        scrim.translatesAutoresizingMaskIntoConstraints = false
        scrim.addGestureRecognizer(UITapGestureRecognizer(target: self, action: #selector(closeTapped)))
        addSubview(scrim)

        sheet.translatesAutoresizingMaskIntoConstraints = false
        addSubview(sheet)
        glass.translatesAutoresizingMaskIntoConstraints = false
        sheet.addSubview(glass)

        scroll.translatesAutoresizingMaskIntoConstraints = false
        scroll.showsVerticalScrollIndicator = false
        scroll.alwaysBounceVertical = false
        scroll.contentInsetAdjustmentBehavior = .never
        glass.contentView.addSubview(scroll)
        footer.axis = .vertical
        footer.translatesAutoresizingMaskIntoConstraints = false
        glass.contentView.addSubview(footer)

        stack.axis = .vertical
        stack.spacing = 16
        stack.translatesAutoresizingMaskIntoConstraints = false
        scroll.addSubview(stack)

        sheetHeight = sheet.heightAnchor.constraint(equalToConstant: 400)
        sheetBottom = sheet.bottomAnchor.constraint(equalTo: bottomAnchor, constant: 700)
        NSLayoutConstraint.activate([
            scrim.leadingAnchor.constraint(equalTo: leadingAnchor), scrim.trailingAnchor.constraint(equalTo: trailingAnchor),
            scrim.topAnchor.constraint(equalTo: topAnchor), scrim.bottomAnchor.constraint(equalTo: bottomAnchor),
            sheet.leadingAnchor.constraint(equalTo: leadingAnchor, constant: 8), sheet.trailingAnchor.constraint(equalTo: trailingAnchor, constant: -8),
            sheetHeight, sheetBottom,
            glass.leadingAnchor.constraint(equalTo: sheet.leadingAnchor), glass.trailingAnchor.constraint(equalTo: sheet.trailingAnchor),
            glass.topAnchor.constraint(equalTo: sheet.topAnchor), glass.bottomAnchor.constraint(equalTo: sheet.bottomAnchor),
            scroll.leadingAnchor.constraint(equalTo: glass.contentView.leadingAnchor), scroll.trailingAnchor.constraint(equalTo: glass.contentView.trailingAnchor),
            scroll.topAnchor.constraint(equalTo: glass.contentView.topAnchor), scroll.bottomAnchor.constraint(equalTo: footer.topAnchor),
            footer.leadingAnchor.constraint(equalTo: glass.contentView.leadingAnchor, constant: 18), footer.trailingAnchor.constraint(equalTo: glass.contentView.trailingAnchor, constant: -18),
            footer.bottomAnchor.constraint(equalTo: glass.contentView.bottomAnchor, constant: -16),
            stack.leadingAnchor.constraint(equalTo: scroll.contentLayoutGuide.leadingAnchor, constant: 18),
            stack.trailingAnchor.constraint(equalTo: scroll.contentLayoutGuide.trailingAnchor, constant: -18),
            stack.topAnchor.constraint(equalTo: scroll.contentLayoutGuide.topAnchor, constant: 10),
            stack.bottomAnchor.constraint(equalTo: scroll.contentLayoutGuide.bottomAnchor, constant: -12),
            stack.widthAnchor.constraint(equalTo: scroll.frameLayoutGuide.widthAnchor, constant: -36),
        ])
    }
    required init?(coder: NSCoder) { fatalError() }

    func attach(to host: UIView) {
        host.addSubview(self)
        NSLayoutConstraint.activate([
            leadingAnchor.constraint(equalTo: host.leadingAnchor), trailingAnchor.constraint(equalTo: host.trailingAnchor),
            topAnchor.constraint(equalTo: host.topAnchor), bottomAnchor.constraint(equalTo: host.bottomAnchor),
        ])
    }

    // MARK: glass
    private func applyGlass(light: Bool) {
        overrideUserInterfaceStyle = light ? .light : .dark
        if #available(iOS 26.0, *) {
            let g = UIGlassEffect()
            g.tintColor = light ? UIColor(white: 1, alpha: 0.10) : UIColor(white: 0.0, alpha: 0.30)
            glass.effect = g
            glass.cornerConfiguration = .uniformCorners(radius: .fixed(34))
        } else {
            glass.effect = UIBlurEffect(style: light ? .systemMaterialLight : .systemThickMaterialDark)
            glass.layer.cornerRadius = 34
            glass.layer.cornerCurve = .continuous
            glass.clipsToBounds = true
        }
    }

    // MARK: presentation
    func present(_ vm: [String: Any]) {
        apply(vm)
        superview?.layoutIfNeeded()
        sheetBottom.constant = 700
        layoutIfNeeded()
        presented = true
        let safe = (superview?.safeAreaInsets.bottom ?? 0)
        sheetBottom.constant = -max(8, safe - 10)
        UIView.animate(withDuration: 0.55, delay: 0, usingSpringWithDamping: 0.86, initialSpringVelocity: 0.2, options: [.allowUserInteraction]) {
            self.scrim.alpha = 0.55
            self.layoutIfNeeded()
        }
    }

    func dismiss(completion: (() -> Void)? = nil) {
        guard presented else { completion?(); return }
        presented = false
        sheetBottom.constant = 700
        UIView.animate(withDuration: 0.32, delay: 0, options: [.curveEaseIn]) {
            self.scrim.alpha = 0
            self.layoutIfNeeded()
        } completion: { _ in completion?() }
    }

    @objc private func closeTapped() { onEvent?(["type": "close"]) }

    // MARK: rendering
    func apply(_ new: [String: Any]) {
        vm = new
        applyGlass(light: (new["light"] as? Bool) ?? false)
        let offset = scroll.contentOffset
        footer.arrangedSubviews.forEach { footer.removeArrangedSubview($0); $0.removeFromSuperview() }
        stack.arrangedSubviews.forEach { stack.removeArrangedSubview($0); $0.removeFromSuperview() }
        build()
        layoutIfNeeded()
        let maxH = (superview?.bounds.height ?? 800) * 0.88
        let width = CGSize(width: bounds.width - 16 - 36, height: UIView.layoutFittingCompressedSize.height)
        func tall(_ v: UIView) -> CGFloat { v.systemLayoutSizeFitting(width, withHorizontalFittingPriority: .required, verticalFittingPriority: .fittingSizeLevel).height }
        let content = tall(stack) + 22 + tall(footer) + 16
        sheetHeight.constant = min(content, maxH)
        layoutIfNeeded()
        scroll.contentOffset = CGPoint(x: 0, y: min(offset.y, max(0, scroll.contentSize.height - scroll.bounds.height)))
    }

    private var isLight: Bool { (vm["light"] as? Bool) ?? false }
    private var ink: UIColor { isLight ? UIColor(white: 0.08, alpha: 1) : .white }
    private var onInk: UIColor { isLight ? .white : UIColor(white: 0.06, alpha: 1) }

    private func str(_ k: String) -> String { (vm[k] as? String) ?? "" }
    private func arr(_ k: String) -> [[String: Any]] { (vm[k] as? [[String: Any]]) ?? [] }

    private func build() {
        // grabber
        let grab = UIView(); grab.backgroundColor = UIColor.label.withAlphaComponent(0.22)
        grab.layer.cornerRadius = 2.5
        grab.translatesAutoresizingMaskIntoConstraints = false
        let grabWrap = UIView(); grabWrap.addSubview(grab)
        NSLayoutConstraint.activate([grab.widthAnchor.constraint(equalToConstant: 38), grab.heightAnchor.constraint(equalToConstant: 5), grab.centerXAnchor.constraint(equalTo: grabWrap.centerXAnchor), grab.topAnchor.constraint(equalTo: grabWrap.topAnchor), grab.bottomAnchor.constraint(equalTo: grabWrap.bottomAnchor)])
        stack.addArrangedSubview(grabWrap)

        stack.addArrangedSubview(header())
        stack.addArrangedSubview(nutritionCard())
        for n in (vm["notes"] as? [String]) ?? [] { stack.addArrangedSubview(caption(n, size: 11, color: .secondaryLabel, upper: false)) }

        // powder, milk and sugar of a drink
        for r in arr("mix") { stack.addArrangedSubview(mixRow(r)) }

        let units = arr("units"); let activeUnit = str("activeUnit")
        if !units.isEmpty {
            stack.addArrangedSubview(section("PORTION", chips(units.map { ($0["key"] as? String ?? "", $0["label"] as? String ?? "") }, active: activeUnit, type: "unit")))
        }
        stack.addArrangedSubview(quantityRow())
        let styles = arr("styles")
        if !styles.isEmpty {
            let seg = segmented(styles.map { ($0["key"] as? String ?? "", $0["label"] as? String ?? "") }, active: str("activeStyle"), type: "style")
            stack.addArrangedSubview(section("COOKING STYLE", seg, trailing: str("styleSub")))
        }
        let sides = arr("sides")
        if !sides.isEmpty {
            let items = sides.enumerated().map { (String($0.offset), "+ \($0.element["name"] as? String ?? "")  (\($0.element["cal"] as? Int ?? 0) kcal)") }
            stack.addArrangedSubview(section("PAIR WITH SIDES", chips(items, active: "", type: "side")))
        }
        stack.addArrangedSubview(section("LOG AS", segmented(arr("slots").map { ($0["key"] as? String ?? "", $0["label"] as? String ?? "") }, active: str("activeSlot"), type: "slot", small: true)))
        footer.addArrangedSubview(logButton())
        let report = UIButton(type: .system)
        let attr = NSMutableAttributedString(string: "Something look wrong? ", attributes: [.font: UIFont.systemFont(ofSize: 12), .foregroundColor: UIColor.secondaryLabel])
        attr.append(NSAttributedString(string: "Report a correction", attributes: [.font: UIFont.systemFont(ofSize: 12), .foregroundColor: UIColor.secondaryLabel, .underlineStyle: NSUnderlineStyle.single.rawValue]))
        report.setAttributedTitle(attr, for: .normal)
        report.addAction(UIAction { [weak self] _ in self?.onEvent?(["type": "report"]) }, for: .touchUpInside)
        stack.addArrangedSubview(report)
    }

    private func header() -> UIView {
        let col = UIStackView(); col.axis = .vertical; col.alignment = .leading; col.spacing = 6
        let tone = str("badgeTone")
        let color: UIColor = tone == "est" ? .systemYellow : tone == "community" ? .systemTeal : .systemGreen
        let badge = PaddedLabel(text: str("badge"), size: 10.5, weight: .semibold, color: color, hPad: 9, vPad: 3)
        badge.backgroundColor = color.withAlphaComponent(0.14)
        badge.layer.cornerRadius = 10; badge.layer.borderWidth = 0.5; badge.layer.borderColor = color.withAlphaComponent(0.35).cgColor; badge.clipsToBounds = true
        col.addArrangedSubview(badge)
        let title = UILabel(); title.text = str("title"); title.numberOfLines = 0
        title.font = UIFont.systemFont(ofSize: 21, weight: .semibold)
        col.addArrangedSubview(title)
        let sub = UILabel(); sub.text = str("subtitle"); sub.numberOfLines = 0
        sub.font = .systemFont(ofSize: 13); sub.textColor = .secondaryLabel
        col.addArrangedSubview(sub)

        let close = UIButton(type: .system)
        close.setImage(UIImage(systemName: "xmark", withConfiguration: UIImage.SymbolConfiguration(pointSize: 13, weight: .bold)), for: .normal)
        close.tintColor = .secondaryLabel
        close.backgroundColor = UIColor.label.withAlphaComponent(0.08)
        close.layer.cornerRadius = 17
        close.widthAnchor.constraint(equalToConstant: 34).isActive = true
        close.heightAnchor.constraint(equalToConstant: 34).isActive = true
        close.addAction(UIAction { [weak self] _ in self?.onEvent?(["type": "close"]) }, for: .touchUpInside)
        let closeWrap = UIView(); closeWrap.addSubview(close); close.translatesAutoresizingMaskIntoConstraints = false
        NSLayoutConstraint.activate([close.topAnchor.constraint(equalTo: closeWrap.topAnchor), close.bottomAnchor.constraint(equalTo: closeWrap.bottomAnchor), close.leadingAnchor.constraint(equalTo: closeWrap.leadingAnchor), close.trailingAnchor.constraint(equalTo: closeWrap.trailingAnchor), closeWrap.widthAnchor.constraint(equalToConstant: 34)])
        let row = UIStackView(arrangedSubviews: [col, closeWrap]); row.axis = .horizontal; row.alignment = .top; row.spacing = 12
        return row
    }

    private func card() -> UIView {
        let v = UIView()
        v.backgroundColor = UIColor.label.withAlphaComponent(0.05)
        v.layer.cornerRadius = 20; v.layer.cornerCurve = .continuous
        v.layer.borderWidth = 0.5; v.layer.borderColor = UIColor.label.withAlphaComponent(0.12).cgColor
        v.clipsToBounds = true
        return v
    }

    private func nutritionCard() -> UIView {
        let c = card()
        let kcal = UILabel(); kcal.text = str("kcal"); kcal.font = .systemFont(ofSize: 42, weight: .bold); kcal.setContentHuggingPriority(.required, for: .horizontal)
        // The number must never be squeezed: a long portion name beside it wraps instead (310 once showed as "3")
        kcal.setContentCompressionResistancePriority(.required, for: .horizontal)
        let unit = UILabel(); unit.text = "KCAL"; unit.font = .systemFont(ofSize: 12, weight: .bold); unit.textColor = .systemOrange
        let unitWrap = UIView(); unitWrap.addSubview(unit); unit.translatesAutoresizingMaskIntoConstraints = false
        NSLayoutConstraint.activate([unit.leadingAnchor.constraint(equalTo: unitWrap.leadingAnchor), unit.trailingAnchor.constraint(equalTo: unitWrap.trailingAnchor), unit.bottomAnchor.constraint(equalTo: unitWrap.bottomAnchor, constant: -8), unit.topAnchor.constraint(greaterThanOrEqualTo: unitWrap.topAnchor)])
        let q = UILabel(); q.text = str("qtyLabel"); q.font = .systemFont(ofSize: 12, weight: .medium); q.textColor = .secondaryLabel; q.textAlignment = .right; q.numberOfLines = 2; q.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
        let qWrap = UIView(); qWrap.addSubview(q); q.translatesAutoresizingMaskIntoConstraints = false
        NSLayoutConstraint.activate([q.leadingAnchor.constraint(equalTo: qWrap.leadingAnchor), q.trailingAnchor.constraint(equalTo: qWrap.trailingAnchor), q.bottomAnchor.constraint(equalTo: qWrap.bottomAnchor, constant: -8), q.topAnchor.constraint(greaterThanOrEqualTo: qWrap.topAnchor)])
        let top = UIStackView(arrangedSubviews: [kcal, unitWrap, qWrap]); top.axis = .horizontal; top.spacing = 6; top.alignment = .fill
        top.layoutMargins = UIEdgeInsets(top: 12, left: 16, bottom: 4, right: 16); top.isLayoutMarginsRelativeArrangement = true
        let line = UIView(); line.backgroundColor = UIColor.label.withAlphaComponent(0.1); line.heightAnchor.constraint(equalToConstant: 0.5).isActive = true
        let cols = UIStackView(); cols.distribution = .fillEqually
        for m in arr("macros") {
            let v = UILabel(); v.text = m["v"] as? String; v.font = .monospacedDigitSystemFont(ofSize: 15, weight: .semibold); v.textAlignment = .center
            let dot = UIView(); dot.layer.cornerRadius = 3; dot.backgroundColor = Self.color(m["c"] as? String)
            dot.widthAnchor.constraint(equalToConstant: 6).isActive = true; dot.heightAnchor.constraint(equalToConstant: 6).isActive = true
            let l = UILabel(); l.text = m["l"] as? String; l.font = .systemFont(ofSize: 10.5, weight: .medium); l.textColor = .secondaryLabel
            let lr = UIStackView(arrangedSubviews: [dot, l]); lr.spacing = 4; lr.alignment = .center
            let lrWrap = UIStackView(arrangedSubviews: [lr]); lrWrap.alignment = .center; lrWrap.axis = .vertical
            let cell = UIStackView(arrangedSubviews: [v, lrWrap]); cell.axis = .vertical; cell.spacing = 2
            cell.layoutMargins = UIEdgeInsets(top: 10, left: 0, bottom: 10, right: 0); cell.isLayoutMarginsRelativeArrangement = true
            cols.addArrangedSubview(cell)
        }
        let all = UIStackView(arrangedSubviews: [top, line, cols]); all.axis = .vertical
        all.translatesAutoresizingMaskIntoConstraints = false
        c.addSubview(all)
        NSLayoutConstraint.activate([all.leadingAnchor.constraint(equalTo: c.leadingAnchor), all.trailingAnchor.constraint(equalTo: c.trailingAnchor), all.topAnchor.constraint(equalTo: c.topAnchor), all.bottomAnchor.constraint(equalTo: c.bottomAnchor)])
        return c
    }

    private static func color(_ k: String?) -> UIColor {
        switch k {
        case "protein": return UIColor(red: 0.53, green: 0.31, blue: 0.95, alpha: 1)
        case "carbs": return UIColor(red: 0.91, green: 0.47, blue: 0.23, alpha: 1)
        case "fat": return UIColor(red: 0.76, green: 0.25, blue: 0.37, alpha: 1)
        default: return UIColor(red: 0.2, green: 0.8, blue: 0.62, alpha: 1)
        }
    }

    private func caption(_ text: String, size: CGFloat = 11, color: UIColor = .secondaryLabel, upper: Bool = true) -> UILabel {
        let l = UILabel(); l.text = text; l.numberOfLines = 0
        l.font = .systemFont(ofSize: size, weight: upper ? .semibold : .regular); l.textColor = color
        if upper { l.attributedText = NSAttributedString(string: text, attributes: [.kern: 0.8, .font: l.font as Any, .foregroundColor: color]) }
        return l
    }

    private func section(_ title: String, _ content: UIView, trailing: String = "") -> UIView {
        let head = UIStackView(arrangedSubviews: [caption(title)]); head.axis = .horizontal
        if !trailing.isEmpty { let t = caption(trailing, size: 11, upper: false); t.textAlignment = .right; head.addArrangedSubview(t) }
        let s = UIStackView(arrangedSubviews: [head, content]); s.axis = .vertical; s.spacing = 9
        return s
    }

    private func chips(_ items: [(String, String)], active: String, type: String) -> UIView {
        let flow = FlowView()
        for (key, label) in items {
            let on = key == active
            let b = chipButton(label, on: on)
            b.addAction(UIAction { [weak self] _ in self?.tap(); self?.onEvent?(["type": type, "key": key]) }, for: .touchUpInside)
            flow.addSubview(b)
        }
        return flow
    }

    private func chipButton(_ label: String, on: Bool) -> UIButton {
        let b = UIButton(type: .custom)
        var cfg = UIButton.Configuration.plain()
        cfg.contentInsets = NSDirectionalEdgeInsets(top: 8, leading: 13, bottom: 8, trailing: 13)
        cfg.attributedTitle = AttributedString(label, attributes: AttributeContainer([.font: UIFont.systemFont(ofSize: 13, weight: on ? .semibold : .medium), .foregroundColor: on ? onInk : UIColor.label.withAlphaComponent(0.85)]))
        b.configuration = cfg
        b.backgroundColor = on ? ink : UIColor.label.withAlphaComponent(0.07)
        b.layer.cornerRadius = 17; b.layer.cornerCurve = .continuous
        b.layer.borderWidth = on ? 0 : 0.5; b.layer.borderColor = UIColor.label.withAlphaComponent(0.14).cgColor
        return b
    }

    private func segmented(_ items: [(String, String)], active: String, type: String, small: Bool = false) -> UIView {
        let wrap = UIView(); wrap.backgroundColor = UIColor.label.withAlphaComponent(0.06)
        wrap.layer.cornerRadius = 18; wrap.layer.cornerCurve = .continuous
        let row = UIStackView(); row.distribution = .fillEqually; row.spacing = 2
        row.translatesAutoresizingMaskIntoConstraints = false
        wrap.addSubview(row)
        NSLayoutConstraint.activate([row.leadingAnchor.constraint(equalTo: wrap.leadingAnchor, constant: 4), row.trailingAnchor.constraint(equalTo: wrap.trailingAnchor, constant: -4), row.topAnchor.constraint(equalTo: wrap.topAnchor, constant: 4), row.bottomAnchor.constraint(equalTo: wrap.bottomAnchor, constant: -4)])
        for (key, label) in items {
            let on = key == active
            let b = UIButton(type: .custom)
            var cfg = UIButton.Configuration.plain()
            cfg.contentInsets = NSDirectionalEdgeInsets(top: 9, leading: 2, bottom: 9, trailing: 2)
            cfg.attributedTitle = AttributedString(label, attributes: AttributeContainer([.font: UIFont.systemFont(ofSize: small ? 11.5 : 12.5, weight: on ? .semibold : .medium), .foregroundColor: on ? onInk : UIColor.secondaryLabel]))
            cfg.titleLineBreakMode = .byClipping
            b.configuration = cfg
            b.backgroundColor = on ? ink : .clear
            b.layer.cornerRadius = 14; b.layer.cornerCurve = .continuous
            b.addAction(UIAction { [weak self] _ in self?.tap(); self?.onEvent?(["type": type, "key": key]) }, for: .touchUpInside)
            row.addArrangedSubview(b)
        }
        return wrap
    }

    private func roundButton(_ symbol: String, _ action: @escaping () -> Void) -> UIButton {
        let b = UIButton(type: .system)
        b.setImage(UIImage(systemName: symbol, withConfiguration: UIImage.SymbolConfiguration(pointSize: 14, weight: .bold)), for: .normal)
        b.tintColor = .label; b.backgroundColor = UIColor.label.withAlphaComponent(0.09); b.layer.cornerRadius = 19
        b.widthAnchor.constraint(equalToConstant: 38).isActive = true; b.heightAnchor.constraint(equalToConstant: 38).isActive = true
        b.addAction(UIAction { _ in action() }, for: .touchUpInside)
        return b
    }

    private func quantityRow() -> UIView {
        let c = card()
        let label = UILabel(); label.text = str("qtyTitle").isEmpty ? "Quantity" : str("qtyTitle"); label.font = .systemFont(ofSize: 14, weight: .medium)
        let minus = roundButton("minus") { [weak self] in self?.tap(); self?.onEvent?(["type": "step", "dir": -1]) }
        let plus = roundButton("plus") { [weak self] in self?.tap(); self?.onEvent?(["type": "step", "dir": 1]) }
        let value = UIButton(type: .system)
        value.setTitle(str("qty") + (str("qtySuffix").isEmpty ? "×" : str("qtySuffix")), for: .normal)
        value.titleLabel?.font = .monospacedDigitSystemFont(ofSize: 16, weight: .semibold)
        value.setTitleColor(.label, for: .normal)
        value.widthAnchor.constraint(greaterThanOrEqualToConstant: 62).isActive = true
        value.addAction(UIAction { [weak self] _ in self?.askQuantity() }, for: .touchUpInside)
        let ctl = UIStackView(arrangedSubviews: [minus, value, plus]); ctl.spacing = 2; ctl.alignment = .center
        label.setContentHuggingPriority(.defaultLow, for: .horizontal); ctl.setContentHuggingPriority(.required, for: .horizontal)
        let row = UIStackView(arrangedSubviews: [label, UIView(), ctl]); row.alignment = .center
        row.layoutMargins = UIEdgeInsets(top: 8, left: 16, bottom: 8, right: 8); row.isLayoutMarginsRelativeArrangement = true
        row.translatesAutoresizingMaskIntoConstraints = false
        c.addSubview(row)
        NSLayoutConstraint.activate([row.leadingAnchor.constraint(equalTo: c.leadingAnchor), row.trailingAnchor.constraint(equalTo: c.trailingAnchor), row.topAnchor.constraint(equalTo: c.topAnchor), row.bottomAnchor.constraint(equalTo: c.bottomAnchor)])
        return c
    }

    /// One line of a drink: a spoon counter with a tsp / tbsp switch, or a set of chips (ml of milk, type of milk).
    private func mixRow(_ r: [String: Any]) -> UIView {
        let id = r["id"] as? String ?? "", title = r["title"] as? String ?? ""
        func pairs(_ k: String) -> [(String, String)] { ((r[k] as? [[String: Any]]) ?? []).map { ($0["key"] as? String ?? "", $0["label"] as? String ?? "") } }
        if r["type"] as? String == "chips" {
            let flow = FlowView()
            for (key, label) in pairs("options") {
                let b = chipButton(label, on: key == r["active"] as? String)
                b.addAction(UIAction { [weak self] _ in self?.tap(); self?.onEvent?(["type": "mix", "row": id, "key": key]) }, for: .touchUpInside)
                flow.addSubview(b)
            }
            return section(title.uppercased(), flow)
        }
        let c = card()
        let name = UILabel(); name.text = title; name.font = .systemFont(ofSize: 14, weight: .medium)
        let note = UILabel(); note.text = r["note"] as? String; note.font = .systemFont(ofSize: 11.5); note.textColor = .secondaryLabel
        let words = UIStackView(arrangedSubviews: [name, note]); words.axis = .vertical; words.spacing = 1
        words.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
        name.adjustsFontSizeToFitWidth = true; name.minimumScaleFactor = 0.8
        let spoon = UIStackView(); spoon.spacing = 2; spoon.alignment = .center
        for (key, label) in pairs("units") {
            let on = key == r["unit"] as? String
            let b = UIButton(type: .custom)
            var cfg = UIButton.Configuration.plain()
            cfg.contentInsets = NSDirectionalEdgeInsets(top: 8, leading: 7, bottom: 8, trailing: 7)
            cfg.attributedTitle = AttributedString(label, attributes: AttributeContainer([.font: UIFont.systemFont(ofSize: 12, weight: on ? .semibold : .medium), .foregroundColor: on ? onInk : UIColor.secondaryLabel]))
            b.configuration = cfg
            b.titleLabel?.numberOfLines = 1
            b.setContentCompressionResistancePriority(.required, for: .horizontal)
            b.setContentHuggingPriority(.required, for: .vertical)
            b.widthAnchor.constraint(greaterThanOrEqualToConstant: key == "tbsp" ? 46 : 38).isActive = true
            b.backgroundColor = on ? ink : .clear
            b.layer.cornerRadius = 15; b.layer.cornerCurve = .continuous
            b.addAction(UIAction { [weak self] _ in self?.tap(); self?.onEvent?(["type": "mix", "row": id, "key": key]) }, for: .touchUpInside)
            spoon.addArrangedSubview(b)
        }
        let minus = roundButton("minus") { [weak self] in self?.tap(); self?.onEvent?(["type": "mix", "row": id, "dir": -1]) }
        let plus = roundButton("plus") { [weak self] in self?.tap(); self?.onEvent?(["type": "mix", "row": id, "dir": 1]) }
        minus.accessibilityLabel = "Less \(title)"; plus.accessibilityLabel = "More \(title)"
        let value = UILabel(); value.text = r["value"] as? String; value.textAlignment = .center
        value.font = .monospacedDigitSystemFont(ofSize: 16, weight: .semibold)
        value.widthAnchor.constraint(greaterThanOrEqualToConstant: 30).isActive = true
        let ctl = UIStackView(arrangedSubviews: [spoon, minus, value, plus]); ctl.spacing = 4; ctl.alignment = .center
        ctl.setContentCompressionResistancePriority(.required, for: .horizontal)
        let row = UIStackView(arrangedSubviews: [words, UIView(), ctl]); row.alignment = .center
        row.layoutMargins = UIEdgeInsets(top: 8, left: 16, bottom: 8, right: 8); row.isLayoutMarginsRelativeArrangement = true
        row.translatesAutoresizingMaskIntoConstraints = false
        c.addSubview(row)
        NSLayoutConstraint.activate([row.leadingAnchor.constraint(equalTo: c.leadingAnchor), row.trailingAnchor.constraint(equalTo: c.trailingAnchor), row.topAnchor.constraint(equalTo: c.topAnchor), row.bottomAnchor.constraint(equalTo: c.bottomAnchor)])
        return c
    }

    private func askQuantity() {
        guard let vc = presenter?() else { return }
        let a = UIAlertController(title: str("qtyTitle").isEmpty ? "Quantity" : str("qtyTitle"), message: "Type how much you had", preferredStyle: .alert)
        a.addTextField { f in f.keyboardType = .decimalPad; f.text = self.str("qty"); f.selectAll(nil) }
        a.addAction(UIAlertAction(title: "Cancel", style: .cancel))
        a.addAction(UIAlertAction(title: "Set", style: .default) { [weak a, weak self] _ in
            let t = (a?.textFields?.first?.text ?? "").replacingOccurrences(of: ",", with: ".")
            if let v = Double(t), v > 0 { self?.onEvent?(["type": "qty", "value": v]) }
        })
        vc.present(a, animated: true)
    }

    private func logButton() -> UIView {
        let b = UIButton(type: .custom)
        var cfg = UIButton.Configuration.filled()
        cfg.baseBackgroundColor = UIColor(red: 0.07, green: 0.74, blue: 0.47, alpha: 1)
        cfg.baseForegroundColor = UIColor(white: 0.04, alpha: 1)
        cfg.cornerStyle = .large
        cfg.image = UIImage(systemName: "checkmark", withConfiguration: UIImage.SymbolConfiguration(pointSize: 15, weight: .bold))
        cfg.imagePadding = 8
        cfg.attributedTitle = AttributedString(str("logLabel"), attributes: AttributeContainer([.font: UIFont.systemFont(ofSize: 16, weight: .semibold)]))
        cfg.contentInsets = NSDirectionalEdgeInsets(top: 16, leading: 16, bottom: 16, trailing: 16)
        b.configuration = cfg
        b.isEnabled = !((vm["submitting"] as? Bool) ?? false)
        b.addAction(UIAction { [weak self] _ in UIImpactFeedbackGenerator(style: .medium).impactOccurred(); self?.onEvent?(["type": "log"]) }, for: .touchUpInside)
        return b
    }

    private func tap() { UIImpactFeedbackGenerator(style: .light).impactOccurred() }
}

final class PaddedLabel: UILabel {
    private let insets: UIEdgeInsets
    init(text: String, size: CGFloat, weight: UIFont.Weight, color: UIColor, hPad: CGFloat, vPad: CGFloat) {
        insets = UIEdgeInsets(top: vPad, left: hPad, bottom: vPad, right: hPad)
        super.init(frame: .zero)
        self.text = text; font = .systemFont(ofSize: size, weight: weight); textColor = color
    }
    required init?(coder: NSCoder) { fatalError() }
    override func drawText(in rect: CGRect) { super.drawText(in: rect.inset(by: insets)) }
    override var intrinsicContentSize: CGSize { let s = super.intrinsicContentSize; return CGSize(width: s.width + insets.left + insets.right, height: s.height + insets.top + insets.bottom) }
}

/// Lays its subviews out left to right and wraps to a new line when a row is full.
final class FlowView: UIView {
    private var heightC: NSLayoutConstraint?
    private let gap: CGFloat = 8
    override init(frame: CGRect) { super.init(frame: frame); translatesAutoresizingMaskIntoConstraints = false; heightC = heightAnchor.constraint(equalToConstant: 40); heightC?.isActive = true }
    required init?(coder: NSCoder) { fatalError() }
    override func layoutSubviews() {
        super.layoutSubviews()
        let width = bounds.width
        guard width > 0 else { return }
        var x: CGFloat = 0, y: CGFloat = 0, rowH: CGFloat = 0
        for v in subviews {
            let s = v.systemLayoutSizeFitting(UIView.layoutFittingCompressedSize)
            if x > 0 && x + s.width > width { x = 0; y += rowH + gap; rowH = 0 }
            v.frame = CGRect(x: x, y: y, width: min(s.width, width), height: s.height)
            x += s.width + gap; rowH = max(rowH, s.height)
        }
        let total = y + rowH
        if abs((heightC?.constant ?? 0) - total) > 0.5 { heightC?.constant = total; superview?.setNeedsLayout() }
    }
}
