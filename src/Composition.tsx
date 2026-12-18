import {
  AbsoluteFill,
  CalculateMetadataFunction,
  Composition,
  Easing,
  Interactive,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

type Props = {};

const calculateMetadata: CalculateMetadataFunction<Props> = () => {
  return {};
};

export const MyComposition = () => {
  return (
    <Composition
      id="TitleCard"
      component={TitleCard}
      durationInFrames={300}
      fps={30}
      width={1920}
      height={1080}
      calculateMetadata={calculateMetadata}
    />
  );
};

export const TitleCard: React.FC<Props> = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  return (
    <AbsoluteFill
      style={{
        background:
          "radial-gradient(circle at 30% 20%, #3b2a8c 0%, #120d2e 55%, #07060f 100%)",
        fontFamily: "Inter, Helvetica, Arial, sans-serif",
      }}
    >
      <AbsoluteFill
        style={{
          justifyContent: "center",
          alignItems: "center",
          padding: 160,
        }}
      >
        <Interactive.Div
          name="Kicker"
          style={{
            color: "#a99cff",
            fontSize: 44,
            fontWeight: 600,
            letterSpacing: 12,
            textTransform: "uppercase",
            opacity: interpolate(frame, [0, 1 * fps], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.bezier(0.16, 1, 0.3, 1),
            }),
            translate: interpolate(frame, [0, 1 * fps], ["0px 30px", "0px 0px"], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.bezier(0.16, 1, 0.3, 1),
            }),
          }}
        >
          Episode 01
        </Interactive.Div>
        <Interactive.Div
          name="Title"
          style={{
            color: "#ffffff",
            fontSize: 160,
            fontWeight: 800,
            lineHeight: 1.05,
            textAlign: "center",
            marginTop: 24,
            scale: interpolate(frame, [0.5 * fps, 2 * fps], [0.6, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.spring({ damping: 12 }),
              output: "perceptual-scale",
            }),
            opacity: interpolate(frame, [0.5 * fps, 1 * fps], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
          }}
        >
          My First Video
        </Interactive.Div>
        <Interactive.Div
          name="Accent line"
          style={{
            width: 480,
            height: 8,
            borderRadius: 4,
            marginTop: 40,
            background: "linear-gradient(90deg, #7c5cff, #ff6ec7)",
            scale: interpolate(frame, [1.5 * fps, 2.5 * fps], ["0 1", "1 1"], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.bezier(0.16, 1, 0.3, 1),
            }),
          }}
        />
        <Interactive.Div
          name="Subtitle"
          style={{
            color: "#d8d3ff",
            fontSize: 64,
            fontWeight: 400,
            marginTop: 40,
            opacity: interpolate(frame, [2.5 * fps, 3.5 * fps], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
            translate: interpolate(frame, [2.5 * fps, 3.5 * fps], ["0px 30px", "0px 0px"], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.bezier(0.16, 1, 0.3, 1),
            }),
          }}
        >
          Made with Remotion and React
        </Interactive.Div>
      </AbsoluteFill>
      <AbsoluteFill
        style={{
          backgroundColor: "#000000",
          opacity: interpolate(frame, [durationInFrames - 30, durationInFrames - 1], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      />
    </AbsoluteFill>
  );
};
