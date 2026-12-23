import React, {useEffect, useRef, useState} from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {AppIcon} from '@/components/common/AppIcon';
import {useThemeColors} from '@/stores/themeStore';
import {roomBattleApi, type RoomQuizBattle} from '@/api/features.api';
import {SPACING, RADIUS} from '@/constants/theme';

interface Props {
  visible: boolean;
  roomCode: string;
  defaultTopic?: string;
  onClose: () => void;
}

export function RoomQuizBattleModal({visible, roomCode, defaultTopic, onClose}: Props) {
  const colors = useThemeColors();
  const qc = useQueryClient();
  const [topicInput, setTopicInput] = useState(defaultTopic || '');
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const startRef = useRef(Date.now());

  const {data: battle, isLoading} = useQuery<RoomQuizBattle | null>({
    queryKey: ['room-quiz-battle', roomCode],
    queryFn: () => roomBattleApi.getBattle(roomCode),
    enabled: visible && !!roomCode,
    refetchInterval: visible ? 3000 : false,
  });

  useEffect(() => {
    if (battle?.id) {
      startRef.current = Date.now();
    }
  }, [battle?.id]);

  const launchMut = useMutation({
    mutationFn: () => roomBattleApi.launchBattle(roomCode, {topic: topicInput.trim() || defaultTopic}),
    onSuccess: () => {
      setAnswers({});
      qc.invalidateQueries({queryKey: ['room-quiz-battle', roomCode]});
    },
  });

  const submitMut = useMutation({
    mutationFn: () =>
      roomBattleApi.submitBattle(
        roomCode,
        battle!.id,
        answers,
        Math.max(1, Math.round((Date.now() - startRef.current) / 1000)),
      ),
    onSuccess: () => {
      qc.invalidateQueries({queryKey: ['room-quiz-battle', roomCode]});
    },
  });

  const deleteMut = useMutation({
    mutationFn: () => roomBattleApi.deleteBattle(roomCode, battle!.id),
    onSuccess: () => {
      setAnswers({});
      qc.invalidateQueries({queryKey: ['room-quiz-battle', roomCode]});
    },
  });

  const submitted = Boolean(battle?.hasSubmitted);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.sheet, {backgroundColor: colors.BG_SURFACE, borderColor: colors.BG_BORDER}]}>
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <AppIcon name="zap" size={18} color={colors.PRIMARY} />
              <Text style={[styles.title, {color: colors.TEXT_PRIMARY}]}>Live Room Quiz Battle</Text>
            </View>
            <TouchableOpacity onPress={onClose}>
              <AppIcon name="x" size={20} color={colors.TEXT_SECONDARY} />
            </TouchableOpacity>
          </View>

          <View style={styles.launchBar}>
            <TextInput
              value={topicInput}
              onChangeText={setTopicInput}
              placeholder="Battle topic..."
              placeholderTextColor={colors.TEXT_MUTED}
              style={[styles.input, {color: colors.TEXT_PRIMARY, backgroundColor: colors.BG_ELEVATED, borderColor: colors.BG_BORDER}]}
            />
            <TouchableOpacity
              disabled={launchMut.isPending}
              onPress={() => launchMut.mutate()}
              style={[styles.launchBtn, {backgroundColor: colors.PRIMARY}]}>
              <Text style={styles.launchTxt}>
                {launchMut.isPending ? 'Starting...' : battle ? 'New Battle' : 'Start 5-Q Battle'}
              </Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={{flex: 1}} contentContainerStyle={{paddingBottom: 20}}>
            {isLoading ? (
              <ActivityIndicator color={colors.PRIMARY} />
            ) : !battle ? (
              <Text style={[styles.emptyTxt, {color: colors.TEXT_MUTED}]}>
                Launch a synchronized 5-question quiz battle for everyone in the room!
              </Text>
            ) : (
              <>
                <View style={[styles.lbBox, {backgroundColor: colors.BG_ELEVATED, borderColor: colors.BG_BORDER}]}>
                  <View style={{flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6}}>
                    <Text style={[styles.subHead, {color: colors.PRIMARY, marginBottom: 0}]}>Live Leaderboard</Text>
                    <TouchableOpacity onPress={() => deleteMut.mutate()} disabled={deleteMut.isPending}>
                      <AppIcon name="trash-2" size={14} color={colors.DANGER} />
                    </TouchableOpacity>
                  </View>
                  {(battle.leaderboard ?? []).length === 0 ? (
                    <Text style={[styles.emptyTxt, {color: colors.TEXT_MUTED}]}>Waiting for first submission...</Text>
                  ) : (
                    (battle.leaderboard ?? []).map((row: RoomQuizBattle['leaderboard'][number], idx: number) => (
                      <View key={`${row.studentId}-${idx}`} style={styles.lbRow}>
                        <Text style={[styles.lbName, {color: colors.TEXT_PRIMARY}]}>
                          #{row.rank || idx + 1} {row.studentName}
                        </Text>
                        <Text style={[styles.lbScore, {color: colors.PRIMARY}]}>
                          {row.correctCount}/{row.totalQuestions} ({row.scorePercent}%)
                        </Text>
                      </View>
                    ))
                  )}
                </View>

                {(battle.questions ?? []).map((q: RoomQuizBattle['questions'][number], qIdx: number) => {
                  const qKey = String(q.id ?? qIdx + 1);
                  const sel = answers[qKey];
                  return (
                    <View key={`bq-${qKey}-${qIdx}`} style={[styles.qCard, {backgroundColor: colors.BG_ELEVATED, borderColor: colors.BG_BORDER}]}>
                      <Text style={[styles.qTitle, {color: colors.TEXT_PRIMARY}]}>
                        Q{qIdx + 1}. {q.question}
                      </Text>
                      {(q.options ?? []).map((opt: string, oi: number) => {
                        const isPicked = sel === oi;
                        const isRight = submitted && q.correctOptionIndex === oi;
                        return (
                          <TouchableOpacity
                            key={`bopt-${qKey}-${oi}`}
                            disabled={submitted}
                            onPress={() => setAnswers(prev => ({...prev, [qKey]: oi}))}
                            style={[
                              styles.optBtn,
                              {
                                backgroundColor: isRight ? colors.SUCCESS + '22' : isPicked ? colors.PRIMARY + '1F' : colors.BG_SURFACE,
                                borderColor: isRight ? colors.SUCCESS : isPicked ? colors.PRIMARY : colors.BG_BORDER,
                              },
                            ]}>
                            <Text style={[styles.optTxt, {color: colors.TEXT_PRIMARY}]}>{opt}</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  );
                })}

                {!submitted ? (
                  <TouchableOpacity
                    disabled={submitMut.isPending}
                    onPress={() => submitMut.mutate()}
                    style={[styles.submitBtn, {backgroundColor: colors.PRIMARY}]}>
                    <Text style={styles.launchTxt}>
                      {submitMut.isPending ? 'Submitting...' : 'Submit Answers'}
                    </Text>
                  </TouchableOpacity>
                ) : (
                  <Text style={[styles.doneMsg, {color: colors.SUCCESS}]}>
                    Submitted! Your score: {battle.myScorePercent ?? 0}%
                  </Text>
                )}
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'flex-end'},
  sheet: {height: '86%', borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1, padding: SPACING.MD},
  header: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12},
  headerLeft: {flexDirection: 'row', alignItems: 'center', gap: 8},
  title: {fontSize: 16, fontWeight: '800'},
  launchBar: {flexDirection: 'row', gap: 8, marginBottom: 12},
  input: {flex: 1, borderWidth: 1, borderRadius: RADIUS.MD, paddingHorizontal: 10, paddingVertical: 8, fontSize: 13},
  launchBtn: {paddingHorizontal: 14, borderRadius: RADIUS.MD, justifyContent: 'center'},
  launchTxt: {color: '#FFF', fontWeight: '700', fontSize: 12},
  emptyTxt: {fontSize: 13, textAlign: 'center', marginVertical: 16},
  lbBox: {padding: 12, borderRadius: RADIUS.MD, borderWidth: 1, marginBottom: 12},
  subHead: {fontSize: 12, fontWeight: '800', marginBottom: 6},
  lbRow: {flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4},
  lbName: {fontSize: 13, fontWeight: '600'},
  lbScore: {fontSize: 13, fontWeight: '800'},
  qCard: {padding: 12, borderRadius: RADIUS.MD, borderWidth: 1, marginBottom: 10},
  qTitle: {fontSize: 13, fontWeight: '700', marginBottom: 8},
  optBtn: {padding: 9, borderRadius: RADIUS.SM, borderWidth: 1, marginBottom: 6},
  optTxt: {fontSize: 12},
  submitBtn: {paddingVertical: 12, borderRadius: RADIUS.FULL, alignItems: 'center', marginTop: 8},
  doneMsg: {textAlign: 'center', fontWeight: '700', fontSize: 13, marginTop: 10},
});
