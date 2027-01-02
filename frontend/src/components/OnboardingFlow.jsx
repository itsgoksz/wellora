import { useState, useMemo, useEffect, lazy, Suspense } from 'react';
import { useNavigate } from 'react-router-dom';
import { calculateWeightLossPlan, saveWeightProfile, getSavedWeightProfile } from '../utils/weightLossEngine';
import { triggerHaptic } from '../utils/haptics';
import { useStore } from '../store/useStore';
import Welcome from './onboarding/Welcome';
import Questions from './onboarding/Questions';
import PlanReveal from './onboarding/PlanReveal';

// The tour runs the real food engine, so it is fetched while the questions are being answered
const loadTour = () => import('./onboarding/Tour');
const Tour = lazy(loadTour);

// Answers so far, so closing the app half way through does not mean starting again
const DRAFT = 'wellora_setup_draft';
const readDraft = () => { try { return JSON.parse(localStorage.getItem(DRAFT) || 'null'); } catch { return null; } };
const MEASURES_SEEN = { age: true, height: true, current: true, target: true, pace: true };

/** First run: 1 welcome and sign-in, 2 one question at a time, 3 the plan, 4 a tour of the app. */
export default function OnboardingFlow({ initialStep = 1, onComplete }) {
  const authSession = useStore((s) => s.authSession);
  const completeOnboarding = useStore((s) => s.completeOnboarding);
  const navigate = useNavigate();
  const signedIn = Boolean(authSession?.user && !authSession.user.is_anonymous);

  const [step, setStep] = useState(() => (signedIn ? Math.max(2, initialStep) : initialStep));
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (signedIn && step === 1) setStep(2);
  }, [signedIn, step]);

  useEffect(() => { if (step >= 2) loadTour().catch(() => {}); }, [step]);

  const [draft] = useState(readDraft);
  const [at, setAt] = useState(draft?.at || null);
  const [answers, setAnswers] = useState(() => {
    const p = getSavedWeightProfile();
    // Nothing is chosen for a new person: a plan built on someone else's numbers is worse than no plan
    if (!p.isInitialized) {
      return draft?.answers || {
        goalType: null, dietPreference: null, gender: null, activityLevel: null, climate: null, lifeStage: null,
        age: 28, heightCm: 168, currentWeightKg: 68, targetWeightKg: 63, weeklyPaceKg: 0.5,
      };
    }
    return {
      bodyFatPct: p.bodyFatPct ?? null, leanMassKg: p.leanMassKg ?? null, maintenanceOffsetKcal: p.maintenanceOffsetKcal || 0,
      waterGoalMl: p.waterGoalMl ?? null, climate: p.climate || 'warm', lifeStage: p.lifeStage || 'none',
      goalType: p.goalType || 'lose_fat',
      dietPreference: p.dietPreference || 'veg',
      gender: p.gender || 'male',
      age: p.age || 28,
      heightCm: p.heightCm || 175,
      currentWeightKg: p.currentWeightKg || 72,
      targetWeightKg: p.targetWeightKg || 65,
      activityLevel: p.activityLevel || 'moderate',
      weeklyPaceKg: p.weeklyPaceKg || 0.5,
    };
  });
  const [seen, setSeen] = useState(() => (getSavedWeightProfile().isInitialized ? MEASURES_SEEN : draft?.seen || {}));
  const set = (patch) => setAnswers((a) => ({ ...a, ...patch }));
  const plan = useMemo(() => calculateWeightLossPlan(answers), [answers]);

  useEffect(() => {
    if (step !== 2) return;
    try { localStorage.setItem(DRAFT, JSON.stringify({ answers, seen, at })); } catch { /* storage is off */ }
  }, [step, answers, seen, at]);

  const savePlan = () => {
    triggerHaptic('medium');
    const before = getSavedWeightProfile();
    const hold = plan.goalType === 'maintain';
    try { localStorage.removeItem(DRAFT); } catch { /* ignore */ }
    saveWeightProfile({
      ...answers,
      goalType: plan.goalType,
      // going through setup again with the same goal keeps the progress made so far
      startingWeightKg: Number((before.isInitialized && before.goalType === plan.goalType && before.startingWeightKg) || answers.currentWeightKg),
      // no target to reach when the goal is to stay where you are
      targetWeightKg: Number(hold ? answers.currentWeightKg : answers.targetWeightKg),
    });
    setStep(3);
  };

  const finish = (path) => {
    triggerHaptic('success');
    completeOnboarding();
    window.dispatchEvent(new CustomEvent('wellora:dataUpdated'));
    onComplete?.();
    navigate(path);
  };

  return (
    <div className="fixed inset-0 z-[90] bg-[#050507]">
      {step === 1 && <Welcome onDone={() => setStep(2)} />}
      {step === 2 && (
        <Questions v={answers} set={set} onBack={signedIn ? null : () => setStep(1)} onDone={savePlan}
          seen={seen} markSeen={(key) => setSeen((s) => (s[key] ? s : { ...s, [key]: true }))} startAt={editing ? 'last' : at} onStep={setAt} />
      )}
      {step === 3 && (
        <PlanReveal plan={plan} goalType={plan.goalType} currentWeightKg={answers.currentWeightKg} targetWeightKg={answers.targetWeightKg} climate={answers.climate}
          onEdit={() => { setEditing(true); setStep(2); }} onNext={() => { triggerHaptic('light'); setStep(4); }} />
      )}
      {step === 4 && <Suspense fallback={null}><Tour budget={plan.dailyCalorieTarget} onBack={() => setStep(3)} onFinish={finish} /></Suspense>}
    </div>
  );
}
