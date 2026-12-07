import { useCallback, useEffect, useState } from 'react';
import {
  AI_ASSIST_CHANGE_EVENT,
  AI_ASSIST_STORAGE_KEY,
  readAiAssistEnabled,
  writeAiAssistEnabled,
} from '../utils/subqClient';

/**
 * Keeps the global AI Assist preference (`framelog_ai_enabled`, default true)
 * synchronized across Fast Input, Profile & Settings, Insights, and WhatsApp EOD controls.
 */
export function useAiAssist(): {
  aiEnabled: boolean;
  setAiEnabled: (next: boolean) => void;
  toggleAiEnabled: () => void;
} {
  const [aiEnabled, setAiEnabledState] = useState<boolean>(() => readAiAssistEnabled());

  useEffect(() => {
    const handleCustom = (ev: Event) => {
      const detail = (ev as CustomEvent<boolean>).detail;
      if (typeof detail === 'boolean') {
        setAiEnabledState(detail);
      } else {
        setAiEnabledState(readAiAssistEnabled());
      }
    };

    const handleStorage = (ev: StorageEvent) => {
      if (ev.key === AI_ASSIST_STORAGE_KEY || ev.key === null) {
        setAiEnabledState(readAiAssistEnabled());
      }
    };

    window.addEventListener(AI_ASSIST_CHANGE_EVENT, handleCustom);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(AI_ASSIST_CHANGE_EVENT, handleCustom);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const setAiEnabled = useCallback((next: boolean) => {
    setAiEnabledState(next);
    writeAiAssistEnabled(next);
  }, []);

  const toggleAiEnabled = useCallback(() => {
    setAiEnabled(!readAiAssistEnabled());
  }, [setAiEnabled]);

  return { aiEnabled, setAiEnabled, toggleAiEnabled };
}
