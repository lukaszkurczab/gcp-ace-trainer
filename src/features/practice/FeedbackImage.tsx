import type { ComponentType } from "react";
import { StyleSheet, View } from "react-native";
import type { SvgProps } from "react-native-svg";

import ComplexityLinearVsNested from "../../assets/feedback/complexity-linear-vs-nested.svg";
import { radius } from "../../theme";
import type { FeedbackImageDetail } from "./feedbackDetails";

/** Feedback images shipped with the app; the bank's `image` block carries only the asset id and its alt text. */
const FEEDBACK_IMAGES: Readonly<Record<string, Readonly<{ aspectRatio: number; Svg: ComponentType<SvgProps> }>>> = {
  "algorithms/complexity-linear-vs-nested": { aspectRatio: 720 / 360, Svg: ComplexityLinearVsNested },
};

/** UI-62: the picture with its alt text, or nothing when this app version does not have the asset. */
export function FeedbackImage({ image }: Readonly<{ image: FeedbackImageDetail }>) {
  const asset = Object.hasOwn(FEEDBACK_IMAGES, image.assetId) ? FEEDBACK_IMAGES[image.assetId] : undefined;
  if (!asset) return null;
  return <View accessible accessibilityLabel={image.alt} accessibilityRole="image" style={[styles.image, { aspectRatio: asset.aspectRatio }]} testID={`feedback-image-${image.assetId}`}>
    <asset.Svg height="100%" width="100%" />
  </View>;
}

const styles = StyleSheet.create({ image: { borderRadius: radius.md, overflow: "hidden", width: "100%" } });
