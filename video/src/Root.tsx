import React from "react";
import { Composition } from "remotion";
import { Film } from "./Film";
import { FPS, DURATION } from "./cues";

export const Root: React.FC = () => (
  <Composition id="Film" component={Film} durationInFrames={DURATION * FPS} fps={FPS} width={1920} height={1080} />
);
