import {PlannerTour} from '@/components/common/PlannerTour';
import React, {useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
  TouchableOpacity,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useForm, Controller} from 'react-hook-form';
import {z} from 'zod';
import {zodResolver} from '@hookform/resolvers/zod';
import {Input} from '@/components/common/Input';
import {Button} from '@/components/common/Button';
import {AppIcon} from '@/components/common/AppIcon';
import {AlpineHorizonArt} from '@/components/common/AlpineHorizonArt';
import {GlassCard} from '@/components/common/GlassCard';
import {FadeSlideIn, PressableScale, ShimmerSweep} from '@/components/common/Motion';
import {useThemeColors} from '@/stores/themeStore';
import {SPACING, RADIUS, SHADOWS} from '@/constants/theme';
import {FONTS} from '@/constants/typography';
import {
  signInWithEmail,
  registerWithEmail,
  signInWithGoogle,
} from '@/auth/firebaseAuth';
import {loginWithFirebaseToken} from '@/api/auth.api';
import {useAuthStore} from '@/stores/authStore';
import {getErrorMessage} from '@/utils/errorHandler';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const registerSchema = z
  .object({
    email: z.string().email('Enter a valid email'),
    password: z.string().min(6, 'Password must be at least 6 characters'),
    confirmPassword: z.string(),
  })
  .refine(d => d.password === d.confirmPassword, {
    message: "Passwords don't match",
    path: ['confirmPassword'],
  });

type LoginForm = z.infer<typeof loginSchema>;
type RegisterForm = z.infer<typeof registerSchema>;

function GoogleMark() {
  return (
    <View style={styles.googleBadge}>
      <Text style={styles.googleLetter}>G</Text>
    </View>
  );
}

export function LoginScreen() {
  const colors = useThemeColors();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const {setSession} = useAuthStore();

  const {
    control: loginControl,
    handleSubmit: handleLoginSubmit,
    formState: {errors: loginErrors},
  } = useForm<LoginForm>({resolver: zodResolver(loginSchema)});

  const {
    control: registerControl,
    watch: watchRegister,
    handleSubmit: handleRegisterSubmit,
    formState: {errors: registerErrors},
  } = useForm<RegisterForm>({resolver: zodResolver(registerSchema)});

  const candidate=watchRegister('password') || '';
  const strength=Number(candidate.length>=6)+Number(candidate.length>=12)+Number(/[0-9]/.test(candidate))+Number(/[^a-z0-9]/i.test(candidate));
  const busy = loading || googleLoading;

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    try {
      const firebaseToken = await signInWithGoogle();
      if (!firebaseToken) {
        return; // User cancelled picker
      }
      const authResponse = await loginWithFirebaseToken(firebaseToken);
      await setSession(authResponse);
    } catch (err) {
      Alert.alert('Google Sign-In Failed', getErrorMessage(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleLogin = async (data: LoginForm) => {
    setLoading(true);
    try {
      const cleanEmail = data.email.trim().toLowerCase();
      const firebaseToken = await signInWithEmail(cleanEmail, data.password);
      const authResponse = await loginWithFirebaseToken(firebaseToken);
      await setSession(authResponse);
    } catch (err) {
      Alert.alert('Login Failed', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (data: RegisterForm) => {
    setLoading(true);
    try {
      const cleanEmail = data.email.trim().toLowerCase();
      const firebaseToken = await registerWithEmail(cleanEmail, data.password);
      const authResponse = await loginWithFirebaseToken(firebaseToken);
      await setSession(authResponse);
    } catch (err) {
      Alert.alert('Registration Failed', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView
      style={[styles.flex, {backgroundColor: colors.BG_DEEP}]}
      edges={['top']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          style={[styles.container, {backgroundColor: colors.BG_DEEP}]}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <AlpineHorizonArt height={210} variant="auth" style={styles.heroBackdrop} />

          <FadeSlideIn delay={20} style={styles.header}>
            <View
              style={[
                styles.logoBadge,
                {
                  backgroundColor: colors.PRIMARY + '1C',
                  borderColor: colors.PRIMARY + '55',
                },
              ]}>
              <AppIcon name="book-open" size={26} color={colors.PRIMARY} />
            </View>
            <Text style={[styles.title, {color: colors.TEXT_PRIMARY}]}>
              {mode === 'login' ? 'Welcome ' : 'Start '}
              <Text style={[styles.titleAccent, {color: colors.PRIMARY}]}>
                {mode === 'login' ? 'back' : 'smarter'}
              </Text>
            </Text>
            <Text style={[styles.subtitle, {color: colors.TEXT_SECONDARY}]}>
              {mode === 'login'
                ? 'Your timetable, notes, and AI tutor synced in one calm workspace.'
                : 'Create your AI-powered academic workspace across web and mobile.'}
            </Text>
          </FadeSlideIn>

          <PlannerTour />
          <FadeSlideIn delay={90} style={styles.sheet}>
            {/* Primary Google OAuth Button */}
            <PressableScale onPress={handleGoogleSignIn} disabled={busy}>
              <ShimmerSweep borderRadius={RADIUS.MD} intervalMs={3800}>
                <View
                  style={[
                    styles.googleBtn,
                    {
                      backgroundColor:
                        colors.mode === 'dark' ? '#FFFFFF' : colors.BG_SURFACE,
                      borderColor: colors.BG_BORDER,
                    },
                    busy && styles.disabledBtn,
                  ]}>
                  <GoogleMark />
                  <Text
                    style={[
                      styles.googleBtnText,
                      {
                        color:
                          colors.mode === 'dark' ? '#0F172A' : colors.TEXT_PRIMARY,
                      },
                    ]}>
                    {googleLoading ? 'Connecting Google…' : 'Continue with Google'}
                  </Text>
                </View>
              </ShimmerSweep>
            </PressableScale>

            <View style={styles.dividerRow}>
              <View
                style={[styles.dividerLine, {backgroundColor: colors.BG_BORDER}]}
              />
              <Text style={[styles.dividerText, {color: colors.TEXT_MUTED}]}>
                or use email
              </Text>
              <View
                style={[styles.dividerLine, {backgroundColor: colors.BG_BORDER}]}
              />
            </View>

            {/* Optical Smoked Glass Auth Container */}
            <GlassCard ambientTone="aurora" padding={16} style={styles.authGlass}>
              {/* Segmented Mode Switch */}
              <View
                style={[
                  styles.modeToggle,
                  {
                    backgroundColor: colors.BG_DEEP + 'AA',
                    borderColor: colors.BG_BORDER,
                  },
                ]}>
              {(['login', 'register'] as const).map(tab => {
                const active = mode === tab;
                return (
                  <TouchableOpacity
                    key={tab}
                    onPress={() => setMode(tab)}
                    activeOpacity={0.8}
                    style={[
                      styles.modeBtn,
                      active && {backgroundColor: colors.PRIMARY},
                    ]}>
                    <Text
                      style={[
                        styles.modeBtnText,
                        {
                          color: active
                            ? colors.TEXT_INVERSE
                            : colors.TEXT_SECONDARY,
                        },
                      ]}>
                      {tab === 'login' ? 'Sign In' : 'Create Account'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {mode === 'login' && (
              <View style={styles.form}>
                <Controller
                  control={loginControl}
                  name="email"
                  render={({field: {onChange, value}}) => (
                    <Input
                      label="Email"
                      placeholder="student@university.edu"
                      value={value ?? ''}
                      onChangeText={onChange}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      error={loginErrors.email?.message}
                    />
                  )}
                />
                <Controller
                  control={loginControl}
                  name="password"
                  render={({field: {onChange, value}}) => (
                    <Input
                      label="Password"
                      placeholder="Enter your password"
                      value={value ?? ''}
                      onChangeText={onChange}
                      secureTextEntry
                      error={loginErrors.password?.message}
                    />
                  )}
                />
                <Button
                  label="Sign In"
                  onPress={handleLoginSubmit(handleLogin)}
                  loading={loading}
                  disabled={busy}
                  size="lg"
                  style={styles.submitBtn}
                />
              </View>
            )}

            {mode === 'register' && (
              <View style={styles.form}>
                <Controller
                  control={registerControl}
                  name="email"
                  render={({field: {onChange, value}}) => (
                    <Input
                      label="Email"
                      placeholder="student@university.edu"
                      value={value ?? ''}
                      onChangeText={onChange}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      error={registerErrors.email?.message}
                    />
                  )}
                />
                <Controller
                  control={registerControl}
                  name="password"
                  render={({field: {onChange, value}}) => (
                    <Input
                      label="Password"
                      placeholder="Min 6 characters"
                      value={value ?? ''}
                      onChangeText={onChange}
                      secureTextEntry
                      error={registerErrors.password?.message}
                    />
                  )}
                />
                {candidate.length>0 && <View style={{gap:5}}>
                  <View style={{flexDirection:'row',gap:5}}>{[1,2,3,4].map(n=><View key={n} style={{flex:1,height:4,borderRadius:4,backgroundColor:n<=strength?colors.PRIMARY:colors.BG_BORDER}}/>)}</View>
                  <Text style={{color:colors.TEXT_SECONDARY}}>{candidate.length<6?'Use at least 6 characters.':candidate.length<12?'Try 12 or more characters.':'Use a password unique to this account.'}</Text>
                </View>}
                <Controller
                  control={registerControl}
                  name="confirmPassword"
                  render={({field: {onChange, value}}) => (
                    <Input
                      label="Confirm Password"
                      placeholder="Repeat your password"
                      value={value ?? ''}
                      onChangeText={onChange}
                      secureTextEntry
                      error={registerErrors.confirmPassword?.message}
                    />
                  )}
                />
                <Button
                  label="Create Account"
                  onPress={handleRegisterSubmit(handleRegister)}
                  loading={loading}
                  disabled={busy}
                  size="lg"
                  style={styles.submitBtn}
                />
              </View>
            )}
            </GlassCard>
          </FadeSlideIn>

          <Text style={[styles.disclaimer, {color: colors.TEXT_MUTED}]}>
            By continuing you agree to our Terms of Service and Privacy Policy.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  container: {flex: 1},
  content: {paddingBottom: SPACING.XXL},
  heroBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  header: {
    alignItems: 'flex-start',
    paddingHorizontal: SPACING.LG,
    paddingTop: SPACING.LG,
    paddingBottom: SPACING.LG,
  },
  logoBadge: {
    width: 54,
    height: 54,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.MD,
  },
  title: {
    fontFamily: FONTS.BOLD,
    fontSize: 32,
    letterSpacing: -0.8,
  },
  titleAccent: {
    fontFamily: FONTS.SERIF_ITALIC,
    fontSize: 36,
  },
  subtitle: {
    fontFamily: FONTS.REGULAR,
    fontSize: 14,
    marginTop: 6,
    lineHeight: 20,
  },
  sheet: {
    paddingHorizontal: SPACING.LG,
  },
  authGlass: {
    marginBottom: SPACING.MD,
  },
  googleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    height: 52,
    borderRadius: RADIUS.MD,
    borderWidth: 1,
    ...SHADOWS.subtle,
  },
  disabledBtn: {opacity: 0.6},
  googleBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleLetter: {
    fontFamily: FONTS.BOLD,
    fontSize: 14,
    color: '#4285F4',
  },
  googleBtnText: {
    fontFamily: FONTS.SEMIBOLD,
    fontSize: 15,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginVertical: SPACING.MD,
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
  dividerText: {
    fontFamily: FONTS.MEDIUM,
    fontSize: 12,
  },
  modeToggle: {
    flexDirection: 'row',
    borderRadius: RADIUS.MD,
    padding: 4,
    marginBottom: SPACING.LG,
    borderWidth: 1,
  },
  modeBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: RADIUS.SM,
  },
  modeBtnText: {
    fontFamily: FONTS.SEMIBOLD,
    fontSize: 14,
  },
  form: {marginBottom: SPACING.MD},
  submitBtn: {marginTop: SPACING.XS},
  disclaimer: {
    fontFamily: FONTS.REGULAR,
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
    paddingHorizontal: SPACING.LG,
  },
});
