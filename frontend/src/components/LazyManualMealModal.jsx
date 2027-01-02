import { lazy, Suspense, useState } from 'react';

// Brings the whole food list with it, so it is only fetched the first time it is opened.
const ManualMealModal = lazy(() => import('./ManualMealModal'));

export default function LazyManualMealModal(props) {
  const [everOpened, setEverOpened] = useState(false);
  if (props.isOpen && !everOpened) setEverOpened(true);
  if (!everOpened && !props.isOpen) return null;
  return <Suspense fallback={null}><ManualMealModal {...props} /></Suspense>;
}
