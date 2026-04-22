import { memo, useRef, useMemo, useEffect, useState, useCallback } from 'react';
import { useWatch } from 'react-hook-form';
import { Sparkles } from 'lucide-react';
import { TextareaAutosize, TooltipAnchor } from '@librechat/client';
import { useRecoilState, useRecoilValue } from 'recoil';
import { Constants, isAssistantsEndpoint, isAgentsEndpoint } from 'librechat-data-provider';
import { getAllContentText } from '~/utils';
import {
  useChatContext,
  useChatFormContext,
  useAddedChatContext,
  useAssistantsMapContext,
} from '~/Providers';
import type { TMessage } from 'librechat-data-provider';
import {
  useTextarea,
  useAutoSave,
  useLocalize,
  useRequiresKey,
  useHandleKeyUp,
  useQueryParams,
  useSubmitMessage,
  useFocusChatEffect,
  useGrammarCheck,
} from '~/hooks';
import { mainTextareaId, BadgeItem } from '~/common';
import AttachFileChat from './Files/AttachFileChat';
import FileFormChat from './Files/FileFormChat';
import { cn, removeFocusRings } from '~/utils';
import TextareaHeader from './TextareaHeader';
import PromptsCommand from './PromptsCommand';
import AudioRecorder from './AudioRecorder';
import CollapseChat from './CollapseChat';
import StreamAudio from './StreamAudio';
import StopButton from './StopButton';
import SendButton from './SendButton';
import EditBadges from './EditBadges';
import BadgeRow from './BadgeRow';
import Mention from './Mention';
import store from '~/store';

const ChatForm = memo(({ index = 0 }: { index?: number }) => {
  const submitButtonRef = useRef<HTMLButtonElement>(null);
  const textAreaRef = useRef<HTMLTextAreaElement>(null);
  useFocusChatEffect(textAreaRef);
  const localize = useLocalize();

  const [isCollapsed, setIsCollapsed] = useState(false);
  const [, setIsScrollable] = useState(false);
  const [visualRowCount, setVisualRowCount] = useState(1);
  const [isTextAreaFocused, setIsTextAreaFocused] = useState(false);
  const [backupBadges, setBackupBadges] = useState<Pick<BadgeItem, 'id'>[]>([]);

  const SpeechToText = useRecoilValue(store.speechToText);
  const TextToSpeech = useRecoilValue(store.textToSpeech);
  const chatDirection = useRecoilValue(store.chatDirection);
  const automaticPlayback = useRecoilValue(store.automaticPlayback);
  const maximizeChatSpace = useRecoilValue(store.maximizeChatSpace);
  const centerFormOnLanding = useRecoilValue(store.centerFormOnLanding);
  const isTemporary = useRecoilValue(store.isTemporary);

  const [badges, setBadges] = useRecoilState(store.chatBadges);
  const [isEditingBadges, setIsEditingBadges] = useRecoilState(store.isEditingBadges);
  const [showStopButton, setShowStopButton] = useRecoilState(store.showStopButtonByIndex(index));
  const [showPlusPopover, setShowPlusPopover] = useRecoilState(store.showPlusPopoverFamily(index));
  const [showMentionPopover, setShowMentionPopover] = useRecoilState(
    store.showMentionPopoverFamily(index),
  );

  const { requiresKey } = useRequiresKey();
  const methods = useChatFormContext();
  const {
    files,
    setFiles,
    conversation,
    isSubmitting,
    filesLoading,
    newConversation,
    handleStopGenerating,
    getMessages,
    ask,
  } = useChatContext();
  const {
    generateConversation,
    conversation: addedConvo,
    setConversation: setAddedConvo,
  } = useAddedChatContext();
  const assistantMap = useAssistantsMapContext();

  const endpoint = useMemo(
    () => conversation?.endpointType ?? conversation?.endpoint,
    [conversation?.endpointType, conversation?.endpoint],
  );
  const conversationId = useMemo(
    () => conversation?.conversationId ?? Constants.NEW_CONVO,
    [conversation?.conversationId],
  );

  const isRTL = useMemo(
    () => (chatDirection != null ? chatDirection?.toLowerCase() === 'rtl' : false),
    [chatDirection],
  );
  const invalidAssistant = useMemo(
    () =>
      isAssistantsEndpoint(endpoint) &&
      (!(conversation?.assistant_id ?? '') ||
        !assistantMap?.[endpoint ?? '']?.[conversation?.assistant_id ?? '']),
    [conversation?.assistant_id, endpoint, assistantMap],
  );
  const disableInputs = useMemo(
    () => requiresKey || invalidAssistant,
    [requiresKey, invalidAssistant],
  );

  const handleContainerClick = useCallback(() => {
    /** Check if the device is a touchscreen */
    if (window.matchMedia?.('(pointer: coarse)').matches) {
      return;
    }
    textAreaRef.current?.focus();
  }, []);

  const handleFocusOrClick = useCallback(() => {
    if (isCollapsed) {
      setIsCollapsed(false);
    }
  }, [isCollapsed]);

  useAutoSave({
    files,
    setFiles,
    textAreaRef,
    conversationId,
    isSubmitting,
  });

  const { submitMessage, submitPrompt } = useSubmitMessage();

  const handleKeyUp = useHandleKeyUp({
    index,
    textAreaRef,
    setShowPlusPopover,
    setShowMentionPopover,
  });
  const {
    isNotAppendable,
    handlePaste,
    handleKeyDown,
    handleCompositionStart,
    handleCompositionEnd,
  } = useTextarea({
    textAreaRef,
    submitButtonRef,
    setIsScrollable,
    disabled: disableInputs,
  });

  useQueryParams({ textAreaRef });

  const { ref, ...registerProps } = methods.register('text', {
    required: true,
    onChange: useCallback(
      (e: React.ChangeEvent<HTMLTextAreaElement>) =>
        methods.setValue('text', e.target.value, { shouldValidate: true }),
      [methods],
    ),
  });

  const textValue = useWatch({ control: methods.control, name: 'text' });

  const grammarMatches = useGrammarCheck(textValue, textAreaRef);
  const overlayRef = useRef<HTMLDivElement>(null);

  const renderTextWithSquiggles = useCallback((text: string, matches: { offset: number, length: number, message: string }[]) => {
    if (!matches || matches.length === 0) return text;
    const elements: React.ReactNode[] = [];
    let lastIndex = 0;
    
    // Sort matches by offset to ensure proper slicing
    const sortedMatches = [...matches].sort((a, b) => a.offset - b.offset);

    for (const match of sortedMatches) {
      if (match.offset > lastIndex) {
        elements.push(<span key={`t-${lastIndex}`}>{text.substring(lastIndex, match.offset)}</span>);
      }
      elements.push(
        <span 
          key={`m-${match.offset}`} 
          className="underline decoration-red-500 decoration-wavy underline-offset-4 bg-red-500/10 cursor-help" 
          title={match.message}
        >
          {text.substring(match.offset, match.offset + match.length)}
        </span>
      );
      lastIndex = match.offset + match.length;
    }
    if (lastIndex < text.length) {
      elements.push(<span key={`t-${lastIndex}`}>{text.substring(lastIndex)}</span>);
    }
    return elements;
  }, []);

  useEffect(() => {
    if (textAreaRef.current) {
      const style = window.getComputedStyle(textAreaRef.current);
      const lineHeight = parseFloat(style.lineHeight);
      setVisualRowCount(Math.floor(textAreaRef.current.scrollHeight / lineHeight));
    }
  }, [textValue]);

  useEffect(() => {
    if (isEditingBadges && backupBadges.length === 0) {
      setBackupBadges([...badges]);
    }
  }, [isEditingBadges, badges, backupBadges.length]);

  const handleSaveBadges = useCallback(() => {
    setIsEditingBadges(false);
    setBackupBadges([]);
  }, [setIsEditingBadges, setBackupBadges]);

  const handleCancelBadges = useCallback(() => {
    if (backupBadges.length > 0) {
      setBadges([...backupBadges]);
    }
    setIsEditingBadges(false);
    setBackupBadges([]);
  }, [backupBadges, setBadges, setIsEditingBadges]);

  // ── Summarize Button ────────────────────────────────────────────────────────
  // Snapshot of all messages in the current conversation.
  const allChatMessages: TMessage[] = getMessages() ?? [];

  // Build a plain-text transcript from an array of TMessage objects.
  const buildTranscript = useCallback(
    (messages: TMessage[]) =>
      messages
        .map((msg) => {
          const content = getAllContentText(msg);
          if (!content.trim()) return '';
          const sender = msg.sender ?? (msg.isCreatedByUser ? 'You' : 'Assistant');
          return `${sender}: ${content}`;
        })
        .filter(Boolean)
        .join('\n\n'),
    [],
  );

  // Used by canSummarize guard below.
  const chatText = buildTranscript(allChatMessages);

  const SUMMARY_EXCHANGES = 5; // Number of back-and-forth exchanges to include.

  const handleSummarizeClick = useCallback(() => {
    const currentText = methods.getValues('text').trim();

    if (currentText) {
      // ── Case A: user typed something in the textarea ──
      // Summarise that typed text directly; no chat history involved.
      submitMessage({
        text: `Summarize the following recent conversation briefly.\n\n${currentText}`,
      });
      methods.reset();
      return;
    }

    // ── Case B: summarize the last N user turns from chat history ──
    const recentMessages: TMessage[] = [];
    let includedUserTurns = 0;

    for (let index = allChatMessages.length - 1; index >= 0; index -= 1) {
      const message = allChatMessages[index];
      recentMessages.unshift(message);

      if (message.isCreatedByUser) {
        includedUserTurns += 1;
        if (includedUserTurns >= SUMMARY_EXCHANGES) {
          break;
        }
      }
    }

    if (recentMessages.length === 0) return;

    const transcript = buildTranscript(recentMessages);

    // The user-visible label shown in the chat bubble.
    const UI_LABEL = '✨ Summarize the conversation';

    // The actual system-style prompt injected into the LLM call.
    const llmPrompt = `Summarize the following recent conversation briefly.\n\n${transcript}`;

    // Call ask() directly so we can pass:
    //  - text = short UI_LABEL (what appears in the user bubble)
    //  - overrideMessages = slice of recent messages sent as LLM context
    //    (replaces the full thread, preventing the entire history from being re-sent)
    ask(
      { text: UI_LABEL },
      {
        overrideMessages: [
          ...recentMessages,
          // Append a synthetic user message containing the real prompt
          // as the last entry so the LLM sees the instruction.
          {
            ...recentMessages[recentMessages.length - 1],
            text: llmPrompt,
            sender: 'User',
            isCreatedByUser: true,
          } as TMessage,
        ],
      },
    );
    methods.reset();
  }, [methods, submitMessage, ask, allChatMessages, buildTranscript]);

  const canSummarize = !disableInputs && !isNotAppendable && (textValue.trim().length > 0 || chatText.length > 0);

  const isMoreThanThreeRows = visualRowCount > 3;

  const baseClasses = useMemo(
    () =>
      cn(
        'md:py-3.5 m-0 w-full resize-none py-[13px] placeholder-black/50 bg-transparent dark:placeholder-white/50 [&:has(textarea:focus)]:shadow-[0_2px_6px_rgba(0,0,0,.05)]',
        isCollapsed ? 'max-h-[52px]' : 'max-h-[45vh] md:max-h-[55vh]',
        isMoreThanThreeRows ? 'pl-5' : 'px-5',
      ),
    [isCollapsed, isMoreThanThreeRows],
  );

  return (
    <form
      onSubmit={methods.handleSubmit(submitMessage)}
      className={cn(
        'mx-auto flex w-full flex-row gap-3 transition-[max-width] duration-300 sm:px-2',
        maximizeChatSpace ? 'max-w-full' : 'md:max-w-3xl xl:max-w-4xl',
        centerFormOnLanding &&
          (conversationId == null || conversationId === Constants.NEW_CONVO) &&
          !isSubmitting &&
          conversation?.messages?.length === 0
          ? 'transition-all duration-200 sm:mb-28'
          : 'sm:mb-10',
      )}
    >
      <div className="relative flex h-full flex-1 items-stretch md:flex-col">
        <div className={cn('flex w-full items-center', isRTL && 'flex-row-reverse')}>
          {showPlusPopover && !isAssistantsEndpoint(endpoint) && (
            <Mention
              conversation={conversation}
              setShowMentionPopover={setShowPlusPopover}
              newConversation={generateConversation}
              textAreaRef={textAreaRef}
              commandChar="+"
              placeholder="com_ui_add_model_preset"
              includeAssistants={false}
            />
          )}
          {showMentionPopover && (
            <Mention
              conversation={conversation}
              setShowMentionPopover={setShowMentionPopover}
              newConversation={newConversation}
              textAreaRef={textAreaRef}
            />
          )}
          <PromptsCommand index={index} textAreaRef={textAreaRef} submitPrompt={submitPrompt} />
          <div
            onClick={handleContainerClick}
            className={cn(
              'relative flex w-full flex-grow flex-col overflow-hidden rounded-t-3xl border pb-4 text-text-primary transition-all duration-200 sm:rounded-3xl sm:pb-0',
              isTextAreaFocused ? 'shadow-lg' : 'shadow-md',
              isTemporary
                ? 'border-violet-800/60 bg-violet-950/10'
                : 'border-border-light bg-surface-chat',
            )}
          >
            <TextareaHeader addedConvo={addedConvo} setAddedConvo={setAddedConvo} />
            {/* WIP */}
            <EditBadges
              isEditingChatBadges={isEditingBadges}
              handleCancelBadges={handleCancelBadges}
              handleSaveBadges={handleSaveBadges}
              setBadges={setBadges}
            />
            <FileFormChat conversation={conversation} />
            {endpoint && (
              <div className={cn('flex', isRTL ? 'flex-row-reverse' : 'flex-row')}>
                <div className="relative flex-1">
                  <div
                    ref={overlayRef}
                    aria-hidden="true"
                    className={cn(
                      baseClasses,
                      'absolute inset-0 pointer-events-none break-words whitespace-pre-wrap !text-transparent overflow-hidden'
                    )}
                  >
                    {renderTextWithSquiggles(textValue || '', grammarMatches)}
                  </div>
                  <TextareaAutosize
                    {...registerProps}
                    ref={(e) => {
                      ref(e);
                      (textAreaRef as React.MutableRefObject<HTMLTextAreaElement | null>).current =
                        e;
                    }}
                    disabled={disableInputs || isNotAppendable}
                    onPaste={handlePaste}
                    onKeyDown={handleKeyDown}
                    onKeyUp={handleKeyUp}
                    onCompositionStart={handleCompositionStart}
                    onCompositionEnd={handleCompositionEnd}
                    id={mainTextareaId}
                    tabIndex={0}
                    data-testid="text-input"
                    rows={1}
                    onFocus={() => {
                      handleFocusOrClick();
                      setIsTextAreaFocused(true);
                    }}
                    onBlur={setIsTextAreaFocused.bind(null, false)}
                    aria-label={localize('com_ui_message_input')}
                    spellCheck={false}
                    onClick={handleFocusOrClick}
                    onScroll={(e) => {
                      if (overlayRef.current) {
                        overlayRef.current.scrollTop = e.currentTarget.scrollTop;
                      }
                    }}
                    style={{ height: 44, overflowY: 'auto' }}
                    className={cn(
                      baseClasses,
                      removeFocusRings,
                      'scrollbar-hover transition-[max-height] duration-200 disabled:cursor-not-allowed relative z-10 !bg-transparent text-text-primary',
                    )}
                  />
                  {isCollapsed && (
                    <div
                      className="pointer-events-none absolute bottom-0 left-0 right-0 h-10 transition-all duration-200"
                      style={{
                        backdropFilter: 'blur(2px)',
                        WebkitMaskImage: 'linear-gradient(to top, black 15%, transparent 75%)',
                        maskImage: 'linear-gradient(to top, black 15%, transparent 75%)',
                      }}
                    />
                  )}
                </div>
                <div className="flex flex-col items-start justify-start pr-2.5 pt-1.5">
                  <CollapseChat
                    isCollapsed={isCollapsed}
                    isScrollable={isMoreThanThreeRows}
                    setIsCollapsed={setIsCollapsed}
                  />
                </div>
              </div>
            )}
            <div
              className={cn(
                '@container items-between flex gap-2 pb-2',
                isRTL ? 'flex-row-reverse' : 'flex-row',
              )}
            >
              <div className={`${isRTL ? 'mr-2' : 'ml-2'}`}>
                <AttachFileChat conversation={conversation} disableInputs={disableInputs} />
              </div>
              <BadgeRow
                showEphemeralBadges={
                  !!endpoint && !isAgentsEndpoint(endpoint) && !isAssistantsEndpoint(endpoint)
                }
                isSubmitting={isSubmitting}
                conversationId={conversationId}
                onChange={setBadges}
                isInChat={
                  Array.isArray(conversation?.messages) && conversation.messages.length >= 1
                }
              />
              <div className="mx-auto flex" />
              {SpeechToText && (
                <AudioRecorder
                  methods={methods}
                  ask={submitMessage}
                  textAreaRef={textAreaRef}
                  disabled={disableInputs || isNotAppendable}
                  isSubmitting={isSubmitting}
                />
              )}
              <div className={`${isRTL ? 'ml-2' : 'mr-2'}`}>
                <TooltipAnchor
                  description="Click to Summarize"
                  render={
                    <button
                      type="button"
                      aria-label="Click to Summarize"
                      disabled={!canSummarize}
                      className={cn(
                        'rounded-full bg-surface-tertiary p-1.5 text-text-primary transition-all duration-200 hover:bg-surface-secondary disabled:cursor-not-allowed disabled:opacity-40',
                        disableInputs || isNotAppendable || !textValue.trim().length ? 'opacity-40' : '',
                      )}
                      onClick={handleSummarizeClick}
                    >
                      <Sparkles size={20} />
                    </button>
                  }
                />
              </div>
              <div className={`${isRTL ? 'ml-2' : 'mr-2'}`}>
                {isSubmitting && showStopButton ? (
                  <StopButton stop={handleStopGenerating} setShowStopButton={setShowStopButton} />
                ) : (
                  endpoint && (
                    <SendButton
                      ref={submitButtonRef}
                      control={methods.control}
                      disabled={filesLoading || isSubmitting || disableInputs || isNotAppendable}
                    />
                  )
                )}
              </div>
            </div>
            {TextToSpeech && automaticPlayback && <StreamAudio index={index} />}
          </div>
        </div>
      </div>
    </form>
  );
});

export default ChatForm;