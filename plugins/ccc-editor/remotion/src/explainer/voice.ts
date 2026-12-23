// What the engine knows about this video (theme, caption pages, length), for the Stage of both explainer styles.
import {createContext, useContext} from 'react';

export type Voice = {theme: any; pages: any[]; seconds: number};
export const VoiceCtx = createContext<Voice>({theme: null, pages: [], seconds: 1});
export const useVoice = () => useContext(VoiceCtx);
