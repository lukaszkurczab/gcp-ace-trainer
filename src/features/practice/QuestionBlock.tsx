import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { Card } from "../../components";
import { spacing } from "../../theme";

/** The question as one card, apart from the answers below it (UI-65). Its heading exists only for screen readers. */
export function QuestionBlock({ action, children, testID }: Readonly<{ action?: ReactNode; children: ReactNode; testID?: string }>) {
  const { t } = useTranslation("common");
  return (
    <Card style={styles.block} testID={testID}>
      <Text accessibilityRole="header" style={styles.screenReaderHeading}>{t("Question")}</Text>
      <View style={styles.row}>
        <View style={styles.content}>{children}</View>
        {action}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  block: { marginBottom: spacing.sm },
  content: { flex: 1, gap: spacing.md },
  row: { alignItems: "flex-start", flexDirection: "row", gap: spacing.md },
  screenReaderHeading: { color: "transparent", height: 1, overflow: "hidden", position: "absolute", width: 1 },
});
