import React from 'react';
import { Composition } from 'remotion';
import { KundalaShort } from './KundalaShort';

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="KundalaShort"
      component={KundalaShort}
      durationInFrames={2270}
      fps={30}
      width={1080}
      height={1920}
    />
  );
};
