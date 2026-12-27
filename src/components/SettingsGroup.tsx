import { Children, Fragment, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { glassSurface, radius, spacing } from "../theme";
import { useThemedStyles } from "../preferences";
import type { AppColors } from "../theme";
import { SectionLabel } from "./SectionLabel";


type SettingsGroupProps = {
  children: ReactNode;
  dividers?: boolean;
  /** Glass surface around divided rows; give the rows a transparent background. */
  glass?: boolean;
  titleGap?: number;
  title?: string;
};

export function SettingsGroup({ children, dividers = false, glass = false, title, titleGap = spacing.xs }: SettingsGroupProps) {
  const styles = useThemedStyles(createStyles);
  const rows = Children.toArray(children);
  return (
    <View style={[styles.group, { gap: titleGap }]}>
      {title ? <SectionLabel title={title} /> : null}
      <View style={[styles.rows, dividers ? styles.dividedRows : null, glass ? styles.glassRows : null]}>
        {rows.map((row, index) => (
          <Fragment key={`${title ?? "group"}-${index}`}>
            {dividers && index > 0 ? <View style={[styles.divider, glass ? styles.glassDivider : null]} /> : null}
            {row}
          </Fragment>
        ))}
      </View>
    </View>
  );
}

const createStyles = (palette: AppColors) => StyleSheet.create({
  group: {
    gap: spacing.xs,
  },
  rows: {
    gap: spacing.sm,
  },
  dividedRows: {
    backgroundColor: palette.listRow.surface,
    borderColor: palette.border,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 0,
    overflow: "hidden",
  },
  glassRows: glassSurface(palette),
  glassDivider: { backgroundColor: palette.controlBorder },
  divider: {
    backgroundColor: palette.border,
    height: StyleSheet.hairlineWidth,
    width: "100%",
  },
});
