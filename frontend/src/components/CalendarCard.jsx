import React, { useState, useMemo, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronsUpDown, RotateCcw } from 'lucide-react';
import { triggerHaptic } from '../utils/haptics';
import { playClickSound } from '../utils/audio';
import { getOfflineMeals, getOfflineWater } from '../utils/offlineStore';
import { useBackClose } from '../utils/backStack';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];
const SHORT_MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function formatDateStr(year, monthIndex, day) {
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

// How many 7-day ribbons back from today a date sits (0 = the ribbon ending today)
function weeksBack(dateStr, todayStr) {
  const days = Math.round((Date.parse(todayStr) - Date.parse(dateStr)) / 86400000);
  return Math.max(0, Math.floor(days / 7));
}

export default function CalendarCard({
  selectedDate,
  onSelectDate,
  todayStr,
  isSelectedToday,
  calendarAdherence = {},
  recentMeals = [],
  cacheVersion = 0,
  title = '',
  subtitle = '',
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [showYearMonthPicker, setShowYearMonthPicker] = useState(false);
  const [slideDir, setSlideDir] = useState(0);
  // how many weeks back the collapsed ribbon is showing (0 = the 7 days ending today)
  const [weekOffset, setWeekOffset] = useState(() => weeksBack(selectedDate, todayStr));

  // Keep the selected date inside the ribbon, e.g. after picking an older day in the month grid
  const [ribbonFor, setRibbonFor] = useState(`${selectedDate}|${todayStr}`);
  if (ribbonFor !== `${selectedDate}|${todayStr}`) {
    setRibbonFor(`${selectedDate}|${todayStr}`);
    setWeekOffset(weeksBack(selectedDate, todayStr));
  }

  // Track which month/year is currently displayed in expanded view
  const [viewDate, setViewDate] = useState(() => {
    const [y, m] = selectedDate.split('-').map(Number);
    return { year: y, month: m - 1 };
  });

  const touchStart = useRef(null);

  const getMealStatusForDate = useMemo(() => {
    return (dateStr) => {
      const localMeals = getOfflineMeals(dateStr);
      const water = getOfflineWater(dateStr);
      const mealTypes = new Set();

      for (const m of localMeals) {
        const mt = (m.meal_type || '').toLowerCase().trim();
        if (mt) {
          mt.split(',').forEach((part) => mealTypes.add(part.trim()));
        } else {
          mealTypes.add('snack');
        }
      }

      const backendTypes = calendarAdherence?.[dateStr] || [];
      for (const bt of backendTypes) {
        mealTypes.add(String(bt).toLowerCase().trim());
      }

      if (selectedDate === dateStr && Array.isArray(recentMeals)) {
        for (const rm of recentMeals) {
          const rmt = (rm.meal_type || '').toLowerCase().trim();
          if (rmt) {
            rmt.split(',').forEach((part) => mealTypes.add(part.trim()));
          } else {
            mealTypes.add('snack');
          }
        }
      }

      const hasBreakfast = mealTypes.has('breakfast');
      const hasLunch = mealTypes.has('lunch');
      const hasDinner = mealTypes.has('dinner');
      const hasAllThree = hasBreakfast && hasLunch && hasDinner;
      const totalMealCount =
        localMeals.length +
        backendTypes.length +
        (selectedDate === dateStr ? recentMeals.length : 0);
      const hasAnyFood = totalMealCount > 0 || mealTypes.size > 0;

      let mealStatus = 'none';
      if (hasAllThree) mealStatus = 'complete';
      else if (hasAnyFood) mealStatus = 'partial';

      return { mealStatus, hasWater: water.length > 0 };
    };
  }, [calendarAdherence, recentMeals, selectedDate, cacheVersion]);

  // 7-day rolling ribbon ending on Today
  const weekDays = useMemo(() => {
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i - weekOffset * 7);
      const dateStr = formatDateStr(d.getFullYear(), d.getMonth(), d.getDate());
      const { mealStatus } = getMealStatusForDate(dateStr);
      days.push({
        dateStr,
        dayName: d.toLocaleDateString('en-US', { weekday: 'short' }),
        dayNum: d.getDate(),
        isToday: dateStr === todayStr,
        mealStatus,
      });
    }
    return days;
  }, [getMealStatusForDate, todayStr, weekOffset]);

  // Full month grid for expanded view
  const monthGrid = useMemo(() => {
    const { year, month } = viewDate;
    const firstDayOfWeek = new Date(year, month, 1).getDay(); // 0 = Sun
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells = [];

    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push({ empty: true, key: `empty-${i}` });
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = formatDateStr(year, month, day);
      const { mealStatus } = getMealStatusForDate(dateStr);
      cells.push({
        empty: false,
        key: dateStr,
        dateStr,
        dayNum: day,
        isToday: dateStr === todayStr,
        isFuture: dateStr > todayStr,
        mealStatus,
      });
    }

    return cells;
  }, [viewDate, getMealStatusForDate, todayStr]);

  const toggleExpand = () => {
    triggerHaptic('light');
    playClickSound();
    if (!isExpanded) {
      const [y, m] = selectedDate.split('-').map(Number);
      setViewDate({ year: y, month: m - 1 });
      setShowYearMonthPicker(false);
    }
    setIsExpanded((prev) => !prev);
  };

  const todayYear = Number(todayStr.slice(0, 4));
  const todayMonth = Number(todayStr.slice(5, 7)) - 1;
  const isCurrentMonthView = viewDate.year === todayYear && viewDate.month === todayMonth;
  const canGoNextMonth = viewDate.year < todayYear || (viewDate.year === todayYear && viewDate.month < todayMonth);
  const canGoNextYear = viewDate.year < todayYear;

  // Escape / Android Back steps out one level: month picker → month grid → week ribbon
  const stepBack = () => {
    if (showYearMonthPicker) setShowYearMonthPicker(false);
    else setIsExpanded(false);
  };
  useBackClose(isExpanded, stepBack);
  useEffect(() => {
    if (!isExpanded) return undefined;
    const onKeyDown = (e) => { if (e.key === 'Escape') stepBack(); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isExpanded, showYearMonthPicker]);

  const shiftWeek = (delta) => {
    triggerHaptic('light');
    setWeekOffset((w) => Math.max(0, w + delta));
  };

  const shiftMonth = (delta) => {
    if (delta > 0 && !canGoNextMonth) return;
    triggerHaptic('light');
    playClickSound();
    setSlideDir(delta);
    setViewDate((prev) => {
      let nextMonth = prev.month + delta;
      let nextYear = prev.year;
      if (nextMonth < 0) {
        nextMonth = 11;
        nextYear -= 1;
      } else if (nextMonth > 11) {
        nextMonth = 0;
        nextYear += 1;
      }
      return { year: nextYear, month: nextMonth };
    });
  };

  const shiftYear = (delta) => {
    triggerHaptic('light');
    playClickSound();
    setViewDate((prev) => {
      const year = Math.min(todayYear, prev.year + delta);
      return { year, month: year === todayYear ? Math.min(prev.month, todayMonth) : prev.month };
    });
  };

  const handleJumpToday = (e) => {
    e.stopPropagation();
    triggerHaptic('light');
    playClickSound();
    onSelectDate(todayStr);
    setWeekOffset(0);
    const [y, m] = todayStr.split('-').map(Number);
    setViewDate({ year: y, month: m - 1 });
    setShowYearMonthPicker(false);
  };

  // Swipe left/right: weeks in the ribbon, months in the grid. Vertical scrolls are ignored.
  const handleTouchStart = (e) => {
    touchStart.current = showYearMonthPicker && isExpanded
      ? null
      : { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };

  const handleTouchEnd = (e) => {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) <= 48 || Math.abs(dx) <= Math.abs(dy)) return;
    if (isExpanded) shiftMonth(dx < 0 ? 1 : -1);
    else shiftWeek(dx < 0 ? -1 : 1);
  };

  const ribbonDate = weekDays.some((d) => d.dateStr === selectedDate) ? selectedDate : weekDays[6].dateStr;
  const headerMonth = isExpanded ? viewDate.month : Number(ribbonDate.slice(5, 7)) - 1;
  const headerYear = isExpanded ? viewDate.year : Number(ribbonDate.slice(0, 4));
  const isAwayFromToday = !isSelectedToday || (isExpanded ? !isCurrentMonthView : weekOffset > 0);

  return (
    <motion.div
      layout
      onClick={(e) => {
        // A tap on a greyed-out control must not fall through and open the calendar
        if (!isExpanded && !e.target.closest('button')) toggleExpand();
      }}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      transition={{ type: 'spring', stiffness: 360, damping: 32 }}
      style={{ '--glass-tint': '124, 92, 210', background: 'linear-gradient(160deg, rgba(126,92,210,0.13), transparent 55%), linear-gradient(155deg, rgba(0,0,0,0.5), rgba(0,0,0,0.58) 50%, rgba(0,0,0,0.5)), linear-gradient(155deg, rgba(255,255,255,0.04), rgba(255,255,255,0.008) 50%, rgba(255,255,255,0.02))', border: 'none', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.10), inset 0 1.5px 0 rgba(255,255,255,0.32), inset 0 -1.5px 0 rgba(126,92,210,0.33), 0 24px 34px -26px rgba(0,0,0,0.95), 0 8px 16px -12px rgba(0,0,0,0.7)' }}
      className={`hero-card w-full px-4 pt-4 pb-3 rounded-[26px] select-none space-y-2.5 overflow-hidden ${
        !isExpanded ? 'cursor-pointer' : ''
      }`}
    >
      {/* ── Title lives in the card: what this moment of the day is, then the date controls ── */}
      {title && (
        <div className="px-1.5 pb-2 text-center">
          <h1 className="font-display text-[20px] font-semibold tracking-tight text-white leading-tight">{title}</h1>
          {subtitle && <p className="text-[12.5px] mt-0.5 text-zinc-500 font-normal">{subtitle}</p>}
        </div>
      )}

      {/* ── MICRO-HEADER: Month / Year + Native Controls ── */}
      <div
        className="flex items-center justify-between px-1.5 pt-2.5"
        onClick={(e) => {
          if (isExpanded) {
            e.stopPropagation();
          }
        }}
      >
        {/* Left: month label (picks month/year when open) + arrow that only opens and closes */}
        <div className="flex items-center gap-1 min-w-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (!isExpanded) {
                toggleExpand();
              } else {
                triggerHaptic('light');
                playClickSound();
                setShowYearMonthPicker((prev) => !prev);
              }
            }}
            aria-label={isExpanded ? 'Choose month and year' : 'Open calendar'}
            className="flex items-center gap-2 py-1 px-1.5 -ml-1.5 rounded-xl hover:bg-white/[0.05] active:scale-95 transition-all cursor-pointer whitespace-nowrap"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-violet-400" />
            <span className="text-[11px] font-semibold tracking-[0.16em] uppercase text-zinc-300">
              <span className="sm:hidden">{SHORT_MONTHS[headerMonth]}</span>
              <span className="hidden sm:inline">{MONTH_NAMES[headerMonth]}</span>
              {' '}{headerYear}
            </span>
            {isExpanded && (
              <ChevronsUpDown size={12} className={showYearMonthPicker ? 'text-purple-300' : 'text-zinc-500'} />
            )}
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleExpand();
            }}
            aria-label={isExpanded ? 'Close calendar' : 'Open calendar'}
            aria-expanded={isExpanded}
            className="w-7 h-7 shrink-0 rounded-full flex items-center justify-center hover:bg-white/[0.08] active:scale-90 transition-all cursor-pointer"
          >
            <ChevronDown
              size={16}
              className={`text-zinc-400 transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`}
            />
          </button>
        </div>

        {/* Right: Month Stepper (when expanded) + Today / Collapse */}
        <div className="flex items-center gap-1.5">
          {!isExpanded && (
            <div className="flex items-center mr-0.5">
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); shiftWeek(1); }}
                aria-label="Previous week"
                className="w-6 h-6 rounded-full flex items-center justify-center text-zinc-600 hover:text-zinc-300 active:scale-90 transition-all cursor-pointer"
              >
                <ChevronLeft size={14} />
              </button>
              <button
                type="button"
                disabled={weekOffset === 0}
                onClick={(e) => { e.stopPropagation(); shiftWeek(-1); }}
                aria-label="Next week"
                className="w-6 h-6 rounded-full flex items-center justify-center text-zinc-600 hover:text-zinc-300 active:scale-90 transition-all cursor-pointer disabled:opacity-25 disabled:cursor-default"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          )}
          {isExpanded && !showYearMonthPicker && (
            <div className="flex items-center gap-1 mr-1">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  shiftMonth(-1);
                }}
                aria-label="Previous month"
                className="w-7 h-7 rounded-full bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.08] flex items-center justify-center text-zinc-300 active:scale-90 transition-all cursor-pointer"
              >
                <ChevronLeft size={14} />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  shiftMonth(1);
                }}
                disabled={!canGoNextMonth}
                aria-label="Next month"
                className="w-7 h-7 rounded-full bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.08] flex items-center justify-center text-zinc-300 active:scale-90 transition-all cursor-pointer disabled:opacity-25 disabled:pointer-events-none"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          )}

          {isAwayFromToday ? (
            <button
              type="button"
              onClick={handleJumpToday}
              className="flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-purple-500/15 text-purple-200 border border-purple-500/25 active:scale-95 transition-transform cursor-pointer"
            >
              <RotateCcw size={11} />
              <span>Today</span>
            </button>
          ) : isExpanded && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleExpand();
              }}
              className="text-xs text-zinc-400 hover:text-zinc-200 font-medium px-2 py-1 rounded-full hover:bg-white/[0.05] transition-colors cursor-pointer"
            >
              Done
            </button>
          )}
        </div>
      </div>

      {/* ── BODY: Collapsed 7-Day Ribbon OR Expanded Native Month Grid ── */}
      <AnimatePresence mode="wait" initial={false}>
        {!isExpanded ? (
          <motion.div
            key="week-ribbon"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
            className="grid grid-cols-7 gap-x-0.5 md:gap-x-2"
          >
            {weekDays.map((day) => {
              const isSelected = selectedDate === day.dateStr;
              const ring =
                day.mealStatus === 'complete' ? 'border-emerald-400/80'
                : day.mealStatus === 'partial' ? 'border-amber-400/80'
                : day.isToday ? 'border-violet-300/45'
                : 'border-white/[0.10]';
              return (
                <button
                  key={day.dateStr}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    triggerHaptic('light');
                    onSelectDate(day.dateStr);
                  }}
                  className="relative flex flex-col items-center gap-1.5 py-2 rounded-2xl transition-all duration-200 cursor-pointer select-none active:scale-95"
                >
                  <span className={`text-[10px] font-medium tracking-[0.14em] uppercase relative z-10 transition-colors ${isSelected ? 'text-zinc-200' : 'text-zinc-500'}`}>
                    {day.dayName}
                  </span>
                  <span className={`relative z-10 w-9 h-9 rounded-full border-[1.5px] flex items-center justify-center font-display text-[15px] font-semibold tabular-nums transition-all ${ring} ${isSelected ? 'bg-violet-500/25 text-white' : 'text-zinc-300'}`}>
                    {day.dayNum}
                  </span>
                  {isSelected && (
                    <motion.div
                      layoutId="active-date-capsule"
                      className="absolute inset-0 rounded-2xl bg-white/[0.045] border border-white/[0.08] pointer-events-none"
                      transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                    />
                  )}
                </button>
              );
            })}
            <div className="col-span-7 flex items-center justify-center gap-4 pt-1 text-[10px] text-zinc-600">
              <span className="flex items-center gap-1.5"><i className="w-2 h-2 rounded-full border-[1.5px] border-emerald-400/80" />All meals</span>
              <span className="flex items-center gap-1.5"><i className="w-2 h-2 rounded-full border-[1.5px] border-amber-400/80" />Some</span>
              <span className="flex items-center gap-1.5"><i className="w-2 h-2 rounded-full border-[1.5px] border-white/20" />None</span>
            </div>
          </motion.div>
        ) : showYearMonthPicker ? (
          <motion.div
            key="year-month-picker"
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.2 }}
            className="pt-1 pb-2 space-y-3"
          >
            {/* Year Stepper */}
            <div className="flex items-center justify-between px-3 py-2 rounded-2xl bg-white/[0.04] border border-white/[0.07]">
              <button
                type="button"
                onClick={() => shiftYear(-1)}
                className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.12] flex items-center justify-center text-zinc-200 active:scale-90 transition-all cursor-pointer"
                aria-label="Previous year"
              >
                <ChevronLeft size={16} />
              </button>
              <span className="font-display text-lg font-bold tracking-wide text-white tabular-nums">
                {viewDate.year}
              </span>
              <button
                type="button"
                onClick={() => shiftYear(1)}
                disabled={!canGoNextYear}
                className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.12] flex items-center justify-center text-zinc-200 active:scale-90 transition-all cursor-pointer disabled:opacity-25 disabled:pointer-events-none"
                aria-label="Next year"
              >
                <ChevronRight size={16} />
              </button>
            </div>

            {/* 12-Month Grid */}
            <div className="grid grid-cols-4 gap-2">
              {SHORT_MONTHS.map((mName, idx) => {
                const isActiveMonth = viewDate.month === idx;
                return (
                  <button
                    key={mName}
                    type="button"
                    disabled={viewDate.year === todayYear && idx > todayMonth}
                    onClick={() => {
                      triggerHaptic('light');
                      playClickSound();
                      setViewDate((prev) => ({ ...prev, month: idx }));
                      setShowYearMonthPicker(false);
                    }}
                    className={`py-2.5 rounded-2xl text-xs font-semibold tracking-wide transition-all active:scale-95 cursor-pointer disabled:opacity-25 disabled:pointer-events-none ${
                      isActiveMonth
                        ? 'bg-purple-500/25 text-white border border-purple-400/45 shadow-[0_4px_14px_rgba(168,85,247,0.25)]'
                        : 'bg-white/[0.03] hover:bg-white/[0.08] text-zinc-300 border border-white/[0.05]'
                    }`}
                  >
                    {mName}
                  </button>
                );
              })}
            </div>
          </motion.div>
        ) : (
          <motion.div
            key={`month-grid-${viewDate.year}-${viewDate.month}`}
            initial={{ opacity: 0, x: slideDir * 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: slideDir * -24 }}
            transition={{ type: 'spring', stiffness: 380, damping: 32 }}
            className="space-y-1.5 pt-1"
          >
            {/* Weekday Headers */}
            <div className="grid grid-cols-7 gap-1 text-center pb-1">
              {WEEKDAYS.map((wd) => (
                <span
                  key={wd}
                  className="text-[10px] font-bold tracking-wider uppercase text-zinc-500"
                >
                  {wd}
                </span>
              ))}
            </div>

            {/* Month Days Grid */}
            <div className="grid grid-cols-7 gap-1">
              {monthGrid.map((cell) => {
                if (cell.empty) {
                  return <div key={cell.key} className="h-11 md:h-12" />;
                }
                const isSelected = selectedDate === cell.dateStr;
                return (
                  <button
                    key={cell.key}
                    type="button"
                    disabled={cell.isFuture}
                    onClick={(e) => {
                      e.stopPropagation();
                      triggerHaptic('light');
                      playClickSound();
                      onSelectDate(cell.dateStr);
                      setIsExpanded(false);
                    }}
                    className={`relative h-11 md:h-12 rounded-2xl flex flex-col items-center justify-center gap-1 transition-all duration-150 cursor-pointer select-none active:scale-90 disabled:pointer-events-none ${
                      isSelected
                        ? 'text-white'
                        : cell.isToday
                        ? 'text-purple-200 bg-purple-500/10 border border-purple-400/25'
                        : cell.isFuture
                        ? 'text-zinc-600'
                        : 'text-zinc-200 hover:bg-white/[0.05]'
                    }`}
                  >
                    <span
                      className={`font-display text-sm md:text-base font-bold tabular-nums leading-none relative z-10 ${
                        isSelected ? 'text-white' : ''
                      }`}
                    >
                      {cell.dayNum}
                    </span>

                    <StatusDot
                      mealStatus={cell.mealStatus}
                      isToday={cell.isToday}
                      isPast={!cell.isToday && !cell.isFuture}
                      isSelected={isSelected}
                      compact
                    />

                    {isSelected && (
                      <motion.div
                        layoutId="active-date-capsule"
                        className="absolute inset-0 rounded-2xl bg-gradient-to-b from-purple-500/30 via-purple-600/20 to-transparent border border-purple-400/45 shadow-[0_4px_16px_rgba(168,85,247,0.3),inset_0_1px_1px_rgba(255,255,255,0.25)] pointer-events-none"
                        transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function StatusDot({ mealStatus, isToday, isPast = false, isSelected, compact = false }) {
  const sizeClass = compact ? 'w-1.5 h-1.5' : 'w-2 h-2';
  const smallSizeClass = compact ? 'w-1 h-1' : 'w-1.5 h-1.5';

  return (
    <div className="flex items-center justify-center h-2 relative z-10">
      {mealStatus === 'complete' ? (
        <span
          title="All 3 meals logged (Breakfast, Lunch, Dinner)"
          className={`${sizeClass} rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)] ring-1 ring-emerald-300/40`}
        />
      ) : mealStatus === 'partial' ? (
        <span
          title="Some food items logged (Pending all 3 meals)"
          className={`${sizeClass} rounded-full bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.9)] ring-1 ring-amber-300/40`}
        />
      ) : isPast ? (
        <span
          title="Nothing logged"
          className={`${smallSizeClass} rounded-full bg-red-500 shadow-[0_0_6px_rgba(239,68,68,0.7)]`}
        />
      ) : isToday ? (
        <span
          className={`${smallSizeClass} rounded-full ${
            isSelected
              ? 'bg-purple-300 shadow-[0_0_6px_rgba(216,180,254,0.8)]'
              : 'bg-purple-400/60'
          }`}
        />
      ) : (
        <span className={`${smallSizeClass} rounded-full bg-white/15`} />
      )}
    </div>
  );
}
