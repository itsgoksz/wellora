import React, { useEffect } from 'react';
import { motion, useSpring, useMotionValue } from 'framer-motion';
import { triggerHaptic } from '../utils/haptics';
import { useStore } from '../store/useStore';

/**
 * Cross-platform physics-based overscroll bounce container.
 * Delivers a crisp, tactile spring bounce when scrolling fast to the top or bottom
 * on both iOS and Android, plus elastic pull-to-spring resistance on touch drag.
 */
export default function OverscrollBounce({ children, className = '' }) {
  // Motion value for physics-based vertical translation
  const y = useMotionValue(0);

  // Calibrated spring solver: authentic Apple/Android elastic recoil
  const springY = useSpring(y, {
    stiffness: 440,
    damping: 30,
    mass: 0.65
  });

  useEffect(() => {
    let lastScrollY = window.scrollY || document.documentElement.scrollTop || 0;
    let lastTime = performance.now();
    let velocity = 0;
    let isBouncing = false;

    let touchStartY = 0;
    let isTouching = false;
    let isBoundaryPull = false;

    const handleScroll = () => {
      // If a modal or sheet is open, do not trigger background bounce
      if (useStore.getState().activeModalCount > 0) return;

      const now = performance.now();
      const dt = Math.max(1, now - lastTime);
      const currentY = window.scrollY || document.documentElement.scrollTop || 0;
      const scrollHeight = Math.max(
        document.documentElement.scrollHeight,
        document.body.scrollHeight || 0
      );
      const clientHeight = window.innerHeight || document.documentElement.clientHeight || 0;
      const maxScrollY = Math.max(0, scrollHeight - clientHeight);

      // Instant velocity (px/ms)
      const instantVelocity = (currentY - lastScrollY) / dt;
      velocity = velocity * 0.35 + instantVelocity * 0.65; // exponential smoothing

      // 1. FAST SCROLL HITTING TOP BOUNDARY
      if (currentY <= 0 && lastScrollY > 0 && velocity < -0.4) {
        if (!isBouncing) {
          isBouncing = true;
          const impact = Math.min(30, Math.max(12, Math.abs(velocity) * 18));
          triggerHaptic('light');
          y.set(impact);
          setTimeout(() => {
            y.set(0);
            setTimeout(() => { isBouncing = false; }, 320);
          }, 45);
        }
      }

      // 2. FAST SCROLL HITTING BOTTOM BOUNDARY
      if (currentY >= maxScrollY - 4 && lastScrollY < maxScrollY - 4 && velocity > 0.4) {
        if (!isBouncing) {
          isBouncing = true;
          const impact = -Math.min(30, Math.max(12, Math.abs(velocity) * 18));
          triggerHaptic('light');
          y.set(impact);
          setTimeout(() => {
            y.set(0);
            setTimeout(() => { isBouncing = false; }, 320);
          }, 45);
        }
      }

      lastScrollY = currentY;
      lastTime = now;
    };

    const handleTouchStart = (e) => {
      if (useStore.getState().activeModalCount > 0) return;
      if (e.touches && e.touches.length > 0) {
        touchStartY = e.touches[0].clientY;
        isTouching = true;
      }
    };

    const handleTouchMove = (e) => {
      if (!isTouching || isBouncing || useStore.getState().activeModalCount > 0) return;
      if (!e.touches || e.touches.length === 0) return;

      const currentTouchY = e.touches[0].clientY;
      const deltaY = currentTouchY - touchStartY;
      const currentY = window.scrollY || document.documentElement.scrollTop || 0;
      const scrollHeight = Math.max(
        document.documentElement.scrollHeight,
        document.body.scrollHeight || 0
      );
      const clientHeight = window.innerHeight || document.documentElement.clientHeight || 0;
      const maxScrollY = Math.max(0, scrollHeight - clientHeight);

      // Elastic pull resistance when dragging down past top
      if (currentY <= 0 && deltaY > 0) {
        const damped = Math.min(36, Math.pow(deltaY, 0.72) * 1.3);
        y.set(damped);
        isBoundaryPull = true;
      }
      // Elastic pull resistance when dragging up past bottom
      else if (currentY >= maxScrollY - 2 && deltaY < 0) {
        const damped = -Math.min(36, Math.pow(Math.abs(deltaY), 0.72) * 1.3);
        y.set(damped);
        isBoundaryPull = true;
      }
    };

    const handleTouchEnd = () => {
      isTouching = false;
      if (isBoundaryPull) {
        isBoundaryPull = false;
        y.set(0);
        triggerHaptic('light');
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true, capture: true });
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });
    window.addEventListener('touchcancel', handleTouchEnd, { passive: true });

    return () => {
      window.removeEventListener('scroll', handleScroll, { capture: true });
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('touchcancel', handleTouchEnd);
    };
  }, [y]);

  return (
    <motion.div 
      style={{ y: springY, willChange: 'transform' }} 
      className={className}
    >
      {children}
    </motion.div>
  );
}

