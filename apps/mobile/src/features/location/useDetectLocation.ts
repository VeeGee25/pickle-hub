import { useCallback, useState } from 'react';
import type { Location } from '@/features/profile/api';
import { detectLocation } from './detect';

export interface DetectFeedback {
  message: string;
  /** Location access was refused and the system won't ask again: offer the Settings app. */
  openSettings?: boolean;
}

/** Runs device location detection and describes failures in plain language. */
export function useDetectLocation() {
  const [detecting, setDetecting] = useState(false);
  const [feedback, setFeedback] = useState<DetectFeedback | null>(null);

  const detect = useCallback(async (): Promise<Location | null> => {
    setDetecting(true);
    setFeedback(null);
    try {
      const result = await detectLocation();
      switch (result.status) {
        case 'found':
          return result.location;
        case 'denied':
          setFeedback(
            result.canAskAgain
              ? { message: 'Location access was not allowed. You can choose your city below instead.' }
              : {
                  message:
                    'Location access is turned off for Pickle Hub. Turn it on in Settings, or choose your city below.',
                  openSettings: true,
                },
          );
          return null;
        case 'services-off':
          setFeedback({ message: "Your phone's location is turned off. Turn it on, or choose your city below." });
          return null;
        case 'not-matched':
          setFeedback({
            message: result.place
              ? `We couldn't match "${result.place}" to a city or municipality. Search for it below.`
              : "We couldn't work out your city. Search for it below.",
          });
          return null;
      }
    } catch {
      setFeedback({ message: "We couldn't get your location right now. Choose your city below instead." });
      return null;
    } finally {
      setDetecting(false);
    }
  }, []);

  return { detect, detecting, feedback, clearFeedback: () => setFeedback(null) };
}
