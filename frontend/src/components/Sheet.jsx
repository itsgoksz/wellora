import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useBackClose } from '../utils/backStack';

const EASE = [0.32, 0.72, 0, 1];

/** A popup that rises from the bottom on phones and sits in the middle on larger screens. */
export default function Sheet({ open, title, onClose, footer, children }) {
  useBackClose(open, onClose);
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div key="sheet" className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center bg-black/70 sm:p-4" onClick={(e) => { e.stopPropagation(); onClose(); }}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
          <motion.div role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}
            className="glass-sheet glass-sheet-neutral sheet-solid w-full max-w-md max-h-[90dvh] flex flex-col rounded-t-[32px] sm:rounded-[32px] overflow-hidden"
            initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ duration: 0.28, ease: EASE }}>
            <div className="shrink-0 pt-2.5 px-5">
              <div className="w-9 h-1 rounded-full bg-white/25 mx-auto sm:hidden" />
              <div className="flex items-center justify-between pt-3 pb-3">
                <h2 className="font-display text-[21px] font-semibold tracking-tight text-white">{title}</h2>
                <button type="button" aria-label="Close" onClick={onClose} className="w-9 h-9 -mr-1 rounded-full bg-white/[0.08] text-zinc-300 flex items-center justify-center cursor-pointer active:scale-95"><X size={17} /></button>
              </div>
            </div>
            <div data-modal-scroll="true" className="overflow-y-auto overscroll-contain px-5 pt-1" style={{ paddingBottom: footer ? 20 : 'calc(var(--sai-bottom, 0px) + 22px)' }}>{children}</div>
            {footer && <div className="shrink-0 px-5 pt-3.5 border-t border-white/[0.08]" style={{ paddingBottom: 'calc(var(--sai-bottom, 0px) + 14px)' }}>{footer}</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
