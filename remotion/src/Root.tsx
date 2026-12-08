import React from "react";
import { Composition } from "remotion";
import { OppauShort, OPPAU_FRAMES } from "./videos/oppau/Bridge";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="OppauShort" component={OppauShort} durationInFrames={OPPAU_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
