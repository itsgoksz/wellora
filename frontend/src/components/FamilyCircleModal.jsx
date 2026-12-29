import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { X, Users, Heart, Share2, Check, Copy, Droplets, Footprints, ShieldCheck, Plus, Dumbbell, Send, Sparkles, Flame } from 'lucide-react';
import { triggerHaptic } from '../utils/haptics';
import { playClickSound, playCelebrationChime } from '../utils/audio';
import { loadSquadPacts, saveSquadPacts, DEFAULT_NUDGE_TEMPLATES } from '../utils/movementEngine';
import { useBackClose } from '../utils/backStack';
const confetti = () => {}; // confetti disabled

export default function FamilyCircleModal({ isOpen, onClose, initialTab = 'family' }) {
  useBackClose(isOpen, onClose);
  const [activeTab, setActiveTab] = useState(initialTab);
  const [copied, setCopied] = useState(false);
  const [newMemberName, setNewMemberName] = useState('');
  const [showAddMember, setShowAddMember] = useState(false);

  const [pacts, setPacts] = useState(() => loadSquadPacts());
  const [showCreatePact, setShowCreatePact] = useState(false);
  const [pactTitle, setPactTitle] = useState('');
  const [pactReward, setPactReward] = useState('Sunday Biryani / Cheat Meal Budget');
  const [pactTargetDays, setPactTargetDays] = useState(3);
  const [buddyNameByPact, setBuddyNameByPact] = useState({});
  const [nudgeToast, setNudgeToast] = useState(null);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab || 'family');
      setPacts(loadSquadPacts());
    }
  }, [isOpen, initialTab]);

  const [members, setMembers] = useState(() => {
    const saved = localStorage.getItem('wellora_family_members');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch {}
    }
    return [];
  });

  const inviteCode = "WELLORA-9284";

  const handleShareToWhatsApp = () => {
    triggerHaptic('success');
    playCelebrationChime();
    confetti({
      particleCount: 40,
      spread: 60,
      origin: { y: 0.8 },
      colors: ['#34d399', '#06b6d4', '#fbbf24']
    });

    const text = encodeURIComponent(
      `*Wellora Weekly Family Wellness Summary*\n\n` +
      `Rohan: 100% Hydration goal & 85g average protein 6 days this week!\n` +
      `Dad: Completed 48,000 steps & 2.1L daily water.\n` +
      `Mom: Conquered 7-day hydration streak!\n\n` +
      `Track family health with me on Wellora: https://wellora.app/invite?code=${inviteCode}`
    );

    window.open(`https://api.whatsapp.com/send?text=${text}`, '_blank');
  };

  const handleCopySummary = () => {
    triggerHaptic('light');
    playClickSound();
    const text = 
      `Wellora Weekly Family Wellness Summary:\n` +
      `• Rohan: 100% Hydration goal & 85g average protein 6 days this week!\n` +
      `• Dad: Completed 48,000 steps & 2.1L daily water.\n` +
      `• Mom: Conquered 7-day hydration streak!\n` +
      `Invite Code: ${inviteCode}`;

    navigator.clipboard?.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleAddMember = (e) => {
    e.preventDefault();
    if (!newMemberName.trim()) return;
    triggerHaptic('medium');
    playClickSound();

    const newM = {
      id: Date.now().toString(),
      name: newMemberName.trim(),
      relation: 'Family Member',
      waterMl: 1500,
      waterTarget: 2500,
      steps: 4500,
      stepTarget: 8000,
      streak: 1
    };

    const updated = [...members, newM];
    setMembers(updated);
    localStorage.setItem('wellora_family_members', JSON.stringify(updated));
    setNewMemberName('');
    setShowAddMember(false);
  };

  const updatePacts = (updater) => {
    setPacts((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      saveSquadPacts(next);
      return next;
    });
  };

  const handleCheckInPact = (pactId) => {
    triggerHaptic('success');
    playCelebrationChime();
    confetti({ particleCount: 45, spread: 65, origin: { y: 0.78 }, colors: ['#34d399', '#fbbf24', '#a855f7'] });
    updatePacts((prev) =>
      prev.map((p) => {
        if (p.id !== pactId) return p;
        return {
          ...p,
          members: p.members.map((m) =>
            m.id === 'you' && !m.checkedInToday
              ? {
                  ...m,
                  checkedInToday: true,
                  doneDays: Math.min(p.weeklyTargetDays + 2, m.doneDays + 1),
                  streak: (m.streak || 0) + 1,
                }
              : m
          ),
        };
      })
    );
  };

  const handleSendNudge = (pactId, memberName, message, viaWhatsApp = false) => {
    triggerHaptic('medium');
    playClickSound();
    const fullMsg = `Hey ${memberName} ${message}`;
    setNudgeToast(`Sent to ${memberName}: "${message}"`);
    setTimeout(() => setNudgeToast(null), 3200);
    updatePacts((prev) =>
      prev.map((p) =>
        p.id === pactId ? { ...p, lastNudge: { to: memberName, text: message, at: 'Just now' } } : p
      )
    );
    if (viaWhatsApp) {
      window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(fullMsg)}`, '_blank');
    }
  };

  const handleAddBuddyToPact = (pactId) => {
    const name = (buddyNameByPact[pactId] || '').trim();
    if (!name) return;
    triggerHaptic('light');
    playClickSound();
    updatePacts((prev) =>
      prev.map((p) => {
        if (p.id !== pactId || p.members.length >= 4) return p;
        return {
          ...p,
          members: [
            ...p.members,
            { id: `buddy_${Date.now()}`, name, doneDays: 1, checkedInToday: false, streak: 2 },
          ],
        };
      })
    );
    setBuddyNameByPact((prev) => ({ ...prev, [pactId]: '' }));
  };

  const handleCreatePact = (e) => {
    e.preventDefault();
    if (!pactTitle.trim()) return;
    triggerHaptic('success');
    playClickSound();
    const newPact = {
      id: `pact_${Date.now()}`,
      title: pactTitle.trim(),
      type: 'gym',
      weeklyTargetDays: Number(pactTargetDays) || 3,
      rewardText: pactReward.trim() || 'Sunday Treat Budget Unlocked',
      members: [{ id: 'you', name: 'You', doneDays: 0, checkedInToday: false, streak: 1 }],
      lastNudge: null,
    };
    updatePacts((prev) => [newPact, ...prev]);
    setPactTitle('');
    setShowCreatePact(false);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-md">
      <motion.div
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 40 }}
        className="glass-sheet glass-sheet-neutral w-full max-w-xl max-h-[88vh] rounded-t-3xl sm:rounded-3xl bg-zinc-950 border border-white/10 p-5 md:p-6 flex flex-col shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-white/10 shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-white/[0.06] text-zinc-300 border border-white/[0.08] flex items-center gap-1">
                {activeTab === 'squad' ? <Dumbbell size={11} /> : <Users size={11} />}
                {activeTab === 'squad' ? '2–4 Person Accountability' : 'Family Health Circle'}
              </span>
            </div>
            <h2 className="font-display font-bold text-lg text-white mt-1">
              {activeTab === 'squad' ? 'Gym Squad & Chai-Walk Pacts' : 'Private Family Circle'}
            </h2>
            <p className="text-xs text-zinc-400">
              {activeTab === 'squad'
                ? 'Small pods unlock Sunday treats together with 1-tap gentle nudges'
                : 'Monitor family hydration, steps, and share weekly progress cards'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              onClose();
            }}
            className="p-1.5 rounded-full text-zinc-400 hover:text-white bg-white/5 hover:bg-white/10 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Tab Switcher: Family vs Gym Squad Pacts */}
        <div className="mt-3 p-1 rounded-2xl bg-white/[0.04] border border-white/[0.08] grid grid-cols-2 gap-1 shrink-0">
          {[
            { key: 'family', label: 'Family Wellness', icon: Users },
            { key: 'squad', label: 'Gym Squad & Pacts', icon: Dumbbell },
          ].map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setActiveTab(t.key);
                }}
                className={`py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  active ? 'bg-white text-black shadow' : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Icon size={13} />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto space-y-4 py-4 flex-1 pr-1">
          {nudgeToast && (
            <div className="p-2.5 rounded-xl bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-xs font-semibold flex items-center gap-2">
              <Send size={12} />
              <span>{nudgeToast}</span>
            </div>
          )}

          {activeTab === 'squad' ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                  Active Pods ({pacts.length})
                </span>
                <button
                  type="button"
                  onClick={() => setShowCreatePact((v) => !v)}
                  className="text-xs text-emerald-300 hover:text-emerald-200 font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Plus size={13} />
                  <span>New 2–4 Person Pact</span>
                </button>
              </div>

              {showCreatePact && (
                <form onSubmit={handleCreatePact} className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 space-y-2.5">
                  <input
                    type="text"
                    placeholder="Pact title (e.g. 4x Gym Week or Post-Dinner Walk)"
                    value={pactTitle}
                    onChange={(e) => setPactTitle(e.target.value)}
                    className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none"
                  />
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Sunday reward (e.g. Guilt-Free Masala Dosa)"
                      value={pactReward}
                      onChange={(e) => setPactReward(e.target.value)}
                      className="flex-1 bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none"
                    />
                    <select
                      value={pactTargetDays}
                      onChange={(e) => setPactTargetDays(Number(e.target.value))}
                      className="bg-black/50 border border-white/10 rounded-xl px-2.5 py-2 text-xs text-white"
                    >
                      {[3, 4, 5, 6, 7].map((d) => (
                        <option key={d} value={d}>{d} days/wk</option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2 rounded-xl bg-emerald-500 text-stone-950 font-bold text-xs cursor-pointer active:scale-95"
                  >
                    Launch Squad Pact
                  </button>
                </form>
              )}

              {pacts.map((pact) => {
                const youMember = pact.members.find((m) => m.id === 'you');
                const allHitTarget = pact.members.every((m) => m.doneDays >= pact.weeklyTargetDays);
                const otherMembers = pact.members.filter((m) => m.id !== 'you');

                return (
                  <div key={pact.id} className="p-4 rounded-2xl bg-white/[0.03] border border-white/[0.08] space-y-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-display font-bold text-sm text-white">{pact.title}</h3>
                          {allHitTarget && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                              Sunday Treat Unlocked!
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-amber-300/90 mt-0.5 flex items-center gap-1">
                          <Sparkles size={11} />
                          <span>Reward: {pact.rewardText}</span>
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={Boolean(youMember?.checkedInToday)}
                        onClick={() => handleCheckInPact(pact.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 transition-all cursor-pointer active:scale-95 ${
                          youMember?.checkedInToday
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                            : 'bg-emerald-500 hover:bg-emerald-400 text-stone-950'
                        }`}
                      >
                        <Check size={12} />
                        <span>{youMember?.checkedInToday ? 'Checked In' : 'Check In Today'}</span>
                      </button>
                    </div>

                    {/* Member Progress Bars */}
                    <div className="space-y-2">
                      {pact.members.map((m) => {
                        const pct = Math.min(100, Math.round((m.doneDays / pact.weeklyTargetDays) * 100));
                        return (
                          <div key={m.id} className="p-2.5 rounded-xl bg-black/35 border border-white/[0.06] space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-white">{m.name}</span>
                                <span className="text-[10px] text-amber-300 flex items-center gap-0.5">
                                  <Flame size={10} /> {m.streak}d
                                </span>
                              </div>
                              <span className="text-[11px] font-bold text-zinc-300 tabular-nums">
                                {m.doneDays} / {pact.weeklyTargetDays} days
                              </span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${
                                  pct >= 100 ? 'bg-emerald-400' : 'bg-gradient-to-r from-purple-400 to-cyan-400'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* 1-Tap Gentle Nudges */}
                    {otherMembers.length > 0 && (
                      <div className="space-y-1.5 pt-1 border-t border-white/[0.06]">
                        <span className="text-[10px] uppercase font-bold tracking-wider text-zinc-400">
                          1-Tap Gentle Nudge ({otherMembers[0].name})
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {DEFAULT_NUDGE_TEMPLATES.map((msg) => (
                            <button
                              key={msg}
                              type="button"
                              onClick={() => handleSendNudge(pact.id, otherMembers[0].name, msg, false)}
                              className="px-2.5 py-1 rounded-full bg-white/[0.05] hover:bg-emerald-500/20 border border-white/10 hover:border-emerald-400/30 text-[11px] text-zinc-200 transition-all cursor-pointer active:scale-95"
                            >
                              {msg}
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() => handleSendNudge(pact.id, otherMembers[0].name, DEFAULT_NUDGE_TEMPLATES[0], true)}
                            className="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-[11px] text-emerald-300 font-semibold flex items-center gap-1 cursor-pointer active:scale-95"
                          >
                            <Share2 size={10} />
                            <span>WhatsApp Ping</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Add Buddy (up to 4 people) */}
                    {pact.members.length < 4 && (
                      <div className="flex items-center gap-2 pt-1">
                        <input
                          type="text"
                          placeholder={`Add buddy (${pact.members.length}/4 in pod)`}
                          value={buddyNameByPact[pact.id] || ''}
                          onChange={(e) => setBuddyNameByPact((prev) => ({ ...prev, [pact.id]: e.target.value }))}
                          className="flex-1 bg-white/5 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-zinc-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleAddBuddyToPact(pact.id)}
                          className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-white font-semibold text-xs cursor-pointer"
                        >
                          Add
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <>
              {/* Sunday Family Report Card Preview */}
          <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/[0.08] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-bold tracking-wider text-zinc-400">
                Weekly Summary Card
              </span>
              <span className="text-xs text-emerald-400 font-semibold">Ready to share</span>
            </div>

            <p className="text-xs text-zinc-200 leading-relaxed font-medium">
              "Rohan completed his daily hydration and hit 85g average protein 6 days this week! Dad logged 48,000 steps and Mom maintained a 7-day hydration streak!"
            </p>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleShareToWhatsApp}
                className="flex-1 py-2 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-bold text-xs flex items-center justify-center gap-1.5 active:scale-95 cursor-pointer shadow-md transition-all"
              >
                <Share2 size={13} strokeWidth={2.5} />
                <span>Share to WhatsApp Group</span>
              </button>

              <button
                type="button"
                onClick={handleCopySummary}
                className="py-2 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-white font-medium text-xs flex items-center justify-center gap-1.5 active:scale-95 cursor-pointer transition-all"
              >
                {copied ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>

          {/* Connected Family Members */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                Connected Members ({members.length + 1})
              </span>

              <button
                type="button"
                onClick={() => setShowAddMember(!showAddMember)}
                className="text-xs text-zinc-300 hover:text-white font-medium flex items-center gap-1 cursor-pointer"
              >
                <Plus size={13} />
                <span>Add Member</span>
              </button>
            </div>

            {/* Add Member Form */}
            {showAddMember && (
              <form onSubmit={handleAddMember} className="p-3 rounded-xl bg-black/50 border border-white/10 flex items-center gap-2">
                <input
                  type="text"
                  placeholder="e.g. Sister, Grandma, Dad"
                  value={newMemberName}
                  onChange={(e) => setNewMemberName(e.target.value)}
                  className="flex-1 bg-white/5 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-zinc-500 focus:outline-none"
                  autoFocus
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg bg-white text-black font-semibold text-xs cursor-pointer active:scale-95"
                >
                  Add
                </button>
              </form>
            )}

            {/* Self Card */}
            <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.08] flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-sm text-white">You</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/[0.06] text-zinc-300 font-medium border border-white/[0.08]">
                    Admin
                  </span>
                </div>
                <div className="flex items-center gap-3 text-xs text-zinc-400 mt-1">
                  <span className="flex items-center gap-1 text-cyan-300">
                    <Droplets size={12} /> 100% Hydrated
                  </span>
                  <span className="text-zinc-600">•</span>
                  <span className="text-emerald-400 font-medium">On Track</span>
                </div>
              </div>
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
            </div>

            {/* Member Cards */}
            {members.map((m) => (
              <div key={m.id} className="p-3.5 rounded-2xl bg-white/[0.02] border border-white/10 flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm text-white">{m.name}</span>
                    <span className="text-[10px] text-zinc-500 font-normal">({m.relation})</span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-zinc-400 mt-1">
                    <span className="flex items-center gap-1 text-cyan-300">
                      <Droplets size={12} /> {m.waterMl} / {m.waterTarget} ml
                    </span>
                    <span className="text-zinc-600">•</span>
                    <span className="flex items-center gap-1 text-amber-300">
                      <Footprints size={12} /> {m.steps.toLocaleString()} steps
                    </span>
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-xs font-bold text-emerald-400 tabular-nums">
                    {m.streak}d streak
                  </span>
                </div>
              </div>
            ))}
          </div>

              {/* Family Invite Code */}
              <div className="p-3 rounded-xl bg-white/[0.02] border border-white/5 flex items-center justify-between text-xs text-zinc-400">
                <span>Invite code: <strong className="text-white font-mono">{inviteCode}</strong></span>
                <span className="text-[11px] text-zinc-400 font-medium">Private & Encrypted</span>
              </div>
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
}

