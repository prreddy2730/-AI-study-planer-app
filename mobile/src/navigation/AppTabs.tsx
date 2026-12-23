import React from 'react';
import {Animated} from 'react-native';
import {useReducedMotion} from '@/components/common/Motion';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {StyleSheet, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {AppIcon, type AppIconName} from '@/components/common/AppIcon';
import {SmokedGlassSurface} from '@/components/common/SmokedGlassSurface';
import {useThemeColors} from '@/stores/themeStore';
import {FONTS} from '@/constants/typography';

function TabLift({focused,children}:{focused:boolean;children:React.ReactNode}){
  const skip=useReducedMotion();
  const level=React.useRef(new Animated.Value(focused?1:0)).current;
  React.useEffect(()=>{
    if(skip){level.setValue(0);return}
    const anim=Animated.spring(level,{toValue:focused?1:0,stiffness:280,damping:22,mass:1,useNativeDriver:true});
    anim.start();
    return ()=>anim.stop();
  },[level,focused,skip]);
  return <Animated.View style={{transform:[{translateY:level.interpolate({inputRange:[0,1],outputRange:[0,-2]})},{scale:level.interpolate({inputRange:[0,1],outputRange:[1,1.08]})}]}}>{children}</Animated.View>
}

// Screens
import {DashboardScreen} from '@/screens/dashboard/DashboardScreen';
import {TimetableScreen} from '@/screens/timetable/TimetableScreen';
import {TimetableGenerateScreen} from '@/screens/timetable/TimetableGenerateScreen';
import {ExamsScreen} from '@/screens/exams/ExamsScreen';
import {AddExamScreen} from '@/screens/exams/AddExamScreen';
import {SubjectsScreen} from '@/screens/subjects/SubjectsScreen';
import {AddSubjectScreen} from '@/screens/subjects/AddSubjectScreen';
import {SubjectDetailScreen} from '@/screens/subjects/SubjectDetailScreen';
import {AiChatScreen} from '@/screens/ai/AiChatScreen';
import {MaterialsScreen} from '@/screens/materials/MaterialsScreen';
import {UploadMaterialScreen} from '@/screens/materials/UploadMaterialScreen';
import {AnalyticsScreen} from '@/screens/analytics/AnalyticsScreen';
import {StudyTogetherScreen} from '@/screens/studyTogether/StudyTogetherScreen';
import {ProfileScreen} from '@/screens/profile/ProfileScreen';
import {SettingsScreen} from '@/screens/settings/SettingsScreen';
import {NotificationsScreen} from '@/screens/notifications/NotificationsScreen';
import {SubscriptionScreen} from '@/screens/subscription/SubscriptionScreen';
import {StudyRecommendationsScreen} from '@/screens/recommendations/StudyRecommendationsScreen';
import {SmartFocusScreen} from '@/screens/focus/SmartFocusScreen';
import {CalendarSyncScreen} from '@/screens/calendar/CalendarSyncScreen';
import {MockExamScreen} from '@/screens/exams/MockExamScreen';

export type SharedWorkspaceParamList = {
  Subjects: undefined;
  AddSubject: {subjectId?: string} | undefined;
  SubjectDetail: {subjectId: string};
  Materials: undefined;
  UploadMaterial: undefined;
  Analytics: undefined;
  StudyTogether: {roomCode?: string} | undefined;
  TimetableGenerate: undefined;
  Settings: undefined;
  AddExam: {examId?: string; subjectId?: string} | undefined;
  Notifications: undefined;
  Subscription: undefined;
  StudyRecommendations: undefined;
  SmartFocus: undefined;
  CalendarSync: undefined;
  MockExam: undefined;
};

export type HomeStackParamList = SharedWorkspaceParamList & {
  Dashboard: undefined;
};

export type TimetableStackParamList = SharedWorkspaceParamList & {
  TimetableMain: undefined;
};

export type ExamsStackParamList = SharedWorkspaceParamList & {
  ExamsList: undefined;
};

export type ProfileStackParamList = SharedWorkspaceParamList & {
  ProfileMain: undefined;
};

export const WORKSPACE_ROUTE_NAMES = [
  'Subjects',
  'AddSubject',
  'SubjectDetail',
  'Materials',
  'UploadMaterial',
  'Analytics',
  'StudyTogether',
  'TimetableGenerate',
  'Settings',
  'AddExam',
  'Notifications',
  'Subscription',
  'StudyRecommendations',
  'SmartFocus',
  'CalendarSync',
  'MockExam',
] as const;

function renderSharedWorkspaceScreens(Stack: {Screen: any}) {
  return (
    <>
      <Stack.Screen name="Subjects" component={SubjectsScreen} />
      <Stack.Screen name="AddSubject" component={AddSubjectScreen} />
      <Stack.Screen name="SubjectDetail" component={SubjectDetailScreen} />
      <Stack.Screen name="Materials" component={MaterialsScreen} />
      <Stack.Screen name="UploadMaterial" component={UploadMaterialScreen} />
      <Stack.Screen name="Analytics" component={AnalyticsScreen} />
      <Stack.Screen name="StudyTogether" component={StudyTogetherScreen} />
      <Stack.Screen name="TimetableGenerate" component={TimetableGenerateScreen} />
      <Stack.Screen name="Settings" component={SettingsScreen} />
      <Stack.Screen name="AddExam" component={AddExamScreen} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} />
      <Stack.Screen name="Subscription" component={SubscriptionScreen} />
      <Stack.Screen name="StudyRecommendations" component={StudyRecommendationsScreen} />
      <Stack.Screen name="SmartFocus" component={SmartFocusScreen} />
      <Stack.Screen name="CalendarSync" component={CalendarSyncScreen} />
      <Stack.Screen name="MockExam" component={MockExamScreen} />
    </>
  );
}

const HomeStack = createNativeStackNavigator<HomeStackParamList>();
function HomeStackNavigator() {
  return (
    <HomeStack.Navigator screenOptions={{headerShown: false}}>
      <HomeStack.Screen name="Dashboard" component={DashboardScreen} />
      {renderSharedWorkspaceScreens(HomeStack)}
    </HomeStack.Navigator>
  );
}

const TimetableStack = createNativeStackNavigator<TimetableStackParamList>();
function TimetableStackNavigator() {
  return (
    <TimetableStack.Navigator screenOptions={{headerShown: false}}>
      <TimetableStack.Screen name="TimetableMain" component={TimetableScreen} />
      {renderSharedWorkspaceScreens(TimetableStack)}
    </TimetableStack.Navigator>
  );
}

const ExamsStack = createNativeStackNavigator<ExamsStackParamList>();
function ExamsStackNavigator() {
  return (
    <ExamsStack.Navigator screenOptions={{headerShown: false}}>
      <ExamsStack.Screen name="ExamsList" component={ExamsScreen} />
      {renderSharedWorkspaceScreens(ExamsStack)}
    </ExamsStack.Navigator>
  );
}

const ProfileStack = createNativeStackNavigator<ProfileStackParamList>();
function ProfileStackNavigator() {
  return (
    <ProfileStack.Navigator screenOptions={{headerShown: false}}>
      <ProfileStack.Screen name="ProfileMain" component={ProfileScreen} />
      {renderSharedWorkspaceScreens(ProfileStack)}
    </ProfileStack.Navigator>
  );
}

const TAB_ICON_MAP: Record<string, AppIconName> = {
  Home: 'home',
  Timetable: 'calendar',
  Exams: 'clipboard',
  AI: 'cpu',
  Profile: 'user',
};

const Tab = createBottomTabNavigator();

export function AppTabs() {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      screenOptions={({route}) => ({
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarBackground: () => (
          <SmokedGlassSurface fill borderRadius={28} intensity="dock" />
        ),
        tabBarStyle: [
          styles.tabBar,
          {
            bottom: Math.max(insets.bottom, 10),
          },
        ],
        tabBarActiveTintColor: colors.PRIMARY,
        tabBarInactiveTintColor: colors.TEXT_MUTED,
        tabBarLabelStyle: styles.tabLabel,
        tabBarIcon: ({focused, color}) => (
          <View
            style={[
              styles.iconPill,
              focused && {
                backgroundColor: colors.PRIMARY + '24',
                borderWidth: StyleSheet.hairlineWidth,
                borderColor: colors.PRIMARY + '55',
              },
            ]}>
            {focused && (
              <View
                style={[styles.activeDotBar, {backgroundColor: colors.PRIMARY}]}
              />
            )}
            <TabLift focused={focused}><AppIcon
              name={TAB_ICON_MAP[route.name] ?? 'circle'}
              size={19}
              color={color}
            /></TabLift>
          </View>
        ),
      })}>
      <Tab.Screen name="Home" component={HomeStackNavigator} />
      <Tab.Screen name="Timetable" component={TimetableStackNavigator} />
      <Tab.Screen name="Exams" component={ExamsStackNavigator} />
      <Tab.Screen name="AI" component={AiChatScreen} options={{title: 'AI Tutor'}} />
      <Tab.Screen name="Profile" component={ProfileStackNavigator} />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    position: 'absolute',
    left: 14,
    right: 14,
    height: 64,
    borderRadius: 28,
    borderTopWidth: 0,
    backgroundColor: 'transparent',
    paddingTop: 8,
    paddingBottom: 6,
    elevation: 0,
  },
  iconPill: {
    width: 50,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  activeDotBar: {
    position: 'absolute',
    top: -6,
    width: 18,
    height: 2.5,
    borderRadius: 1.5,
  },
  tabLabel: {
    fontFamily: FONTS.SEMIBOLD,
    fontSize: 11,
    marginTop: 2,
  },
});
