import { Composition } from "remotion";
import { MyComposition } from "./Composition";
import { BridgeShort, BRIDGE_FRAMES } from "./videos/bridge/Bridge";
import { ZanzibarShort, ZANZIBAR_FRAMES } from "./videos/zanzibar/Zanzibar";
import { WishShort, WISH_FRAMES } from "./videos/wish/Wish";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <MyComposition />
      <Composition
        id="BridgeShort"
        component={BridgeShort}
        durationInFrames={BRIDGE_FRAMES}
        fps={30}
        width={1080}
        height={1920}
      />
      <Composition
        id="ZanzibarShort"
        component={ZanzibarShort}
        durationInFrames={ZANZIBAR_FRAMES}
        fps={30}
        width={1080}
        height={1920}
      />
      <Composition
        id="WishShort"
        component={WishShort}
        durationInFrames={WISH_FRAMES}
        fps={30}
        width={1080}
        height={1920}
      />
    </>
  );
};
