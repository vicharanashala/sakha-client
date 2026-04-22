import React, { forwardRef, useState, useCallback, useMemo, useEffect, useRef } from 'react';
import debounce from 'lodash/debounce';
import { useRecoilState } from 'recoil';
import { Search, X } from 'lucide-react';
import { useLocalize } from '~/hooks';
import { cn } from '~/utils';
import store from '~/store';

type ConversationSearchBarProps = {
  isSmallScreen?: boolean;
};

const ConversationSearchBar = forwardRef((props: ConversationSearchBarProps, ref: React.Ref<HTMLDivElement>) => {
  const localize = useLocalize();
  const { isSmallScreen } = props;

  const [text, setText] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const [showClearIcon, setShowClearIcon] = useState(false);

  const [search, setSearchState] = useRecoilState(store.search);

  const clearText = useCallback(() => {
    setShowClearIcon(false);
    setText('');
    setSearchState((prev) => ({
      ...prev,
      query: '',
      debouncedQuery: '',
      isTyping: false,
    }));
    inputRef.current?.focus();
  }, [setSearchState]);

  const handleKeyUp = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      const { value } = e.target as HTMLInputElement;
      if (e.key === 'Backspace' && value === '') {
        clearText();
      }
    },
    [clearText],
  );

  const debouncedSetDebouncedQuery = useMemo(
    () =>
      debounce((value: string) => {
        setSearchState((prev) => ({ ...prev, debouncedQuery: value, isTyping: false }));
      }, 300),
    [setSearchState],
  );

  const onChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setShowClearIcon(value.length > 0);
    setText(value);
    setSearchState((prev) => ({
      ...prev,
      query: value,
      isTyping: true,
    }));
    debouncedSetDebouncedQuery(value);
  };

  useEffect(() => {
    if (search.query !== text) {
      setText(search.query);
      setShowClearIcon(search.query.length > 0);
    }
  }, [search.query]);

  return (
    <div
      ref={ref}
      className={cn(
        'relative flex h-10 items-center rounded-lg border-none bg-surface-primary-alt pl-3 pr-1 transition-colors focus-within:border-none focus-within:outline-none focus-within:ring-0 focus-within:shadow-none',
        isSmallScreen ? 'mx-1' : 'mx-2',
      )}
    >
      <Search className="h-4 w-4 text-text-secondary" />
      <input
        ref={inputRef}
        type="text"
        value={text}
        onChange={onChange}
        onKeyUp={handleKeyUp}
        placeholder={localize('com_ui_search_conversations')}
        className="w-full bg-transparent px-2 py-1 text-sm text-text-primary placeholder-text-secondary outline-none focus:outline-none focus:ring-0 focus:border-none focus-visible:outline-none focus-visible:ring-0 focus-visible:border-none"
      />
      {showClearIcon && (
        <button
          onClick={clearText}
          className="flex h-6 w-6 items-center justify-center rounded-md text-text-secondary hover:bg-surface-hover hover:text-text-primary"
          type="button"
          aria-label={localize('com_ui_clear_search')}
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
});

ConversationSearchBar.displayName = 'ConversationSearchBar';

export default ConversationSearchBar;