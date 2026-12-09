import React, { useState, useEffect, useRef } from 'react';
import { Bot, LayoutGrid, Check, Lock } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '@/lib/utils';
import { triggerHaptic } from '@/lib/haptics';
import { WorkflowStage } from '@/types';
import { StageDefinition } from '@/config/stageRegistry';
import { useTranslation } from 'react-i18next';

interface MobileUnifiedNavigationProps {
  stages: StageDefinition[];
  activeStage: WorkflowStage;
  onStageChange: (id: WorkflowStage) => void;
  isStageUnlocked: (index: number) => boolean;
  isDoctorOpen: boolean;
  onOpenDoctor: () => void;
  isTyping?: boolean;
  isHeavyThinking?: boolean;
  isVisible: boolean;
}

export function MobileUnifiedNavigation({
  stages,
  activeStage,
  onStageChange,
  isStageUnlocked,
  isDoctorOpen,
  onOpenDoctor,
  isTyping,
  isHeavyThinking,
  isVisible
}: MobileUnifiedNavigationProps) {
  const { t } = useTranslation();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    if (isMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isMenuOpen]);

  const activeStageIndex = stages.findIndex(s => s.id === activeStage);
  const activeStageDef = stages[activeStageIndex];
  const ActiveIcon = activeStageDef?.icon || LayoutGrid;

  return (
    <div 
      className={cn(
        "fixed left-1/2 -translate-x-1/2 z-[100] transition-all duration-700 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
        isVisible ? "opacity-100 scale-100" : "translate-y-24 opacity-0 scale-90 pointer-events-none"
      )}
      style={{ 
        bottom: isVisible ? 'calc(0.75rem + env(safe-area-inset-bottom, 0px))' : '-6rem'
      }}
    >
      {/* Stages Menu Popover */}
      <AnimatePresence>
        {isMenuOpen && (
          <motion.div
            ref={menuRef}
            initial={{ opacity: 0, y: 20, scale: 0.95, filter: 'blur(10px)' }}
            animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: 20, scale: 0.95, filter: 'blur(10px)' }}
            className="absolute bottom-full mb-3 left-1/2 -translate-x-1/2 w-[90vw] max-w-[340px] bg-[#161616]/95 backdrop-blur-2xl border border-white/10 rounded-[24px] overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.6)]"
          >
            <div className="p-2 space-y-0.5">
              <p className="px-4 pt-2 pb-1 text-subhead font-medium text-white/45">
                {t('common.steps')}
              </p>
              {stages.map((stage, index) => {
                const Icon = stage.icon;
                const isActive = activeStage === stage.id;
                const isUnlocked = isStageUnlocked(index);
                
                return (
                  <button
                    key={stage.id}
                    onClick={() => {
                      if (isUnlocked) {
                        triggerHaptic('light');
                        onStageChange(stage.id);
                        setIsMenuOpen(false);
                      }
                    }}
                    disabled={!isUnlocked}
                    className={cn(
                      "w-full flex items-center gap-3.5 px-4 py-3 rounded-2xl transition-colors border-none relative overflow-hidden",
                      isActive ? "text-black" : "text-white/80 active:bg-white/10",
                      !isUnlocked && "opacity-30 cursor-not-allowed"
                    )}
                  >
                    {isActive && (
                      <motion.div 
                        layoutId="active-bg"
                        className="absolute inset-0 bg-white"
                        transition={{ type: 'spring', bounce: 0.2, duration: 0.6 }}
                      />
                    )}
                    <Icon className="w-5 h-5 relative z-10 flex-shrink-0" strokeWidth={1.75} />
                    <div className="flex-1 text-left relative z-10">
                      <p className={cn(
                        "text-subhead font-medium leading-none",
                        isActive ? "text-black" : "text-white"
                      )}>
                        {t(`stages.${stage.id}.label`, { defaultValue: stage.id })}
                      </p>
                    </div>
                    <div className="relative z-10">
                      {isActive ? (
                        <Check className="w-4 h-4 text-black" strokeWidth={2.5} />
                      ) : !isUnlocked ? (
                        <Lock className="w-3.5 h-3.5 opacity-40" />
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Tab Pill */}
      <div className="relative">
        <div className="relative flex items-center bg-[#1a1a1a]/90 backdrop-blur-2xl border border-white/10 rounded-full p-1 shadow-[0_12px_32px_rgba(0,0,0,0.5)]">
          {/* Steps Button */}
          <button
            onClick={() => {
              triggerHaptic('light');
              setIsMenuOpen(!isMenuOpen);
            }}
            className={cn(
              "flex-1 flex flex-col items-center justify-center gap-0.5 px-4 h-[52px] rounded-full transition-colors border-none relative overflow-hidden min-w-[128px] whitespace-nowrap",
              isMenuOpen ? "bg-white/10 text-white" : "text-white/75 active:bg-white/10"
            )}
          >
            <ActiveIcon className={cn(
              "w-5 h-5"
            )} strokeWidth={1.75} />
            <span className="text-caption font-medium truncate max-w-[120px]">
              {t(`stages.${activeStageDef?.id}.label`, { defaultValue: activeStageDef?.id || 'Étapes' })}
            </span>
          </button>

          {/* Divider */}
          <div className="w-px h-6 bg-white/10" />

          {/* Script Doctor Button */}
          <button
            onClick={() => {
              triggerHaptic('medium');
              onOpenDoctor();
            }}
            className={cn(
              "flex-1 flex flex-col items-center justify-center gap-0.5 px-4 h-[52px] rounded-full transition-colors border-none relative overflow-hidden min-w-[128px] whitespace-nowrap",
              isDoctorOpen ? "text-white" : "text-white/75 active:bg-white/10",
              (isTyping || isHeavyThinking) && "text-white"
            )}
          >
            <div className="relative">
              <Bot className={cn(
                "w-5 h-5",
                isTyping && "animate-bounce"
              )} strokeWidth={1.75} />
              {(isTyping || isHeavyThinking) && (
                <span className="absolute -top-1 -right-1 w-2 h-2 bg-purple-500 rounded-full animate-pulse shadow-[0_0_12px_rgba(168,85,247,1)]" />
              )}
            </div>
            <span className="text-caption font-medium">Script Docteur</span>
            
            {isHeavyThinking && (
              <motion.div 
                animate={{ opacity: [0.3, 0.6, 0.3] }}
                transition={{ repeat: Infinity, duration: 2 }}
                className="absolute inset-0 bg-gradient-to-r from-purple-500/10 via-transparent to-blue-500/10 pointer-events-none" 
              />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
