import React, {useState} from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation} from '@react-navigation/native';
import DocumentPicker, {
  type DocumentPickerResponse,
} from 'react-native-document-picker';
import {useForm, Controller} from 'react-hook-form';
import {z} from 'zod';
import {zodResolver} from '@hookform/resolvers/zod';
import {ScreenHeader} from '@/components/common/ScreenHeader';
import {Input} from '@/components/common/Input';
import {Button} from '@/components/common/Button';
import {AppIcon, type AppIconName} from '@/components/common/AppIcon';
import {useThemeColors} from '@/stores/themeStore';
import {useSubjects} from '@/hooks/useStudent';
import {useSaveMaterial, useUploadMaterial} from '@/hooks/useMaterials';
import type {MaterialType} from '@/types/material.types';
import type {SubjectResponse} from '@/types/student.types';
import {
  getMaxMaterialUploadBytes,
  inferMimeFromUrlOrName,
} from '@/utils/fileHelpers';
import {getErrorMessage} from '@/utils/errorHandler';
import {SPACING, RADIUS} from '@/constants/theme';

const materialSchema = z.object({
  title: z.string().min(2, 'Title must be at least 2 characters'),
  fileUrl: z.string().url('Please enter a valid URL (https://...)'),
  subjectId: z.string().optional(),
  textPreview: z.string().optional(),
});

type MaterialFormData = z.infer<typeof materialSchema>;

const MATERIAL_TYPES: {
  type: MaterialType;
  label: string;
  icon: AppIconName;
}[] = [
  {type: 'NOTES', label: 'Notes', icon: 'edit-3'},
  {type: 'DOCUMENT', label: 'Document / PDF', icon: 'file-text'},
  {type: 'PAST_PAPER', label: 'Past Paper', icon: 'book-open'},
  {type: 'SYLLABUS', label: 'Syllabus', icon: 'list'},
  {type: 'VIDEO', label: 'Video Lecture', icon: 'video'},
  {type: 'LINK', label: 'Web Link', icon: 'link'},
];

export function UploadMaterialScreen() {
  const colors = useThemeColors();
  const navigation = useNavigation<any>();
  const [document, setDocument] = useState<DocumentPickerResponse | null>(null);
  const [selectedType, setSelectedType] = useState<MaterialType>('DOCUMENT');

  const {data: subjects = []} = useSubjects();
  const {mutate: uploadFile, isPending: isUploading} = useUploadMaterial();
  const {mutate: saveMaterial, isPending: isSaving} = useSaveMaterial();

  const {
    control,
    handleSubmit,
    setValue,
    watch,
    formState: {errors},
  } = useForm<MaterialFormData>({
    resolver: zodResolver(
      document ? materialSchema.extend({fileUrl: z.string()}) : materialSchema,
    ),
    defaultValues: {
      title: '',
      fileUrl: '',
      subjectId: '',
      textPreview: '',
    },
  });

  const selectedSubjectId = watch('subjectId');

  const pickDocument = async () => {
    try {
      const file = await DocumentPicker.pickSingle({
        type: [
          DocumentPicker.types.pdf,
          DocumentPicker.types.docx,
          DocumentPicker.types.plainText,
          DocumentPicker.types.images,
          DocumentPicker.types.allFiles,
        ],
      });
      if (file.size != null && file.size > getMaxMaterialUploadBytes()) {
        Alert.alert('File Too Large', 'Study materials must be 50 MB or smaller.');
        return;
      }
      setDocument(file);
      if (!watch('title')) {
        setValue(
          'title',
          (file.name || 'Study material').replace(/\.[^/.]+$/, ''),
        );
      }
    } catch (error) {
      if (!DocumentPicker.isCancel(error)) {
        Alert.alert('File unavailable', getErrorMessage(error));
      }
    }
  };

  const inferMetadataFromUrl = (url: string, type: MaterialType) => {
    const inferred = inferMimeFromUrlOrName(url);
    let fileType = inferred.fileType;
    if (
      fileType === 'text/uri-list' &&
      (type === 'NOTES' || type === 'SYLLABUS')
    ) {
      fileType = 'text/plain';
    }
    return {fileType, fileName: inferred.fileName};
  };

  const onSubmit = (data: MaterialFormData) => {
    if (document) {
      uploadFile(
        {
          file: {
            uri: document.uri,
            type: document.type,
            name: document.name,
          },
          title: data.title.trim(),
          subjectId: data.subjectId || undefined,
          textPreview: data.textPreview?.trim() || undefined,
        },
        {
          onSuccess: () => {
            Alert.alert(
              'Material Uploaded',
              'AI is analyzing chapters & topics and generating an interactive quiz for these notes.',
            );
            navigation.goBack();
          },
          onError: err => Alert.alert('Upload Failed', getErrorMessage(err)),
        },
      );
      return;
    }

    const {fileType, fileName} = inferMetadataFromUrl(
      data.fileUrl,
      selectedType,
    );
    saveMaterial(
      {
        request: {
          title: data.title.trim(),
          fileName: fileName || data.title.trim(),
          subjectId: data.subjectId || undefined,
          materialType: selectedType,
          textPreview: data.textPreview?.trim() || undefined,
        },
        fileUrl: data.fileUrl.trim(),
        fileType,
        fileSizeBytes: 0,
      },
      {
        onSuccess: () => {
          Alert.alert('Saved', 'Study material added to your library.');
          navigation.goBack();
        },
        onError: err => Alert.alert('Save Failed', getErrorMessage(err)),
      },
    );
  };

  return (
    <SafeAreaView
      style={[styles.container, {backgroundColor: colors.BG_DEEP}]}
      edges={['top']}>
      <ScreenHeader title="Upload Material" showBack />

      <KeyboardAvoidingView
        style={{flex: 1}}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content}>
          <TouchableOpacity
            onPress={pickDocument}
            style={[
              styles.fileDropZone,
              {
                backgroundColor: colors.BG_SURFACE,
                borderColor: document ? colors.PRIMARY : colors.BG_BORDER,
              },
            ]}>
            <AppIcon
              name={document ? 'check-circle' : 'upload-cloud'}
              size={24}
              color={colors.PRIMARY}
            />
            <Text style={[styles.dropTitle, {color: colors.TEXT_PRIMARY}]}>
              {document?.name ||
                'Choose PDF, DOCX, PPTX, XLSX, TXT, MD, ZIP, or Image'}
            </Text>
            <Text style={[styles.dropSub, {color: colors.TEXT_MUTED}]}>
              AI automatically extracts topics, chapters & difficulty
            </Text>
          </TouchableOpacity>

          {document && (
            <Button
              label="Clear File & Use URL Instead"
              onPress={() => setDocument(null)}
              variant="ghost"
              size="sm"
            />
          )}

          {!document && (
            <>
              <Text style={[styles.label, {color: colors.TEXT_SECONDARY}]}>
                Resource Type
              </Text>
              <View style={styles.typeGrid}>
                {MATERIAL_TYPES.map(item => {
                  const isSelected = selectedType === item.type;
                  return (
                    <TouchableOpacity
                      key={item.type}
                      style={[
                        styles.typeCard,
                        {
                          backgroundColor: isSelected
                            ? colors.PRIMARY + '1C'
                            : colors.BG_SURFACE,
                          borderColor: isSelected
                            ? colors.PRIMARY
                            : colors.BG_BORDER,
                        },
                      ]}
                      onPress={() => setSelectedType(item.type)}>
                      <AppIcon
                        name={item.icon}
                        size={16}
                        color={
                          isSelected ? colors.PRIMARY : colors.TEXT_SECONDARY
                        }
                      />
                      <Text
                        style={[
                          styles.typeLabel,
                          {
                            color: isSelected
                              ? colors.PRIMARY
                              : colors.TEXT_PRIMARY,
                          },
                        ]}>
                        {item.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </>
          )}

          <Controller
            control={control}
            name="title"
            render={({field: {onChange, value}}) => (
              <Input
                label="Title *"
                placeholder="e.g. Unit 3 Trees & Graph Algorithms"
                value={value}
                onChangeText={onChange}
                error={errors.title?.message}
              />
            )}
          />

          {!document && (
            <Controller
              control={control}
              name="fileUrl"
              render={({field: {onChange, value}}) => (
                <Input
                  label="Resource URL *"
                  placeholder="https://..."
                  value={value}
                  onChangeText={onChange}
                  autoCapitalize="none"
                  keyboardType="url"
                  error={errors.fileUrl?.message}
                />
              )}
            />
          )}

          <Text style={[styles.label, {color: colors.TEXT_SECONDARY}]}>
            Subject (Optional — AI also auto-detects)
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.subjectRow}>
            {subjects.map((sub: SubjectResponse) => {
              const active = selectedSubjectId === sub.id;
              return (
                <TouchableOpacity
                  key={sub.id}
                  onPress={() => setValue('subjectId', active ? '' : sub.id)}
                  style={[
                    styles.subjectChip,
                    {
                      backgroundColor: active
                        ? colors.PRIMARY
                        : colors.BG_SURFACE,
                      borderColor: active ? colors.PRIMARY : colors.BG_BORDER,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.subjectChipTxt,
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

          <Controller
            control={control}
            name="textPreview"
            render={({field: {onChange, value}}) => (
              <Input
                label="Notes / Syllabus Excerpt (Optional)"
                placeholder="Paste key syllabus text or chapter headings..."
                value={value ?? ''}
                onChangeText={onChange}
                multiline
              />
            )}
          />

          <Button
            label={document ? 'Upload & Analyze File' : 'Save Study Resource'}
            onPress={handleSubmit(onSubmit)}
            loading={isUploading || isSaving}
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
  content: {padding: SPACING.MD, paddingBottom: 112, gap: SPACING.SM},
  fileDropZone: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: RADIUS.LG,
    padding: SPACING.LG,
    alignItems: 'center',
    gap: 6,
  },
  dropTitle: {fontSize: 14, fontWeight: '700', textAlign: 'center'},
  dropSub: {fontSize: 11, textAlign: 'center'},
  label: {fontSize: 13, fontWeight: '600', marginTop: 4},
  typeGrid: {flexDirection: 'row', flexWrap: 'wrap', gap: 8},
  typeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: RADIUS.MD,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  typeLabel: {fontSize: 12, fontWeight: '700'},
  subjectRow: {gap: 8, paddingVertical: 4},
  subjectChip: {
    borderWidth: 1,
    borderRadius: RADIUS.FULL,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  subjectChipTxt: {fontSize: 12, fontWeight: '700'},
  submitBtn: {marginTop: SPACING.MD},
});
