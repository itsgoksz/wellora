import React, { lazy, Suspense, useState } from 'react';

// Scanner (html5-qrcode + ~1.4k lines) is only fetched the first time it is opened.
const BarcodeScannerModal = lazy(() => import('./BarcodeScannerModal'));

export default function LazyBarcodeScannerModal(props) {
  const [everOpened, setEverOpened] = useState(false);
  if (props.isOpen && !everOpened) setEverOpened(true);
  if (!everOpened && !props.isOpen) return null;
  return (
    <Suspense fallback={null}>
      <BarcodeScannerModal {...props} />
    </Suspense>
  );
}
