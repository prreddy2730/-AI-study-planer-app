import React, {useState, useEffect, useRef, useMemo} from 'react';
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  Keyboard,
  Image,
  Linking,
} from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import {useRoute, type RouteProp} from '@react-navigation/native';
import DocumentPicker from 'react-native-document-picker';
import {ScreenHeader} from '@/components/common/ScreenHeader';
import {SmokedGlassSurface} from '@/components/common/SmokedGlassSurface';
import {AppIcon} from '@/components/common/AppIcon';
import {
  FadeSlideIn,
  OrbitingHalo,
  PressableScale,
  PulsingDot,
  TypingWaveDots,
} from '@/components/common/Motion';
import {MarkdownText} from '@/components/ai/MarkdownText';
import {
  recognizeVoicePrompt,
  speakExplanation,
  stopSpeaking,
} from '@/utils/nativeStudyTools';
import {useThemeColors} from '@/stores/themeStore';
import {useAuthStore} from '@/stores/authStore';
import {calcStudyPeriod} from '@/utils/studyPeriod';
import {SPACING, RADIUS, SHADOWS} from '@/constants/theme';
import {FONTS} from '@/constants/typography';
import {
  useDailyMotivation,
  useChatHistory,
  useChatSessions,
  useSendChatMessage,
  useClearChatHistory,
} from '@/hooks/useAi';
import {useMaterials, useUploadMaterial} from '@/hooks/useMaterials';
import {useUpcomingExams} from '@/hooks/useExams';
import {useProfile} from '@/hooks/useStudent';
import {getNewChatSessionId} from '@/api/ai.api';
import {getExamDateStatus} from '@/utils/dateUtils';
import type {
  MessageBubble,
  ChatHistoryItem,
  ChatSessionItem,
  VideoRecommendation,
} from '@/types/ai.types';
import type {MaterialResponse} from '@/types/material.types';
import {getErrorMessage} from '@/utils/errorHandler';

const FOLLOW_UPS = [
 {label:'Recommend YouTube lectures on this topic',icon:'play-circle' as const},
 {label:'Explain that in simpler words',icon:'message-circle' as const},
 {label:'Show a worked example',icon:'book-open' as const},
 {label:'Quiz me one question at a time',icon:'help-circle' as const},
 {label:'Make short revision notes',icon:'book-open' as const},
 {label:'Plan a 25-minute study session for this topic',icon:'clock' as const},
 {label:'Turn that into flashcards',icon:'layers' as const},
];

const QUICK_PROMPTS = [
  {label: 'What should I study today?', icon: 'compass' as const},
  {label: 'Recommend YouTube videos for my weak topics', icon: 'play-circle' as const},
  {label: 'Summarize attached material', icon: 'file-text' as const},
  {label: 'Generate 5 exam MCQs', icon: 'help-circle' as const},
  {label: 'Extract key topics & formulas', icon: 'list' as const},
  {label: 'Build flashcards for quick recall', icon: 'layers' as const},
  {label: 'Analyze my weak subjects & marks', icon: 'trending-up' as const},
];

function toLocalDayIso(input: Date | string): string {
  const d = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(d.getTime())) {
    return typeof input === 'string' ? input.split('T')[0] : '';
  }
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function groupSessionsByDate(sessions: ChatSessionItem[]) {
  const now = new Date();
  const todayStr = toLocalDayIso(now);
  const yest = new Date(now);
  yest.setDate(yest.getDate() - 1);
  const yestStr = toLocalDayIso(yest);
  const weekAgo = new Date(now);
  weekAgo.setDate(weekAgo.getDate() - 7);

  const groups: {label: string; items: ChatSessionItem[]}[] = [
    {label: 'Today', items: []},
    {label: 'Yesterday', items: []},
    {label: 'Previous 7 Days', items: []},
    {label: 'Older', items: []},
  ];

  sessions.forEach(s => {
    const rawDate = s.createdAt ? toLocalDayIso(s.createdAt) : '';
    if (rawDate === todayStr) {
      groups[0].items.push(s);
    } else if (rawDate === yestStr) {
      groups[1].items.push(s);
    } else if (s.createdAt && new Date(s.createdAt) >= weekAgo) {
      groups[2].items.push(s);
    } else {
      groups[3].items.push(s);
    }
  });

  return groups.filter(g => g.items.length > 0);
}

function generateLocalSessionId(): string {
  return `session-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

type AiRouteParams = {
  AI:
    | {
        materialId?: string;
        subjectId?: string;
        slotId?: string;
        prompt?: string;
        contextKey?: number;
      }
    | undefined;
};

export function AiChatScreen() {
  const colors = useThemeColors();
  const isLight = colors.mode === 'light';
  const insets = useSafeAreaInsets();
  const route = useRoute<RouteProp<AiRouteParams, 'AI'>>();
  const storedStudent = useAuthStore(s => s.student);
  const {data: profile} = useProfile();
  const student = profile ?? storedStudent;

  const [keyboardVisible, setKeyboardVisible] = useState(false);

  const [attachedMaterialId, setAttachedMaterialId] = useState<string>();
  const [attachedSubjectId, setAttachedSubjectId] = useState<string>();
  const [attachedSlotId, setAttachedSlotId] = useState<string>();
  const sessionFiles = useRef(new Map<string, string>());
  const sessionPages = useRef(new Map<string, string>());
  const [sessionId, setSessionId] = useState<string>(generateLocalSessionId);
  const [inputText, setInputText] = useState('');
  const [messages, setMessages] = useState<MessageBubble[]>([]);
  const [showSessionsModal, setShowSessionsModal] = useState(false);
  const [showMaterialPicker, setShowMaterialPicker] = useState(false);
  const [materialSearch, setMaterialSearch] = useState('');
  const [voiceMode, setVoiceMode] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const flatListRef = useRef<FlatList>(null);
  const hydratedSessionRef = useRef<string>('');
  const isSendingRef = useRef(false);
  const handledContextSigRef = useRef<string>('');

  const {data: motivation} = useDailyMotivation();
  const {data: sessions = [], isLoading: sessionsLoading} = useChatSessions();
  const {data: history, isLoading: historyLoading} = useChatHistory(sessionId);
  const {data: materials = []} = useMaterials();
  const {data: upcomingExams = []} = useUpcomingExams();
  const {mutate: uploadMaterial, isPending: isUploading} = useUploadMaterial();
  const [partial, setPartial] = useState('');
  const {mutate: sendMessage, isPending: isSending} = useSendChatMessage(setPartial);
  const {mutate: clearHistory, isPending: isClearing} = useClearChatHistory();

  const studyWindow = calcStudyPeriod(
    student?.preferredStudyTime,
    student?.availableHoursPerDay ?? 2,
  );

  const attachedMaterial = useMemo(
    () => materials.find((m: MaterialResponse) => m.id === attachedMaterialId),
    [materials, attachedMaterialId],
  );

  const nearestExam = useMemo(() => {
    if (!upcomingExams.length) return null;
    const sorted = [...upcomingExams].sort((a, b) =>
      a.examDate.localeCompare(b.examDate),
    );
    return sorted[0];
  }, [upcomingExams]);

  useEffect(() => {
    const hasScopedContext = Boolean(
      route.params?.prompt ||
        route.params?.materialId ||
        route.params?.subjectId ||
        route.params?.slotId,
    );
    if (!hasScopedContext) {
      return;
    }

    const sig = JSON.stringify({
      c: route.params?.contextKey ?? '',
      m: route.params?.materialId ?? '',
      s: route.params?.subjectId ?? '',
      l: route.params?.slotId ?? '',
      p: route.params?.prompt ?? '',
    });
    if (handledContextSigRef.current === sig) {
      return;
    }
    handledContextSigRef.current = sig;

    if (!isSendingRef.current) {
      const freshSession = generateLocalSessionId();
      hydratedSessionRef.current = freshSession;
      setSessionId(freshSession);
      setMessages([]);
      setPartial('');
    }

    if (route.params?.prompt) setInputText(route.params.prompt);
    setAttachedMaterialId(route.params?.materialId);
    setAttachedSubjectId(route.params?.subjectId);
    setAttachedSlotId(route.params?.slotId);
  }, [
    route.params?.contextKey,
    route.params?.materialId,
    route.params?.subjectId,
    route.params?.slotId,
    route.params?.prompt,
  ]);

  useEffect(() => {
    isSendingRef.current = isSending;
  }, [isSending]);

  useEffect(() => {
    const showSub = Keyboard.addListener('keyboardDidShow', () => {
      setKeyboardVisible(true);
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({animated: true});
      }, 90);
    });
    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardVisible(false);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    if (messages.length > 0 || isSending) {
      const timer = setTimeout(() => {
        flatListRef.current?.scrollToEnd({animated: true});
      }, 60);
      return () => clearTimeout(timer);
    }
  }, [messages.length, isSending]);

  useEffect(() => {
    if (!sessionId || !history) return;
    if (history.length > 0) {
      const formatted: MessageBubble[] = history.map(
        (item: ChatHistoryItem) => ({
          id: item.id,
          role: item.role,
          content: item.message,
          timestamp: item.createdAt,
          recommendedVideos: item.recommendedVideos,
        }),
      );
      setMessages(prev => {
        // Switching sessions replaces view with history; on active session keep whichever has full turn
        if (hydratedSessionRef.current !== sessionId) {
          hydratedSessionRef.current = sessionId;
          return formatted;
        }
        return formatted.length >= prev.length ? formatted : prev;
      });
    } else if (hydratedSessionRef.current !== sessionId && !isSendingRef.current) {
      hydratedSessionRef.current = sessionId;
      setMessages([]);
    }
  }, [history, sessionId]);

  const handleNewChat = async () => {
    if (isSending) return;
    setInputText('');
    setPartial('');
    setAttachedMaterialId(undefined);
    setAttachedSubjectId(undefined);
    setAttachedSlotId(undefined);
    setMessages([]);
    const localId = generateLocalSessionId();
    hydratedSessionRef.current = localId;
    setSessionId(localId);
    setShowSessionsModal(false);
    try {
      const serverId = await getNewChatSessionId();
      if (serverId) {
        hydratedSessionRef.current = serverId;
        setSessionId(serverId);
      }
    } catch {
      // Keep fast local session ID if offline or warming up
    }
  };

  const handleSelectSession = (targetId: string) => {
    if (isSending) return;
    setInputText('');
    setPartial('');
    setAttachedSubjectId(undefined);
    setAttachedSlotId(undefined);
    setAttachedMaterialId(sessionFiles.current.get(targetId));
    hydratedSessionRef.current = '';
    setMessages([]);
    setSessionId(targetId);
    setShowSessionsModal(false);
  };

  const handleUploadInChat = async () => {
    try {
      const picked = await DocumentPicker.pickSingle({
        type: [
          DocumentPicker.types.pdf,
          DocumentPicker.types.images,
          DocumentPicker.types.plainText,
          DocumentPicker.types.allFiles,
        ],
      });
      if (picked.size != null && picked.size > 50 * 1024 * 1024) {
        Alert.alert('File Too Large', 'Please choose a study material under 50 MB.');
        return;
      }
      const title =
        (picked.name || 'Study Document').replace(/\.[^/.]+$/, '') ||
        'Study Document';
      uploadMaterial(
        {
          file: {
            uri: picked.uri,
            type: picked.type,
            name: picked.name,
          },
          title,
          subjectId: attachedSubjectId,
        },
        {
          onSuccess: (created: MaterialResponse) => {
            setAttachedMaterialId(created.id);
            setShowMaterialPicker(false);
            Alert.alert(
              'Material Attached',
              `"${created.title}" uploaded and linked to your AI Tutor context.`,
            );
          },
          onError: (err: any) => {
            Alert.alert('Upload Failed', getErrorMessage(err));
          },
        },
      );
    } catch (err: any) {
      if (!DocumentPicker.isCancel(err)) {
        Alert.alert('File Selection Error', getErrorMessage(err));
      }
    }
  };

  const handleSend = (textToSend?: string) => {
    let content = (textToSend || inputText).trim() ||
      (attachedMaterialId ? 'Summarize the attached notes and explain the key equations.' : '');
    if (!content || isSending || isClearing) return;

    const activeSid = sessionId || generateLocalSessionId();
    if (!sessionId) {
      setSessionId(activeSid);
    }
    hydratedSessionRef.current = activeSid;
    if (sessionFiles.current.get(activeSid) !== attachedMaterialId) sessionPages.current.delete(activeSid);
    const pinned = sessionPages.current.get(activeSid);
    if (pinned && !/\b(?:pages?|pg|p\.|entire|whole|overview|all pages)\b/i.test(content)) {
      content = 'Page ' + pinned + '\n' + content;
    }
    if (attachedMaterialId) sessionFiles.current.set(activeSid, attachedMaterialId);
    else sessionFiles.current.delete(activeSid);

    const userMessage: MessageBubble = {
      id: `user-${Date.now()}`,
      role: 'user',
      content,
      timestamp: new Date().toISOString(),
      materialTitle: attachedMaterial?.title,
    };

    setMessages(prev => [...prev.filter(m => !m.isError), userMessage]);
    if (!textToSend) setInputText('');

    setPartial('');
    sendMessage(
      {
        message: content,
        materialId: attachedMaterialId,
        sessionId: activeSid,
        currentScreen: 'ai-tutor',
        subjectId: attachedSubjectId,
        slotId: attachedSlotId,
        voiceMode,
      },
      {
        onSuccess: data => {
          const page = data.reply.match(/^\*\*Attachment · Page (\d+) /)?.[1];
          if (page && attachedMaterialId) sessionPages.current.set(activeSid, page);
          else sessionPages.current.delete(activeSid);
          const assistantMessage: MessageBubble = {
            id: `ai-${Date.now()}`,
            role: 'assistant',
            content: data.reply,
            timestamp: data.timestamp || new Date().toISOString(),
            recommendedVideos: data.recommendedVideos,
          };
          setMessages(prev => [...prev, assistantMessage]);
          if (voiceMode) {
            setSpeakingId(assistantMessage.id);
            speakExplanation(data.reply).catch(() => {});
          }
        },
        onError: err => {
          const errorMessage: MessageBubble = {
            id: `err-${Date.now()}`,
            role: 'assistant',
            content: `${getErrorMessage(err)}`,
            timestamp: new Date().toISOString(),
            isError: true,
            retryPrompt: content,
          };
          setMessages(prev => [...prev, errorMessage]);
        },
      },
    );
  };

  const handleClear = () => {
    if (!sessionId) return;
    Alert.alert('Clear Chat', 'Do you want to reset this conversation?', [
      {text: 'Cancel', style: 'cancel'},
      {
        text: 'Clear',
        style: 'destructive',
        onPress: () => {
          clearHistory(sessionId, {
            onSuccess: () => setMessages([]),
            onError: err =>
              Alert.alert('Could not clear chat', getErrorMessage(err)),
          });
        },
      },
    ]);
  };

  const groupedSessions = useMemo(
    () => groupSessionsByDate(sessions),
    [sessions],
  );

  const filteredMaterials = useMemo(() => {
    const q = materialSearch.trim().toLowerCase();
    if (!q) return materials;
    return materials.filter(
      (m: MaterialResponse) =>
        m.title.toLowerCase().includes(q) ||
        (m.subjectName || m.subject?.subjectName || '')
          .toLowerCase()
          .includes(q),
    );
  }, [materials, materialSearch]);

  return (
    <SafeAreaView
      style={[styles.container, {backgroundColor: colors.BG_DEEP}]}
      edges={['top']}>
      <ScreenHeader
        title="AI Study Tutor"
        subtitle="Context-aware academic assistant"
        rightElement={
          <View style={styles.headerActions}>
            <TouchableOpacity
              onPress={() => setShowSessionsModal(true)}
              style={[
                styles.headerIconBtn,
                {
                  backgroundColor: colors.BG_ELEVATED,
                  borderColor: colors.BG_BORDER,
                },
              ]}
              accessibilityLabel="Session history">
              <AppIcon
                name="clock"
                size={16}
                color={colors.TEXT_PRIMARY}
              />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                const next = !voiceMode;
                setVoiceMode(next);
                if (!next) {
                  stopSpeaking().catch(() => {});
                  setSpeakingId(null);
                }
              }}
              style={[
                styles.headerIconBtn,
                {
                  backgroundColor: voiceMode ? colors.PRIMARY + '1F' : colors.BG_ELEVATED,
                  borderColor: voiceMode ? colors.PRIMARY : colors.BG_BORDER,
                },
              ]}
              accessibilityLabel="Toggle hands-free voice commute mode">
              <AppIcon
                name={voiceMode ? 'volume-2' : 'volume-x'}
                size={16}
                color={voiceMode ? colors.PRIMARY : colors.TEXT_PRIMARY}
              />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleNewChat}
              style={[
                styles.headerIconBtn,
                {
                  backgroundColor: colors.BG_ELEVATED,
                  borderColor: colors.BG_BORDER,
                },
              ]}
              accessibilityLabel="New chat">
              <AppIcon name="plus" size={16} color={colors.PRIMARY} />
            </TouchableOpacity>
            {messages.length > 0 && (
              <TouchableOpacity
                disabled={isSending || isClearing}
                onPress={handleClear}
                style={[
                  styles.headerIconBtn,
                  {
                    backgroundColor: colors.BG_ELEVATED,
                    borderColor: colors.BG_BORDER,
                  },
                ]}
                accessibilityLabel="Clear conversation">
                <AppIcon name="trash-2" size={15} color={colors.DANGER} />
              </TouchableOpacity>
            )}
          </View>
        }
      />

      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {/* Connected Ecosystem Status Bar */}
        <View
          style={[
            styles.contextStrip,
            {
              backgroundColor: colors.BG_SURFACE,
              borderBottomColor: colors.BG_BORDER,
            },
          ]}>
          <View style={styles.contextItem}>
            <PulsingDot color={colors.SUCCESS} size={6} />
            <Text style={[styles.contextText, {color: colors.TEXT_SECONDARY}]}>
              {studyWindow.label}
            </Text>
          </View>
          <View style={styles.contextDot} />
          <View style={styles.contextItem}>
            <AppIcon name="file-text" size={12} color={colors.SECONDARY} />
            <Text style={[styles.contextText, {color: colors.TEXT_SECONDARY}]}>
              {materials.length} Material{materials.length === 1 ? '' : 's'}
            </Text>
          </View>
          {nearestExam && (
            <>
              <View style={styles.contextDot} />
              <View style={styles.contextItem}>
                <AppIcon name="calendar" size={12} color={colors.WARNING} />
                <Text
                  style={[styles.contextText, {color: colors.TEXT_SECONDARY}]}
                  numberOfLines={1}>
                  {Math.max(0, getExamDateStatus(nearestExam.examDate)?.daysDiff ?? 0)}d to{' '}
                  {nearestExam.subject?.subjectName || nearestExam.examName || 'Exam'}
                </Text>
              </View>
            </>
          )}
        </View>

        {/* Daily Motivation Banner */}
        {motivation ? (
          <View
            style={[
              styles.motivationBanner,
              {
                backgroundColor: colors.BG_ELEVATED,
                borderBottomColor: colors.BG_BORDER,
              },
            ]}>
            <AppIcon name="award" size={14} color={colors.PRIMARY} />
            <Text
              style={[styles.motivationText, {color: colors.TEXT_SECONDARY}]}
              numberOfLines={3}>
              {motivation}
            </Text>
          </View>
        ) : null}

        {/* Attached Material Chip */}
        {attachedMaterialId && (
          <View
            style={[
              styles.attachedBar,
              {
                backgroundColor: colors.PRIMARY + '16',
                borderBottomColor: colors.PRIMARY + '44',
              },
            ]}>
            <View style={styles.attachedLeft}>
              <AppIcon name="paperclip" size={13} color={colors.PRIMARY} />
              <Text
                style={[styles.attachedLabel, {color: colors.PRIMARY}]}
                numberOfLines={1}>
                {attachedMaterial?.title || 'Selected Study Material'}
                {sessionFiles.current.get(sessionId) === attachedMaterialId && sessionPages.current.has(sessionId)
                  ? ' · Page ' + sessionPages.current.get(sessionId) : ''}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => {
                sessionFiles.current.delete(sessionId);
                sessionPages.current.delete(sessionId);
                setAttachedMaterialId(undefined);
              }}
              hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}>
              <AppIcon name="x" size={14} color={colors.TEXT_MUTED} />
            </TouchableOpacity>
          </View>
        )}

        {/* Messages FlatList — flex: 1 guarantees scrollable viewport above composer */}
        <FlatList
          ref={flatListRef}
          style={styles.messageListFlex}
          data={messages}
          keyExtractor={item => item.id}
          contentContainerStyle={[
            styles.messageList,
            messages.length === 0 && styles.messageListEmpty,
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() => {
            if (messages.length > 0 || isSending) {
              flatListRef.current?.scrollToEnd({animated: true});
            }
          }}
          ListEmptyComponent={
            historyLoading ? (
              <View style={styles.centerContainer}>
                <ActivityIndicator size="small" color={colors.PRIMARY} />
                <Text style={[styles.loadingText, {color: colors.TEXT_MUTED}]}>
                  Loading tutor session...
                </Text>
              </View>
            ) : (
              <FadeSlideIn style={styles.emptyContainer}>
                <OrbitingHalo size={92} color={colors.PRIMARY}>
                  <View
                    style={[
                      styles.heroBadge,
                      {
                        backgroundColor: colors.PRIMARY + '1A',
                        borderColor: colors.PRIMARY + '55',
                      },
                    ]}>
                    <AppIcon name="cpu" size={28} color={colors.PRIMARY} />
                  </View>
                </OrbitingHalo>
                <Text
                  style={[styles.emptyTitle, {color: colors.TEXT_PRIMARY}]}>
                  Connected Academic AI Tutor
                </Text>
                <Text
                  style={[
                    styles.emptySubtitle,
                    {color: colors.TEXT_SECONDARY},
                  ]}>
                  Grounded in your timetable, upcoming exams, uploaded notes,
                  study proof feedback, and marks.
                </Text>

                <View style={styles.promptsContainer}>
                  <Text
                    style={[
                      styles.promptsTitle,
                      {color: colors.TEXT_MUTED},
                    ]}>
                    Suggested Study Actions
                  </Text>
                  {QUICK_PROMPTS.map((item, idx) => (
                    <PressableScale
                      key={idx}
                      disabled={isSending || isClearing}
                      onPress={() => handleSend(item.label)}>
                      <View
                        style={[
                          styles.promptChip,
                          {
                            backgroundColor: colors.BG_SURFACE,
                            borderColor: colors.BG_BORDER,
                            borderTopColor: isLight
                              ? 'rgba(255,255,255,0.98)'
                              : 'rgba(167,243,232,0.18)',
                          },
                          isLight && SHADOWS.subtle,
                        ]}>
                        <View
                          style={[
                            styles.promptIconBadge,
                            {backgroundColor: colors.PRIMARY + '18'},
                          ]}>
                          <AppIcon
                            name={item.icon}
                            size={14}
                            color={colors.PRIMARY}
                          />
                        </View>
                        <Text
                          style={[
                            styles.promptText,
                            {color: colors.TEXT_PRIMARY},
                          ]}>
                          {item.label}
                        </Text>
                        <AppIcon
                          name="arrow-right"
                          size={14}
                          color={colors.TEXT_MUTED}
                        />
                      </View>
                    </PressableScale>
                  ))}
                </View>
              </FadeSlideIn>
            )
          }
          renderItem={({item}) => {
            const isUser = item.role === 'user';
            return (
              <FadeSlideIn duration={240} offset={8}>
                <View
                  style={[
                    styles.messageBubble,
                    isUser
                      ? [
                          styles.userBubble,
                          {backgroundColor: colors.PRIMARY},
                        ]
                      : [
                          styles.aiBubble,
                          {
                            backgroundColor: colors.BG_SURFACE,
                            borderColor: colors.BG_BORDER,
                          },
                          isLight && SHADOWS.subtle,
                        ],
                    item.isError && {
                      borderColor: colors.DANGER,
                      borderWidth: 1,
                      backgroundColor: colors.DANGER + '16',
                    },
                  ]}>
                  {item.materialTitle && isUser && (
                    <View style={styles.userMaterialTag}>
                      <AppIcon name="paperclip" size={11} color="#E2E8F0" />
                      <Text style={styles.userMaterialTagText}>
                        {item.materialTitle}
                      </Text>
                    </View>
                  )}
                  <MarkdownText content={item.content} isUser={isUser} />
                  {!isUser && item.recommendedVideos && item.recommendedVideos.length > 0 && (
                    <View style={{marginTop: 10, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.BG_BORDER}}>
                      <View style={{flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8}}>
                        <AppIcon name="play-circle" size={14} color="#EF4444" />
                        <Text style={{color: colors.PRIMARY, fontFamily: FONTS.SEMIBOLD, fontSize: 12}}>
                          YouTube Video Lectures
                        </Text>
                      </View>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap: 10}}>
                        {item.recommendedVideos.map((vid: VideoRecommendation, vIdx: number) => (
                          <TouchableOpacity
                            key={vid.videoId || `${vid.watchUrl}-${vIdx}`}
                            activeOpacity={0.85}
                            onPress={() => Linking.openURL(vid.watchUrl)}
                            style={{
                              width: 196,
                              borderRadius: 12,
                              borderWidth: 1,
                              borderColor: colors.BG_BORDER,
                              backgroundColor: colors.BG_ELEVATED,
                              overflow: 'hidden',
                            }}>
                            {vid.thumbnailUrl ? (
                              <View style={{height: 98, backgroundColor: '#0F172A', position: 'relative'}}>
                                <Image source={{uri: vid.thumbnailUrl}} style={{width: '100%', height: '100%'}} />
                                {vid.duration ? (
                                  <View style={{position: 'absolute', right: 4, bottom: 4, backgroundColor: 'rgba(0,0,0,0.78)', borderRadius: 4, paddingHorizontal: 5, paddingVertical: 1}}>
                                    <Text style={{color: '#FFFFFF', fontSize: 10, fontFamily: FONTS.SEMIBOLD}}>{vid.duration}</Text>
                                  </View>
                                ) : null}
                              </View>
                            ) : null}
                            <View style={{padding: 8, gap: 3}}>
                              <Text style={{color: colors.TEXT_PRIMARY, fontFamily: FONTS.SEMIBOLD, fontSize: 12}} numberOfLines={2}>
                                {vid.title}
                              </Text>
                              <Text style={{color: colors.TEXT_SECONDARY, fontFamily: FONTS.REGULAR, fontSize: 11}} numberOfLines={1}>
                                {vid.channelName}
                              </Text>
                            </View>
                          </TouchableOpacity>
                        ))}
                      </ScrollView>
                    </View>
                  )}
                  {!isUser && !item.isError && (
                    <TouchableOpacity
                      onPress={() => {
                        if (speakingId === item.id) {
                          stopSpeaking().catch(() => {});
                          setSpeakingId(null);
                        } else {
                          setSpeakingId(item.id);
                          speakExplanation(item.content).catch(() => setSpeakingId(null));
                        }
                      }}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 5,
                        alignSelf: 'flex-start',
                        marginTop: 8,
                        paddingHorizontal: 10,
                        paddingVertical: 4,
                        borderRadius: 999,
                        backgroundColor: colors.BG_ELEVATED,
                        borderWidth: 1,
                        borderColor: colors.BG_BORDER,
                      }}>
                      <AppIcon
                        name={speakingId === item.id ? 'square' : 'volume-2'}
                        size={12}
                        color={colors.PRIMARY}
                      />
                      <Text style={{fontSize: 11, fontFamily: FONTS.SEMIBOLD, color: colors.PRIMARY}}>
                        {speakingId === item.id ? 'Stop' : 'Listen'}
                      </Text>
                    </TouchableOpacity>
                  )}
                  {item.isError && item.retryPrompt && (
                    <TouchableOpacity
                      onPress={() => handleSend(item.retryPrompt)}
                      style={[
                        styles.retryBubbleBtn,
                        {backgroundColor: colors.DANGER + '22'},
                      ]}>
                      <AppIcon
                        name="refresh-cw"
                        size={12}
                        color={colors.DANGER}
                      />
                      <Text
                        style={[styles.retryBubbleTxt, {color: colors.DANGER}]}>
                        Tap to retry
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              </FadeSlideIn>
            );
          }}
          ListFooterComponent={
            isSending && partial ? (
              <Text style={{color: colors.TEXT_PRIMARY, lineHeight:23, padding:14}}>{partial}</Text>
            ) : isSending ? (
              <View
                style={[
                  styles.messageBubble,
                  styles.aiBubble,
                  styles.typingBubble,
                  {
                    backgroundColor: colors.BG_SURFACE,
                    borderColor: colors.BG_BORDER,
                  },
                ]}>
                <TypingWaveDots color={colors.PRIMARY} />
                <Text style={[styles.typingText, {color: colors.TEXT_MUTED}]}>
                  Thinking with your study context...
                </Text>
              </View>
            ) : null
          }
        />

        {/* Quick Actions Horizontal Bar — fixed intrinsic height so pills never stretch */}
        {messages.length > 0 && (
          <View
            style={[
              styles.quickActionWrap,
              {
                backgroundColor: colors.BG_DEEP,
                borderTopColor: colors.BG_BORDER,
              },
            ]}>
            <ScrollView
              horizontal
              style={styles.quickActionScroll}
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.quickActionRow}>
              {(messages.length ? FOLLOW_UPS : QUICK_PROMPTS.slice(0, 4)).map((q, idx) => (
                <TouchableOpacity
                  key={idx}
                  activeOpacity={0.78}
                  disabled={isSending}
                  onPress={() => setInputText(old => old.trim() ? old.trim()+' ' + q.label : q.label)}
                  style={[
                    styles.quickActionPill,
                    {
                      backgroundColor: colors.BG_SURFACE,
                      borderColor: colors.BG_BORDER,
                    },
                  ]}>
                  <AppIcon name={q.icon} size={12} color={colors.PRIMARY} />
                  <Text
                    style={[
                      styles.quickActionPillText,
                      {color: colors.TEXT_SECONDARY},
                    ]}>
                    {q.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        {/* Floating Smoked-Glass Composer Pill */}
        <SmokedGlassSurface
          borderRadius={26}
          intensity="dock"
          padding={6}
          style={[
            styles.composerFloat,
            {
              marginBottom: keyboardVisible
                ? 8
                : Math.max(insets.bottom, 10) + 74,
            },
          ]}
          contentStyle={styles.inputContainer}>
          <TouchableOpacity
            style={[
              styles.attachBtn,
              {
                backgroundColor: attachedMaterialId
                  ? colors.PRIMARY + '22'
                  : colors.BG_ELEVATED,
              },
            ]}
            onPress={() => setShowMaterialPicker(true)}
            accessibilityLabel="Attach or upload material">
            <AppIcon
              name="paperclip"
              size={18}
              color={attachedMaterialId ? colors.PRIMARY : colors.TEXT_SECONDARY}
            />
          </TouchableOpacity>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: isLight
                  ? 'rgba(255,255,255,0.6)'
                  : 'rgba(255,255,255,0.06)',
                color: colors.TEXT_PRIMARY,
              },
            ]}
            placeholder={attachedMaterialId ? 'Ask about a page or get an overview…' : 'Ask about your timetable, exams, or notes...'}
            placeholderTextColor={colors.TEXT_MUTED}
            value={inputText}
            onChangeText={setInputText}
            multiline
            maxLength={1000}
            editable={!isSending}
          />
          <TouchableOpacity
            style={[
              styles.attachBtn,
              {
                backgroundColor: colors.BG_ELEVATED,
              },
            ]}
            onPress={async () => {
              try {
                const spoken = await recognizeVoicePrompt();
                if (spoken) {
                  setInputText(prev => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken));
                }
              } catch {
                // Ignored when voice dialog cancelled
              }
            }}
            accessibilityLabel="Ask by voice">
            <AppIcon name="mic" size={17} color={colors.PRIMARY} />
          </TouchableOpacity>
          <PressableScale
            onPress={() => handleSend()}
            disabled={(!inputText.trim() && !attachedMaterialId) || isSending || isClearing}
            accessibilityLabel="Send message">
            <View
              style={[
                styles.sendButton,
                {backgroundColor: colors.PRIMARY},
                ((!inputText.trim() && !attachedMaterialId) || isSending || isClearing) &&
                  styles.sendButtonDisabled,
              ]}>
              <AppIcon
                name="arrow-up"
                size={18}
                color={colors.TEXT_INVERSE}
              />
            </View>
          </PressableScale>
        </SmokedGlassSurface>
      </KeyboardAvoidingView>

      {/* Session History Modal — Smoked Glass Sheet */}
      <Modal
        visible={showSessionsModal}
        animationType="fade"
        transparent
        onRequestClose={() => setShowSessionsModal(false)}>
        <View style={styles.modalOverlay}>
          <SmokedGlassSurface
            topBevelOnly
            borderRadius={RADIUS.XL}
            intensity="sheet"
            padding={0}
            style={styles.modalSheet}>
            <View
              style={[
                styles.modalHeader,
                {borderBottomColor: colors.BG_BORDER},
              ]}>
              <Text style={[styles.modalTitle, {color: colors.TEXT_PRIMARY}]}>
                Tutor Chat History
              </Text>
              <TouchableOpacity onPress={() => setShowSessionsModal(false)}>
                <AppIcon name="x" size={18} color={colors.TEXT_MUTED} />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={[styles.newChatBanner, {backgroundColor: colors.PRIMARY}]}
              onPress={handleNewChat}>
              <AppIcon name="plus" size={16} color={colors.TEXT_INVERSE} />
              <Text
                style={[styles.newChatText, {color: colors.TEXT_INVERSE}]}>
                Start New Tutor Session
              </Text>
            </TouchableOpacity>

            <ScrollView contentContainerStyle={styles.modalBody}>
              {sessionsLoading ? (
                <ActivityIndicator size="small" color={colors.PRIMARY} />
              ) : groupedSessions.length === 0 ? (
                <Text
                  style={[
                    styles.emptyModalText,
                    {color: colors.TEXT_MUTED},
                  ]}>
                  No past conversations yet.
                </Text>
              ) : (
                groupedSessions.map(group => (
                  <View key={group.label} style={styles.sessionGroup}>
                    <Text
                      style={[
                        styles.sessionGroupLabel,
                        {color: colors.TEXT_MUTED},
                      ]}>
                      {group.label}
                    </Text>
                    {group.items.map(item => {
                      const active = item.id === sessionId;
                      return (
                        <TouchableOpacity
                          key={item.id}
                          onPress={() => handleSelectSession(item.id)}
                          style={[
                            styles.sessionRow,
                            {
                              backgroundColor: active
                                ? colors.PRIMARY + '1A'
                                : colors.BG_ELEVATED,
                              borderColor: active
                                ? colors.PRIMARY
                                : colors.BG_BORDER,
                            },
                          ]}>
                          <AppIcon
                            name="message-square"
                            size={15}
                            color={active ? colors.PRIMARY : colors.TEXT_MUTED}
                          />
                          <View style={{flex: 1}}>
                            <Text
                              style={[
                                styles.sessionRowTitle,
                                {
                                  color: active
                                    ? colors.PRIMARY
                                    : colors.TEXT_PRIMARY,
                                },
                              ]}
                              numberOfLines={1}>
                              {item.title}
                            </Text>
                            {item.lastMessage ? (
                              <Text
                                style={[
                                  styles.sessionRowSub,
                                  {color: colors.TEXT_MUTED},
                                ]}
                                numberOfLines={1}>
                                {item.lastMessage.replace(/[*_`#]/g, '')}
                              </Text>
                            ) : null}
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                ))
              )}
            </ScrollView>
          </SmokedGlassSurface>
        </View>
      </Modal>

      {/* Material Attachment & In-Chat Upload Modal — Smoked Glass Sheet */}
      <Modal
        visible={showMaterialPicker}
        animationType="fade"
        transparent
        onRequestClose={() => setShowMaterialPicker(false)}>
        <View style={styles.modalOverlay}>
          <SmokedGlassSurface
            topBevelOnly
            borderRadius={RADIUS.XL}
            intensity="sheet"
            padding={0}
            style={styles.modalSheet}>
            <View
              style={[
                styles.modalHeader,
                {borderBottomColor: colors.BG_BORDER},
              ]}>
              <Text style={[styles.modalTitle, {color: colors.TEXT_PRIMARY}]}>
                Link Study Material
              </Text>
              <TouchableOpacity onPress={() => setShowMaterialPicker(false)}>
                <AppIcon name="x" size={18} color={colors.TEXT_MUTED} />
              </TouchableOpacity>
            </View>

            <View style={styles.pickerControls}>
              <TextInput
                style={[
                  styles.searchInput,
                  {
                    backgroundColor: colors.BG_ELEVATED,
                    color: colors.TEXT_PRIMARY,
                    borderColor: colors.BG_BORDER,
                  },
                ]}
                placeholder="Search uploaded materials..."
                placeholderTextColor={colors.TEXT_MUTED}
                value={materialSearch}
                onChangeText={setMaterialSearch}
              />

              <TouchableOpacity
                style={[
                  styles.uploadInlineBtn,
                  {
                    backgroundColor: colors.PRIMARY + '1A',
                    borderColor: colors.PRIMARY,
                  },
                ]}
                disabled={isUploading}
                onPress={handleUploadInChat}>
                {isUploading ? (
                  <ActivityIndicator size="small" color={colors.PRIMARY} />
                ) : (
                  <AppIcon
                    name="upload-cloud"
                    size={16}
                    color={colors.PRIMARY}
                  />
                )}
                <Text
                  style={[
                    styles.uploadInlineBtnText,
                    {color: colors.PRIMARY},
                  ]}>
                  {isUploading
                    ? 'Uploading & Analyzing...'
                    : 'Upload File Directly'}
                </Text>
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.modalBody}>
              {filteredMaterials.length === 0 ? (
                <Text
                  style={[
                    styles.emptyModalText,
                    {color: colors.TEXT_MUTED},
                  ]}>
                  No matching study materials found.
                </Text>
              ) : (
                filteredMaterials.map((mat: MaterialResponse) => {
                  const selected = mat.id === attachedMaterialId;
                  return (
                    <TouchableOpacity
                      key={mat.id}
                      onPress={() => {
                        setAttachedMaterialId(
                          selected ? undefined : mat.id,
                        );
                        setShowMaterialPicker(false);
                      }}
                      style={[
                        styles.sessionRow,
                        {
                          backgroundColor: selected
                            ? colors.PRIMARY + '1A'
                            : colors.BG_ELEVATED,
                          borderColor: selected
                            ? colors.PRIMARY
                            : colors.BG_BORDER,
                        },
                      ]}>
                      <AppIcon
                        name="file-text"
                        size={16}
                        color={selected ? colors.PRIMARY : colors.SECONDARY}
                      />
                      <View style={{flex: 1}}>
                        <Text
                          style={[
                            styles.sessionRowTitle,
                            {color: colors.TEXT_PRIMARY},
                          ]}
                          numberOfLines={1}>
                          {mat.title}
                        </Text>
                        <Text
                          style={[
                            styles.sessionRowSub,
                            {color: colors.TEXT_MUTED},
                          ]}>
                          {mat.subjectName ||
                            mat.subject?.subjectName ||
                            'General'}{' '}
                          · {mat.processingStatus || 'READY'}
                        </Text>
                      </View>
                      {selected && (
                        <AppIcon
                          name="check-circle"
                          size={16}
                          color={colors.PRIMARY}
                        />
                      )}
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>
          </SmokedGlassSurface>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1},
  keyboardView: {flex: 1},
  headerActions: {flexDirection: 'row', alignItems: 'center', gap: 6},
  headerIconBtn: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.FULL,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contextStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.MD,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
    flexWrap: 'wrap',
  },
  contextItem: {flexDirection: 'row', alignItems: 'center', gap: 4},
  contextText: {fontFamily: FONTS.SEMIBOLD, fontSize: 11},
  contextDot: {width: 3, height: 3, borderRadius: 2, backgroundColor: '#64748B'},
  motivationBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.MD,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  motivationText: {fontFamily: FONTS.SERIF_ITALIC, flex: 1, fontSize: 13.5},
  attachedBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.MD,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  attachedLeft: {flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1},
  attachedLabel: {fontFamily: FONTS.BOLD, fontSize: 12, flex: 1},
  messageListFlex: {flex: 1},
  messageList: {padding: SPACING.MD, paddingBottom: SPACING.LG},
  messageListEmpty: {flexGrow: 1},
  centerContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.XXL,
  },
  loadingText: {fontFamily: FONTS.REGULAR, marginTop: SPACING.SM, fontSize: 13},
  emptyContainer: {
    alignItems: 'center',
    paddingHorizontal: SPACING.MD,
    paddingVertical: SPACING.LG,
  },
  heroBadge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontFamily: FONTS.BOLD,
    fontSize: 19,
    textAlign: 'center',
    marginTop: SPACING.SM + 4,
    marginBottom: SPACING.XS,
  },
  emptySubtitle: {
    fontFamily: FONTS.REGULAR,
    fontSize: 13.5,
    textAlign: 'center',
    marginBottom: SPACING.LG,
    lineHeight: 20,
  },
  promptsContainer: {width: '100%', gap: SPACING.SM},
  promptsTitle: {
    fontFamily: FONTS.SEMIBOLD,
    fontSize: 11.5,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  promptChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: RADIUS.LG,
    borderWidth: StyleSheet.hairlineWidth,
    borderTopWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: SPACING.MD,
  },
  promptIconBadge: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  promptText: {fontFamily: FONTS.SEMIBOLD, flex: 1, fontSize: 13},
  messageBubble: {
    borderRadius: RADIUS.LG,
    paddingHorizontal: SPACING.MD,
    paddingVertical: SPACING.SM + 4,
    marginBottom: SPACING.SM + 2,
  },
  userBubble: {
    maxWidth: '84%',
    alignSelf: 'flex-end',
    borderBottomRightRadius: 6,
  },
  aiBubble: {
    maxWidth: '92%',
    alignSelf: 'flex-start',
    borderWidth: StyleSheet.hairlineWidth,
    borderBottomLeftRadius: 6,
  },
  retryBubbleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.FULL,
  },
  retryBubbleTxt: {
    fontFamily: FONTS.BOLD,
    fontSize: 11.5,
  },
  userMaterialTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 4,
    opacity: 0.9,
  },
  userMaterialTagText: {
    fontFamily: FONTS.BOLD,
    fontSize: 10,
    color: '#E2E8F0',
  },
  typingBubble: {flexDirection: 'row', alignItems: 'center', gap: SPACING.SM},
  typingText: {fontFamily: FONTS.MEDIUM, fontSize: 12.5},
  quickActionWrap: {
    flexGrow: 0,
    flexShrink: 0,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  quickActionScroll: {
    flexGrow: 0,
    flexShrink: 0,
  },
  quickActionRow: {
    paddingHorizontal: SPACING.MD,
    paddingVertical: 8,
    gap: 8,
    alignItems: 'center',
  },
  quickActionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: RADIUS.FULL,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  quickActionPillText: {fontFamily: FONTS.SEMIBOLD, fontSize: 11.5},
  composerFloat: {
    marginHorizontal: 14,
    marginTop: 6,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: SPACING.SM,
  },
  attachBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    fontFamily: FONTS.REGULAR,
    flex: 1,
    borderRadius: RADIUS.XL,
    paddingHorizontal: SPACING.MD,
    paddingTop: 10,
    paddingBottom: 10,
    minHeight: 42,
    maxHeight: 112,
    fontSize: 14,
  },
  sendButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonDisabled: {opacity: 0.38},
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.34)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    maxHeight: '82%',
    paddingBottom: SPACING.XL,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: SPACING.MD,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  modalTitle: {fontFamily: FONTS.BOLD, fontSize: 16},
  newChatBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginHorizontal: SPACING.MD,
    marginTop: SPACING.MD,
    paddingVertical: 12,
    borderRadius: RADIUS.LG,
  },
  newChatText: {fontFamily: FONTS.BOLD, fontSize: 13.5},
  pickerControls: {padding: SPACING.MD, gap: SPACING.SM},
  searchInput: {
    fontFamily: FONTS.REGULAR,
    borderRadius: RADIUS.LG,
    paddingHorizontal: SPACING.MD,
    paddingVertical: 10,
    fontSize: 13.5,
  },
  uploadInlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: RADIUS.LG,
    paddingVertical: 11,
  },
  uploadInlineBtnText: {fontFamily: FONTS.BOLD, fontSize: 13},
  modalBody: {padding: SPACING.MD, gap: SPACING.SM},
  emptyModalText: {
    fontFamily: FONTS.REGULAR,
    textAlign: 'center',
    fontSize: 13,
    paddingVertical: SPACING.LG,
  },
  sessionGroup: {gap: 6, marginBottom: SPACING.SM},
  sessionGroupLabel: {
    fontFamily: FONTS.SEMIBOLD,
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  sessionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: SPACING.SM + 3,
    borderRadius: RADIUS.LG,
  },
  sessionRowTitle: {fontFamily: FONTS.BOLD, fontSize: 13.5},
  sessionRowSub: {fontFamily: FONTS.REGULAR, fontSize: 11.5, marginTop: 1},
});
