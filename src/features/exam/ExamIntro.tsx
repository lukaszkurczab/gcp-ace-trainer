import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { getCertificationExamEntry, type CertificationExamEntry } from "../../application/certification";
import { Button, ErrorState, Icon, Screen, type IconName } from "../../components";
import type { TrackId } from "../../domain";
import { useAppPreferences, useThemedStyles } from "../../preferences";
import { spacing, typography, type AppColors } from "../../theme";

type NewExam = Extract<CertificationExamEntry, { kind: "new" }>;

/** Shown before a new exam: the clock starts only after Start exam. A running exam skips this screen. */
export function ExamIntro({ onLeave, onStart, trackId }: Readonly<{ onLeave: () => void; onStart: () => void; trackId: TrackId }>) {
  const { t } = useTranslation("common");
  const styles = useThemedStyles(createStyles);
  const [exam, setExam] = useState<NewExam | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const onStartRef = useRef(onStart);
  onStartRef.current = onStart;
  useEffect(() => {
    let live = true;
    void getCertificationExamEntry(trackId)
      .then((entry) => {
        if (!live) return;
        if (entry.kind === "running") onStartRef.current();
        else setExam(entry);
      })
      .catch(() => { if (live) setUnavailable(true); });
    return () => { live = false; };
  }, [trackId]);

  if (unavailable) return <Screen edges={["bottom"]}><ErrorState actionLabel={t("Back to practice")} onActionPress={onLeave} title={t("Exam unavailable")} description={t("Exam is unavailable.")} /></Screen>;
  if (!exam) return <Screen edges={["bottom"]}>{null}</Screen>;
  return (
    <Screen
      edges={["bottom"]}
      footer={(
        <View style={styles.actions}>
          <Button onPress={onStart} testID="exam-intro-start">{t("examIntro.start")}</Button>
          <Button onPress={onLeave} testID="exam-intro-leave" variant="ghost">{t("Not now")}</Button>
        </View>
      )}
      footerVariant="sticky"
    >
      <View style={styles.heading}>
        <Text accessibilityRole="header" maxFontSizeMultiplier={2} style={styles.title}>{t("Certification Exam Simulation")}</Text>
        <Text maxFontSizeMultiplier={2} style={styles.length}>{`${t("examIntro.questions", { count: exam.questionCount })} · ${t("examIntro.minutes", { count: exam.durationMinutes })}`}</Text>
      </View>
      <Fact icon="clock-check" text={t("examIntro.clock")} />
      <Fact icon="check" text={t("examIntro.answers")} />
    </Screen>
  );
}

function Fact({ icon, text }: Readonly<{ icon: IconName; text: string }>) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useAppPreferences();
  return <View style={styles.fact}><Icon color={colors.primary} name={icon} size={20} /><Text maxFontSizeMultiplier={2} style={styles.factText}>{text}</Text></View>;
}

const createStyles = (palette: AppColors) => StyleSheet.create({
  actions: { gap: spacing.sm },
  fact: { alignItems: "flex-start", flexDirection: "row", gap: spacing.md },
  factText: { ...typography.body, color: palette.textSecondary, flex: 1 },
  heading: { gap: spacing.sm },
  length: { ...typography.body, color: palette.textPrimary, fontWeight: "600" },
  title: { ...typography.heading, color: palette.textPrimary },
});
