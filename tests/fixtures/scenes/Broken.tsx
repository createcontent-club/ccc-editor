import React from 'react';
import type {SceneProps} from 'ccc-kit';

/** CI: breaks on purpose while rendering. The video must come out with the template in its place. */
export const Broken: React.FC<SceneProps> = () => {
  throw new Error('broken on purpose');
};
