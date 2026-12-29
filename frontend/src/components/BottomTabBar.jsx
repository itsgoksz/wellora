import React, { useState, useEffect, useRef } from 'react';
import { PHOTO_AI } from '../utils/features';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Compass,
  Sparkles,
  Plus,
  Settings2,
  X,
  Search,
  Mic,
  Check,
  Sun,
  Moon,
  Target,
  ChevronRight,
  ChevronDown,
  Flame,
  ImagePlus,
  ScanBarcode,
  Camera,
  Droplet,
} from 'lucide-react';
import { useStore } from '../store/useStore';
import { useBackClose } from '../utils/backStack';
import { triggerHaptic } from '../utils/haptics';
import { playClickSound, playWaterDropSound, playCelebrationChime } from '../utils/audio';
import {
  IconGlacialWater,
  IconAppleWatch,
  IconCompanionApple,
  IconTodayRings,
  IconSettingsApple,
  IconSearchApple
} from './Icons';
import { logWaterOffline } from '../utils/offlineStore';
import { pickOrderImage } from '../utils/pickOrderImage';
import { setPendingAction } from '../utils/pendingAction';
import { orderGuideSeen } from './OrderGuide';
import ManualMealModal from './ManualMealModal';
import WeightLossModal from './WeightLossModal';
import { getSavedWeightProfile } from '../utils/weightLossEngine';
import { getApiBase, setApiBase, nativeWellora } from '../utils/api';
import { Capacitor } from '@capacitor/core';

const modalBackdropVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.24, ease: 'easeOut' } },
  exit: { opacity: 0, transition: { duration: 0.22, ease: 'easeIn' } }
};

const modalSheetVariants = {
  hidden: { y: '100%' },
  visible: { y: 0, transition: { duration: 0.28, ease: [0.32, 0.72, 0, 1] } },
  exit: { y: '100%', transition: { duration: 0.22, ease: [0.32, 0.72, 0, 1] } }
};

export default function BottomTabBar() {
  const location = useLocation();
  const navigate = useNavigate();
  const currentPath = location.pathname;
  const isChat = currentPath === '/chat';
  const isSearch = currentPath === '/search';

  // Modal / overlay presence from global store
  const openModals = useStore((s) => s.openModals);
  const setModalOpen = useStore((s) => s.setModalOpen);
  const selectedDate = useStore((s) => s.selectedDate);
  const light = useStore((s) => s.theme) === 'light';

  // Unconditionally declared state hooks (Rules of Hooks compliant)
  const [showQuickSheet, setShowQuickSheet] = useState(false);
  const [showManualModal, setShowManualModal] = useState(false);
  const [showWeightModal, setShowWeightModal] = useState(false);
  const [isScrollingDownRaw, setIsScrollingDown] = useState(false);
  // Android keeps the same floating, shrinking nav as iOS and web, with a Material pill indicator behind the active icon
  const isMaterial = Capacitor.getPlatform?.() === 'android';
  // Android never resizes the bar (a relayout on every frame stutters on mid-range phones); it only scales it
  const isScrollingDown = !isMaterial && isScrollingDownRaw;
  const materialCompact = isMaterial && isScrollingDownRaw;
  const materialScale = materialCompact ? 0.72 : 1; // same size as the iOS / web compact bar

  // Hide bottom navbar whenever Companion tab is open OR any modal/sheet is active
  const hasOpenModal = Object.values(openModals).some(Boolean) || showQuickSheet || showManualModal || showWeightModal;
  const shouldHideNavbar = isChat || isSearch || hasOpenModal;

  // Zero-latency instant scroll response with iOS rubber-band overscroll immunity
  useEffect(() => {
    let lastY = Math.max(0, window.scrollY || document.documentElement.scrollTop || 0);

    const handleScroll = () => {
      const currentY = Math.max(0, window.scrollY || document.documentElement.scrollTop || 0);
      const scrollHeight = Math.max(
        document.documentElement.scrollHeight,
        document.body.scrollHeight || 0
      );
      const clientHeight = window.innerHeight || document.documentElement.clientHeight || 0;
      const maxScrollY = Math.max(0, scrollHeight - clientHeight);
      const delta = currentY - lastY;

      // 1. If at or near the very top of screen (or top overscroll), always stay expanded
      if (currentY <= 12) {
        setIsScrollingDown(false);
        lastY = currentY;
        return;
      }

      // 2. Prevent iOS rubber-band overscroll bounce-back at the bottom from auto-expanding the bar:
      // When at or beyond the bottom boundary, upward movement is purely iOS spring recoil.
      // Maintain the collapsed state so it never expands automatically at page end.
      const isAtBottom = currentY >= maxScrollY - 12;
      if (isAtBottom) {
        lastY = Math.min(currentY, maxScrollY);
        return;
      }

      // 3. Instant 0ms trigger on downward movement -> shrink navbar
      if (delta > 1.5) {
        setIsScrollingDown(true);
      }
      // 4. Genuine upward scroll into content -> expand navbar
      else if (delta < -2) {
        setIsScrollingDown(false);
      }

      lastY = currentY;
    };

    window.addEventListener('scroll', handleScroll, { passive: true, capture: true });
    return () => window.removeEventListener('scroll', handleScroll, { capture: true });
  }, []);

  // Reset scroll state on route changes
  useEffect(() => {
    setIsScrollingDown(false);
  }, [currentPath]);

  const isActive = (path) => currentPath === path;

  // On iPhone the tab bar is drawn natively (Apple's Liquid Glass) so it can refract the page scrolling under it.
  const [nativeNav, setNativeNav] = useState(false);
  const activeId = isActive('/dashboard') ? 'home' : isActive('/chat') ? 'chat' : isActive('/arena') ? 'arena' : isActive('/settings') ? 'settings' : '';
  const navActions = useRef({});
  navActions.current = {
    home: () => handleTabPress('/dashboard'),
    chat: () => handleTabPress('/chat'),
    arena: () => handleTabPress('/arena'),
    settings: () => handleTabPress('/settings'),
    quick: () => { triggerHaptic('medium'); setModalOpen('quick', true); setShowQuickSheet(true); },
  };
  useEffect(() => {
    if (!['ios', 'android'].includes(Capacitor.getPlatform?.()) || !nativeWellora?.showNativeNav) return undefined;
    let handle;
    let alive = true;
    nativeWellora.showNativeNav({
      items: [
        { id: 'home', symbol: 'target', title: 'Home' },
        { id: 'chat', symbol: 'bubble.left.and.text.bubble.right.fill', title: 'Companion' },
        { id: 'quick', symbol: 'plus', title: 'Quick Log', primary: true },
        { id: 'arena', symbol: 'flame.fill', title: 'Arena' },
        { id: 'settings', symbol: 'gearshape.fill', title: 'Settings' },
      ],
      activeId,
      light,
    }).then((r) => { if (alive && r?.ok) setNativeNav(true); }).catch(() => {});
    Promise.resolve(nativeWellora.addListener?.('navTap', (e) => navActions.current[e?.id]?.())).then((h) => { handle = h; });
    return () => { alive = false; handle?.remove?.(); nativeWellora.hideNativeNav?.().catch(() => {}); setNativeNav(false); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [light]);
  // the native bar floats above the web view, so it must step aside for any web popup too
  const [popupOpen, setPopupOpen] = useState(() => document.documentElement.classList.contains('popup-open'));
  useEffect(() => {
    const el = document.documentElement;
    const sync = () => setPopupOpen(el.classList.contains('popup-open'));
    const mo = new MutationObserver(sync);
    mo.observe(el, { attributes: true, attributeFilter: ['class'] });
    sync();
    return () => mo.disconnect();
  }, []);
  useEffect(() => {
    if (!nativeNav) return;
    nativeWellora.setNativeNav({ activeId, hidden: shouldHideNavbar || popupOpen, compact: isScrollingDown }).catch(() => {});
  }, [nativeNav, activeId, shouldHideNavbar, popupOpen, isScrollingDown]);

  const handleTabPress = (path) => {
    triggerHaptic('light');
    playClickSound();
    if (path !== currentPath) {
      navigate(path);
    }
  };

  const handleQuickWater = async (ml) => {
    triggerHaptic('medium');
    playWaterDropSound();
    await logWaterOffline(ml, 'water', selectedDate);
    setModalOpen('quick', false);
    setShowQuickSheet(false);
    playCelebrationChime();
    window.dispatchEvent(new CustomEvent('wellora:dataUpdated'));
  };

  const handleVoiceLaunch = () => {
    triggerHaptic('medium');
    setModalOpen('quick', false);
    setShowQuickSheet(false);
    navigate('/chat?voice=true');
  };

  const closeQuick = () => {
    if (showQuickSheet) { setModalOpen('quick', false); setShowQuickSheet(false); }
  };
  const handleSwiggy = async () => {
    triggerHaptic('light');
    if (!orderGuideSeen()) { closeQuick(); setPendingAction('order-guide'); navigate('/search'); return; }
    const file = await pickOrderImage(); // must run inside the tap so the photo picker is allowed to open
    if (!file) return;
    closeQuick();
    setPendingAction('order', file);
    navigate('/search');
  };
  const handleBarcode = () => {
    triggerHaptic('light');
    closeQuick();
    setPendingAction('barcode');
    navigate('/search');
  };
  const handlePlateFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    closeQuick();
    setPendingAction('plate', file);
    navigate('/chat');
  };
  const plateInputRef = useRef(null);

  const handleOpenSearch = () => {
    triggerHaptic('light');
    if (showQuickSheet) {
      setModalOpen('quick', false);
      setShowQuickSheet(false);
    }
    navigate('/search');
  };

  const handleOpenSettings = () => {
    triggerHaptic('light');
    if (showQuickSheet) {
      setModalOpen('quick', false);
      setShowQuickSheet(false);
    }
    navigate('/settings');
  };

  // iPhone: Quick Log is a native Liquid Glass sheet; the page keeps the actions, native only draws and reports taps
  const [nativeQuick, setNativeQuick] = useState(false);
  const quickActions = useRef({});
  quickActions.current = {
    water: () => handleQuickWater(250), search: handleOpenSearch, barcode: handleBarcode, voice: handleVoiceLaunch,
    plate: () => { triggerHaptic('light'); plateInputRef.current?.click(); }, order: handleSwiggy,
    close: () => { setModalOpen('quick', false); setShowQuickSheet(false); },
  };
  useEffect(() => {
    if (!showQuickSheet || !['ios', 'android'].includes(Capacitor.getPlatform?.()) || !nativeWellora?.presentActionSheet) { setNativeQuick(false); return undefined; }
    let handle; let alive = true;
    Promise.resolve(nativeWellora.addListener('actionSheet', (e) => (e.type === 'close' ? quickActions.current.close() : quickActions.current[e.id]?.()))).then((h) => { handle = h; });
    nativeWellora.presentActionSheet({ vm: {
      light, title: 'Quick Log',
      groups: [
        [{ id: 'water', symbol: 'drop.fill', title: 'Add water', sub: 'One glass · 250 ml', trailing: '+250 ml' }],
        [
          { id: 'search', symbol: 'magnifyingglass', title: 'Food database', sub: 'Search thousands of foods, offline' },
          { id: 'barcode', symbol: 'barcode.viewfinder', title: 'Scan barcode', sub: 'Packaged food, instantly' },
          { id: 'voice', symbol: 'mic.fill', title: 'Voice log', sub: 'Say what you ate' },
          ...(PHOTO_AI ? [{ id: 'plate', symbol: 'camera.fill', title: 'Scan plate', sub: 'Photo of your meal' }] : []),
          { id: 'order', symbol: 'photo.badge.plus', title: 'Order screenshot', sub: 'Swiggy or Zomato order' },
        ],
      ],
    } }).then((r) => { if (alive) setNativeQuick(!!r?.ok); }).catch(() => {});
    return () => { alive = false; handle?.remove?.(); setNativeQuick(false); nativeWellora.dismissActionSheet?.().catch(() => {}); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showQuickSheet, light]);

  useBackClose(showQuickSheet, () => quickActions.current.close());

  return (
    <>
      {/* ═══ APPLE FITNESS-GRADE TRANSLUCENT LIQUID GLASS PILL TAB BAR ═══ */}
      <nav
        className={`glass-nav md:hidden fixed left-1/2 z-50 flex items-center justify-around select-none backdrop-blur-[14px] backdrop-saturate-[150%] overflow-hidden ${materialCompact ? 'nav-compact' : ''}`}
        style={{
          transform: shouldHideNavbar ? 'translate3d(-50%, 140px, 0)' : `translate3d(-50%, 0, 0) scale(${materialScale})`,
          transformOrigin: 'bottom center',
          opacity: shouldHideNavbar ? 0 : 1,
          pointerEvents: shouldHideNavbar ? 'none' : 'auto',
          width: isScrollingDown ? '252px' : 'min(calc(100% - 32px), 390px)',
          height: isScrollingDown ? '46px' : '68px',
          borderRadius: isScrollingDown ? '23px' : '34px',
          // Android: just clear of the system's back / home / recents icons, which sit in the middle of that strip
          bottom: isMaterial
            ? 'max(calc(var(--sai-bottom) - 8px), 16px)'
            : isScrollingDown
            ? 'max(calc(var(--sai-bottom) * 0.4 + 6px), 10px)'
            : 'max(calc(var(--sai-bottom) * 0.5 + 10px), 16px)',
          background: light ? 'linear-gradient(160deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0.16) 50%, rgba(255,255,255,0.4) 100%)' : 'linear-gradient(160deg, rgba(255,255,255,0.05) 0%, rgba(255,255,255,0.01) 50%, rgba(255,255,255,0.04) 100%), rgba(6,6,10,0.55)',
          border: light ? '1px solid rgba(255,255,255,0.75)' : '1px solid rgba(255, 255, 255, 0.03)',
          boxShadow: light ? '0 14px 22px -14px rgba(90,60,160,0.38), inset 0 1.5px 0 #fff, inset 0 -1.5px 0 rgba(140,110,220,0.22)' : isScrollingDown
            ? '0 8px 24px -4px rgba(0,0,0,0.45), inset 0 1px 1px 0 rgba(255,255,255,0.45), inset 0 -1px 1px 0 rgba(255,255,255,0.1)'
            : '0 16px 24px -14px rgba(0,0,0,0.6), inset 0 1px 0 0 rgba(255,255,255,0.16), inset 0 -1px 0 0 rgba(255,255,255,0.04), inset 0 0 0 1px rgba(255,255,255,0.025)',
          transition: isMaterial ? 'transform 360ms cubic-bezier(0.34, 1.3, 0.64, 1), opacity 180ms ease' : 'transform 420ms cubic-bezier(0.34, 1.3, 0.64, 1), opacity 220ms ease, width 460ms cubic-bezier(0.34, 1.32, 0.64, 1), height 460ms cubic-bezier(0.34, 1.32, 0.64, 1), border-radius 460ms cubic-bezier(0.34, 1.32, 0.64, 1), bottom 460ms cubic-bezier(0.34, 1.32, 0.64, 1), box-shadow 300ms ease',
          willChange: 'transform, opacity',
          paddingLeft: '6px',
          paddingRight: '6px',
          ...(nativeNav ? { display: 'none' } : {}),
        }}
      >
        {/* Liquid-glass sheen: curved specular highlight along the top, soft caustic at the bottom */}
        <div aria-hidden className="absolute inset-0 pointer-events-none" style={{
          borderRadius: 'inherit',
          background: 'radial-gradient(120% 55% at 50% -20%, rgba(255,255,255,0.06), rgba(255,255,255,0) 55%), linear-gradient(105deg, rgba(255,255,255,0) 38%, rgba(255,255,255,0.07) 47%, rgba(255,255,255,0) 56%)',
        }} />

        {/* Tab 1: Today / Dashboard */}
        <button
          type="button"
          onClick={() => handleTabPress('/dashboard')}
          className="relative flex flex-col items-center justify-center flex-1 h-full py-1.5 select-none cursor-pointer active:scale-95 transition-transform"
        >
          {/* Apple Fitness Active Tab Capsule Lens */}
          {isActive('/dashboard') && !isScrollingDown && (
            <motion.div
              layoutId="apple-nav-active-pill"
              className="nav-pill absolute inset-y-1.5 inset-x-1 rounded-[24px] bg-white/[0.07] border border-white/[0.13] shadow-[inset_0_1.5px_0_rgba(255,255,255,0.3),inset_0_-1px_0_rgba(255,255,255,0.06),0_4px_14px_-4px_rgba(0,0,0,0.35)] backdrop-blur-sm pointer-events-none"
              transition={{ type: 'spring', stiffness: 320, damping: 24, mass: 0.9 }}
            />
          )}

          <div
            className="flex items-center justify-center transition-transform duration-200 ease-out z-10"
            style={{
              transform: isScrollingDown ? 'scale(0.85)' : 'scale(1)'
            }}
          >
            <IconTodayRings
              size={isScrollingDown ? 19 : 24}
              active={isActive('/dashboard')}
              className={isActive('/dashboard') ? 'text-white' : 'text-zinc-400'}
            />
          </div>
          <span
            className="text-[11px] font-semibold tracking-tight whitespace-nowrap overflow-hidden transition-all duration-200 z-10"
            style={{
              height: isScrollingDown ? '0px' : '15px',
              opacity: isScrollingDown ? 0 : 1,
              marginTop: isScrollingDown ? '0px' : '3px',
              transform: isScrollingDown ? 'scale(0.8) translateY(3px)' : 'scale(1) translateY(0)',
              transformOrigin: 'top center',
              color: isActive('/dashboard') ? (light ? '#1b1630' : '#ffffff') : (light ? '#6b6578' : '#a1a1aa')
            }}
          >
            Home
          </span>
        </button>

        {/* Tab 2: Companion / Chat */}
        <button
          type="button"
          onClick={() => handleTabPress('/chat')}
          className="relative flex flex-col items-center justify-center flex-1 h-full py-1.5 select-none cursor-pointer active:scale-95 transition-transform"
        >
          {/* Apple Fitness Active Tab Capsule Lens */}
          {isActive('/chat') && !isScrollingDown && (
            <motion.div
              layoutId="apple-nav-active-pill"
              className="nav-pill absolute inset-y-1.5 inset-x-1 rounded-[24px] bg-white/[0.07] border border-white/[0.13] shadow-[inset_0_1.5px_0_rgba(255,255,255,0.3),inset_0_-1px_0_rgba(255,255,255,0.06),0_4px_14px_-4px_rgba(0,0,0,0.35)] backdrop-blur-sm pointer-events-none"
              transition={{ type: 'spring', stiffness: 320, damping: 24, mass: 0.9 }}
            />
          )}

          <div
            className="flex items-center justify-center transition-transform duration-200 ease-out z-10"
            style={{
              transform: isScrollingDown ? 'scale(0.85)' : 'scale(1)'
            }}
          >
            <IconCompanionApple
              size={isScrollingDown ? 19 : 24}
              active={isActive('/chat')}
              className={isActive('/chat') ? 'text-white' : 'text-zinc-400'}
            />
          </div>
          <span
            className="text-[11px] font-semibold tracking-tight whitespace-nowrap overflow-hidden transition-all duration-200 z-10"
            style={{
              height: isScrollingDown ? '0px' : '15px',
              opacity: isScrollingDown ? 0 : 1,
              marginTop: isScrollingDown ? '0px' : '3px',
              transform: isScrollingDown ? 'scale(0.8) translateY(3px)' : 'scale(1) translateY(0)',
              transformOrigin: 'top center',
              color: isActive('/chat') ? (light ? '#1b1630' : '#ffffff') : (light ? '#6b6578' : '#a1a1aa')
            }}
          >
            Companion
          </span>
        </button>

        {/* Center Morphing Action: Quick Log (+) */}
        <div className="flex-1 flex justify-center items-center h-full">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('medium');
              setModalOpen('quick', true);
              setShowQuickSheet(true);
            }}
            style={{
              width: isScrollingDown ? '36px' : '52px',
              height: isScrollingDown ? '36px' : '52px',
              marginTop: isScrollingDown ? '0px' : '-6px',
              background: 'linear-gradient(145deg, #7a4ff0 0%, #5a2fd0 55%, #3f1fa0 100%)',
              color: '#fff',
              borderRadius: '50%',
              border: 'none',
              boxShadow: '0 10px 28px -4px rgba(110,64,235,0.7), 0 0 26px rgba(110,64,235,0.35)',
              transition: 'width 260ms cubic-bezier(0.16, 1, 0.3, 1), height 260ms cubic-bezier(0.16, 1, 0.3, 1), margin-top 260ms cubic-bezier(0.16, 1, 0.3, 1), transform 150ms ease',
            }}
            className="rounded-full text-white flex items-center justify-center active:scale-90 cursor-pointer relative z-10"
            title="Quick Log"
          >
            <Plus size={isScrollingDown ? 17 : 24} strokeWidth={2.2} strokeLinecap="round" />
          </button>
        </div>

        {/* Tab 4: Arena */}
        <button
          type="button"
          onClick={() => handleTabPress('/arena')}
          className="relative flex flex-col items-center justify-center flex-1 h-full py-1.5 select-none cursor-pointer active:scale-95 transition-transform"
        >
          {isActive('/arena') && !isScrollingDown && (
            <motion.div
              layoutId="apple-nav-active-pill"
              className="nav-pill absolute inset-y-1.5 inset-x-1 rounded-[24px] bg-white/[0.07] border border-white/[0.13] shadow-[inset_0_1.5px_0_rgba(255,255,255,0.3),inset_0_-1px_0_rgba(255,255,255,0.06),0_4px_14px_-4px_rgba(0,0,0,0.35)] backdrop-blur-sm pointer-events-none"
              transition={{ type: 'spring', stiffness: 320, damping: 24, mass: 0.9 }}
            />
          )}

          <div
            className="flex items-center justify-center transition-transform duration-200 ease-out z-10"
            style={{
              transform: isScrollingDown ? 'scale(0.85)' : 'scale(1)'
            }}
          >
            <Flame
              size={isScrollingDown ? 19 : 23}
              strokeWidth={isActive('/arena') ? 2.4 : 1.9}
              className={isActive('/arena') ? 'text-white' : 'text-zinc-400'}
            />
          </div>
          <span
            className="text-[11px] font-semibold tracking-tight whitespace-nowrap overflow-hidden transition-all duration-200 z-10"
            style={{
              height: isScrollingDown ? '0px' : '15px',
              opacity: isScrollingDown ? 0 : 1,
              marginTop: isScrollingDown ? '0px' : '3px',
              transform: isScrollingDown ? 'scale(0.8) translateY(3px)' : 'scale(1) translateY(0)',
              transformOrigin: 'top center',
              color: isActive('/arena') ? (light ? '#1b1630' : '#ffffff') : (light ? '#6b6578' : '#a1a1aa')
            }}
          >
            Arena
          </span>
        </button>

        {/* Tab 5: Settings / Vitals */}
        <button
          type="button"
          onClick={() => handleTabPress('/settings')}
          className="relative flex flex-col items-center justify-center flex-1 h-full py-1.5 select-none cursor-pointer active:scale-95 transition-transform"
        >
          {isActive('/settings') && !isScrollingDown && (
            <motion.div
              layoutId="apple-nav-active-pill"
              className="nav-pill absolute inset-y-1.5 inset-x-1 rounded-[24px] bg-white/[0.07] border border-white/[0.13] shadow-[inset_0_1.5px_0_rgba(255,255,255,0.3),inset_0_-1px_0_rgba(255,255,255,0.06),0_4px_14px_-4px_rgba(0,0,0,0.35)] backdrop-blur-sm pointer-events-none"
              transition={{ type: 'spring', stiffness: 320, damping: 24, mass: 0.9 }}
            />
          )}

          <div
            className="flex items-center justify-center transition-transform duration-200 ease-out z-10"
            style={{
              transform: isScrollingDown ? 'scale(0.85)' : 'scale(1)'
            }}
          >
            <IconSettingsApple
              size={isScrollingDown ? 19 : 24}
              active={isActive('/settings')}
              className={isActive('/settings') ? 'text-white' : 'text-zinc-400'}
            />
          </div>
          <span
            className="text-[11px] font-semibold tracking-tight whitespace-nowrap overflow-hidden transition-all duration-200 z-10"
            style={{
              height: isScrollingDown ? '0px' : '15px',
              opacity: isScrollingDown ? 0 : 1,
              marginTop: isScrollingDown ? '0px' : '3px',
              transform: isScrollingDown ? 'scale(0.8) translateY(3px)' : 'scale(1) translateY(0)',
              transformOrigin: 'top center',
              color: isActive('/settings') ? (light ? '#1b1630' : '#ffffff') : (light ? '#6b6578' : '#a1a1aa')
            }}
          >
            Settings
          </span>
        </button>
      </nav>

      {/* ═══ QUICK ACTION BOTTOM SHEET ═══ */}
      <AnimatePresence>
        {showQuickSheet && !nativeQuick && !(['ios', 'android'].includes(Capacitor.getPlatform?.()) && nativeWellora?.presentActionSheet) && (
          <motion.div
            key="quick-sheet-overlay"
            variants={modalBackdropVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="fixed inset-0 z-[60] flex items-end justify-center bg-black/75 select-none"
            style={{ touchAction: 'none' }}
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setModalOpen('quick', false);
                setShowQuickSheet(false);
              }
            }}
          >
            <motion.div
              key="quick-sheet-body"
              variants={modalSheetVariants}
              style={{
                willChange: 'transform',
                transform: 'translateZ(0)',
                paddingBottom: 'max(calc(var(--sai-bottom) + 16px), 24px)'
              }}
              onClick={(e) => e.stopPropagation()}
              className="glass-sheet glass-sheet-neutral relative z-10 w-full max-w-lg rounded-t-[28px] bg-[#121218] border-t border-white/12 px-5 pt-5 pb-6 space-y-4 shadow-[0_-12px_40px_rgba(0,0,0,0.85),inset_0_1px_1px_rgba(255,255,255,0.12)]"
            >
              {/* Drag Pill */}
              <div className="w-10 h-1 rounded-full bg-white/20 mx-auto -mt-2 mb-3" />

              <div className="flex items-center justify-between px-1">
                <h3 className="font-display font-semibold text-[22px] tracking-tight text-white">Quick Log</h3>
                <button
                  type="button"
                  aria-label="Close"
                  onClick={() => {
                    setModalOpen('quick', false);
                    setShowQuickSheet(false);
                  }}
                  className="w-8 h-8 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-zinc-300 hover:text-white flex items-center justify-center transition-all cursor-pointer active:scale-90"
                >
                  <X size={15} strokeWidth={2.2} />
                </button>
              </div>

              {/* Water — the most common one-tap entry */}
              <div className="rounded-2xl bg-white/[0.04] border border-white/[0.06] overflow-hidden">
                <button
                  type="button"
                  onClick={() => handleQuickWater(250)}
                  className="w-full flex items-center gap-3.5 pl-4 pr-3.5 py-3 text-left hover:bg-white/[0.04] active:bg-white/[0.07] transition-colors cursor-pointer"
                >
                  <span className="w-9 h-9 shrink-0 rounded-[11px] bg-white/[0.07] flex items-center justify-center text-zinc-200">
                    <Droplet size={18} strokeWidth={1.8} />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-[15px] font-medium text-white leading-tight">Add water</span>
                    <span className="block text-[12.5px] text-zinc-500 leading-tight mt-0.5 truncate">One glass · 250 ml</span>
                  </span>
                  <span className="text-[13px] font-medium text-zinc-300 tabular-nums pr-1">+250 ml</span>
                </button>
              </div>

              {/* Ways to log a meal */}
              <div className="rounded-2xl bg-white/[0.04] border border-white/[0.06] overflow-hidden">
                <button
                  type="button"
                  onClick={handleOpenSearch}
                  className="w-full flex items-center gap-3.5 pl-4 pr-3.5 py-3 text-left hover:bg-white/[0.04] active:bg-white/[0.07] transition-colors cursor-pointer"
                >
                  <span className="w-9 h-9 shrink-0 rounded-[11px] bg-white/[0.07] flex items-center justify-center text-zinc-200">
                    <Search size={18} strokeWidth={1.8} />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-[15px] font-medium text-white leading-tight">Food database</span>
                    <span className="block text-[12.5px] text-zinc-500 leading-tight mt-0.5 truncate">Search thousands of foods, offline</span>
                  </span>
                  <ChevronRight size={16} className="text-zinc-600 shrink-0" />
                </button>
                <div className="ml-[66px] h-px bg-white/[0.06]" />
                <button
                  type="button"
                  onClick={handleBarcode}
                  className="w-full flex items-center gap-3.5 pl-4 pr-3.5 py-3 text-left hover:bg-white/[0.04] active:bg-white/[0.07] transition-colors cursor-pointer"
                >
                  <span className="w-9 h-9 shrink-0 rounded-[11px] bg-white/[0.07] flex items-center justify-center text-zinc-200">
                    <ScanBarcode size={18} strokeWidth={1.8} />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-[15px] font-medium text-white leading-tight">Scan barcode</span>
                    <span className="block text-[12.5px] text-zinc-500 leading-tight mt-0.5 truncate">Packaged food, instantly</span>
                  </span>
                  <ChevronRight size={16} className="text-zinc-600 shrink-0" />
                </button>
                <div className="ml-[66px] h-px bg-white/[0.06]" />
                <button
                  type="button"
                  onClick={handleVoiceLaunch}
                  className="w-full flex items-center gap-3.5 pl-4 pr-3.5 py-3 text-left hover:bg-white/[0.04] active:bg-white/[0.07] transition-colors cursor-pointer"
                >
                  <span className="w-9 h-9 shrink-0 rounded-[11px] bg-white/[0.07] flex items-center justify-center text-zinc-200">
                    <Mic size={18} strokeWidth={1.8} />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-[15px] font-medium text-white leading-tight">Voice log</span>
                    <span className="block text-[12.5px] text-zinc-500 leading-tight mt-0.5 truncate">Say what you ate</span>
                  </span>
                  <ChevronRight size={16} className="text-zinc-600 shrink-0" />
                </button>
                <div className="ml-[66px] h-px bg-white/[0.06]" />
                {PHOTO_AI && (<>
                <button
                  type="button"
                  onClick={() => { triggerHaptic('light'); plateInputRef.current?.click(); }}
                  className="w-full flex items-center gap-3.5 pl-4 pr-3.5 py-3 text-left hover:bg-white/[0.04] active:bg-white/[0.07] transition-colors cursor-pointer"
                >
                  <span className="w-9 h-9 shrink-0 rounded-[11px] bg-white/[0.07] flex items-center justify-center text-zinc-200">
                    <Camera size={18} strokeWidth={1.8} />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-[15px] font-medium text-white leading-tight">Scan plate</span>
                    <span className="block text-[12.5px] text-zinc-500 leading-tight mt-0.5 truncate">Photo of your meal</span>
                  </span>
                  <ChevronRight size={16} className="text-zinc-600 shrink-0" />
                </button>
                <div className="ml-[66px] h-px bg-white/[0.06]" />
                </>)}
                <button
                  type="button"
                  onClick={handleSwiggy}
                  className="w-full flex items-center gap-3.5 pl-4 pr-3.5 py-3 text-left hover:bg-white/[0.04] active:bg-white/[0.07] transition-colors cursor-pointer"
                >
                  <span className="w-9 h-9 shrink-0 rounded-[11px] bg-white/[0.07] flex items-center justify-center text-zinc-200">
                    <ImagePlus size={18} strokeWidth={1.8} />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-[15px] font-medium text-white leading-tight">Order screenshot</span>
                    <span className="block text-[12.5px] text-zinc-500 leading-tight mt-0.5 truncate">Swiggy or Zomato order</span>
                  </span>
                  <ChevronRight size={16} className="text-zinc-600 shrink-0" />
                </button>
              </div>
              <input ref={plateInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handlePlateFile} />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ═══ MANUAL SEARCH MODAL ═══ */}
      <ManualMealModal
        isOpen={showManualModal}
        onClose={() => setShowManualModal(false)}
        selectedDate={selectedDate}
        onMealLogged={() => window.dispatchEvent(new CustomEvent('wellora:dataUpdated'))}
      />

      {/* ═══ WEIGHT LOSS MODAL ═══ */}
      <WeightLossModal
        isOpen={showWeightModal}
        onClose={() => setShowWeightModal(false)}
        onProfileSaved={() => window.dispatchEvent(new CustomEvent('wellora:dataUpdated'))}
      />
    </>
  );
}