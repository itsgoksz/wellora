import UIKit
import AVFoundation

public protocol BarcodeScannerDelegate: AnyObject {
    func didScanBarcode(code: String)
    func didCancelBarcodeScan()
}

public class BarcodeScannerViewController: UIViewController, AVCaptureMetadataOutputObjectsDelegate {
    public weak var delegate: BarcodeScannerDelegate?
    
    private var captureSession: AVCaptureSession?
    private var previewLayer: AVCaptureVideoPreviewLayer?
    private var hasScanned = false
    private var torchOn = false
    
    // UI Elements
    private let overlayView = UIView()
    private let reticleView = UIView()
    private let laserLine = UIView()
    private let instructionLabel = UILabel()
    private let titleLabel = UILabel()
    private let closeButton = UIButton(type: .system)
    private let torchButton = UIButton(type: .system)
    
    public override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black
        setupCamera()
        setupUI()
    }
    
    public override func viewWillAppear(_ animated: Bool) {
        super.viewWillAppear(animated)
        hasScanned = false
        if let session = captureSession, !session.isRunning {
            DispatchQueue.global(qos: .userInitiated).async {
                session.startRunning()
            }
        }
        startLaserAnimation()
    }
    
    public override func viewWillDisappear(_ animated: Bool) {
        super.viewWillDisappear(animated)
        if let session = captureSession, session.isRunning {
            session.stopRunning()
        }
        setTorch(false)
    }
    
    public override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        previewLayer?.frame = view.layer.bounds
        layoutReticle()
    }
    
    private func setupCamera() {
        let session = AVCaptureSession()
        session.sessionPreset = .high
        
        guard let device = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .back),
              let input = try? AVCaptureDeviceInput(device: device) else {
            // No camera (simulator) or access denied: close instead of leaving a black screen and a pending promise
            DispatchQueue.main.async { [weak self] in
                self?.dismiss(animated: true) { self?.delegate?.didCancelBarcodeScan() }
            }
            return
        }
        
        if session.canAddInput(input) {
            session.addInput(input)
        }

        // Sharp small barcodes: continuous autofocus biased to close range, continuous exposure
        if (try? device.lockForConfiguration()) != nil {
            if device.isFocusModeSupported(.continuousAutoFocus) { device.focusMode = .continuousAutoFocus }
            if device.isAutoFocusRangeRestrictionSupported { device.autoFocusRangeRestriction = .near }
            if device.isExposureModeSupported(.continuousAutoExposure) { device.exposureMode = .continuousAutoExposure }
            // The lens cannot focus right up close, so zoom in: the barcode fills the frame from a distance where focus is sharp
            let zoom = min(2.0, device.activeFormat.videoMaxZoomFactor)
            if zoom > 1 { device.videoZoomFactor = max(zoom, device.minAvailableVideoZoomFactor) }
            device.unlockForConfiguration()
        }
        
        let metadataOutput = AVCaptureMetadataOutput()
        if session.canAddOutput(metadataOutput) {
            session.addOutput(metadataOutput)
            metadataOutput.setMetadataObjectsDelegate(self, queue: DispatchQueue.main)
            // Support all Indian and international consumer packaging barcode formats
            metadataOutput.metadataObjectTypes = [
                .ean13,
                .ean8,
                .upce,
                .code128,
                .code39,
                .qr
            ]
        }
        
        let preview = AVCaptureVideoPreviewLayer(session: session)
        preview.videoGravity = .resizeAspectFill
        view.layer.addSublayer(preview)
        
        self.captureSession = session
        self.previewLayer = preview
    }
    
    private func setupUI() {
        // Reticle bounding box with cyan glow
        reticleView.layer.borderColor = UIColor(red: 6/255, green: 182/255, blue: 212/255, alpha: 0.9).cgColor
        reticleView.layer.borderWidth = 2.5
        reticleView.layer.cornerRadius = 16
        reticleView.clipsToBounds = true
        view.addSubview(reticleView)
        
        // Animated scanning laser line
        laserLine.backgroundColor = UIColor(red: 34/255, green: 211/255, blue: 238/255, alpha: 0.9)
        laserLine.layer.shadowColor = UIColor.cyan.cgColor
        laserLine.layer.shadowRadius = 8
        laserLine.layer.shadowOpacity = 0.9
        laserLine.layer.shadowOffset = .zero
        reticleView.addSubview(laserLine)
        
        // Header title
        titleLabel.text = "Scan Food Barcode"
        titleLabel.textColor = .white
        titleLabel.font = UIFont.systemFont(ofSize: 17, weight: .bold)
        titleLabel.textAlignment = .center
        view.addSubview(titleLabel)
        
        // Instruction text
        instructionLabel.text = "Align barcode inside frame"
        instructionLabel.textColor = UIColor(white: 0.9, alpha: 1.0)
        instructionLabel.font = UIFont.systemFont(ofSize: 13, weight: .medium)
        instructionLabel.textAlignment = .center
        instructionLabel.backgroundColor = UIColor(white: 0.1, alpha: 0.75)
        instructionLabel.layer.cornerRadius = 14
        instructionLabel.clipsToBounds = true
        view.addSubview(instructionLabel)
        
        // Close Button
        let closeConfig = UIImage.SymbolConfiguration(pointSize: 16, weight: .bold)
        let closeImage = UIImage(systemName: "xmark", withConfiguration: closeConfig)
        closeButton.setImage(closeImage, for: .normal)
        closeButton.tintColor = .white
        closeButton.backgroundColor = UIColor(white: 0.18, alpha: 0.85)
        closeButton.layer.cornerRadius = 18
        closeButton.addTarget(self, action: #selector(closeTapped), for: .touchUpInside)
        view.addSubview(closeButton)
        
        // Torch Button
        let torchConfig = UIImage.SymbolConfiguration(pointSize: 18, weight: .semibold)
        let torchImage = UIImage(systemName: "flashlight.off.fill", withConfiguration: torchConfig)
        torchButton.setImage(torchImage, for: .normal)
        torchButton.tintColor = .white
        torchButton.backgroundColor = UIColor(white: 0.18, alpha: 0.85)
        torchButton.layer.cornerRadius = 22
        torchButton.addTarget(self, action: #selector(torchTapped), for: .touchUpInside)
        view.addSubview(torchButton)
    }
    
    private func layoutReticle() {
        let bounds = view.bounds
        let topSafeArea = view.safeAreaInsets.top > 0 ? view.safeAreaInsets.top : 28
        let bottomSafeArea = view.safeAreaInsets.bottom > 0 ? view.safeAreaInsets.bottom : 20
        
        titleLabel.frame = CGRect(x: 60, y: topSafeArea + 8, width: bounds.width - 120, height: 36)
        closeButton.frame = CGRect(x: bounds.width - 52, y: topSafeArea + 8, width: 36, height: 36)
        
        let reticleWidth = min(bounds.width * 0.88, 320.0)
        let reticleHeight = 170.0
        let reticleX = (bounds.width - reticleWidth) / 2.0
        let reticleY = (bounds.height - reticleHeight) / 2.0 - 30.0
        
        reticleView.frame = CGRect(x: reticleX, y: reticleY, width: reticleWidth, height: reticleHeight)
        laserLine.frame = CGRect(x: 0, y: 0, width: reticleWidth, height: 2.0)
        
        instructionLabel.frame = CGRect(x: (bounds.width - 220) / 2.0, y: reticleY + reticleHeight + 20, width: 220, height: 28)
        torchButton.frame = CGRect(x: (bounds.width - 44) / 2.0, y: bounds.height - bottomSafeArea - 60, width: 44, height: 44)
    }
    
    private func startLaserAnimation() {
        laserLine.layer.removeAllAnimations()
        UIView.animate(withDuration: 1.8, delay: 0, options: [.repeat, .autoreverse, .curveEaseInOut], animations: {
            self.laserLine.transform = CGAffineTransform(translationX: 0, y: self.reticleView.bounds.height - 2)
        })
    }
    
    @objc private func closeTapped() {
        dismiss(animated: true) { [weak self] in
            self?.delegate?.didCancelBarcodeScan()
        }
    }
    
    @objc private func torchTapped() {
        setTorch(!torchOn)
    }
    
    private func setTorch(_ on: Bool) {
        guard let device = AVCaptureDevice.default(for: .video), device.hasTorch else { return }
        try? device.lockForConfiguration()
        device.torchMode = on ? .on : .off
        device.unlockForConfiguration()
        torchOn = on
        
        let name = on ? "flashlight.on.fill" : "flashlight.off.fill"
        let img = UIImage(systemName: name, withConfiguration: UIImage.SymbolConfiguration(pointSize: 18, weight: .semibold))
        torchButton.setImage(img, for: .normal)
        torchButton.tintColor = on ? UIColor(red: 251/255, green: 191/255, blue: 36/255, alpha: 1.0) : .white
    }
    
    // AVCaptureMetadataOutputObjectsDelegate
    public func metadataOutput(_ output: AVCaptureMetadataOutput, didOutput metadataObjects: [AVMetadataObject], from connection: AVCaptureConnection) {
        // Prefer product barcodes over QR codes when both are in view
        let readable = metadataObjects.compactMap { $0 as? AVMetadataMachineReadableCodeObject }
        let best = readable.first(where: { $0.type != .qr && $0.stringValue != nil }) ?? readable.first
        guard !hasScanned, let first = best, let code = first.stringValue else {
            return
        }
        
        hasScanned = true
        let generator = UIImpactFeedbackGenerator(style: .heavy)
        generator.impactOccurred()
        
        dismiss(animated: true) { [weak self] in
            self?.delegate?.didScanBarcode(code: code)
        }
    }
}

