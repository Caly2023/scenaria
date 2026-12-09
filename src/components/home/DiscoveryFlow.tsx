import { useState, useRef, useEffect, useCallback } from 'react';
import { Bot, User, Check, ArrowRight, ChevronDown, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'motion/react';
import { ExtractedData } from '../../types';
import { cn } from '@/lib/utils';
import { Composer, ComposerDock } from '../ui/Composer';
import { triggerHaptic } from '@/lib/haptics';
import { useAppAuth } from '../../hooks/useAppAuth';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { useDispatch, useSelector } from 'react-redux';
import { RootState } from '../../store';
import { setSession, clearSession as clearReduxSession } from '../../store/discoverySlice';
import { getAuthHeaders } from '../../services/ai/authHeaders';

interface Message {
  id: string;
  role: 'user' | 'model';
  content: string;
}

// Removed local ExtractedData

interface DiscoveryFlowProps {
  initialIdea: string;
  onValidate: (data: ExtractedData) => Promise<void>;
  onCancel: () => void;
  error?: string | null;
  onClearError?: () => void;
}

export function DiscoveryFlow({ initialIdea, onValidate, onCancel, error, onClearError }: DiscoveryFlowProps) {
  const { t } = useTranslation();
  const { user } = useAppAuth();
  const isOnline = useOnlineStatus();
  const dispatch = useDispatch();
  
  const sessionKey = initialIdea.substring(0, 50);
  const persistedSession = useSelector((state: RootState) => state.discovery.sessions[sessionKey]);

  const [messages, setMessages] = useState<Message[]>(persistedSession?.messages || []);
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [extractedData, setExtractedData] = useState<ExtractedData | null>(persistedSession?.extractedData || null);
  const [isSaving, setIsSaving] = useState(false);
  const [isHistoryCollapsed, setIsHistoryCollapsed] = useState(false);
  const [editableExtractedData, setEditableExtractedData] = useState<ExtractedData | null>(persistedSession?.extractedData || null);

  const chatStartedRef = useRef(false);
  const messagesRef = useRef<Message[]>([]);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  const handleSendMessage = useCallback(async (text: string, snapshot?: Message[]) => {
    const base = snapshot ?? messagesRef.current;
    let newMessages = [...base];

    if (text.trim()) {
      const userMsg: Message = {
        id: Date.now().toString(),
        role: 'user',
        content: text,
      };
      newMessages = [...newMessages, userMsg];
      setMessages(newMessages);
      setInputValue('');
    }

    setIsTyping(true);

    try {
      const genkitMessages = newMessages.map((m) => ({
        role: m.role,
        content: [{ text: m.content }],
      }));

      const context = `Analyze this initial story idea and start the discovery process: "${initialIdea}"`;

      let data;
      let lastError = null;
      let attempt = 0;
      const maxRetries = 2; // Mimicking Genkit's retry configuration
      let success = false;

      while (attempt <= maxRetries && !success) {
        try {
          const res = await fetch('/api/genkit/discoveryChat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...(await getAuthHeaders()) },
            body: JSON.stringify({ messages: genkitMessages, context }),
          });

          // Handle non-JSON responses (e.g. Vercel 504 timeouts)
          if (!res.ok) {
            throw new Error(`HTTP error! status: ${res.status}`);
          }

          data = await res.json();

          if (data.error) {
            lastError = data.error;
            throw new Error(data.error);
          }

          success = true; // Request succeeded
        } catch (error) {
          lastError = error;
          attempt++;
          if (attempt <= maxRetries) {
            console.warn(`[DiscoveryChat] Attempt ${attempt} failed, retrying...`, error);
            // Exponential backoff fallback
            await new Promise(r => setTimeout(r, 1500 * Math.pow(2, attempt - 1)));
          }
        }
      }

      if (!success) {
        console.error('[DiscoveryChat] API error after retries:', lastError);
        setMessages((prev) => [
          ...prev,
          {
            id: Date.now().toString(),
            role: 'model',
            content: "Une erreur s'est produite. Veuillez réessayer plus tard.",
          },
        ]);
        return;
      }

      const responseParts: Record<string, unknown>[] = data.message?.content ?? data.parts ?? [];
      let textContent = '';
      let toolCall: { name?: string; input?: unknown; args?: unknown } | null = null;

      for (const part of responseParts) {
        if (part.text) textContent += part.text;
        if (part.toolRequest) toolCall = part.toolRequest;
      }

      if (!textContent && data.text) textContent = data.text;

      if (textContent.trim()) {
        setMessages((prev) => [
          ...prev,
          { id: Date.now().toString(), role: 'model', content: textContent },
        ]);
      }

      if (toolCall && toolCall.name === 'extractProjectData') {
        const extracted = toolCall.input ?? toolCall.args;
        if (extracted) {
          setExtractedData(extracted as ExtractedData);
          setEditableExtractedData(extracted as ExtractedData);
        }
      }
    } catch (error) {
      console.error('[DiscoveryChat] Network error:', error);
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now().toString(),
          role: 'model',
          content: "Une erreur s'est produite. Veuillez réessayer plus tard.",
        },
      ]);
    } finally {
      setIsTyping(false);
    }
  }, [initialIdea]);

  useEffect(() => {
    if (initialIdea && messages.length === 0 && !chatStartedRef.current && !persistedSession) {
      const initialMsgs: Message[] = [{ id: '1', role: 'user', content: initialIdea }];
      setMessages(initialMsgs);
      chatStartedRef.current = true;
      handleSendMessage('', initialMsgs);
    } else if (persistedSession && !chatStartedRef.current) {
      // Sync local state if persisted session exists but not yet loaded
      setMessages(persistedSession.messages);
      setExtractedData(persistedSession.extractedData);
      setEditableExtractedData(persistedSession.extractedData);
      chatStartedRef.current = true;
    }
  }, [initialIdea, messages.length, handleSendMessage, persistedSession]);

  useEffect(() => {
    if (messages.length > 0) {
      dispatch(setSession({ 
        idea: initialIdea, 
        messages, 
        extractedData 
      }));
    }
  }, [messages, extractedData, initialIdea, dispatch]);

  const clearSession = useCallback(() => {
    dispatch(clearReduxSession(initialIdea));
  }, [initialIdea, dispatch]);

  // Keep the latest message in view, whichever element scrolls (the page on
  // phones, the content panel on desktop).
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' });
  }, [messages, extractedData, isTyping]);

  const handleApprove = async () => {
    const dataToSave = editableExtractedData || extractedData;
    if (!dataToSave || isSaving) return;
    setIsSaving(true);
    try {
      await onValidate(dataToSave);
      clearSession(); // Clear on success
    } finally {
      setIsSaving(false);
    }
  };

  const triggerManualSynthesis = () => {
    handleSendMessage("S'il te plaît, génère la synthèse du projet maintenant avec les informations que tu as. Je suis prêt à passer à l'étape suivante.");
  };

  const isComposerLocked = !!extractedData || isTyping || !isOnline;

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="relative z-10 flex w-full flex-1 flex-col selection:bg-[#D4AF37]/30"
    >
      {/* Top actions */}
      <div className="mx-auto flex w-full max-w-3xl items-center justify-between py-1 md:py-2">
        <button 
          type="button"
          onClick={() => {
            triggerHaptic('light');
            clearSession();
            onCancel();
          }}
          className="-ml-1 h-11 border-none bg-transparent px-1 text-[17px] text-white/60 transition-colors active:opacity-60 md:hover:text-white"
        >
          {t('common.cancel')}
        </button>
        <button 
          type="button"
          onClick={() => {
            triggerHaptic('light');
            setIsHistoryCollapsed(!isHistoryCollapsed);
          }}
          aria-expanded={!isHistoryCollapsed}
          className="-mr-1 flex h-11 items-center gap-1 border-none bg-transparent px-1 text-[17px] text-white/60 transition-colors active:opacity-60 md:hover:text-white"
        >
          {isHistoryCollapsed ? t('common.showConversation') : t('common.hideConversation')}
          <ChevronDown className={cn("h-4 w-4 transition-transform duration-300", isHistoryCollapsed && "rotate-180")} />
        </button>
      </div>

      {/* Conversation */}
      <div
        className={cn(
          "mx-auto w-full max-w-3xl flex-1 space-y-6 pt-4 pb-[calc(120px+env(safe-area-inset-bottom))] transition-all duration-700 ease-out md:space-y-10 md:pb-8",
          isHistoryCollapsed ? "opacity-0 translate-y-4 scale-95 pointer-events-none" : "opacity-100 translate-y-0 scale-100"
        )}
      >
        {messages
          .filter((m) => m.content.trim() !== '')
          .map((msg, idx) => (
            <div
              key={msg.id}
              className={cn(
                "flex items-start gap-4 animate-in fade-in slide-in-from-bottom-4 duration-500",
                msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'
              )}
            >
              <div
                className={cn(
                  "w-10 h-10 rounded-full items-center justify-center flex-shrink-0 hidden md:flex",
                  msg.role === 'user'
                    ? 'bg-white/5 border border-white/10'
                    : 'bg-[#D4AF37]/15 text-[#D4AF37]'
                )}
              >
                {msg.role === 'user' ? (
                  user?.photoURL ? (
                    <img src={user.photoURL} alt={user.displayName || "User"} className="w-10 h-10 rounded-full object-cover" />
                  ) : (
                    <User className="w-5 h-5 text-white/60" />
                  )
                ) : (
                  <Bot className="w-5 h-5" />
                )}
              </div>

              <div className={cn(
                "flex flex-col gap-1 w-full",
                msg.role === 'user' ? "items-end max-w-[85%]" : "items-start"
              )}>
                {msg.role === 'user' ? (
                  <UserMessageContent content={msg.content} isInitial={idx === 0} />
                ) : (
                  <div className="text-[17px] md:text-[18px] leading-relaxed text-white/90 whitespace-pre-wrap select-text">
                    {msg.content}
                  </div>
                )}
              </div>
            </div>
          ))}

        {isTyping && (
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-full bg-[#D4AF37]/15 text-[#D4AF37] hidden md:flex items-center justify-center flex-shrink-0">
              <Bot className="w-5 h-5" />
            </div>
            <div className="flex items-center gap-2 h-10">
              <span className="w-2 h-2 bg-[#D4AF37]/50 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
              <span className="w-2 h-2 bg-[#D4AF37]/50 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
              <span className="w-2 h-2 bg-[#D4AF37]/50 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>
          </div>
        )}

        {extractedData && (
          <motion.div 
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-10 space-y-8 border-t border-white/[0.08] pt-10"
          >
            <div className="flex items-start gap-4">
              <Check className="mt-1 h-6 w-6 flex-shrink-0 text-green-400" strokeWidth={2.5} />
              <div>
                <h3 className="text-[22px] md:text-2xl font-semibold text-white tracking-tight">{t('common.synthesisReady')}</h3>
                <p className="text-[15px] text-white/50 mt-1 leading-snug">{t('common.synthesisReadyDesc')}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {editableExtractedData?.metadata && (
                <div className="col-span-full grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(['format', 'genre', 'tone'] as const).map(key => (
                    <label key={key} className="block rounded-2xl bg-white/[0.05] px-4 py-3">
                      <span className="block text-[15px] text-white/50 mb-0.5">{t(`common.${key}`)}</span>
                      <input 
                        type="text"
                        value={String(editableExtractedData.metadata?.[key] || '')}
                        onChange={(e) => setEditableExtractedData({
                          ...editableExtractedData,
                          metadata: { ...editableExtractedData.metadata!, [key]: e.target.value }
                        })}
                        className="w-full !h-auto bg-transparent border-none outline-none text-[17px] text-white/90 capitalize !p-0"
                      />
                    </label>
                  ))}
                </div>
              )}
              
              {editableExtractedData?.logline !== undefined && (
                <label className="block space-y-2">
                  <span className="block text-[15px] text-white/50">Logline</span>
                  <textarea
                    value={editableExtractedData.logline}
                    onChange={(e) => setEditableExtractedData({ ...editableExtractedData, logline: e.target.value })}
                    className="w-full bg-transparent border-l-2 border-[#D4AF37]/40 !pl-4 !py-1 text-[17px] text-white/90 leading-relaxed font-serif italic outline-none resize-none !min-h-[80px]"
                  />
                </label>
              )}

              {editableExtractedData?.synopsis !== undefined && (
                <label className="block space-y-2">
                  <span className="block text-[15px] text-white/50">Synopsis</span>
                  <textarea
                    value={editableExtractedData.synopsis}
                    onChange={(e) => setEditableExtractedData({ ...editableExtractedData, synopsis: e.target.value })}
                    className="w-full bg-transparent !p-0 text-[16px] text-white/70 leading-relaxed outline-none resize-none !min-h-[150px] no-scrollbar"
                  />
                </label>
              )}
            </div>

            {error && (
              <div role="alert" className="flex items-start gap-3 rounded-2xl bg-red-500/10 py-3 pl-4 pr-2">
                <div className="flex-1">
                  <p className="text-[15px] font-semibold text-red-300">{t('common.creationFailed')}</p>
                  <p className="text-[15px] text-red-200/80">{error}</p>
                </div>
                <button 
                  type="button"
                  onClick={onClearError}
                  aria-label={t('common.close')}
                  className="flex h-9 w-9 items-center justify-center rounded-full border-none bg-transparent text-red-300 active:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                triggerHaptic('medium');
                handleApprove();
              }}
              disabled={isSaving}
              className="flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl border-none bg-white text-[17px] font-semibold text-black transition-colors active:bg-white/80 disabled:opacity-70 md:hover:bg-neutral-200"
            >
              {isSaving ? (
                <>
                  <span className="h-5 w-5 animate-spin rounded-full border-2 border-black/15 border-t-black" />
                  {t('common.creatingProject')}
                </>
              ) : (
                <>
                  {t('common.createProject')}
                  <ArrowRight className="h-5 w-5" />
                </>
              )}
            </button>
          </motion.div>
        )}
        <div ref={bottomRef} aria-hidden />
      </div>

      {/* Composer: pinned to the bottom of the screen on phones, of the panel on desktop */}
      {!extractedData && (
        <ComposerDock className="md:sticky md:bottom-0 md:mx-auto md:w-full md:max-w-3xl md:bg-gradient-to-t md:from-background md:from-70% md:to-transparent md:pb-2 md:pt-6">
          {messages.length >= 3 && !isTyping && (
            <button 
              type="button"
              onClick={() => {
                triggerHaptic('light');
                triggerManualSynthesis();
              }}
              disabled={!isOnline}
              className="mb-2 flex h-9 items-center gap-1.5 rounded-full border-none bg-[#D4AF37]/15 px-4 text-[15px] font-medium text-[#D4AF37] transition-colors active:bg-[#D4AF37]/25 disabled:opacity-40 md:hover:bg-[#D4AF37]/25"
            >
              <Check className="h-4 w-4" strokeWidth={2.5} />
              {t('common.synthesize')}
            </button>
          )}
          <Composer
            ref={inputRef}
            value={inputValue}
            onChange={setInputValue}
            onSubmit={() => handleSendMessage(inputValue)}
            placeholder={isOnline ? t('common.refinePlaceholder') : t('common.offlinePlaceholder')}
            disabled={isComposerLocked}
            isSending={isTyping}
          />
        </ComposerDock>
      )}

      {/* Collapsed Placeholder */}
      <AnimatePresence>
        {isHistoryCollapsed && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 flex items-center justify-center pointer-events-none"
          >
            <div className="flex flex-col items-center gap-6">
              <div className="w-28 h-28 rounded-full bg-[#D4AF37]/5 flex items-center justify-center border border-[#D4AF37]/10 relative">
                <Bot className="w-12 h-12 text-[#D4AF37] animate-pulse" />
                <div className="absolute inset-0 rounded-full border border-[#D4AF37]/20 animate-ping opacity-20" />
              </div>
              <p className="text-white/40 text-[15px]">{t('common.assistantIdle')}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function UserMessageContent({ content }: { content: string; isInitial?: boolean }) {
  const { t } = useTranslation();
  const isLong = content.length > 300;
  const [isCollapsed, setIsCollapsed] = useState(isLong);

  return (
    <div className="rounded-[22px] rounded-tr-md bg-white/[0.07] px-4 py-3 text-[17px] leading-relaxed text-white/90 select-text">
      <div className={cn(isCollapsed && "line-clamp-3")}>{content}</div>
      {isLong && (
        <button
          type="button"
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="mt-1.5 flex items-center gap-1 border-none bg-transparent p-0 text-[15px] font-medium text-[#D4AF37]"
        >
          {isCollapsed ? t('common.showMore') : t('common.showLess')}
          <ChevronDown className={cn("h-4 w-4 transition-transform", !isCollapsed && "rotate-180")} />
        </button>
      )}
    </div>
  );
}
