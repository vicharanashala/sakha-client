import React from 'react';
import { PinIcon } from '@librechat/client';
import { cn } from '~/utils';

interface ConvoLinkProps {
  isActiveConvo: boolean;
  isPopoverActive: boolean;
  title: string | null;
  onRename: () => void;
  isSmallScreen: boolean;
  localize: (key: any, options?: any) => string;
  isPinned?: boolean;
  children: React.ReactNode;
}

const ConvoLink: React.FC<ConvoLinkProps> = ({
  isActiveConvo,
  isPopoverActive,
  title,
  onRename,
  isSmallScreen,
  localize,
  isPinned,
  children,
}) => {
  return (
    <div
      className={cn(
        'flex grow items-center gap-2 overflow-hidden rounded-lg px-2',
        isActiveConvo || isPopoverActive ? 'bg-surface-active-alt' : '',
      )}
      title={title ?? undefined}
      aria-current={isActiveConvo ? 'page' : undefined}
      style={{ width: '100%' }}
    >
      {children}
      <div
        className="relative flex-1 grow overflow-hidden whitespace-nowrap text-ellipsis"
        onDoubleClick={(e) => {
          if (isSmallScreen) {
            return;
          }
          e.preventDefault();
          e.stopPropagation();
          onRename();
        }}
        aria-label={title || localize('com_ui_untitled')}
      >
        {title || localize('com_ui_untitled')}
      </div>
      <span
        className={cn(
          'relative z-10 mr-0.5 flex h-4 w-4 flex-shrink-0 items-center justify-center text-text-secondary',
          isPinned ? 'visible' : 'invisible',
        )}
      >
        <PinIcon />
      </span>
      <div
        className={cn(
          'pointer-events-none absolute bottom-0 right-0 top-0 w-20 rounded-r-lg bg-gradient-to-l',
          isActiveConvo || isPopoverActive
            ? 'from-surface-active-alt to-transparent'
            : 'from-surface-primary-alt to-transparent',
        )}
        aria-hidden="true"
      />
    </div>
  );
};

export default ConvoLink;
