import MealSlotPicker from './MealSlotPicker';
import { defaultSlotForNow } from '../utils/mealSlots';
import React, { useState, useEffect, useRef } from 'react';
import FoodCorrectionSheet from './FoodCorrectionSheet';
import { isProductBarcode, brandHintForBarcode } from '../utils/barcodeCodes';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  X, Camera, Flashlight, RefreshCw, Barcode, Check, Plus, Minus, 
  AlertCircle, ArrowRight, ShieldCheck, Sparkles, Search, ChevronDown, ChevronUp, Calculator
} from 'lucide-react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { 
  lookupBarcode, 
  getSampleBarcodes, 
  saveCustomBarcode, 
  findFuzzyBarcodeMatch, 
  BUILTIN_BARCODES,
  normalizeProductNutrition,
  applyPackWeight,
  setPackDetails,
  per100Of,
  lastLookupWasOffline,
  lastKnownProduct
} from '../utils/barcodeService';
import LabelForm from './LabelForm';
import { confirmLabel, hasCheckedLabel } from '../utils/labelShare';
import { applyMix, changeMix, mixRows, mixText, powderSpec } from '../utils/drinks';
import { scale100 } from '../utils/packMath';
import PortionPicker, { LabelFacts } from './PortionPicker';
import { logMealOffline } from '../utils/offlineStore';
import { triggerHaptic } from '../utils/haptics';
import { playClickSound, playCelebrationChime } from '../utils/audio';
import { useBackClose } from '../utils/backStack';
const confetti = () => {}; // celebration confetti disabled
import { Capacitor } from '@capacitor/core';
import { nativeWellora } from '../utils/api';

/**
 * High-accuracy multi-orientation image decoder with downscaling & Apple Vision acceleration
 */
async function decodeBarcodeFromImageFile(file) {
  if (!file) return null;

  // 1. Load image into HTMLImageElement
  const img = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('Failed to load image'));
      i.src = e.target.result;
    };
    reader.onerror = () => reject(new Error('FileReader failed'));
    reader.readAsDataURL(file);
  });

  // 2. Downscale to max 1280px dimension to prevent memory crashes on 12MP/48MP phone cameras
  const maxDim = 1280;
  let w = img.naturalWidth || img.width;
  let h = img.naturalHeight || img.height;
  if (w > maxDim || h > maxDim) {
    if (w > h) {
      h = Math.round((h * maxDim) / w);
      w = maxDim;
    } else {
      w = Math.round((w * maxDim) / h);
      h = maxDim;
    }
  }

  // Helper: Try native Apple Vision BarcodeDetector if supported in iOS WebKit
  const tryNativeDetector = async (targetCanvas) => {
    if (typeof window !== 'undefined' && 'BarcodeDetector' in window) {
      try {
        const detector = new window.BarcodeDetector({
          formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'qr_code']
        });
        const barcodes = await detector.detect(targetCanvas);
        if (barcodes && barcodes.length > 0) {
          return barcodes[0].rawValue;
        }
      } catch {
        // Fallback to ZXing
      }
    }
    return null;
  };

  // 3. Multi-orientation scan (0 deg, 90 deg for portrait photos, 270 deg)
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const angles = [0, 90, 270];

  for (const angle of angles) {
    if (angle === 0) {
      canvas.width = w;
      canvas.height = h;
      ctx.drawImage(img, 0, 0, w, h);
    } else {
      canvas.width = h;
      canvas.height = w;
      ctx.save();
      ctx.translate(h / 2, w / 2);
      ctx.rotate((angle * Math.PI) / 180);
      ctx.drawImage(img, -w / 2, -h / 2, w, h);
      ctx.restore();
    }

    // Try Apple Vision detector first (fastest and handles curved/rotated barcodes)
    const nativeCode = await tryNativeDetector(canvas);
    if (nativeCode) return nativeCode;

    // Fallback: Html5Qrcode on downscaled canvas blob
    try {
      const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.90));
      if (blob) {
        const fileFromBlob = new File([blob], 'downscaled.jpg', { type: 'image/jpeg' });
        const tempScanner = new Html5Qrcode('temp-barcode-file-scan', { verbose: false });
        const text = await tempScanner.scanFile(fileFromBlob, false);
        tempScanner.clear();
        if (text) return text;
      }
    } catch {
      // Continue to next orientation
    }
  }

  return null;
}

/** Says honestly where the numbers came from. */
const sourceText = (p) => {
  if (p.est) return 'Estimated';
  if (p.label_confirmed || p.weight_source === 'user') return 'You entered this from the pack';
  if (p.source === 'supabase_community') return p.added_by_me ? 'You added this from the pack' : p.confirmations > 1 ? `Added by a user, matched by ${p.confirmations - 1} more` : 'Added by another user';
  if (/open_food_facts/.test(p.source || '')) return 'From Open Food Facts';
  return 'From the product label';
};

/** A known product whose code was misread (glare, blur). A code that merely ends in the same digits does not count. */
const repairedMatch = (code) => { const f = findFuzzyBarcodeMatch(code); return f && f.matchType !== 'possible' ? f : null; };

/** Resolves once the page is being drawn again after a native screen (with a time limit, in case it never says so). */
const pageIsDrawing = () => new Promise((resolve) => {
  requestAnimationFrame(() => requestAnimationFrame(resolve));
  setTimeout(resolve, 500);
});

export default function BarcodeScannerModal({ isOpen, onClose, onMealLogged }) {
  useBackClose(isOpen, onClose);
  // While the full-screen native camera is up, iOS stops drawing the page, and whatever was fading or sliding can stay stuck
  // that way (a dark, empty sheet = a frozen app). So the sheet is removed during the camera, and on phones it never animates in.
  const [nativeCam, setNativeCam] = useState(false);
  const [scannerState, setScannerState] = useState('scanning'); // 'scanning' | 'loading' | 'found' | 'not_found'
  const [scannedCode, setScannedCode] = useState('');
  const [product, setProduct] = useState(null);

  // Portion editing states (no raw macro editing, only portion quantity)
  const [portionMode, setPortionMode] = useState('pack'); // 'pack' | 'pieces'
  const [packFraction, setPackFraction] = useState(1.0); // 0.25, 0.5, 0.75, 1.0, 2.0
  const [pieceCount, setPieceCount] = useState(10);
  const [gramsEaten, setGramsEaten] = useState(100);
  const [cups, setCups] = useState(1);
  const [mix, setMix] = useState(null); // powder, milk and sugar when the product is a drink powder
  const spec = product ? powderSpec(product.food_name, per100Of(product), product.serving_g) : null;

  /** Opens a product on the portion people actually have: a mug for a drink powder, a spoon of a spread, a helping of a big bag. */
  const openProduct = (p) => {
    const drink = powderSpec(p.food_name, per100Of(p), p.serving_g);
    setProduct(p);
    setMix(drink ? drink.start : null);
    setCups(1);
    setPortionMode(drink ? 'drink' : p.default_mode || 'pack');
    setPackFraction(p.default_pack_fraction || 1.0);
    setPieceCount(p.default_pieces || 1);
    setGramsEaten(p.default_grams || 100);
  };
  const [mealType, setMealType] = useState('snack');
  const [showMathDetails, setShowMathDetails] = useState(false);

  // Camera and controls
  const [torchOn, setTorchOn] = useState(false);
  const [cameraFacing, setCameraFacing] = useState('environment'); // 'environment' | 'user'
  const [manualCode, setManualCode] = useState('');
  const [showManualInput, setShowManualInput] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Unlisted product custom save state
  const [weightInput, setWeightInput] = useState('');
  const [showFix, setShowFix] = useState(false);
  const [notFoundOffline, setNotFoundOffline] = useState(false);
  const [knownProduct, setKnownProduct] = useState(null); // listed online, but without nutrition values
  const [checked, setChecked] = useState(false); // tapped "Matches my pack"

  const html5QrCodeRef = useRef(null);
  const isStartingRef = useRef(false);
  const isStoppingRef = useRef(false);
  const fileInputRef = useRef(null);
  const scannerContainerId = 'wellora-barcode-reader';
  const isNative = typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform && Capacitor.isNativePlatform();

  // Multi-frame consensus ref
  const scanHistoryRef = useRef({
    lastCode: '',
    matchCount: 0,
    lastTimestamp: 0
  });

  // Auto-detect meal type based on current time
  useEffect(() => {
    setMealType(defaultSlotForNow());
  }, [isOpen]);

  // Clean stale 0-calorie cached items
  useEffect(() => {
    if (isOpen) {
      try {
        const raw = localStorage.getItem('wellora_barcode_db');
        if (raw) {
          const parsed = JSON.parse(raw);
          let modified = false;
          for (const key of Object.keys(parsed)) {
            if (!parsed[key] || !parsed[key].calories || parsed[key].calories <= 0) {
              delete parsed[key];
              modified = true;
            }
          }
          if (modified) {
            localStorage.setItem('wellora_barcode_db', JSON.stringify(parsed));
          }
        }
      } catch {
        // Ignored
      }
    }
  }, [isOpen]);

  // Start / stop camera scanner
  useEffect(() => {
    if (!isOpen) {
      stopScanner();
      return;
    }

    setScannerState('scanning');
    setScannedCode('');
    setProduct(null);
    setPortionMode('pack');
    setPackFraction(1.0);
    setPieceCount(10);
    setErrorMessage('');
    setShowMathDetails(false);
    scanHistoryRef.current = { lastCode: '', matchCount: 0, lastTimestamp: 0 };

    // Browsers (Safari especially) pause page animations while the camera-permission prompt is up. Start the camera only
    // after the sheet's entrance has finished, otherwise the sheet can stay stuck invisible under the dark overlay.
    const timer = setTimeout(() => {
      startScanner();
    }, isNative ? 200 : 750);

    return () => {
      clearTimeout(timer);
      stopScanner();
    };
  }, [isOpen, cameraFacing]);

  const startScanner = async () => {
    if (isStartingRef.current || isStoppingRef.current) return;
    isStartingRef.current = true;

    try {
      if (isNative && Capacitor.getPlatform() === 'android') {
        // Google ML Kit scanner (system camera UI): far more reliable on Android than decoding frames in the WebView
        try {
          const { BarcodeScanner, BarcodeFormat } = await import('@capacitor-mlkit/barcode-scanning');
          const mod = await BarcodeScanner.isGoogleBarcodeScannerModuleAvailable();
          if (!mod.available) await BarcodeScanner.installGoogleBarcodeScannerModule();
          const { barcodes } = await BarcodeScanner.scan({
            formats: [BarcodeFormat.Ean13, BarcodeFormat.Ean8, BarcodeFormat.UpcA, BarcodeFormat.UpcE, BarcodeFormat.Code128, BarcodeFormat.Code39],
          });
          const code = String(barcodes?.[0]?.rawValue || '').trim();
          if (code) {
            triggerHaptic('success');
            playClickSound();
            const fuzzy = repairedMatch(code);
            if (!fuzzy && !isProductBarcode(code)) {
              setErrorMessage('That code did not read cleanly. Hold the barcode steady and try again.');
              setScannerState('scanning');
              return;
            }
            handleLookupCode((fuzzy && fuzzy.originalBarcode) ? fuzzy.originalBarcode : code);
            return;
          }
          setScannerState('scanning');
          return;
        } catch (mlErr) {
          const msg = String(mlErr?.message || mlErr || '');
          if (/cancel/i.test(msg)) { setScannerState('scanning'); return; }
          console.warn('[BarcodeScanner] ML Kit scan unavailable, using web scanner:', mlErr);
          // fall through to the web scanner below
        }
      }

      if (isNative && Capacitor.getPlatform() !== 'android' && nativeWellora?.scanBarcodeLive) {
        // Native AVFoundation Camera View Controller on iOS
        try {
          setNativeCam(true);
          let res;
          try {
            res = await nativeWellora.scanBarcodeLive();
          } finally {
            await pageIsDrawing();
            setNativeCam(false);
          }
          if (res && res.barcode && !res.cancelled) {
            triggerHaptic('success');
            playClickSound();
            const fuzzy = repairedMatch(res.barcode);
            if (!fuzzy && !isProductBarcode(String(res.barcode).trim())) {
              // Not a valid product barcode (misread or a QR code): tell the user and open the scanner again
              setErrorMessage('That code did not read cleanly. Hold the barcode steady and try again.');
              setScannerState('scanning');
              isStartingRef.current = false;
              setTimeout(() => startScanner(), 300);
              return;
            }
            const targetCode = (fuzzy && fuzzy.originalBarcode) ? fuzzy.originalBarcode : String(res.barcode).trim();
            handleLookupCode(targetCode);
            return;
          }
        } catch (nativeErr) {
          console.warn('[BarcodeScanner] Native live camera error or dismissed:', nativeErr);
        }
        // The native camera was closed without a code: close this sheet too, otherwise it sits there empty and frozen
        isStartingRef.current = false;
        setScannerState('scanning');
        onClose?.();
        return;
      }

      const container = document.getElementById(scannerContainerId);
      if (!container) {
        isStartingRef.current = false;
        return;
      }

      if (html5QrCodeRef.current) {
        await stopScanner();
      }

      // Reset DOM inside container
      container.innerHTML = '';

      const html5QrCode = new Html5Qrcode(scannerContainerId, {
        experimentalFeatures: {
          useBarCodeDetectorIfSupported: true
        },
        verbose: false
      });
      html5QrCodeRef.current = html5QrCode;

      const formatsToSupport = [
        Html5QrcodeSupportedFormats.EAN_13,
        Html5QrcodeSupportedFormats.EAN_8,
        Html5QrcodeSupportedFormats.UPC_A,
        Html5QrcodeSupportedFormats.UPC_E,
        Html5QrcodeSupportedFormats.CODE_128,
        Html5QrcodeSupportedFormats.CODE_39,
        Html5QrcodeSupportedFormats.QR_CODE
      ];

      const config = {
        fps: 20,
        qrbox: (viewfinderWidth, viewfinderHeight) => {
          const w = Math.min(viewfinderWidth, Math.floor(viewfinderWidth * 0.95));
          const h = Math.min(viewfinderHeight, Math.floor(viewfinderHeight * 0.70));
          return { width: Math.max(w, 250), height: Math.max(h, 160) };
        },
        formatsToSupport,
        // Sharper frames and continuous autofocus: small barcodes on Android WebView are unreadable at the default 640x480
        videoConstraints: {
          facingMode: cameraFacing,
          width: { ideal: 1920 },
          height: { ideal: 1080 },
          advanced: [{ focusMode: 'continuous' }]
        }
      };

      // In iOS WKWebView, use direct facingMode constraint
      await html5QrCode.start(
        { facingMode: cameraFacing },
        config,
        onBarcodeDetected,
        () => {}
      );

      // Force video element inline playback attributes in WKWebView
      const videoEl = container.querySelector('video');
      if (videoEl) {
        videoEl.setAttribute('playsinline', 'true');
        videoEl.setAttribute('webkit-playsinline', 'true');
        videoEl.muted = true;
        videoEl.play().catch(() => {});
      }
    } catch (err) {
      console.warn('Live camera stream start error:', err);
      setErrorMessage(
        err?.message?.includes('Permission')
          ? 'Camera permission denied. Please allow camera access in Settings > Wellora.'
          : 'The camera is not available. Tap "Upload photo" or "Type number" below.'
      );
    } finally {
      isStartingRef.current = false;
    }
  };

  const stopScanner = async () => {
    if (isStoppingRef.current) return;
    isStoppingRef.current = true;

    try {
      if (html5QrCodeRef.current && html5QrCodeRef.current.isScanning) {
        await html5QrCodeRef.current.stop();
        html5QrCodeRef.current.clear();
      }
    } catch {
      // Ignored
    } finally {
      isStoppingRef.current = false;
    }
  };

  const onBarcodeDetected = async (decodedText) => {
    if (!decodedText || scannerState === 'loading' || scannerState === 'found') return;
    
    const clean = String(decodedText).trim();
    const now = Date.now();
    const history = scanHistoryRef.current;

    // Suffix match check
    const fuzzy = repairedMatch(clean);
    const isVerifiedOrRepaired = Boolean(BUILTIN_BARCODES[clean] || (fuzzy && fuzzy.matchedSuffix?.length >= 6));

    if (history.lastCode === clean && (now - history.lastTimestamp) < 700) {
      history.matchCount += 1;
    } else {
      history.lastCode = clean;
      history.matchCount = 1;
    }
    history.lastTimestamp = now;

    // A misread (glare, blur, a partial code) almost always fails the check digit: keep scanning instead of looking it up
    if (!isVerifiedOrRepaired && !isProductBarcode(clean)) {
      return;
    }

    if (!isVerifiedOrRepaired && history.matchCount < 2) {
      return;
    }

    history.lastCode = '';
    history.matchCount = 0;

    triggerHaptic('success');
    playClickSound();
    await stopScanner();

    const targetCode = (fuzzy && fuzzy.originalBarcode) ? fuzzy.originalBarcode : clean;
    handleLookupCode(targetCode);
  };

  const handleLookupCode = async (code) => {
    const clean = String(code).trim();
    if (!clean) return;

    setScannedCode(clean);
    setScannerState('loading');
    setErrorMessage('');
    setKnownProduct(null);
    setChecked(hasCheckedLabel(clean));

    try {
      const result = await lookupBarcode(clean);
      if (result) {
        openProduct(result);
        setScannerState('found');
        triggerHaptic('medium');
      } else {
        setKnownProduct(lastKnownProduct());
        setNotFoundOffline(lastLookupWasOffline());
        setScannerState('not_found');
        triggerHaptic('warning');
      }
    } catch {
      setNotFoundOffline(true);
      setScannerState('not_found');
    }
  };

  // High-Resolution Snapshot Scan with auto-rotation, downscaling & native Vision
  const handlePhotoCapture = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setScannerState('loading');
      setErrorMessage('');
      await stopScanner();

      let decodedText = null;

      // 1. Native iOS Apple Vision (VNDetectBarcodesRequest) via Swift
      if (isNative && nativeWellora?.scanBarcodeFromImage) {
        try {
          const base64 = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(file);
          });
          const visionRes = await nativeWellora.scanBarcodeFromImage({ base64 });
          if (visionRes && visionRes.found && visionRes.barcode) {
            decodedText = visionRes.barcode;
          }
        } catch (vErr) {
          console.warn('[BarcodeScanner] Native Vision photo scan error:', vErr);
        }
      }

      // 2. Web fallback (downscaled canvas + multi-orientation + BarcodeDetector / ZXing)
      if (!decodedText) {
        decodedText = await decodeBarcodeFromImageFile(file);
      }

      if (decodedText && !repairedMatch(decodedText) && !isProductBarcode(String(decodedText).trim())) {
        throw new Error('Barcode in photo did not read cleanly');
      }

      if (decodedText) {
        triggerHaptic('success');
        playClickSound();
        const fuzzy = repairedMatch(decodedText);
        const targetCode = (fuzzy && fuzzy.originalBarcode) ? fuzzy.originalBarcode : decodedText;
        handleLookupCode(targetCode);
      } else {
        throw new Error('No barcode detected in image');
      }
    } catch (err) {
      console.warn('File barcode scan error:', err);
      setErrorMessage('Could not decode barcode from photo. Please align clearly or enter the barcode numbers.');
      setScannerState('scanning');
      if (!isNative) {
        startScanner();
      }
    } finally {
      // Reset input value so same photo can be re-selected if desired
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleToggleTorch = async () => {
    try {
      if (html5QrCodeRef.current && html5QrCodeRef.current.isScanning) {
        const next = !torchOn;
        await html5QrCodeRef.current.applyVideoConstraints({
          advanced: [{ torch: next }]
        });
        setTorchOn(next);
        triggerHaptic('light');
      }
    } catch (e) {
      console.warn('Torch toggle not supported on this device', e);
    }
  };

  const handleFlipCamera = () => {
    triggerHaptic('light');
    setCameraFacing(prev => (prev === 'environment' ? 'user' : 'environment'));
  };

  // Mathematical Portion Calculation
  const packWeightG = product?.pack_weight_g || 60;
  const packUnit = product?.pack_unit || 'pack';
  const totalPiecesInPack = product?.pieces_per_pack || 0;
  const pieceName = product?.piece_name || '';
  const pieceSingular = product?.piece_singular || '';
  const pieceWeightG = product?.piece_weight_g || 0;

  const packNutr = product?.pack_nutrition || {
    cal: product?.calories || 0,
    p: product?.protein || 0,
    c: product?.carbs || 0,
    f: product?.fats || 0,
    fb: product?.fibre || 0
  };
  const pieceNutr = product?.piece_nutrition || { cal: 0, p: 0, c: 0, f: 0, fb: 0 };
  // With no pack weight there is only the piece to count; with no piece there is only the pack
  const byPiece = Boolean(pieceName) && (portionMode === 'pieces' || (portionMode === 'pack' && Boolean(product?.pack_unknown)));
  const pieceUnset = byPiece && !(pieceWeightG > 0);

  let currentCal = 0;
  let currentP = 0;
  let currentC = 0;
  let currentF = 0;
  let currentFb = 0;
  let portionLabel = '';

  if (portionMode === 'drink' && spec && mix) {
    const t = applyMix(spec, mix, {}, cups);
    ({ calories: currentCal, protein: currentP, carbs: currentC, fats: currentF, fibre: currentFb } = t);
    portionLabel = mixText(spec, mix) || 'Nothing added yet';
  } else if (portionMode === 'grams' || portionMode === 'drink') {
    const t = scale100(per100Of(product) || {}, parseFloat(gramsEaten) || 0);
    ({ cal: currentCal, p: currentP, c: currentC, f: currentF, fb: currentFb } = t);
    portionLabel = `${parseFloat(gramsEaten) || 0} g`;
  } else if (!byPiece) {
    const estGrams = Math.round(packWeightG * packFraction);
    currentCal = Math.round(packNutr.cal * packFraction);
    currentP = Math.round(packNutr.p * packFraction * 10) / 10;
    currentC = Math.round(packNutr.c * packFraction * 10) / 10;
    currentF = Math.round(packNutr.f * packFraction * 10) / 10;
    currentFb = Math.round(packNutr.fb * packFraction * 10) / 10;
    portionLabel = packFraction === 1.0 
      ? `1 full ${packUnit} (${packWeightG}g)` 
      : `${packFraction} ${packUnit} (${estGrams}g)`;
  } else {
    const estGrams = Math.round(pieceWeightG * pieceCount);
    currentCal = Math.round(pieceNutr.cal * pieceCount);
    currentP = Math.round(pieceNutr.p * pieceCount * 10) / 10;
    currentC = Math.round(pieceNutr.c * pieceCount * 10) / 10;
    currentF = Math.round(pieceNutr.f * pieceCount * 10) / 10;
    currentFb = Math.round(pieceNutr.fb * pieceCount * 10) / 10;
    const unitLabel = pieceCount === 1 ? pieceSingular : pieceName;
    portionLabel = `${pieceCount} ${unitLabel} (~${estGrams}g)`;
  }

  // Atwater Caloric Cross-Check: (Protein * 4) + (Carbs * 4) + (Fat * 9)
  const atwaterCal = Math.round((currentP * 4) + (currentC * 4) + (currentF * 9));

  const handleLogProduct = async () => {
    if (!product || isSubmitting) return;

    if (currentCal <= 0) {
      triggerHaptic('warning');
      return;
    }

    setIsSubmitting(true);
    triggerHaptic('medium');

    const title = portionMode === 'drink' && spec ? `${cups === 1 ? '' : `${cups}× `}${product.food_name} (${portionLabel})` : `${portionLabel} ${product.food_name}`;

    await logMealOffline({
      mealName: title,
      calories: currentCal,
      protein: currentP,
      carbs: currentC,
      fats: currentF,
      fibre: currentFb,
      mealType: mealType
    });

    triggerHaptic('success');
    playCelebrationChime();
    confetti({
      particleCount: 45,
      spread: 75,
      origin: { y: 0.8 },
      colors: ['#06b6d4', '#a855f7', '#34d399']
    });

    window.dispatchEvent(new CustomEvent('wellora:dataUpdated'));
    if (onMealLogged) onMealLogged();
    setIsSubmitting(false);
    onClose();
  };

  const updatePack = (details) => {
    const next = setPackDetails(product, details);
    saveCustomBarcode(scannedCode, next, { share: Boolean(product.label_confirmed) });
    setProduct(next);
    if (details.pieceGrams) { setPortionMode('pieces'); setPieceCount(1); }
    triggerHaptic('success');
  };

  const handleLabelSaved = (labelled) => {
    const next = normalizeProductNutrition(labelled);
    saveCustomBarcode(scannedCode, next, { share: true });
    openProduct(next);
    setScannerState('found');
    triggerHaptic('success');
  };

  const handleRestartScan = () => {
    triggerHaptic('light');
    setScannerState('scanning');
    setProduct(null);
    setScannedCode('');
    setErrorMessage('');
    scanHistoryRef.current = { lastCode: '', matchCount: 0, lastTimestamp: 0 };
    startScanner();
  };

  const fuzzySuggestion = scannedCode ? findFuzzyBarcodeMatch(scannedCode) : null;

  if (!isOpen || nativeCam) return null;

  // Where an entrance animation starts from; on phones everything starts already in place
  const from = (state) => (isNative ? false : state);

  // Drawn on <body> so nothing that animates underneath can dim or clip it
  return createPortal(
    <AnimatePresence>
      <div className={`fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-black/85 ${isNative ? '' : 'backdrop-blur-md'} p-0 sm:p-4 select-none`}>
        
        {/* Hidden File Input for Native Macro Camera Snapshot */}
        <input 
          type="file" 
          ref={fileInputRef} 
          accept="image/*" 
          capture="environment" 
          className="hidden" 
          onChange={handlePhotoCapture} 
        />
        <div 
          id="temp-barcode-file-scan" 
          style={{ position: 'fixed', left: -9999, top: -9999, width: 300, height: 300, opacity: 0, pointerEvents: 'none' }} 
        />

        <motion.div
          initial={from({ opacity: 1, y: 30, scale: 0.98 })}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 30, scale: 0.98 }}
          className="relative w-full max-w-md h-[92dvh] sm:h-auto sm:max-h-[88vh] rounded-t-[32px] sm:rounded-[28px] bg-[#101016] border-t sm:border border-white/12 shadow-[0_-12px_45px_rgba(0,0,0,0.9)] flex flex-col overflow-hidden text-white"
        >
          {/* Header Bar */}
          <div className="px-5 pt-5 pb-4 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/[0.07] flex items-center justify-center text-zinc-100">
                <Barcode size={20} strokeWidth={1.8} />
              </div>
              <div>
                <h3 className="font-display font-semibold text-[18px] tracking-tight text-white leading-tight">Scan barcode</h3>
                <p className="text-[12.5px] text-zinc-500 mt-0.5">Packaged foods and drinks</p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="w-8 h-8 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-zinc-300 hover:text-white flex items-center justify-center cursor-pointer active:scale-95 transition-all"
            >
              <X size={15} strokeWidth={2.2} />
            </button>
          </div>

          {/* Body Content */}
          <div className="flex-1 overflow-y-auto overscroll-contain px-5 pb-6 space-y-5">
            
            {/* ── STATE 1: SCANNING CAMERA VIEW ── */}
            {scannerState === 'scanning' && (
              <div className="space-y-4">
                {/* Viewfinder Window */}
                {isNative ? (
                  <div
                    onClick={startScanner}
                    className="relative w-full aspect-[4/3] rounded-3xl overflow-hidden bg-gradient-to-b from-white/[0.05] to-black border border-white/[0.08] flex flex-col items-center justify-center p-6 cursor-pointer active:scale-[0.99] transition-all"
                  >
                    <div className="relative w-full h-full max-w-[270px] max-h-[140px] flex flex-col items-center justify-center">
                      <div className="absolute top-0 left-0 w-6 h-6 border-t-[2.5px] border-l-[2.5px] border-white/80 rounded-tl-xl" />
                      <div className="absolute top-0 right-0 w-6 h-6 border-t-[2.5px] border-r-[2.5px] border-white/80 rounded-tr-xl" />
                      <div className="absolute bottom-0 left-0 w-6 h-6 border-b-[2.5px] border-l-[2.5px] border-white/80 rounded-bl-xl" />
                      <div className="absolute bottom-0 right-0 w-6 h-6 border-b-[2.5px] border-r-[2.5px] border-white/80 rounded-br-xl" />
                      <motion.div
                        animate={{ y: [-35, 35, -35] }}
                        transition={{ repeat: Infinity, duration: 2.2, ease: "easeInOut" }}
                        className="w-[88%] h-px bg-gradient-to-r from-transparent via-emerald-300 to-transparent shadow-[0_0_10px_rgba(110,231,183,0.7)] absolute"
                      />
                      <div className="w-11 h-11 rounded-full bg-white/[0.09] flex items-center justify-center text-white mb-2 z-10">
                        <Camera size={21} strokeWidth={1.8} />
                      </div>
                      <span className="text-[13px] font-medium text-white z-10">Tap to open the camera</span>
                    </div>
                  </div>
                ) : (
                  <div className="relative w-full aspect-square max-h-[300px] rounded-3xl overflow-hidden bg-black border border-white/[0.08] flex items-center justify-center">
                    {/* html5-qrcode camera stream target */}
                    <div id={scannerContainerId} className="w-full h-full object-cover" />

                    {/* Viewfinder overlay */}
                    <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center p-4">
                      <div className="relative w-full h-full max-w-[270px] max-h-[150px] flex items-center justify-center">
                        <div className="absolute top-0 left-0 w-6 h-6 border-t-[2.5px] border-l-[2.5px] border-white/90 rounded-tl-xl" />
                        <div className="absolute top-0 right-0 w-6 h-6 border-t-[2.5px] border-r-[2.5px] border-white/90 rounded-tr-xl" />
                        <div className="absolute bottom-0 left-0 w-6 h-6 border-b-[2.5px] border-l-[2.5px] border-white/90 rounded-bl-xl" />
                        <div className="absolute bottom-0 right-0 w-6 h-6 border-b-[2.5px] border-r-[2.5px] border-white/90 rounded-br-xl" />
                        <motion.div
                          animate={{ y: [-50, 50, -50] }}
                          transition={{ repeat: Infinity, duration: 2.2, ease: "easeInOut" }}
                          className="w-[88%] h-px bg-gradient-to-r from-transparent via-emerald-300 to-transparent shadow-[0_0_10px_rgba(110,231,183,0.7)]"
                        />
                      </div>

                      <span className="text-[11.5px] font-medium text-white/90 mt-3 bg-black/55 px-3.5 py-1.5 rounded-full backdrop-blur-md">
                        Line up the barcode inside the frame
                      </span>
                    </div>

                    {/* Camera controls */}
                    <div className="absolute bottom-3 right-3 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="h-9 px-3 rounded-full bg-black/60 backdrop-blur-md border border-white/15 text-white hover:bg-black/80 active:scale-95 transition-all cursor-pointer flex items-center gap-1.5"
                        title="Take a photo"
                      >
                        <Camera size={15} />
                        <span className="text-[11px] font-medium">Snap</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleToggleTorch}
                        aria-label="Torch"
                        className={`w-9 h-9 rounded-full backdrop-blur-md border transition-all cursor-pointer flex items-center justify-center ${
                          torchOn
                            ? 'bg-amber-400/25 border-amber-300/60 text-amber-200'
                            : 'bg-black/60 border-white/15 text-white hover:bg-black/80'
                        }`}
                        title="Torch"
                      >
                        <Flashlight size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={handleFlipCamera}
                        aria-label="Flip camera"
                        className="w-9 h-9 rounded-full bg-black/60 backdrop-blur-md border border-white/15 text-white hover:bg-black/80 transition-all cursor-pointer flex items-center justify-center"
                        title="Flip camera"
                      >
                        <RefreshCw size={15} />
                      </button>
                    </div>
                  </div>
                )}

                {errorMessage && (
                  <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-center gap-2">
                    <AlertCircle size={15} className="shrink-0" />
                    <span>{errorMessage}</span>
                  </div>
                )}

                {/* Helpful Instant Action Buttons */}
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="h-12 px-3 rounded-2xl bg-[#0c7a5c] hover:bg-[#0f8a69] border border-emerald-300/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] text-[13.5px] text-white font-semibold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.97] transition-all"
                  >
                    <Camera size={17} strokeWidth={2} />
                    <span>Upload photo</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowManualInput(prev => !prev)}
                    className="h-12 px-3 rounded-2xl bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.08] text-[13.5px] text-zinc-100 font-medium flex items-center justify-center gap-2 cursor-pointer active:scale-[0.97] transition-all"
                  >
                    <Barcode size={17} strokeWidth={1.8} className="text-zinc-300" />
                    <span>Type number</span>
                  </button>
                </div>

                {/* Manual Barcode Entry Drawer */}
                {showManualInput && (
                  <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/[0.08] space-y-2.5">
                    <label className="text-[11px] text-zinc-400 block font-medium">
                      Enter the 8 or 13-digit number below the barcode:
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        value={manualCode}
                        onChange={(e) => setManualCode(e.target.value)}
                        placeholder="e.g. 8908001017206"
                        className="flex-1 px-3 py-2.5 rounded-xl bg-black/60 border border-white/15 text-white text-xs focus:outline-none focus:border-emerald-400/60 tabular-nums font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => handleLookupCode(manualCode)}
                        disabled={!manualCode.trim()}
                        className="px-4 py-2.5 rounded-xl bg-[#0c7a5c] hover:bg-[#0f8a69] text-white font-semibold text-xs active:scale-95 transition-all disabled:opacity-40 cursor-pointer"
                      >
                        Lookup
                      </button>
                    </div>
                  </div>
                )}

                {/* Quick samples */}
                <div className="space-y-2.5">
                  <span className="text-[11px] font-semibold text-zinc-500 uppercase tracking-[0.14em] block px-0.5">Try a sample</span>
                  <div className="rounded-2xl bg-white/[0.04] border border-white/[0.06] overflow-hidden divide-y divide-white/[0.06]">
                    {getSampleBarcodes().map((sb) => (
                      <button
                        key={sb.code}
                        type="button"
                        onClick={() => {
                          triggerHaptic('light');
                          handleLookupCode(sb.code);
                        }}
                        className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-white/[0.04] active:bg-white/[0.07] transition-colors cursor-pointer"
                      >
                        <span className="text-[14px] text-zinc-100 truncate">{sb.label}</span>
                        <span className="text-[12.5px] text-zinc-500 tabular-nums shrink-0">{sb.cal} kcal</span>
                      </button>
                    ))}
                  </div>
                </div>

              </div>
            )}

            {/* ── STATE 2: LOADING LOOKUP ── */}
            {scannerState === 'loading' && (
              <div className="py-16 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-cyan-500/15 border border-cyan-400/30 flex items-center justify-center text-cyan-400 mx-auto animate-spin">
                  <RefreshCw size={24} />
                </div>
                <div>
                  <h4 className="font-display font-semibold text-sm text-white">Looking up barcode...</h4>
                  <p className="text-xs text-zinc-400 mt-1 tabular-nums font-mono">Code: {scannedCode}</p>
                </div>
              </div>
            )}

            {/* ── STATE 3: PRODUCT FOUND CARD & PORTION ADJUSTER ── */}
            {/* ── Pack weight unknown: ask instead of assuming ── */}
            {scannerState === 'found' && product && product.needs_weight && (
              <motion.div initial={from({ opacity: 0, y: 10 })} animate={{ opacity: 1, y: 0 }} className="p-4 rounded-3xl bg-zinc-900/70 border border-white/[0.08] space-y-3">
                <div>
                  <span className="text-[11px] font-semibold text-zinc-400 tracking-wider uppercase">{product.brand || 'Packaged food'}</span>
                  <h3 className="font-display font-semibold text-base text-white mt-0.5">{product.food_name}</h3>
                </div>
                <p className="text-xs text-zinc-300 leading-relaxed">
                  {product.needs_weight === 'pack'
                    ? 'The label gives values per 100g and no pack weight. Enter the net weight of the whole pack in grams (not one piece).'
                    : 'This entry does not say how much one serving weighs. Enter the serving weight on your pack (in grams) for exact macros.'}
                </p>
                <div className="flex items-center gap-2">
                  <input
                    type="number" inputMode="decimal" min="1" value={weightInput}
                    onChange={(e) => setWeightInput(e.target.value)}
                    placeholder="e.g. 20"
                    className="flex-1 px-3 py-2.5 rounded-xl bg-black/50 border border-white/10 text-white text-sm focus:outline-none focus:border-cyan-400"
                  />
                  <span className="text-xs text-zinc-400">g</span>
                  <button
                    type="button"
                    disabled={!(parseFloat(weightInput) > 0)}
                    onClick={() => {
                      const next = applyPackWeight(product, parseFloat(weightInput));
                      saveCustomBarcode(scannedCode, next, { share: Boolean(product.label_confirmed) });
                      setProduct(next); setPackFraction(1.0); setPortionMode('pack'); setWeightInput('');
                      triggerHaptic('success');
                    }}
                    className="px-4 py-2.5 rounded-xl bg-emerald-500 text-black text-xs font-semibold disabled:opacity-40"
                  >
                    Confirm
                  </button>
                </div>
                {product.official_100g && (
                  <p className="text-[11px] text-zinc-500">Label: {product.official_100g.cal} kcal per 100g</p>
                )}
              </motion.div>
            )}

            {scannerState === 'found' && product && !product.needs_weight && (
              <motion.div
                initial={from({ opacity: 0, y: 10 })}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-4"
              >
                {/* Apple-Grade Surface: Unified Material Card */}
                <div className="p-4 rounded-3xl bg-zinc-900/70 backdrop-blur-2xl border border-white/[0.08] shadow-2xl space-y-4">
                  {/* Product Header */}
                  <div className="flex items-start gap-3.5">
                    {product.image_url ? (
                      <img 
                        src={product.image_url} 
                        alt={product.food_name} 
                        className="w-14 h-14 rounded-2xl object-contain bg-white/[0.04] border border-white/[0.08] p-1.5 shrink-0 shadow-sm" 
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-2xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-zinc-300 shrink-0 shadow-sm">
                        <Barcode size={24} />
                      </div>
                    )}

                    <div className="flex-1 min-w-0 pt-0.5">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[11px] font-semibold text-zinc-400 tracking-wider uppercase">
                          {product.brand || 'Verified Food'}
                        </span>
                        <span className="text-zinc-600">&bull;</span>
                        <div className="flex items-center gap-1 text-[10px] text-emerald-400 font-medium">
                          <ShieldCheck size={12} />
                          <span>{/^verified_offline_db/.test(product.source || '') ? 'Label data' : product.est ? 'Estimated' : product.label_confirmed || product.source === 'user_saved_cache' ? 'Saved by you' : product.source === 'supabase_community' ? 'Added by a user' : /open_food_facts/.test(product.source || '') ? 'Open Food Facts' : 'Label data'}</span>
                        </div>
                      </div>
                      <h3 className="font-display font-semibold text-base text-white leading-snug tracking-tight mt-0.5">
                        {product.food_name}
                      </h3>
                      <p className="text-xs text-zinc-400 mt-0.5">
                        {product.pack_unknown ? 'Counted by the piece' : `Pack: ${packWeightG}g${totalPiecesInPack > 1 ? ` \u2022 about ${totalPiecesInPack} ${pieceName}` : ''}`}
                      </p>
                    </div>
                  </div>

                  {/* ── APPLE HEALTH TELEMETRY READOUT (Hero Calories & Precision Nutrient Cluster) ── */}
                  <div className="flex flex-wrap items-center justify-between gap-2.5 p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.06]">
                    <div>
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-3xl font-bold tracking-tight text-white font-display tabular-nums">
                          {pieceUnset ? '\u2014' : currentCal}
                        </span>
                        <span className="text-xs font-semibold text-amber-400 uppercase tracking-wider">kcal</span>
                      </div>
                      <span className="text-[11px] leading-snug text-zinc-400 font-medium block mt-0.5">
                        {pieceUnset ? `choose the ${pieceName} below` : portionLabel}
                      </span>
                    </div>

                    {/* Macro Telemetry Cluster */}
                    <div className="flex items-center gap-2.5 ml-auto bg-white/[0.04] border border-white/[0.06] rounded-xl px-2.5 py-2 text-center">
                      <div>
                        <span className="text-[9px] uppercase tracking-wider text-[#8750f2] font-semibold block">Protein</span>
                        <span className="text-xs font-bold text-white tabular-nums">{currentP}g</span>
                      </div>
                      <div className="w-[1px] h-5 bg-white/10" />
                      <div>
                        <span className="text-[9px] uppercase tracking-wider text-[#e8783a] font-semibold block">Carbs</span>
                        <span className="text-xs font-bold text-white tabular-nums">{currentC}g</span>
                      </div>
                      <div className="w-[1px] h-5 bg-white/10" />
                      <div>
                        <span className="text-[9px] uppercase tracking-wider text-[#b41f45] font-semibold block">Fats</span>
                        <span className="text-xs font-bold text-white tabular-nums">{currentF}g</span>
                      </div>
                    </div>
                  </div>

                  <PortionPicker
                    product={product}
                    mode={portionMode}
                    setMode={setPortionMode}
                    count={pieceCount}
                    setCount={setPieceCount}
                    fraction={packFraction}
                    setFraction={setPackFraction}
                    grams={gramsEaten}
                    setGrams={setGramsEaten}
                    cups={cups}
                    setCups={setCups}
                    mixRows={spec && mix ? mixRows(spec, mix) : null}
                    onMix={(e) => setMix(changeMix(spec, mix, e))}
                    onSave={updatePack}
                  />
                </div>

                <LabelFacts key={scannedCode} product={product} per100={per100Of(product)} onSave={updatePack} />

                {product.source === 'supabase_community' && !product.added_by_me && !checked && (
                  <div className="flex items-center justify-between gap-3 rounded-2xl bg-white/[0.03] border border-white/[0.07] px-3 py-2.5">
                    <span className="text-[12px] text-zinc-300 leading-snug">Another user added this. Does it match your pack?</span>
                    <button type="button" onClick={() => { setChecked(true); confirmLabel(scannedCode); triggerHaptic('success'); }}
                      className="shrink-0 h-9 px-3 rounded-xl bg-white/[0.08] text-[12px] font-medium text-white cursor-pointer active:scale-95">It matches</button>
                  </div>
                )}

                {/* ── MEAL SELECTOR (Apple 4-Way Segmented Picker) ── */}
                <div className="space-y-1.5">
                  <span className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider block px-0.5">
                    Log Meal As
                  </span>
                  <MealSlotPicker value={mealType} onChange={setMealType} />
                </div>

                {/* ── ACCURACY & MATH VERIFICATION (Subtle Apple Footnote) ── */}
                <div className="rounded-xl overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setShowMathDetails(prev => !prev)}
                    className="w-full py-1 px-1 flex items-center justify-center gap-1.5 text-[11px] text-zinc-500 hover:text-zinc-300 transition-colors cursor-pointer"
                  >
                    <ShieldCheck size={13} className="text-emerald-400/80" />
                    <span>{sourceText(product)}</span>
                    <button type="button" onClick={() => setShowFix(true)} className="ml-2 underline underline-offset-2 text-zinc-400">Wrong info?</button>
                    {showFix && (
                      <FoodCorrectionSheet
                        food={{ name: product.food_name, barcode: scannedCode, calories: packNutr.cal, protein: packNutr.p, carbs: packNutr.c, fats: packNutr.f, fibre: packNutr.fb, unit: `1 ${packUnit} (${packWeightG}g)` }}
                        onClose={() => setShowFix(false)}
                        onSaved={(c) => {
                          const g = parseFloat(String(c.unit).match(/(\d+(?:\.\d+)?)\s*g\b/i)?.[1]) || packWeightG;
                          const next = normalizeProductNutrition({
                            ...product, calories: c.calories, protein: c.protein, carbs: c.carbs, fats: c.fats,
                            serving_unit: c.unit, pack_weight_g: g, weight_source: 'user', official_100g: undefined, pack_unknown: false, v: 2,
                            pack_nutrition: undefined, piece_nutrition: undefined, est: false, source: 'user_saved_cache',
                          });
                          saveCustomBarcode(scannedCode, next);
                          setProduct(next);
                        }}
                      />
                    )}
                    <ChevronDown size={12} className={`transition-transform duration-200 ${showMathDetails ? 'rotate-180' : ''}`} />
                  </button>

                  {showMathDetails && (
                    <motion.div 
                      initial={from({ opacity: 0, height: 0 })}
                      animate={{ opacity: 1, height: 'auto' }}
                      className="mt-2 p-3 rounded-2xl bg-white/[0.02] border border-white/[0.05] text-[11px] text-zinc-400 space-y-1.5"
                    >
                      <p>
                        <strong className="text-zinc-300">Declared Packaging: </strong>
                        {product.official_100g ? (
                          <>
                            {product.official_100g.cal} kcal / 100g &rarr; <span className="font-mono text-white">{packNutr.cal} kcal</span> per {packWeightG}g {packUnit}.
                          </>
                        ) : (
                          <>
                            <span className="font-mono text-white">{packNutr.cal} kcal</span> per {packWeightG}g {packUnit}.
                          </>
                        )}
                      </p>
                      <p>
                        <strong className="text-zinc-300">Calculated Portion: </strong>
                        {portionLabel} = <span className="font-mono text-emerald-300 font-semibold">{currentCal} kcal</span>.
                      </p>
                      <p>
                        <strong className="text-zinc-300">Atwater Cross-Check: </strong>
                        ({currentP}g P &times; 4) + ({currentC}g C &times; 4) + ({currentF}g F &times; 9) = <span className="font-mono text-white font-semibold">{atwaterCal} kcal</span>.
                      </p>
                    </motion.div>
                  )}
                </div>

                {/* ── ACTION BUTTONS ── */}
                <div className="space-y-2 pt-1">
                  <button
                    type="button"
                    onClick={handleLogProduct}
                    disabled={isSubmitting || pieceUnset}
                    className="w-full py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-sm tracking-tight flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/10 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50"
                  >
                    <Check size={16} strokeWidth={2.6} />
                    <span>{pieceUnset ? `Choose the ${pieceName} above` : `Log ${currentCal} kcal`}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleRestartScan}
                    className="w-full py-2 text-xs text-zinc-500 hover:text-zinc-300 font-medium transition-colors cursor-pointer text-center"
                  >
                    Scan Another Barcode
                  </button>
                </div>
              </motion.div>
            )}

            {/* ── STATE 4: NOT FOUND IN DIRECTORY ── */}
            {scannerState === 'not_found' && (
              <motion.div
                initial={from({ opacity: 0, y: 10 })}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-3.5"
              >
                {/* Suffix Match / Fuzzy Recovery Banner (If optical glare caused partial misread) */}
                {fuzzySuggestion ? (
                  <div className="p-4 rounded-2xl bg-cyan-950/40 border border-cyan-400/30 text-left space-y-2.5 shadow-lg">
                    <div className="flex items-center gap-1.5 text-cyan-300 font-semibold text-xs">
                      <Sparkles size={14} className="text-cyan-400" />
                      <span>Is it this one?</span>
                    </div>
                    <div>
                      <h4 className="font-display font-bold text-sm text-white">{fuzzySuggestion.food_name}</h4>
                      <p className="text-[11px] text-zinc-400 mt-0.5">
                        The code ends like <span className="font-mono text-cyan-300">{fuzzySuggestion.originalBarcode}</span> ({fuzzySuggestion.calories} kcal)
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('medium');
                        const norm = normalizeProductNutrition(fuzzySuggestion);
                        openProduct(norm);
                        setScannerState('found');
                      }}
                      className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-teal-400 text-black font-semibold text-xs active:scale-95 transition-all cursor-pointer shadow-md"
                    >
                      Use {fuzzySuggestion.food_name} ({fuzzySuggestion.calories} kcal)
                    </button>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <h4 className="font-display font-semibold text-[17px] text-white">
                      {notFoundOffline ? 'Could not check this code' : knownProduct ? knownProduct.food_name : 'New product'}
                    </h4>
                    <p className="text-[13px] text-zinc-400 leading-snug">
                      {notFoundOffline
                        ? 'There was no connection. Scan again when you are online, or add it from the label now.'
                        : knownProduct
                          ? 'We know this product but not its nutrition. Add it once from the label.'
                          : `Nobody has added ${brandHintForBarcode(scannedCode) ? `this ${brandHintForBarcode(scannedCode)} product` : 'this one'} yet. Add it once from the label.`}
                      {' '}<span className="tabular-nums text-zinc-500">{scannedCode}</span>
                    </p>
                  </div>
                )}

                {/* Instant Try Again Actions */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleRestartScan}
                    className="flex-1 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 text-xs text-zinc-200 font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <RefreshCw size={13} />
                    <span>Scan Again</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      window.dispatchEvent(new CustomEvent('wellora:openSearchModal'));
                    }}
                    className="flex-1 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 text-xs text-cyan-300 font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Search size={13} />
                    <span>Search by Name</span>
                  </button>
                </div>

                <LabelForm
                  key={scannedCode}
                  barcode={scannedCode}
                  start={knownProduct ? { name: knownProduct.food_name, brand: knownProduct.brand, packG: knownProduct.pack_weight_g ? String(knownProduct.pack_weight_g) : '' } : undefined}
                  onSave={handleLabelSaved}
                />
              </motion.div>
            )}

          </div>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
}
