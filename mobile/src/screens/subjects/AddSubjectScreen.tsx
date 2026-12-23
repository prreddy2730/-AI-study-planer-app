import React, {useEffect, useState} from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Alert,
  Text,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation, useRoute} from '@react-navigation/native';
import type {RouteProp} from '@react-navigation/native';
import {useForm, Controller} from 'react-hook-form';
import {z} from 'zod';
import {zodResolver} from '@hookform/resolvers/zod';
import {
  useSubjects,
  useCreateSubject,
  useUpdateSubject,
} from '@/hooks/useStudent';
import {AnimatedBarFill} from '@/components/common/Motion';
import {Input} from '@/components/common/Input';
import {Button} from '@/components/common/Button';
import {ScreenHeader} from '@/components/common/ScreenHeader';
import {useThemeColors} from '@/stores/themeStore';
import {COLORS} from '@/constants/colors';
import {SPACING, RADIUS} from '@/constants/theme';
import {getErrorMessage} from '@/utils/errorHandler';
import type {SubjectResponse} from '@/types/student.types';

const schema = z.object({
  subjectName: z.string().trim().min(1, 'Subject name is required'),
  subjectCode: z.string().optional(),
  credits: z.string().optional(),
  difficultyLevel: z.string().optional(),
  semester: z.string().optional(),
  targetHours: z.string().refine(v=>!v||(/^\d+$/.test(v)&&Number(v)<=100),'Choose a whole number from 0 to 100').optional(),
  syllabus: z.string().max(10000).optional(),
});

type FormData = z.infer<typeof schema>;

const DIFFICULTY_OPTIONS = [
  {value: '1', label: 'Easy', color: COLORS.DIFFICULTY_1},
  {value: '2', label: 'Simple', color: COLORS.DIFFICULTY_2},
  {value: '3', label: 'Medium', color: COLORS.DIFFICULTY_3},
  {value: '4', label: 'Hard', color: COLORS.DIFFICULTY_4},
  {value: '5', label: 'Expert', color: COLORS.DIFFICULTY_5},
];

const COLOR_SWATCHES = [
  '#4F46E5',
  '#2563EB',
  '#0EA5E9',
  '#F59E0B',
  '#EF4444',
  '#10B981',
  '#EC4899',
];

export function AddSubjectScreen() {
  const colors = useThemeColors();
  const navigation = useNavigation<any>();
  const route =
    useRoute<RouteProp<{AddSubject: {subjectId?: string} | undefined}, 'AddSubject'>>();
  const subjectId = route.params?.subjectId;
  const isEdit = Boolean(subjectId);

  const [selectedColor, setSelectedColor] = useState('#4F46E5');
  const {data: subjects} = useSubjects();
  const {mutate: createSubject, isPending: isCreating} = useCreateSubject();
  const {mutate: updateSubject, isPending: isUpdating} = useUpdateSubject();

  const {
    control,
    handleSubmit,
    setValue,
    watch,
    formState: {errors},
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      subjectName: '',
      subjectCode: '',
      credits: '',
      difficultyLevel: '3',
      semester: '',
      targetHours: '',
      syllabus: '',
    },
  });

  const previewName=watch('subjectName');
  const previewGoal=watch('targetHours');
  const [trackWidth,setTrackWidth]=useState(0);
  const goal=Math.max(0,Math.min(100,Number(previewGoal)||0));
  const adjustGoal=(n:number)=>setValue('targetHours',String(Math.max(0,Math.min(100,Math.round(n)))),{shouldDirty:true,shouldValidate:true});
  const selectedDifficulty = watch('difficultyLevel');

  useEffect(() => {
    if (isEdit && subjects) {
      const subject = subjects.find((s: SubjectResponse) => s.id === subjectId);
      if (subject) {
        setValue('subjectName', subject.subjectName);
        setValue('subjectCode', subject.subjectCode ?? '');
        setValue('credits', subject.credits?.toString() ?? '');
        setValue('difficultyLevel', subject.difficultyLevel?.toString() ?? '3');
        setValue('semester', subject.semester?.toString() ?? '');
        setValue('targetHours', subject.targetHours?.toString() ?? '');
        setValue('syllabus', subject.syllabus ?? '');
        if (subject.color) setSelectedColor(subject.color);
      }
    }
  }, [isEdit, subjectId, subjects, setValue]);

  const onSubmit = (data: FormData) => {
    const payload = {
      subjectName: data.subjectName.trim(),
      subjectCode: data.subjectCode?.trim() || undefined,
      credits: data.credits ? parseInt(data.credits, 10) : undefined,
      difficultyLevel: data.difficultyLevel
        ? parseInt(data.difficultyLevel, 10)
        : 3,
      semester: data.semester ? parseInt(data.semester, 10) : undefined,
      targetHours: data.targetHours ? parseInt(data.targetHours, 10) : undefined,
      clearTargetHours: isEdit && !data.targetHours,
      color: selectedColor,
      syllabus: data.syllabus?.trim() || undefined,
    };

    const options = {
      onSuccess: () => navigation.goBack(),
      onError: (err: unknown) => Alert.alert('Error', getErrorMessage(err)),
    };

    if (isEdit && subjectId) {
      updateSubject({id: subjectId, data: payload}, options);
    } else {
      createSubject(payload, options);
    }
  };

  return (
    <SafeAreaView
      style={[styles.container, {backgroundColor: colors.BG_DEEP}]}
      edges={['top']}>
      <ScreenHeader
        title={isEdit ? 'Edit Subject' : 'Add Subject'}
        showBack
      />
      <KeyboardAvoidingView
        style={{flex: 1}}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={{borderRadius:22,borderLeftWidth:7,borderColor:selectedColor,backgroundColor:colors.BG_SURFACE,padding:18,gap:6}}>
          <Text numberOfLines={2} style={{fontWeight:'900',fontSize:22,color:colors.TEXT_PRIMARY}}>{previewName?.trim()||'New subject'}</Text>
          <Text style={{color:colors.TEXT_SECONDARY}}>Level {selectedDifficulty} · {previewGoal?previewGoal+' h per week':'No weekly target'}</Text>
        </View>
        <Controller
            control={control}
            name="subjectName"
            render={({field: {onChange, value}}) => (
              <Input
                label="Subject Name *"
                placeholder="e.g. Data Structures & Algorithms"
                value={value}
                onChangeText={onChange}
                error={errors.subjectName?.message}
              />
            )}
          />

          <Controller
            control={control}
            name="subjectCode"
            render={({field: {onChange, value}}) => (
              <Input
                label="Course Code"
                placeholder="e.g. CS301"
                value={value ?? ''}
                onChangeText={onChange}
              />
            )}
          />

          <Controller
            control={control}
            name="syllabus"
            render={({field: {onChange, value}}) => (
              <Input
                label="Syllabus / Topics (Optional — AI fills if left blank)"
                placeholder="e.g. Unit 1: Arrays & Lists, Trees, Graphs, Dynamic Programming"
                value={value ?? ''}
                onChangeText={onChange}
                multiline
                numberOfLines={3}
              />
            )}
          />

          <View style={styles.row}>
            <Controller
              control={control}
              name="credits"
              render={({field: {onChange, value}}) => (
                <Input
                  label="Credits"
                  placeholder="4"
                  keyboardType="numeric"
                  value={value ?? ''}
                  onChangeText={onChange}
                  containerStyle={{flex: 1}}
                />
              )}
            />
            <Controller
              control={control}
              name="semester"
              render={({field: {onChange, value}}) => (
                <Input
                  label="Semester"
                  placeholder="5"
                  keyboardType="numeric"
                  value={value ?? ''}
                  onChangeText={onChange}
                  containerStyle={{flex: 1}}
                />
              )}
            />
            <Controller
              control={control}
              name="targetHours"
              render={({field: {onChange, value}}) => (
                <Input
                  label="Weekly hours"
                  error={errors.targetHours?.message}
                  placeholder="24"
                  keyboardType="numeric"
                  value={value ?? ''}
                  onChangeText={onChange}
                  containerStyle={{flex: 1}}
                />
              )}
            />
          </View>
        <View accessible accessibilityRole="adjustable" accessibilityLabel="Weekly target in hours"
            accessibilityValue={{min:0,max:100,now:goal}}
            accessibilityActions={[{name:'increment'},{name:'decrement'}]}
            onAccessibilityAction={e=>adjustGoal(goal+(e.nativeEvent.actionName==='increment'?1:-1))}
            onLayout={e=>setTrackWidth(e.nativeEvent.layout.width)}
            onStartShouldSetResponder={()=>trackWidth>0}
            onResponderGrant={e=>adjustGoal(100*e.nativeEvent.locationX/trackWidth)}
            onResponderMove={e=>adjustGoal(100*e.nativeEvent.locationX/trackWidth)}
            style={{height:44,justifyContent:'center'}}>
            <View pointerEvents="none">
              <AnimatedBarFill color={selectedColor} trackColor={colors.BG_ELEVATED} percent={goal} delay={0} height={8}/>
              <View style={{position:'absolute',top:-6,left:goal*Math.max(0,trackWidth-20)/100,width:20,height:20,
                borderRadius:10,backgroundColor:selectedColor,borderColor:colors.BG_SURFACE,borderWidth:2}}/>
            </View>
          </View>
          <View style={{flexDirection:'row',gap:6,flexWrap:'wrap'}}>
          {['5','10','20','40',''].map(v=><TouchableOpacity key={v} onPress={()=>setValue('targetHours',v,{shouldDirty:true,shouldValidate:true})}>
            <Text style={{color:colors.TEXT_PRIMARY,padding:11,borderRadius:14,borderWidth:1,borderColor:v===previewGoal?selectedColor:colors.BG_BORDER}}>{v?v+'h':'Clear'}</Text>
          </TouchableOpacity>)}
        </View>

          <Text style={[styles.label, {color: colors.TEXT_SECONDARY}]}>
            Difficulty Level
          </Text>
          <View style={styles.chipRow}>
            {DIFFICULTY_OPTIONS.map(opt => {
              const active = selectedDifficulty === opt.value;
              return (
                <TouchableOpacity
                  key={opt.value}
                  onPress={() => setValue('difficultyLevel', opt.value)}
                  style={[
                    styles.diffChip,
                    {
                      backgroundColor: active
                        ? opt.color
                        : colors.BG_SURFACE,
                      borderColor: active ? opt.color : colors.BG_BORDER,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.diffTxt,
                      {color: active ? '#FFFFFF' : colors.TEXT_PRIMARY},
                    ]}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={[styles.label, {color: colors.TEXT_SECONDARY}]}>
            Accent Color
          </Text>
          <View style={styles.swatchRow}>
            {COLOR_SWATCHES.map(hex => {
              const active = selectedColor === hex;
              return (
                <TouchableOpacity
                  key={hex}
                  onPress={() => setSelectedColor(hex)}
                  style={[
                    styles.swatch,
                    {backgroundColor: hex},
                    active && {
                      borderWidth: 3,
                      borderColor: colors.TEXT_PRIMARY,
                      transform: [{scale: 1.1}],
                    },
                  ]}
                />
              );
            })}
          </View>

          <Button
            label={isEdit ? 'Save Subject' : 'Create Subject'}
            onPress={handleSubmit(onSubmit)}
            loading={isCreating || isUpdating}
            size="lg"
            style={styles.submitBtn}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1},
  content: {padding: SPACING.MD, paddingBottom: 112, gap: SPACING.XS},
  row: {flexDirection: 'row', gap: SPACING.SM},
  label: {fontSize: 13, fontWeight: '600', marginTop: SPACING.SM, marginBottom: 6},
  chipRow: {flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: SPACING.SM},
  diffChip: {
    borderWidth: 1,
    borderRadius: RADIUS.FULL,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  diffTxt: {fontSize: 12, fontWeight: '700'},
  swatchRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
    marginBottom: SPACING.LG,
  },
  swatch: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  submitBtn: {marginTop: SPACING.MD},
});
