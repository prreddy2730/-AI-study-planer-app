import Animated, {FadeIn, FadeOut, LinearTransition, ReduceMotion} from 'react-native-reanimated';
import {ProgressRing} from '@/components/common/ProgressRing';
import React, {useState, useEffect, useRef} from 'react';
import {
  BackHandler,
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Modal,
  Alert,
  ActivityIndicator,
  RefreshControl,
  Share,
  Linking,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useQueryClient} from '@tanstack/react-query';
import {useRoute, type RouteProp} from '@react-navigation/native';
import {ScreenHeader} from '@/components/common/ScreenHeader';
import {Card} from '@/components/common/Card';
import {AppIcon} from '@/components/common/AppIcon';
import {MarkdownText} from '@/components/ai/MarkdownText';
import {RoomQuizBattleModal} from '@/components/studyTogether/RoomQuizBattleModal';
import {openMobileVideoCallRoom} from '@/utils/nativeStudyTools';
import {useThemeColors} from '@/stores/themeStore';
import {useAuthStore} from '@/stores/authStore';
import {useProfile, useSubjects} from '@/hooks/useStudent';
import {
  useActiveStudyRooms,
  useStudyRoom,
  useStudyRoomMessages,
  useCreateStudyRoom,
  useJoinStudyRoom,
  useLeaveStudyRoom,
  useEndStudyRoom,
  useSendStudyRoomMessage,
} from '@/hooks/useStudyRoom';
import {getErrorMessage} from '@/utils/errorHandler';
import {SPACING, RADIUS} from '@/constants/theme';
import type {SubjectResponse} from '@/types/student.types';
import {
  updateStudyRoom,
  deleteStudyRoom,
  deleteStudyRoomMessage,
  type StudyRoom,
  type StudyRoomMessage,
  type StudyRoomParticipant,
} from '@/api/studyRoom.api';
import {QK} from '@/constants/queryKeys';

function formatCountdown(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function StudyTogetherScreen() {
  const colors = useThemeColors();
  const qc = useQueryClient();
  const route =
    useRoute<
      RouteProp<{StudyTogether: {roomCode?: string} | undefined}, 'StudyTogether'>
    >();
  const storedStudent = useAuthStore(s => s.student);
  const authJwt = useAuthStore(s => s.jwt);
  const {data: profile} = useProfile();
  const student = profile ?? storedStudent;
  const {data: subjects = []} = useSubjects();

  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(null);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Create form state
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('');
  const [customSubject, setCustomSubject] = useState('');
  const [topicInput, setTopicInput] = useState('');
  const [durationMinutes, setDurationMinutes] = useState<number>(50);
  const [maxParticipants, setMaxParticipants] = useState<number>(6);

  // Live room chat & timer state
  const [chatMessage, setChatMessage] = useState('');
  const [askAiMode, setAskAiMode] = useState(false);
  const [showBattleModal, setShowBattleModal] = useState(false);
  const [showEditRoomModal, setShowEditRoomModal] = useState(false);
  const [editRoomTopic, setEditRoomTopic] = useState('');
  const [editRoomDuration, setEditRoomDuration] = useState('50');
  const [savingRoomEdit, setSavingRoomEdit] = useState(false);
  const endMs=useRef(0);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);

  const {
    data: activeRooms = [],
    isLoading: roomsLoading,
    refetch: refetchRooms,
  } = useActiveStudyRooms();

  const {data: liveRoom, isError:roomOffline, refetch:retryRoom} = useStudyRoom(activeRoomCode);
  const {data: roomMessages = [], isError:chatOffline, refetch:retryChat} = useStudyRoomMessages(activeRoomCode);
  const {mutate: createRoom, isPending: isCreating} = useCreateStudyRoom();
  const {mutate: joinRoom, isPending: isJoining} = useJoinStudyRoom();
  const {mutate: leaveRoom, isPending: isLeaving} = useLeaveStudyRoom();
  const {mutate: endRoom, isPending: isEnding} = useEndStudyRoom();
  const {mutate: sendRoomMessage, isPending: isSendingMsg} =
    useSendStudyRoomMessage();

  const handledRouteCodeRef = useRef<string>('');

  useEffect(() => {
    const rawCode = route.params?.roomCode?.trim().toUpperCase();
    if (!rawCode || handledRouteCodeRef.current === rawCode) return;
    handledRouteCodeRef.current = rawCode;
    joinRoom(rawCode, {
      onSuccess: (room: StudyRoom) => {
        setActiveRoomCode(room.roomCode);
      },
      onError: err => Alert.alert('Could Not Join Room', getErrorMessage(err)),
    });
  }, [route.params?.roomCode, joinRoom]);

  useEffect(() => {
    if (!activeRoomCode) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setActiveRoomCode(null);
      return true;
    });
    return () => sub.remove();
  }, [activeRoomCode]);

  useEffect(() => {
    if (liveRoom) {
      endMs.current=Date.now()+(liveRoom.secondsRemaining??0)*1000;
      setRemainingSeconds(liveRoom.secondsRemaining ?? 0);
      if (liveRoom.status === 'COMPLETED' || liveRoom.status === 'EXPIRED') {
        Alert.alert(
          'Session Finished',
          'This study room has ended.',
        );
        setActiveRoomCode(null);
      }
    }
  }, [liveRoom]);

  useEffect(() => {
    if (!activeRoomCode) return;
    const id = setInterval(() => {
      setRemainingSeconds(Math.max(0,Math.round((endMs.current-Date.now())/1000)));
    }, 1000);
    return () => clearInterval(id);
  }, [activeRoomCode]);

  const handleJoinByCode = (codeToJoin?: string) => {
    const clean = (codeToJoin || joinCodeInput).trim().split(/[?#]/)[0].split('/').filter(Boolean).pop()?.toUpperCase();
    if (!clean) {
      Alert.alert('Room Code Required', 'Enter a room code to join.');
      return;
    }
    joinRoom(clean, {
      onSuccess: (room: StudyRoom) => {
        setJoinCodeInput('');
        setActiveRoomCode(room.roomCode);
      },
      onError: err => Alert.alert('Could Not Join Room', getErrorMessage(err)),
    });
  };

  const handleCreateRoom = () => {
    const matchedSub = subjects.find(
      (s: SubjectResponse) => s.id === selectedSubjectId,
    );
    const subjName =
      matchedSub?.subjectName || customSubject.trim() || 'Focused Study';
    createRoom(
      {
        subjectId: matchedSub?.id || undefined,
        subjectName: subjName,
        topic: topicInput.trim() || undefined,
        durationMinutes,
        maxParticipants,
      },
      {
        onSuccess: (room: StudyRoom) => {
          setShowCreateModal(false);
          setTopicInput('');
          setCustomSubject('');
          setActiveRoomCode(room.roomCode);
        },
        onError: err =>
          Alert.alert('Could Not Create Room', getErrorMessage(err)),
      },
    );
  };

  const handleLeave = () => {
    if (!activeRoomCode) return;
    leaveRoom(activeRoomCode, {
      onSuccess: () => setActiveRoomCode(null),
      onError: err => Alert.alert('Error', getErrorMessage(err)),
    });
  };

  const handleEnd = () => {
    if (!activeRoomCode) return;
    Alert.alert(
      'End or Delete Study Room?',
      'Choose to finish the active session or permanently delete the room.',
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Delete Room',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteStudyRoom(activeRoomCode);
              qc.invalidateQueries({queryKey: QK.STUDY_ROOMS});
              setActiveRoomCode(null);
            } catch (err) {
              Alert.alert('Error', getErrorMessage(err));
            }
          },
        },
        {
          text: 'End Room',
          style: 'destructive',
          onPress: () => {
            endRoom(activeRoomCode, {
              onSuccess: () => setActiveRoomCode(null),
              onError: err => Alert.alert('Error', getErrorMessage(err)),
            });
          },
        },
      ],
    );
  };

  const handleSaveRoomEdit = async () => {
    if (!activeRoomCode || savingRoomEdit) return;
    setSavingRoomEdit(true);
    try {
      await updateStudyRoom(activeRoomCode, {
        topic: editRoomTopic.trim() || undefined,
        durationMinutes: Math.max(5, parseInt(editRoomDuration || '50', 10) || 50),
      });
      await Promise.all([
        qc.invalidateQueries({queryKey: QK.STUDY_ROOM(activeRoomCode)}),
        qc.invalidateQueries({queryKey: QK.STUDY_ROOMS}),
      ]);
      setShowEditRoomModal(false);
    } catch (err) {
      Alert.alert('Error', getErrorMessage(err));
    } finally {
      setSavingRoomEdit(false);
    }
  };

  const handleDeleteRoomMsg = async (messageId: string) => {
    if (!activeRoomCode) return;
    try {
      await deleteStudyRoomMessage(activeRoomCode, messageId);
      await qc.invalidateQueries({queryKey: QK.STUDY_ROOM_MESSAGES(activeRoomCode)});
    } catch (err) {
      Alert.alert('Delete Failed', getErrorMessage(err));
    }
  };

  const handleSendRoomMsg = () => {
    const msg = chatMessage.trim();
    if (!msg || !activeRoomCode || isSendingMsg) return;
    setChatMessage('');
    sendRoomMessage(
      {code: activeRoomCode, message: msg, isAi: askAiMode},
      {
        onError: err => {
          setChatMessage(msg);
          Alert.alert('Send Failed', getErrorMessage(err));
        },
      },
    );
  };

  // LIVE STUDY ROOM VIEW
  if (activeRoomCode && liveRoom) {
    const isOwner =
      liveRoom.ownerId === student?.id ||
      liveRoom.participants?.some(
        (p: StudyRoomParticipant) => p.studentId === student?.id && p.isOwner,
      );

    return (
      <SafeAreaView
        style={[styles.container, {backgroundColor: colors.BG_DEEP}]}
        edges={['top']}>
        <ScreenHeader
          title={liveRoom.subjectName || 'Study Room'}
          subtitle={liveRoom.topic || `Host: ${liveRoom.ownerName}`}
          rightElement={
            <View style={styles.roomTopActions}>
              <TouchableOpacity
                onPress={() => setShowBattleModal(true)}
                style={[
                  styles.smallTextBtn,
                  {
                    backgroundColor: colors.PRIMARY + '1F',
                    borderColor: colors.PRIMARY,
                  },
                ]}>
                <Text style={[styles.smallTextBtnTxt, {color: colors.PRIMARY}]}>
                  Quiz Battle
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() =>
                  Share.share({
                    title: `${liveRoom.subjectName} Study Room`,
                    message: `Join my ${liveRoom.subjectName} study room (${liveRoom.roomCode}): http://localhost:3000/study-together/${encodeURIComponent(liveRoom.roomCode)}`,
                  }).catch(() => {})
                }
                style={[
                  styles.smallIconBtn,
                  {
                    backgroundColor: colors.BG_ELEVATED,
                    borderColor: colors.BG_BORDER,
                  },
                ]}>
                <AppIcon name="share-2" size={15} color={colors.PRIMARY} />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleLeave}
                disabled={isLeaving}
                style={[
                  styles.smallTextBtn,
                  {
                    backgroundColor: colors.BG_ELEVATED,
                    borderColor: colors.BG_BORDER,
                  },
                ]}>
                <Text style={[styles.smallTextBtnTxt, {color: colors.TEXT_PRIMARY}]}>
                  Leave
                </Text>
              </TouchableOpacity>
              {isOwner && (
                <>
                  <TouchableOpacity
                    onPress={() => {
                      setEditRoomTopic(liveRoom.topic || '');
                      setEditRoomDuration(String(liveRoom.durationMinutes || 50));
                      setShowEditRoomModal(true);
                    }}
                    style={[
                      styles.smallIconBtn,
                      {
                        backgroundColor: colors.BG_ELEVATED,
                        borderColor: colors.BG_BORDER,
                      },
                    ]}>
                    <AppIcon name="edit-2" size={14} color={colors.PRIMARY} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleEnd}
                    disabled={isEnding}
                    style={[
                      styles.smallTextBtn,
                      {
                        backgroundColor: colors.DANGER + '1E',
                        borderColor: colors.DANGER + '55',
                      },
                    ]}>
                    <Text style={[styles.smallTextBtnTxt, {color: colors.DANGER}]}>
                      End
                    </Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          }
        />

        {/* Synchronized Countdown Banner */}
        <View
          style={[
            styles.timerBanner,
            {
              backgroundColor: colors.BG_SURFACE,
              borderBottomColor: colors.BG_BORDER,
            },
          ]}>
          <View>
            <Text style={[styles.codeBadgeLabel, {color: colors.TEXT_MUTED}]}>
              ROOM CODE
            </Text>
            <Text style={[styles.codeValue, {color: colors.PRIMARY}]}>
              {liveRoom.roomCode}
            </Text>
          </View>
          <View style={styles.timerCenter}>
            <ProgressRing size={43} strokeWidth={4} progress={Math.max(0,100-remainingSeconds*100/Math.max(1,liveRoom.durationMinutes*60))} label=" " />
            <Text style={[styles.timerClock, {color: colors.TEXT_PRIMARY}]}>
              {formatCountdown(remainingSeconds)}
            </Text>
          </View>
          <View style={styles.participantCountPill}>
            <AppIcon name="users" size={13} color={colors.SECONDARY} />
            <Text style={[styles.participantCountTxt, {color: colors.SECONDARY}]}>
              {liveRoom.currentParticipantsCount}/{liveRoom.maxParticipants}
            </Text>
          </View>
        </View>

        <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',backgroundColor:colors.BG_SURFACE,paddingHorizontal:14,paddingVertical:6}}>
          {roomOffline||chatOffline?<TouchableOpacity accessibilityRole="button" onPress={()=>{retryRoom();retryChat()}}>
            <Text accessibilityLiveRegion="polite" style={{color:colors.WARNING}}>Reconnecting · Retry</Text>
          </TouchableOpacity>:<Text style={{color:colors.TEXT_SECONDARY}}>● Connected</Text>}
          <TouchableOpacity
            accessibilityRole="button"
            onPress={async () => {
              const launched = await openMobileVideoCallRoom(
                liveRoom.roomCode,
                authJwt,
                liveRoom.subjectName || liveRoom.roomCode,
              );
              if (!launched) {
                Linking.openURL(
                  'http://localhost:3000/study-together/' + encodeURIComponent(liveRoom.roomCode),
                ).catch(() =>
                  Alert.alert('Cannot open call', 'Use room code ' + liveRoom.roomCode + ' on the web.'),
                );
              }
            }}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              backgroundColor: colors.PRIMARY,
              paddingHorizontal: 14,
              paddingVertical: 8,
              borderRadius: 999,
            }}>
            <AppIcon name="video" size={14} color="#FFFFFF" />
            <Text style={{color:'#FFFFFF',fontWeight:'800',fontSize:12}}>Join Audio &amp; Video</Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity
          onPress={() => setShowBattleModal(true)}
          activeOpacity={0.85}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginHorizontal: 14,
            marginVertical: 8,
            paddingHorizontal: 14,
            paddingVertical: 11,
            borderRadius: 14,
            backgroundColor: colors.PRIMARY + '1F',
            borderWidth: 1,
            borderColor: colors.PRIMARY,
          }}>
          <View style={{flexDirection: 'row', alignItems: 'center', gap: 8}}>
            <AppIcon name="zap" size={16} color={colors.PRIMARY} />
            <Text style={{color: colors.PRIMARY, fontWeight: '800', fontSize: 13}}>
              Live 5-Question Quiz Battle &amp; Leaderboard
            </Text>
          </View>
          <AppIcon name="chevron-right" size={16} color={colors.PRIMARY} />
        </TouchableOpacity>
        {/* Participants Strip */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={[
            styles.participantsBar,
            {
              backgroundColor: colors.BG_ELEVATED,
              borderBottomColor: colors.BG_BORDER,
            },
          ]}
          contentContainerStyle={styles.participantsContent}>
          {(liveRoom.participants || []).map((p: StudyRoomParticipant) => (
            <Animated.View entering={FadeIn.duration(220).reduceMotion(ReduceMotion.System)}
              exiting={FadeOut.duration(160).reduceMotion(ReduceMotion.System)}
              layout={LinearTransition.duration(210).reduceMotion(ReduceMotion.System)}
              key={p.id}
              style={[
                styles.participantChip,
                {
                  backgroundColor: colors.BG_SURFACE,
                  borderColor: p.isOwner ? colors.PRIMARY + '66' : colors.BG_BORDER,
                },
              ]}>
              <AppIcon
                name={p.isOwner ? 'award' : 'user'}
                size={12}
                color={p.isOwner ? colors.PRIMARY : colors.TEXT_SECONDARY}
              />
              <Text
                style={[styles.participantName, {color: colors.TEXT_PRIMARY}]}>
                {p.studentName}
              </Text>
            </Animated.View>
          ))}
        </ScrollView>

        {/* Room Messages */}
        <ScrollView
          style={{flex: 1}}
          contentContainerStyle={styles.chatScrollContent}>
          {roomMessages.length === 0 ? (
            <View style={styles.emptyChatBox}>
              <AppIcon name="message-circle" size={28} color={colors.TEXT_MUTED} />
              <Text style={[styles.emptyChatText, {color: colors.TEXT_MUTED}]}>
                Welcome to the live focus room. Share goals with peers or toggle Ask AI for help.
              </Text>
            </View>
          ) : (
            roomMessages.map((msg: StudyRoomMessage) => {
              const isMine = msg.senderId === student?.id && !msg.isAi;
              return (
                <View
                  key={msg.id}
                  style={[
                    styles.roomMsgBubble,
                    msg.isAi
                      ? {
                          backgroundColor: colors.PRIMARY + '16',
                          borderColor: colors.PRIMARY + '44',
                          alignSelf: 'flex-start',
                        }
                      : isMine
                      ? {
                          backgroundColor: colors.PRIMARY,
                          borderColor: colors.PRIMARY,
                          alignSelf: 'flex-end',
                        }
                      : {
                          backgroundColor: colors.BG_SURFACE,
                          borderColor: colors.BG_BORDER,
                          alignSelf: 'flex-start',
                        },
                  ]}>
                  <View style={{flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8}}>
                    <Text
                      style={[
                        styles.roomMsgSender,
                        {
                          color: isMine
                            ? '#E2E8F0'
                            : msg.isAi
                            ? colors.PRIMARY
                            : colors.TEXT_MUTED,
                        },
                      ]}>
                      {msg.isAi ? 'AI Study Assistant' : msg.senderName}
                    </Text>
                    {(isOwner || isMine) && (
                      <TouchableOpacity onPress={() => handleDeleteRoomMsg(msg.id)}>
                        <AppIcon name="trash-2" size={12} color={isMine ? '#FECACA' : colors.DANGER} />
                      </TouchableOpacity>
                    )}
                  </View>
                  <MarkdownText content={msg.message} isUser={isMine} />
                </View>
              );
            })
          )}
        </ScrollView>

        {/* Chat Input + Ask AI Toggle */}
        <View
          style={[
            styles.roomInputWrap,
            {
              backgroundColor: colors.BG_SURFACE,
              borderTopColor: colors.BG_BORDER,
            },
          ]}>
          <TouchableOpacity
            onPress={() => setAskAiMode(v => !v)}
            style={[
              styles.aiTogglePill,
              {
                backgroundColor: askAiMode
                  ? colors.PRIMARY
                  : colors.BG_ELEVATED,
                borderColor: askAiMode ? colors.PRIMARY : colors.BG_BORDER,
              },
            ]}>
            <AppIcon
              name="cpu"
              size={13}
              color={askAiMode ? colors.TEXT_INVERSE : colors.TEXT_SECONDARY}
            />
            <Text
              style={[
                styles.aiToggleTxt,
                {
                  color: askAiMode
                    ? colors.TEXT_INVERSE
                    : colors.TEXT_SECONDARY,
                },
              ]}>
              @AI
            </Text>
          </TouchableOpacity>
          <TextInput
            style={[
              styles.roomInput,
              {
                backgroundColor: colors.BG_ELEVATED,
                color: colors.TEXT_PRIMARY,
                borderColor: colors.BG_BORDER,
              },
            ]}
            placeholder={
              askAiMode
                ? 'Ask AI Tutor a question for the room...'
                : 'Message study partners...'
            }
            placeholderTextColor={colors.TEXT_MUTED}
            value={chatMessage}
            onChangeText={setChatMessage}
          />
          <TouchableOpacity
            onPress={handleSendRoomMsg}
            disabled={!chatMessage.trim() || isSendingMsg}
            style={[
              styles.roomSendBtn,
              {backgroundColor: colors.PRIMARY},
              (!chatMessage.trim() || isSendingMsg) && {opacity: 0.45},
            ]}>
            <AppIcon name="send" size={16} color={colors.TEXT_INVERSE} />
          </TouchableOpacity>
        </View>
        <RoomQuizBattleModal
          visible={showBattleModal}
          roomCode={liveRoom.roomCode}
          defaultTopic={liveRoom.topic || liveRoom.subjectName}
          onClose={() => setShowBattleModal(false)}
        />
        <Modal
          visible={showEditRoomModal}
          transparent
          animationType="fade"
          onRequestClose={() => setShowEditRoomModal(false)}>
          <View style={{flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'center', padding: 20}}>
            <View style={{backgroundColor: colors.BG_SURFACE, borderRadius: RADIUS.LG, padding: SPACING.LG, borderWidth: 1, borderColor: colors.BG_BORDER}}>
              <Text style={{fontSize: 16, fontWeight: '700', color: colors.TEXT_PRIMARY, marginBottom: 10}}>
                Edit Study Room
              </Text>
              <TextInput
                value={editRoomTopic}
                onChangeText={setEditRoomTopic}
                placeholder="Room topic"
                placeholderTextColor={colors.TEXT_MUTED}
                style={{borderWidth: 1, borderColor: colors.BG_BORDER, backgroundColor: colors.BG_ELEVATED, color: colors.TEXT_PRIMARY, borderRadius: RADIUS.MD, paddingHorizontal: 12, paddingVertical: 9, marginBottom: 10}}
              />
              <TextInput
                value={editRoomDuration}
                onChangeText={setEditRoomDuration}
                keyboardType="numeric"
                placeholder="Duration minutes"
                placeholderTextColor={colors.TEXT_MUTED}
                style={{borderWidth: 1, borderColor: colors.BG_BORDER, backgroundColor: colors.BG_ELEVATED, color: colors.TEXT_PRIMARY, borderRadius: RADIUS.MD, paddingHorizontal: 12, paddingVertical: 9, marginBottom: 14}}
              />
              <View style={{flexDirection: 'row', justifyContent: 'flex-end', gap: 10}}>
                <TouchableOpacity onPress={() => setShowEditRoomModal(false)} style={{paddingHorizontal: 14, paddingVertical: 8}}>
                  <Text style={{color: colors.TEXT_SECONDARY}}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  disabled={savingRoomEdit}
                  onPress={handleSaveRoomEdit}
                  style={{paddingHorizontal: 16, paddingVertical: 8, borderRadius: RADIUS.FULL, backgroundColor: colors.PRIMARY}}>
                  <Text style={{color: '#FFF', fontWeight: '700'}}>{savingRoomEdit ? 'Saving...' : 'Save'}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    );
  }

  // LOBBY VIEW
  return (
    <SafeAreaView
      style={[styles.container, {backgroundColor: colors.BG_DEEP}]}
      edges={['top']}>
      <ScreenHeader
        title="Study Together"
        subtitle="Focused peer countdown rooms & shared AI help"
        showBack
        rightElement={
          <TouchableOpacity
            onPress={() => setShowCreateModal(true)}
            style={[styles.createBtn, {backgroundColor: colors.PRIMARY}]}>
            <AppIcon name="plus" size={15} color={colors.TEXT_INVERSE} />
            <Text style={[styles.createBtnTxt, {color: colors.TEXT_INVERSE}]}>
              Create
            </Text>
          </TouchableOpacity>
        }
      />

      <ScrollView
        contentContainerStyle={styles.lobbyScroll}
        refreshControl={
          <RefreshControl
            refreshing={roomsLoading}
            onRefresh={refetchRooms}
            tintColor={colors.PRIMARY}
          />
        }>
        {/* Join by Code Card */}
        <Card style={styles.joinCard}>
          <Text style={[styles.sectionHeading, {color: colors.TEXT_PRIMARY}]}>
            Join by Room Code
          </Text>
          <View style={styles.joinRow}>
            <TextInput
              style={[
                styles.codeInput,
                {
                  backgroundColor: colors.BG_ELEVATED,
                  color: colors.TEXT_PRIMARY,
                  borderColor: colors.BG_BORDER,
                },
              ]}
              placeholder="Room code or invite link"
              placeholderTextColor={colors.TEXT_MUTED}
              autoCapitalize="characters"
              value={joinCodeInput}
              onChangeText={setJoinCodeInput}
            />
            <TouchableOpacity
              onPress={() => handleJoinByCode()}
              disabled={isJoining}
              style={[styles.joinBtn, {backgroundColor: colors.PRIMARY}]}>
              {isJoining ? (
                <ActivityIndicator size="small" color={colors.TEXT_INVERSE} />
              ) : (
                <Text style={[styles.joinBtnTxt, {color: colors.TEXT_INVERSE}]}>
                  Join
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </Card>

        {/* Active Public Rooms */}
        <View style={styles.roomsHeader}>
          <Text style={[styles.sectionHeading, {color: colors.TEXT_PRIMARY}]}>
            Active Study Rooms ({activeRooms.length})
          </Text>
        </View>

        {roomsLoading && activeRooms.length === 0 ? (
          <ActivityIndicator
            size="small"
            color={colors.PRIMARY}
            style={{marginTop: SPACING.LG}}
          />
        ) : activeRooms.length === 0 ? (
          <Card style={styles.emptyLobbyCard}>
            <AppIcon name="users" size={32} color={colors.TEXT_MUTED} />
            <Text style={[styles.emptyTitle, {color: colors.TEXT_PRIMARY}]}>
              No live study rooms right now
            </Text>
            <Text style={[styles.emptySub, {color: colors.TEXT_SECONDARY}]}>
              Start a 50-minute focus session and share the code with classmates.
            </Text>
            <TouchableOpacity
              onPress={() => setShowCreateModal(true)}
              style={[styles.emptyCta, {backgroundColor: colors.PRIMARY}]}>
              <Text style={[styles.emptyCtaTxt, {color: colors.TEXT_INVERSE}]}>
                Create a Focus Room
              </Text>
            </TouchableOpacity>
          </Card>
        ) : (
          activeRooms.map((room: StudyRoom) => (
            <Card key={room.id} style={styles.roomCard}>
              <View style={styles.roomCardTop}>
                <View style={{flex: 1}}>
                  <Text
                    style={[styles.roomSubject, {color: colors.TEXT_PRIMARY}]}>
                    {room.subjectName}
                  </Text>
                  {room.topic ? (
                    <Text
                      style={[
                        styles.roomTopic,
                        {color: colors.TEXT_SECONDARY},
                      ]}>
                      {room.topic}
                    </Text>
                  ) : null}
                </View>
                <View
                  style={[
                    styles.roomCodePill,
                    {
                      backgroundColor: colors.PRIMARY + '1A',
                      borderColor: colors.PRIMARY + '44',
                    },
                  ]}>
                  <Text
                    style={[styles.roomCodePillTxt, {color: colors.PRIMARY}]}>
                    {room.roomCode}
                  </Text>
                </View>
              </View>

              <View style={styles.roomMetaRow}>
                <View style={styles.roomMetaItem}>
                  <AppIcon name="user" size={12} color={colors.TEXT_MUTED} />
                  <Text
                    style={[styles.roomMetaTxt, {color: colors.TEXT_MUTED}]}>
                    {room.ownerName}
                  </Text>
                </View>
                <View style={styles.roomMetaItem}>
                  <AppIcon name="clock" size={12} color={colors.TEXT_MUTED} />
                  <Text
                    style={[styles.roomMetaTxt, {color: colors.TEXT_MUTED}]}>
                    {Math.ceil((room.secondsRemaining ?? 0) / 60)}m left
                  </Text>
                </View>
                <View style={styles.roomMetaItem}>
                  <AppIcon name="users" size={12} color={colors.SECONDARY} />
                  <Text
                    style={[styles.roomMetaTxt, {color: colors.SECONDARY}]}>
                    {room.currentParticipantsCount}/{room.maxParticipants}
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                onPress={() => handleJoinByCode(room.roomCode)}
                disabled={isJoining}
                style={[
                  styles.enterRoomBtn,
                  {backgroundColor: colors.PRIMARY},
                ]}>
                <Text
                  style={[
                    styles.enterRoomBtnTxt,
                    {color: colors.TEXT_INVERSE},
                  ]}>
                  Enter Focus Room
                </Text>
              </TouchableOpacity>
            </Card>
          ))
        )}
      </ScrollView>

      {/* Create Room Modal */}
      <Modal
        visible={showCreateModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowCreateModal(false)}>
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalSheet,
              {
                backgroundColor: colors.BG_SURFACE,
                borderColor: colors.BG_BORDER,
              },
            ]}>
            <View
              style={[
                styles.modalHeader,
                {borderBottomColor: colors.BG_BORDER},
              ]}>
              <Text style={[styles.modalTitle, {color: colors.TEXT_PRIMARY}]}>
                Start a Study Room
              </Text>
              <TouchableOpacity onPress={() => setShowCreateModal(false)}>
                <AppIcon name="x" size={18} color={colors.TEXT_MUTED} />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.modalForm}>
              <Text style={[styles.formLabel, {color: colors.TEXT_SECONDARY}]}>
                Subject
              </Text>
              {subjects.length > 0 && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.subjectChips}>
                  {subjects.map((sub: SubjectResponse) => {
                    const active = selectedSubjectId === sub.id;
                    return (
                      <TouchableOpacity
                        key={sub.id}
                        onPress={() =>
                          setSelectedSubjectId(active ? '' : sub.id)
                        }
                        style={[
                          styles.chipOption,
                          {
                            backgroundColor: active
                              ? colors.PRIMARY
                              : colors.BG_ELEVATED,
                            borderColor: active
                              ? colors.PRIMARY
                              : colors.BG_BORDER,
                          },
                        ]}>
                        <Text
                          style={[
                            styles.chipOptionTxt,
                            {
                              color: active
                                ? colors.TEXT_INVERSE
                                : colors.TEXT_PRIMARY,
                            },
                          ]}>
                          {sub.subjectName}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              )}

              {!selectedSubjectId && (
                <TextInput
                  style={[
                    styles.modalInput,
                    {
                      backgroundColor: colors.BG_ELEVATED,
                      color: colors.TEXT_PRIMARY,
                      borderColor: colors.BG_BORDER,
                    },
                  ]}
                  placeholder="Or type custom subject name..."
                  placeholderTextColor={colors.TEXT_MUTED}
                  value={customSubject}
                  onChangeText={setCustomSubject}
                />
              )}

              <Text style={[styles.formLabel, {color: colors.TEXT_SECONDARY}]}>
                Focus Topic (Optional)
              </Text>
              <TextInput
                style={[
                  styles.modalInput,
                  {
                    backgroundColor: colors.BG_ELEVATED,
                    color: colors.TEXT_PRIMARY,
                    borderColor: colors.BG_BORDER,
                  },
                ]}
                placeholder="e.g. Organic Reactions Ch. 4 Practice"
                placeholderTextColor={colors.TEXT_MUTED}
                value={topicInput}
                onChangeText={setTopicInput}
              />

              <Text style={[styles.formLabel, {color: colors.TEXT_SECONDARY}]}>
                Timer Duration
              </Text>
              <View style={styles.optionRow}>
                {[25, 45, 50, 90].map(mins => {
                  const active = durationMinutes === mins;
                  return (
                    <TouchableOpacity
                      key={mins}
                      onPress={() => setDurationMinutes(mins)}
                      style={[
                        styles.chipOption,
                        {
                          backgroundColor: active
                            ? colors.PRIMARY
                            : colors.BG_ELEVATED,
                          borderColor: active
                            ? colors.PRIMARY
                            : colors.BG_BORDER,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.chipOptionTxt,
                          {
                            color: active
                              ? colors.TEXT_INVERSE
                              : colors.TEXT_PRIMARY,
                          },
                        ]}>
                        {mins}m
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[styles.formLabel, {color: colors.TEXT_SECONDARY}]}>
                Room Size
              </Text>
              <View style={styles.optionRow}>
                {[2, 4, 6, 8].map(cap => {
                  const active = maxParticipants === cap;
                  return (
                    <TouchableOpacity
                      key={cap}
                      onPress={() => setMaxParticipants(cap)}
                      style={[
                        styles.chipOption,
                        {
                          backgroundColor: active
                            ? colors.PRIMARY
                            : colors.BG_ELEVATED,
                          borderColor: active
                            ? colors.PRIMARY
                            : colors.BG_BORDER,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.chipOptionTxt,
                          {
                            color: active
                              ? colors.TEXT_INVERSE
                              : colors.TEXT_PRIMARY,
                          },
                        ]}>
                        {cap} Peers
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <TouchableOpacity
                onPress={handleCreateRoom}
                disabled={isCreating}
                style={[
                  styles.submitCreateBtn,
                  {backgroundColor: colors.PRIMARY},
                ]}>
                {isCreating ? (
                  <ActivityIndicator size="small" color={colors.TEXT_INVERSE} />
                ) : (
                  <Text
                    style={[
                      styles.submitCreateTxt,
                      {color: colors.TEXT_INVERSE},
                    ]}>
                    Launch Study Room
                  </Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1},
  lobbyScroll: {padding: SPACING.MD, paddingBottom: 112, gap: SPACING.MD},
  createBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.FULL,
  },
  createBtnTxt: {fontSize: 12, fontWeight: '700'},
  joinCard: {gap: SPACING.SM},
  sectionHeading: {fontSize: 15, fontWeight: '800'},
  joinRow: {flexDirection: 'row', gap: SPACING.SM, alignItems: 'center'},
  codeInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: RADIUS.MD,
    paddingHorizontal: SPACING.MD,
    paddingVertical: 10,
    fontSize: 14,
    fontWeight: '700',
  },
  joinBtn: {
    paddingHorizontal: SPACING.LG,
    paddingVertical: 11,
    borderRadius: RADIUS.MD,
    alignItems: 'center',
    justifyContent: 'center',
  },
  joinBtnTxt: {fontSize: 13, fontWeight: '700'},
  roomsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  emptyLobbyCard: {
    alignItems: 'center',
    paddingVertical: SPACING.XL,
    gap: SPACING.SM,
  },
  emptyTitle: {fontSize: 16, fontWeight: '700', marginTop: 4},
  emptySub: {fontSize: 13, textAlign: 'center', paddingHorizontal: SPACING.MD},
  emptyCta: {
    marginTop: SPACING.SM,
    paddingHorizontal: SPACING.LG,
    paddingVertical: 10,
    borderRadius: RADIUS.MD,
  },
  emptyCtaTxt: {fontSize: 13, fontWeight: '700'},
  roomCard: {gap: SPACING.SM},
  roomCardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: SPACING.SM,
  },
  roomSubject: {fontSize: 15, fontWeight: '800'},
  roomTopic: {fontSize: 12, marginTop: 2},
  roomCodePill: {
    borderWidth: 1,
    borderRadius: RADIUS.SM,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  roomCodePillTxt: {fontSize: 11, fontWeight: '800', letterSpacing: 0.6},
  roomMetaRow: {flexDirection: 'row', gap: SPACING.MD, flexWrap: 'wrap'},
  roomMetaItem: {flexDirection: 'row', alignItems: 'center', gap: 4},
  roomMetaTxt: {fontSize: 11, fontWeight: '600'},
  enterRoomBtn: {
    paddingVertical: 9,
    borderRadius: RADIUS.MD,
    alignItems: 'center',
  },
  enterRoomBtnTxt: {fontSize: 13, fontWeight: '700'},
  roomTopActions: {flexDirection: 'row', alignItems: 'center', gap: 6},
  smallIconBtn: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.FULL,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallTextBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.SM,
    borderWidth: 1,
  },
  smallTextBtnTxt: {fontSize: 12, fontWeight: '700'},
  timerBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.MD,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  codeBadgeLabel: {fontSize: 9, fontWeight: '800', letterSpacing: 0.5},
  codeValue: {fontSize: 14, fontWeight: '900', letterSpacing: 0.8},
  timerCenter: {flexDirection: 'row', alignItems: 'center', gap: 6},
  timerClock: {fontSize: 20, fontWeight: '900'},
  participantCountPill: {flexDirection: 'row', alignItems: 'center', gap: 4},
  participantCountTxt: {fontSize: 12, fontWeight: '700'},
  participantsBar: {maxHeight: 48, borderBottomWidth: 1},
  participantsContent: {
    paddingHorizontal: SPACING.MD,
    paddingVertical: 8,
    gap: 6,
    alignItems: 'center',
  },
  participantChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.FULL,
    borderWidth: 1,
  },
  participantName: {fontSize: 11, fontWeight: '600'},
  chatScrollContent: {padding: SPACING.MD, gap: SPACING.SM},
  emptyChatBox: {
    alignItems: 'center',
    paddingVertical: SPACING.XXL,
    gap: SPACING.SM,
  },
  emptyChatText: {fontSize: 13, textAlign: 'center', paddingHorizontal: SPACING.LG},
  roomMsgBubble: {
    maxWidth: '85%',
    borderRadius: RADIUS.MD,
    borderWidth: 1,
    paddingHorizontal: SPACING.MD,
    paddingVertical: SPACING.SM,
    gap: 3,
  },
  roomMsgSender: {fontSize: 10, fontWeight: '800'},
  roomInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.MD,
    paddingVertical: SPACING.SM,
    borderTopWidth: 1,
    gap: SPACING.SM,
  },
  aiTogglePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: RADIUS.FULL,
    borderWidth: 1,
  },
  aiToggleTxt: {fontSize: 11, fontWeight: '800'},
  roomInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: RADIUS.FULL,
    paddingHorizontal: SPACING.MD,
    paddingVertical: 8,
    fontSize: 13,
  },
  roomSendBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    borderTopLeftRadius: RADIUS.LG,
    borderTopRightRadius: RADIUS.LG,
    borderTopWidth: 1,
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: SPACING.MD,
    borderBottomWidth: 1,
  },
  modalTitle: {fontSize: 16, fontWeight: '800'},
  modalForm: {padding: SPACING.MD, gap: SPACING.SM, paddingBottom: SPACING.XXL},
  formLabel: {fontSize: 12, fontWeight: '700', marginTop: 4},
  subjectChips: {gap: 6, paddingVertical: 4},
  optionRow: {flexDirection: 'row', flexWrap: 'wrap', gap: 8},
  chipOption: {
    borderWidth: 1,
    borderRadius: RADIUS.FULL,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  chipOptionTxt: {fontSize: 12, fontWeight: '700'},
  modalInput: {
    borderWidth: 1,
    borderRadius: RADIUS.MD,
    paddingHorizontal: SPACING.MD,
    paddingVertical: 10,
    fontSize: 13,
  },
  submitCreateBtn: {
    marginTop: SPACING.MD,
    paddingVertical: 13,
    borderRadius: RADIUS.MD,
    alignItems: 'center',
  },
  submitCreateTxt: {fontSize: 14, fontWeight: '800'},
});
