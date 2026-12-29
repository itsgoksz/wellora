import UIKit

/// Full-screen screenshot cropper. One pan gesture decides what to do from where the finger lands:
/// near a handle it resizes, inside the box it moves the box. Hit areas are 44pt, so it is easy to grab.
final class NativeCropView: UIView {
    var onFinish: ((UIImage?, Bool) -> Void)?   // (cropped image or nil, cancelled)

    private let image: UIImage
    private let imageView = UIImageView()
    private let dim = CAShapeLayer()
    private let frameLayer = CAShapeLayer()
    private var handles: [UIView] = []
    private var rect = CGRect.zero          // crop box in this view's coordinates
    private var bounds0 = CGRect.zero       // where the image is drawn
    private enum Grab { case none, move, edge(left: Bool, right: Bool, top: Bool, bottom: Bool) }
    private var grab: Grab = .none
    private var start = CGRect.zero
    private let useButton = UIButton(type: .custom)
    private let minSide: CGFloat = 56

    init(image: UIImage) {
        self.image = image
        super.init(frame: .zero)
        backgroundColor = .black
        translatesAutoresizingMaskIntoConstraints = false
        imageView.image = image
        imageView.contentMode = .scaleAspectFit
        addSubview(imageView)
        dim.fillRule = .evenOdd
        dim.fillColor = UIColor.black.withAlphaComponent(0.62).cgColor
        layer.addSublayer(dim)
        frameLayer.fillColor = UIColor.clear.cgColor
        frameLayer.strokeColor = UIColor(red: 0.76, green: 0.70, blue: 1.0, alpha: 1).cgColor
        frameLayer.lineWidth = 2
        layer.addSublayer(frameLayer)
        for _ in 0..<8 {
            let h = UIView(frame: CGRect(x: 0, y: 0, width: 22, height: 22))
            h.backgroundColor = UIColor(red: 0.76, green: 0.70, blue: 1.0, alpha: 1)
            h.layer.cornerRadius = 11; h.layer.borderWidth = 3; h.layer.borderColor = UIColor(red: 0.1, green: 0.07, blue: 0.2, alpha: 1).cgColor
            h.isUserInteractionEnabled = false
            addSubview(h); handles.append(h)
        }
        addGestureRecognizer(UIPanGestureRecognizer(target: self, action: #selector(pan(_:))))

        let title = UILabel(); title.text = "Crop to your order"; title.font = .systemFont(ofSize: 24, weight: .bold); title.textColor = .white
        let sub = UILabel(); sub.text = "Drag the edges so only the order you ate is inside the box."; sub.font = .systemFont(ofSize: 14); sub.textColor = UIColor(white: 0.62, alpha: 1); sub.numberOfLines = 0
        let head = UIStackView(arrangedSubviews: [title, sub]); head.axis = .vertical; head.spacing = 4
        head.translatesAutoresizingMaskIntoConstraints = false
        addSubview(head)

        var cancel = UIButton.Configuration.filled()
        cancel.baseBackgroundColor = UIColor(white: 1, alpha: 0.12); cancel.baseForegroundColor = .white; cancel.cornerStyle = .capsule
        cancel.attributedTitle = AttributedString("Cancel", attributes: AttributeContainer([.font: UIFont.systemFont(ofSize: 16, weight: .semibold)]))
        cancel.contentInsets = NSDirectionalEdgeInsets(top: 16, leading: 24, bottom: 16, trailing: 24)
        let cancelB = UIButton(configuration: cancel)
        cancelB.addAction(UIAction { [weak self] _ in self?.onFinish?(nil, true) }, for: .touchUpInside)
        useButton.addAction(UIAction { [weak self] _ in self?.finish() }, for: .touchUpInside)
        let bar = UIStackView(arrangedSubviews: [cancelB, useButton]); bar.spacing = 12; bar.distribution = .fill
        bar.translatesAutoresizingMaskIntoConstraints = false
        addSubview(bar)
        useButton.setContentHuggingPriority(.defaultLow, for: .horizontal)
        cancelB.setContentHuggingPriority(.required, for: .horizontal)
        NSLayoutConstraint.activate([
            head.topAnchor.constraint(equalTo: safeAreaLayoutGuide.topAnchor, constant: 16),
            head.leadingAnchor.constraint(equalTo: leadingAnchor, constant: 20), head.trailingAnchor.constraint(equalTo: trailingAnchor, constant: -20),
            bar.leadingAnchor.constraint(equalTo: leadingAnchor, constant: 20), bar.trailingAnchor.constraint(equalTo: trailingAnchor, constant: -20),
            bar.bottomAnchor.constraint(equalTo: safeAreaLayoutGuide.bottomAnchor, constant: -14),
        ])
    }
    required init?(coder: NSCoder) { fatalError() }

    private var laidOut = false
    override func layoutSubviews() {
        super.layoutSubviews()
        let top = safeAreaInsets.top + 92, bottom = safeAreaInsets.bottom + 92
        let area = CGRect(x: 20, y: top, width: bounds.width - 40, height: max(100, bounds.height - top - bottom))
        imageView.frame = area
        // where the aspect-fit image actually lands inside that area
        let s = min(area.width / image.size.width, area.height / image.size.height)
        let w = image.size.width * s, h = image.size.height * s
        let newBounds = CGRect(x: area.midX - w / 2, y: area.midY - h / 2, width: w, height: h)
        if !laidOut { rect = newBounds; laidOut = true }
        else if bounds0.width > 0 {
            // keep the box on the same part of the picture when the view is resized
            let kx = newBounds.width / bounds0.width, ky = newBounds.height / bounds0.height
            rect = CGRect(x: newBounds.minX + (rect.minX - bounds0.minX) * kx, y: newBounds.minY + (rect.minY - bounds0.minY) * ky, width: rect.width * kx, height: rect.height * ky)
        }
        bounds0 = newBounds
        redraw()
    }

    private var isFull: Bool { rect.width >= bounds0.width - 1 && rect.height >= bounds0.height - 1 }

    private func redraw() {
        let all = UIBezierPath(rect: bounds); all.append(UIBezierPath(rect: rect))
        dim.path = all.cgPath
        frameLayer.path = UIBezierPath(rect: rect).cgPath
        let xs = [rect.minX, rect.midX, rect.maxX], ys = [rect.minY, rect.midY, rect.maxY]
        let pts = [(0,0),(1,0),(2,0),(2,1),(2,2),(1,2),(0,2),(0,1)]
        for (i, p) in pts.enumerated() { handles[i].center = CGPoint(x: xs[p.0], y: ys[p.1]) }
        var cfg = UIButton.Configuration.filled()
        cfg.baseBackgroundColor = UIColor(red: 0.36, green: 0.22, blue: 0.80, alpha: 1); cfg.baseForegroundColor = .white; cfg.cornerStyle = .capsule
        cfg.attributedTitle = AttributedString(isFull ? "Use whole screenshot" : "Use this crop", attributes: AttributeContainer([.font: UIFont.systemFont(ofSize: 16, weight: .bold)]))
        cfg.contentInsets = NSDirectionalEdgeInsets(top: 16, leading: 24, bottom: 16, trailing: 24)
        useButton.configuration = cfg
    }

    @objc private func pan(_ g: UIPanGestureRecognizer) {
        let p = g.location(in: self)
        switch g.state {
        case .began:
            let loc = g.location(in: self)
            let begin = CGPoint(x: loc.x - g.translation(in: self).x, y: loc.y - g.translation(in: self).y)
            start = rect
            grab = hit(begin)
        case .changed:
            let t = g.translation(in: self)
            switch grab {
            case .none: break
            case .move:
                var r = start; r.origin.x += t.x; r.origin.y += t.y
                r.origin.x = min(max(bounds0.minX, r.origin.x), bounds0.maxX - r.width)
                r.origin.y = min(max(bounds0.minY, r.origin.y), bounds0.maxY - r.height)
                rect = r
            case .edge(let l, let r, let tp, let b):
                var x1 = start.minX, x2 = start.maxX, y1 = start.minY, y2 = start.maxY
                if l { x1 = min(max(bounds0.minX, x1 + t.x), x2 - minSide) }
                if r { x2 = max(min(bounds0.maxX, x2 + t.x), x1 + minSide) }
                if tp { y1 = min(max(bounds0.minY, y1 + t.y), y2 - minSide) }
                if b { y2 = max(min(bounds0.maxY, y2 + t.y), y1 + minSide) }
                rect = CGRect(x: x1, y: y1, width: x2 - x1, height: y2 - y1)
            }
            redraw()
        default: grab = .none
        }
        _ = p
    }

    private func hit(_ p: CGPoint) -> Grab {
        let slop: CGFloat = 30
        let nearL = abs(p.x - rect.minX) < slop, nearR = abs(p.x - rect.maxX) < slop
        let nearT = abs(p.y - rect.minY) < slop, nearB = abs(p.y - rect.maxY) < slop
        let inX = p.x > rect.minX - slop && p.x < rect.maxX + slop, inY = p.y > rect.minY - slop && p.y < rect.maxY + slop
        // corners first, then edges, then the inside of the box
        if (nearL || nearR) && (nearT || nearB) { return .edge(left: nearL, right: nearR && !nearL, top: nearT, bottom: nearB && !nearT) }
        if nearL && inY { return .edge(left: true, right: false, top: false, bottom: false) }
        if nearR && inY { return .edge(left: false, right: true, top: false, bottom: false) }
        if nearT && inX { return .edge(left: false, right: false, top: true, bottom: false) }
        if nearB && inX { return .edge(left: false, right: false, top: false, bottom: true) }
        if rect.contains(p) { return .move }
        return .none
    }

    private func finish() {
        if isFull { onFinish?(image, false); return }
        let k = image.size.width / bounds0.width
        let r = CGRect(x: (rect.minX - bounds0.minX) * k, y: (rect.minY - bounds0.minY) * k, width: rect.width * k, height: rect.height * k)
        let px = CGRect(x: r.minX * image.scale, y: r.minY * image.scale, width: r.width * image.scale, height: r.height * image.scale).integral
        if let cg = image.cgImage?.cropping(to: px) { onFinish?(UIImage(cgImage: cg, scale: image.scale, orientation: .up), false) }
        else { onFinish?(image, false) }
    }
}
