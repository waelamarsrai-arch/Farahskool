import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Gamepad2,
  Moon,
  Sun,
  Timer,
  Type as TypeIcon,
  UserCog,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { SplashScreen } from './components/SplashScreen';
import { CurriculumBrowser } from './pages/CurriculumBrowser';
import { LessonStudio } from './pages/LessonStudio';
import { MemoryGamesPage } from './pages/MemoryGamesPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { PomodoroPage, SmartMistakeReviewPage } from './pages/PomodoroAndTools';
import { ProgressDashboard } from './pages/ProgressDashboard';
import { type FontScale, useActiveProfile, useActiveProgress, useAppStore } from './store/useAppStore';
import type { CurriculumLesson, CurriculumSubject } from './types/curriculum';

type ActiveRoute =
  | 'lessons'
  | 'games'
  | 'progress'
  | 'pomodoro'
  | 'mistakes'
  | 'profile_edit'
  | 'profile_switch';

const FONT_SCALES: Array<{ scale: FontScale; label: string }> = [
  { scale: 0.95, label: 'صغير' },
  { scale: 1, label: 'عادي' },
  { scale: 1.12, label: 'كبير' },
  { scale: 1.24, label: 'أكبر' },
];

export default function App() {
  const activeProfile = useActiveProfile();
  const progress = useActiveProgress();
  const {
    darkMode,
    toggleDarkMode,
    fontScale,
    setFontScale,
    reminderEnabled,
    reminderTime,
    splashSoundEnabled,
    toggleSplashSound,
    hasOpenedBefore,
    markAppOpened,
  } = useAppStore();

  const [showSplash, setShowSplash] = useState(true);
  const canSkipSplashRef = useRef(hasOpenedBefore || Boolean(activeProfile));
  const [route, setRoute] = useState<ActiveRoute>('lessons');
  const [activeLessonCtx, setActiveLessonCtx] = useState<{
    subject: CurriculumSubject;
    lesson: CurriculumLesson;
    initialCard?: number;
  } | null>(null);
  const [showAccessibilityBar, setShowAccessibilityBar] = useState(false);
  const [isPlayingGame, setIsPlayingGame] = useState(false);

  const handleSplashFinish = useCallback(() => {
    markAppOpened();
    setShowSplash(false);
  }, [markAppOpened]);

  // Sync Tailwind v4 .dark class and font scale CSS variable on root <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.style.setProperty('--app-font-scale', String(fontScale));
  }, [darkMode, fontScale]);

  // Check daily reminder minute tick when app is open
  useEffect(() => {
    if (!reminderEnabled) return;
    const interval = window.setInterval(() => {
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      if (hhmm === reminderTime && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        new Notification('حان وقت المراجعة الذكية!', {
          body: 'افتح تطبيق تعلم مع فرح لإكمال مراجعتك اليومية والحفاظ على سلسلتك.',
        });
      }
    }, 60000);
    return () => window.clearInterval(interval);
  }, [reminderEnabled, reminderTime]);

  if (showSplash) {
    return (
      <SplashScreen
        studentName={activeProfile?.name}
        canSkip={canSkipSplashRef.current}
        soundEnabled={splashSoundEnabled}
        onFinish={handleSplashFinish}
      />
    );
  }

  if (!activeProfile || route === 'profile_switch') {
    return (
      <>
        <OnboardingPage
          onDone={() => {
            setActiveLessonCtx(null);
            setRoute('lessons');
          }}
        />
        <OfflineIndicator />
      </>
    );
  }

  if (route === 'profile_edit') {
    return (
      <>
        <OnboardingPage
          editingProfile={activeProfile}
          onDone={() => setRoute('lessons')}
        />
        <OfflineIndicator />
      </>
    );
  }

  const openLesson = (
    subject: CurriculumSubject,
    lesson: CurriculumLesson,
    initialCard = 0
  ) => {
    setActiveLessonCtx({ subject, lesson, initialCard });
  };

  const navigate = (next: ActiveRoute) => {
    setIsPlayingGame(false);
    setActiveLessonCtx(null);
    setRoute(next);
  };

  const mistakeCount = Object.keys(progress.mistakes).length;
  const hideChrome = (route === 'games' && isPlayingGame) || Boolean(activeLessonCtx);
  const isFixedLessonsShell = !hideChrome && route === 'lessons';

  return (
    <div
      className={
        hideChrome
          ? 'h-[100dvh] overflow-hidden bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100'
          : isFixedLessonsShell
            ? 'h-[100dvh] overflow-hidden flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100'
            : 'min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-24 md:pb-12'
      }
    >
      {/* Clean 3-Zone Top Bar Contract (hidden during fullscreen game play) */}
      {!hideChrome && (
      <header className="sticky top-0 z-30 h-14 md:h-16 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Single text brand wordmark */}
          <button
            type="button"
            onClick={() => navigate('lessons')}
            className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-emerald-700 dark:text-emerald-400 whitespace-nowrap shrink-0"
          >
            المراجعة الذكية
          </button>

          {/* Zone 2: 5 concise single-line nav links (desktop) */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-slate-600 dark:text-slate-300">
            <button
              type="button"
              onClick={() => navigate('lessons')}
              className={`hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors whitespace-nowrap shrink-0 py-1 ${
                route === 'lessons' && !activeLessonCtx ? 'text-emerald-700 dark:text-emerald-400 underline underline-offset-8' : ''
              }`}
            >
              المواد والدروس
            </button>
            <button
              type="button"
              onClick={() => navigate('games')}
              className={`hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors whitespace-nowrap shrink-0 py-1 ${
                route === 'games' ? 'text-emerald-700 dark:text-emerald-400 underline underline-offset-8' : ''
              }`}
            >
              ألعاب الذاكرة
            </button>
            <button
              type="button"
              onClick={() => navigate('progress')}
              className={`hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors whitespace-nowrap shrink-0 py-1 ${
                route === 'progress' ? 'text-emerald-700 dark:text-emerald-400 underline underline-offset-8' : ''
              }`}
            >
              لوحة التقدم
            </button>
            <button
              type="button"
              onClick={() => navigate('pomodoro')}
              className={`hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors whitespace-nowrap shrink-0 py-1 ${
                route === 'pomodoro' ? 'text-emerald-700 dark:text-emerald-400 underline underline-offset-8' : ''
              }`}
            >
              مؤقت بومودورو
            </button>
            <button
              type="button"
              onClick={() => navigate('mistakes')}
              className={`hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors whitespace-nowrap shrink-0 py-1 tabular-nums ${
                route === 'mistakes' ? 'text-emerald-700 dark:text-emerald-400 underline underline-offset-8' : ''
              }`}
            >
              مراجعة الأخطاء{mistakeCount > 0 ? ` (${mistakeCount})` : ''}
            </button>
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setShowAccessibilityBar((v) => !v)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs sm:text-sm font-bold hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <UserCog className="w-4 h-4" />
              <span>إعدادات وحساب</span>
            </button>
          </div>
        </div>
      </header>
      )}

      {/* Secondary Workspace Controls Bar (Theme, Font Size, PWA Install, Switch Profile) */}
      {!hideChrome && showAccessibilityBar && (
        <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-3">
          <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={toggleDarkMode}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[40px]"
              >
                {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
                <span>{darkMode ? 'الوضع النهاري' : 'الوضع الليلي'}</span>
              </button>

              <button
                type="button"
                onClick={toggleSplashSound}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[40px]"
              >
                {splashSoundEnabled ? (
                  <Volume2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <VolumeX className="w-4 h-4 text-slate-400" />
                )}
                <span>{splashSoundEnabled ? 'صوت الترحيب: مفعّل' : 'صوت الترحيب: متوقف'}</span>
              </button>

              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                <TypeIcon className="w-3.5 h-3.5 mx-1.5 text-slate-500" />
                {FONT_SCALES.map((item) => (
                  <button
                    key={item.scale}
                    type="button"
                    onClick={() => setFontScale(item.scale)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold min-h-[32px] ${
                      fontScale === item.scale
                        ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 shadow-sm'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <PWAInstallButton />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowAccessibilityBar(false);
                  setRoute('profile_edit');
                }}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[40px]"
              >
                تعديل بياناتي
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowAccessibilityBar(false);
                  setRoute('profile_switch');
                }}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 min-h-[40px]"
              >
                تبديل التلميذ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Container */}
      <main
        className={
          hideChrome
            ? 'w-full h-full'
            : isFixedLessonsShell
              ? 'flex-1 min-h-0 w-full max-w-6xl mx-auto px-3 sm:px-6 pt-2.5 pb-16 md:pb-3 flex flex-col overflow-hidden'
              : 'max-w-6xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8'
        }
      >
        {activeLessonCtx ? (
          <LessonStudio
            profile={activeProfile}
            subject={activeLessonCtx.subject}
            lesson={activeLessonCtx.lesson}
            initialCardIndex={activeLessonCtx.initialCard ?? 0}
            onBack={() => setActiveLessonCtx(null)}
            onOpenMistakes={() => navigate('mistakes')}
          />
        ) : route === 'lessons' ? (
          <CurriculumBrowser
            profile={activeProfile}
            onOpenLesson={openLesson}
            onOpenSmartMistakes={() => navigate('mistakes')}
          />
        ) : route === 'games' ? (
          <MemoryGamesPage profile={activeProfile} onPlayingChange={setIsPlayingGame} />
        ) : route === 'progress' ? (
          <ProgressDashboard
            profile={activeProfile}
            onOpenMistakes={() => navigate('mistakes')}
          />
        ) : route === 'pomodoro' ? (
          <PomodoroPage profile={activeProfile} />
        ) : (
          <SmartMistakeReviewPage onBack={() => navigate('lessons')} />
        )}
      </main>

      {/* Mobile Thumb-Zone Bottom Tab Bar (hidden during active gameplay) */}
      {!hideChrome && (
      <nav
        aria-label="التنقل السريع"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 items-center"
      >
        <button
          type="button"
          onClick={() => navigate('lessons')}
          className={`flex flex-col items-center justify-center h-full text-[11px] font-bold ${
            route === 'lessons' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500'
          }`}
        >
          <BookOpen className="w-5 h-5 mb-0.5" />
          <span>الدروس</span>
        </button>

        <button
          type="button"
          onClick={() => navigate('games')}
          className={`flex flex-col items-center justify-center h-full text-[11px] font-bold ${
            route === 'games' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500'
          }`}
        >
          <Gamepad2 className="w-5 h-5 mb-0.5" />
          <span>الألعاب</span>
        </button>

        <button
          type="button"
          onClick={() => navigate('progress')}
          className={`flex flex-col items-center justify-center h-full text-[11px] font-bold ${
            route === 'progress' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500'
          }`}
        >
          <BarChart3 className="w-5 h-5 mb-0.5" />
          <span>تقدمي</span>
        </button>

        <button
          type="button"
          onClick={() => navigate('pomodoro')}
          className={`flex flex-col items-center justify-center h-full text-[11px] font-bold ${
            route === 'pomodoro' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500'
          }`}
        >
          <Timer className="w-5 h-5 mb-0.5" />
          <span>بومودورو</span>
        </button>

        <button
          type="button"
          onClick={() => navigate('mistakes')}
          className={`flex flex-col items-center justify-center h-full text-[11px] font-bold ${
            route === 'mistakes' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500'
          }`}
        >
          <AlertTriangle className="w-5 h-5 mb-0.5" />
          <span>أخطائي ({mistakeCount})</span>
        </button>
      </nav>
      )}

      {!hideChrome && <OfflineIndicator />}
    </div>
  );
}
