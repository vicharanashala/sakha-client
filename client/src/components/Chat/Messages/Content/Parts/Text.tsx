import { memo, useMemo, ReactElement } from 'react';
import { useRecoilValue } from 'recoil';
import MarkdownLite from '~/components/Chat/Messages/Content/MarkdownLite';
import Markdown from '~/components/Chat/Messages/Content/Markdown';
import { useMessageContext, useMessagesOperations } from '~/Providers';
import { cn } from '~/utils';
import store from '~/store';

type TextPartProps = {
  text: string;
  showCursor: boolean;
  isCreatedByUser: boolean;
};

type ContentType =
  | ReactElement<React.ComponentProps<typeof Markdown>>
  | ReactElement<React.ComponentProps<typeof MarkdownLite>>
  | ReactElement;

function extractFollowUpQuestions(text: string): string[] {
  if (!text) {
    return [];
  }

  const sectionMatch = text.match(/follow-up questions\s*:?\s*\n([\s\S]*)/i);
  if (!sectionMatch) {
    return [];
  }

  const lines = sectionMatch[1]
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  const questions = [];
  for (const line of lines) {
    const bulletMatch = line.match(/^[-*•]\s+(.+)/) ?? line.match(/^\d+\.\s+(.+)/);
    if (!bulletMatch) {
      if (questions.length > 0) {
        break;
      }
      continue;
    }

    const value = String(bulletMatch[1] ?? '').trim();
    if (!value || value.length > 160) {
      continue;
    }

    questions.push(value);
    if (questions.length >= 4) {
      break;
    }
  }

  return questions;
}

const TextPart = memo(({ text, isCreatedByUser, showCursor }: TextPartProps) => {
  const { isSubmitting = false, isLatestMessage = false } = useMessageContext();
  const { ask } = useMessagesOperations();
  const enableUserMsgMarkdown = useRecoilValue(store.enableUserMsgMarkdown);
  const showCursorState = useMemo(() => showCursor && isSubmitting, [showCursor, isSubmitting]);
  const followUps = useMemo(() => {
    if (isCreatedByUser) {
      return [];
    }
    return extractFollowUpQuestions(text);
  }, [isCreatedByUser, text]);

  const content: ContentType = useMemo(() => {
    if (!isCreatedByUser) {
      return <Markdown content={text} isLatestMessage={isLatestMessage} />;
    } else if (enableUserMsgMarkdown) {
      return <MarkdownLite content={text} />;
    } else {
      return <>{text}</>;
    }
  }, [isCreatedByUser, enableUserMsgMarkdown, text, isLatestMessage]);

  return (
    <div>
      <div
        className={cn(
          isSubmitting ? 'submitting' : '',
          showCursorState && !!text.length ? 'result-streaming' : '',
          'markdown prose message-content dark:prose-invert light w-full break-words',
          isCreatedByUser && !enableUserMsgMarkdown && 'whitespace-pre-wrap',
          isCreatedByUser ? 'dark:text-gray-20' : 'dark:text-gray-100',
        )}
      >
        {content}
      </div>
      {!isCreatedByUser && followUps.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {followUps.map((question) => (
            <button
              key={question}
              type="button"
              className="rounded-full border border-gray-300 px-3 py-1 text-xs hover:bg-gray-100 dark:border-gray-600 dark:hover:bg-gray-800"
              onClick={() => ask({ text: question })}
            >
              {question}
            </button>
          ))}
        </div>
      )}
    </div>
  );
});

export default TextPart;
