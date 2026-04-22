import { useEffect, useState } from 'react';

export interface GrammarMatch {
  offset: number;
  length: number;
  message: string;
  shortMessage?: string;
  replacements: { value: string }[];
}

export default function useGrammarCheck(
  textValue: string,
  textAreaRef: React.RefObject<HTMLTextAreaElement> | React.MutableRefObject<HTMLTextAreaElement | null>
) {
  const [matches, setMatches] = useState<GrammarMatch[]>([]);

  useEffect(() => {
    if (!textValue || textValue.trim().length === 0) {
      setMatches([]);
      return;
    }

    const timeout = setTimeout(async () => {
      try {
        const response = await fetch('https://api.languagetool.org/v2/check', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: new URLSearchParams({
            text: textValue,
            language: 'en-US',
          }),
        });
        
        const data = await response.json();

        // Bail out if the user has typed since we initiated the request
        if (textAreaRef.current && textAreaRef.current.value !== textValue) {
          return;
        }

        if (data.matches) {
          setMatches(data.matches);
        } else {
          setMatches([]);
        }
      } catch (error) {
        console.error('Grammar check failed:', error);
      }
    }, 750);

    return () => clearTimeout(timeout);
  }, [textValue, textAreaRef]);

  return matches;
}
