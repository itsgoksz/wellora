import { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { calculateWeightLossPlan, saveWeightProfile, getSavedWeightProfile } from '../utils/weightLossEngine';
import { triggerHaptic } from '../utils/haptics';
import { playClickSound, playCelebrationChime } from '../utils/audio';
import { useStore } from '../store/useStore';
import Welcome from './onboarding/Welcome';
import Questions from './onboarding/Questions';
import PlanReveal from './onboarding/PlanReveal';
import Tour from './onboarding/Tour';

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

  const [answers, setAnswers] = useState(() => {
    const p = getSavedWeightProfile();
    return {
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
  const set = (patch) => setAnswers((a) => ({ ...a, ...patch }));
  const plan = useMemo(() => calculateWeightLossPlan(answers), [answers]);

  const savePlan = () => {
    triggerHaptic('medium');
    playClickSound();
    saveWeightProfile({
      ...answers,
      startingWeightKg: Number(answers.currentWeightKg),
      // no target to reach when the goal is to stay where you are
      targetWeightKg: Number(answers.goalType === 'maintain' ? answers.currentWeightKg : answers.targetWeightKg),
    });
    setStep(3);
  };

  const finish = (path) => {
    triggerHaptic('success');
    playCelebrationChime();
    completeOnboarding();
    window.dispatchEvent(new CustomEvent('wellora:dataUpdated'));
    onComplete?.();
    navigate(path);
  };

  return (
    <div className="fixed inset-0 z-[90] bg-[#050507]">
      {step === 1 && <Welcome onDone={() => setStep(2)} />}
      {step === 2 && (
        <Questions v={answers} set={set} onBack={signedIn ? null : () => setStep(1)} onDone={savePlan} startAtEnd={editing} />
      )}
      {step === 3 && (
        <PlanReveal plan={plan} goalType={answers.goalType} currentWeightKg={answers.currentWeightKg} targetWeightKg={answers.targetWeightKg}
          onEdit={() => { setEditing(true); setStep(2); }} onNext={() => { triggerHaptic('light'); setStep(4); }} />
      )}
      {step === 4 && <Tour budget={plan.dailyCalorieTarget} onBack={() => setStep(3)} onFinish={finish} />}
    </div>
  );
}
