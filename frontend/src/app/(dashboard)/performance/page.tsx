'use client';

import {useQuery, useQueryClient} from '@tanstack/react-query';
import {QK} from '@/constants/queryKeys';
import {timetableApi} from '@/api/timetable.api';
import {performanceApi, MarksLogItem} from '@/api/performance.api';
import {useSubjects} from '@/hooks/useSubjects';
import {calculateSlotDuration,resolveSubjectName} from '@/utils/dashboardStats';
import {dayKey} from '@/utils/dateHelpers';
import {Counter,VisitCalendar} from '@/components/dashboard/StudyMotion';
import React, { useState } from 'react';
import { usePerformanceReport, usePriority, useAcademicReadiness, useAiPerformanceAnalysis } from '@/hooks/usePerformance';
import { SubjectPerformance, Mark } from '@/types/api.types';
import {
  RadialBarChart, RadialBar, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  LineChart, Line,
  Cell,
} from 'recharts';
import {
  TrendingUp,
  TrendingDown,
  Minus,
  Lightbulb,
  Medal,
  Sparkles,
  Brain,
  BarChart3,
  Activity,
  Award,
  Pencil,
  Trash2,
  Plus,
} from 'lucide-react';
import styles from './performance.module.css';

interface TooltipItem {
  name?: string;
  value?: number | string;
  color?: string;
  dataKey?: string;
}

interface CustomChartTooltipProps {
  active?: boolean;
  payload?: TooltipItem[];
  label?: string;
  unit?: string;
}

function CustomChartTooltip({ active, payload, label, unit = '%' }: CustomChartTooltipProps) {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className={styles.customTooltip}>
      {label && <div className={styles.tooltipLabel}>{label}</div>}
      <div className={styles.tooltipPayloadList}>
        {payload.map((item, idx) => (
          <div key={idx} className={styles.tooltipItem}>
            <span
              className={styles.tooltipDot}
              style={{ backgroundColor: item.color || 'hsl(var(--primary))' }}
            />
            <span className={styles.tooltipName}>{item.name || item.dataKey}:</span>
            <span className={styles.tooltipValue}>
              {typeof item.value === 'number' ? `${item.value.toFixed(1)}${unit}` : item.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function PerformancePage() {
  const qc = useQueryClient();
  const { data: subjects = [] } = useSubjects();
  const { data: marksLog = [] } = useQuery<MarksLogItem[]>({
    queryKey: ['marks-log'],
    queryFn: performanceApi.getMarks,
  });
  const { data: report, isLoading: loadingReport } = usePerformanceReport();
  const { data: priority, isLoading: loadingPriority } = usePriority();
  const { data: readinessData } = useAcademicReadiness();
  const readiness = readinessData && Number.isFinite(readinessData.overallReadiness) ? readinessData : null;
  const { data: aiAnalysis, isLoading: loadingAiAnalysis, refetch: runAiAnalysis } = useAiPerformanceAnalysis();
  const [weakFirst,setWeakFirst]=useState(false);
  const [showAnalysis, setShowAnalysis] = useState(false);

  const [newSubjectId, setNewSubjectId] = useState('');
  const [newExamType, setNewExamType] = useState('MIDTERM');
  const [newObtained, setNewObtained] = useState('');
  const [newTotal, setNewTotal] = useState('100');
  const [newDate, setNewDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [savingMark, setSavingMark] = useState(false);
  const [editingMarkId, setEditingMarkId] = useState<string | null>(null);
  const [editObtained, setEditObtained] = useState('');
  const [editTotal, setEditTotal] = useState('');
  const [editExamType, setEditExamType] = useState('MIDTERM');

  const invalidatePerformanceAll = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['marks-log'] }),
      qc.invalidateQueries({ queryKey: QK.performance }),
      qc.invalidateQueries({ queryKey: QK.priority }),
      qc.invalidateQueries({ queryKey: QK.readiness }),
      qc.invalidateQueries({ queryKey: QK.aiAnalysis }),
    ]);
  };

  const handleAddMark = async (e: React.FormEvent) => {
    e.preventDefault();
    const sid = newSubjectId || subjects[0]?.id;
    const obtained = Number(newObtained);
    const total = Number(newTotal) || 100;
    if (!sid || !Number.isFinite(obtained) || savingMark) return;
    setSavingMark(true);
    try {
      await performanceApi.addMark({
        subjectId: sid,
        score: obtained,
        maxScore: total,
        testName: newExamType,
        date: newDate,
        ...({ examType: newExamType, marksObtained: obtained, totalMarks: total, examDate: newDate } as Record<string, unknown>),
      });
      setNewObtained('');
      await invalidatePerformanceAll();
    } finally {
      setSavingMark(false);
    }
  };

  const handleUpdateMark = async (mark: MarksLogItem) => {
    const obtained = Number(editObtained);
    const total = Number(editTotal) || 100;
    if (!Number.isFinite(obtained)) return;
    await performanceApi.updateMark(mark.id, {
      subjectId: mark.subjectId || undefined,
      examType: editExamType,
      marksObtained: obtained,
      totalMarks: total,
      examDate: mark.examDate || undefined,
    });
    setEditingMarkId(null);
    await invalidatePerformanceAll();
  };

  const handleDeleteMark = async (marksId: string) => {
    await performanceApi.deleteMark(marksId);
    await invalidatePerformanceAll();
  };

  const handleAnalyzeClick = async () => {
    setShowAnalysis(true);
    await runAiAnalysis();
  };

  const hasTrend = Boolean(report?.trend && (report.trend === 'improving' || report.trend === 'declining' || report.trend === 'stable'));

  const trendIcon = report?.trend === 'improving' ? (
    <TrendingUp size={16} className={styles.trendIconUp} />
  ) : report?.trend === 'declining' ? (
    <TrendingDown size={16} className={styles.trendIconDown} />
  ) : (
    <Minus size={16} className={styles.trendIconStable} />
  );

  const trendData = report?.subjectBreakdown?.flatMap((sub: SubjectPerformance) =>
    (sub.marksHistory || []).map((m: Mark) => ({
      date: m.date,
      [sub.subjectName]: m.score,
    }))
  ).reduce((acc: Record<string, unknown>[], cur: Record<string, unknown>) => {
    const existing = acc.find((d: Record<string, unknown>) => d.date === cur.date);
    if (existing) { Object.assign(existing, cur); return acc; }
    return [...acc, cur];
  }, []) ?? [];

  trendData.sort((a,b)=>String(a.date).localeCompare(String(b.date)));
  const subjectColors = ['#0284c7', '#7c3aed', '#0284c7', '#d97706', '#059669', '#ec4899'];

  const hasSubjectData = Boolean(
    report?.subjectBreakdown &&
    report.subjectBreakdown.length > 0 &&
    report.subjectBreakdown.some((s: SubjectPerformance) => (s.averageScore ?? 0) > 0 || (s.marksHistory && s.marksHistory.length > 0))
  );

  const {data: plan, isError: planError} = useQuery({queryKey:QK.timetable,queryFn:timetableApi.getActive});
  const today=new Date();
  const boundary=(n:number)=>dayKey(new Date(today.getFullYear(),today.getMonth(),today.getDate()-n));
  const completed=(plan?.slots??[]).filter(s=>(s.isCompleted||s.status==='completed') && s.date && s.date.slice(0,10)<=boundary(0));
  const weekly = (offset:number)=>completed.filter(s=>s.date && s.date.slice(0,10)>=boundary(offset+6) && s.date.slice(0,10)<=boundary(offset));
  const thisWeek=weekly(0), lastWeek=weekly(7);
  const minutes=(items:typeof completed)=>items.reduce((n,s)=>n+calculateSlotDuration(s),0);
  const change=minutes(thisWeek)-minutes(lastWeek);
  const hoursBySubject=new Map<string,number>();
  for(const slot of thisWeek){
    const name=resolveSubjectName(slot);
    hoursBySubject.set(name,(hoursBySubject.get(name)??0)+calculateSlotDuration(slot));
  }
  const start = plan?.slots?.map(s=>s.date?.slice(0,10)).filter(Boolean).sort()[0];
  const readinessTier = readiness
    ? readiness.overallReadiness >= 80
      ? { label: 'Exam Ready', color: styles.tierHigh }
      : readiness.overallReadiness >= 55
      ? { label: 'Good Progress', color: styles.tierMedium }
      : readiness.overallReadiness >= 35
      ? { label: 'Developing', color: styles.tierDeveloping }
      : { label: 'Getting Started', color: styles.tierLow }
    : null;

  return (
    <div className={styles.container}>
      <VisitCalendar/>
      <div className={styles.headerGroup}>
        <div>
          <h1 className={styles.pageTitle}>Performance Analytics</h1>
          <p className={styles.pageSubtitle}>A detailed breakdown of your academic progress and AI readiness.</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <button
            onClick={handleAnalyzeClick}
            disabled={loadingAiAnalysis}
            className={styles.btnAnalyze}
            id="btn-analyze-performance"
          >
            <Sparkles size={16} />
            {loadingAiAnalysis ? 'Analyzing...' : 'Analyze My Performance'}
          </button>
          {hasTrend && (
            <div className={styles.trendBadge}>
              {trendIcon}
              <span>{report?.trend}</span>
            </div>
          )}
        </div>
      </div>

      {/* ── PHASE 6: ACADEMIC READINESS CARD ── */}
      {readiness && (
        <div className={styles.readinessCard}>
          <div className={styles.readinessHeader}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Brain size={22} className={styles.readinessIcon} />
                <h3 className={styles.cardTitle} style={{ fontSize: '1.25rem' }}>Academic Readiness Index</h3>
                {readinessTier && (
                  <span className={`${styles.readinessTierBadge} ${readinessTier.color}`}>
                    {readinessTier.label}
                  </span>
                )}
              </div>
              <p style={{ fontSize: '0.8125rem', color: 'hsl(var(--muted-foreground))', margin: '0.35rem 0 0 0' }}>
                Multi-factor composite preparedness score based on performance, upcoming exams, consistency, and syllabus coverage.
              </p>
            </div>
            <div className={styles.readinessScoreBig}>
              {readiness.overallReadiness}%
            </div>
          </div>

          <div className={styles.readinessPillarsGrid}>
            <div className={styles.pillarItem}>
              <div className={styles.pillarLabelRow}>
                <span>Subject Performance</span>
                <span className={styles.pillarScore}>{readiness.subjectPerformanceScore}%</span>
              </div>
              <div className={styles.pillarBar}>
                <div
                  className={styles.pillarFill}
                  style={{
                    width: `${readiness.subjectPerformanceScore}%`,
                    background: 'linear-gradient(90deg, #0284c7, #0891b2)',
                  }}
                />
              </div>
            </div>

            <div className={styles.pillarItem}>
              <div className={styles.pillarLabelRow}>
                <span>Exam Preparation</span>
                <span className={styles.pillarScore}>{readiness.examPreparationScore}%</span>
              </div>
              <div className={styles.pillarBar}>
                <div
                  className={styles.pillarFill}
                  style={{
                    width: `${readiness.examPreparationScore}%`,
                    background: 'linear-gradient(90deg, #0284c7, #38bdf8)',
                  }}
                />
              </div>
            </div>

            <div className={styles.pillarItem}>
              <div className={styles.pillarLabelRow}>
                <span>Study Consistency</span>
                <span className={styles.pillarScore}>{readiness.studyConsistencyScore}%</span>
              </div>
              <div className={styles.pillarBar}>
                <div
                  className={styles.pillarFill}
                  style={{
                    width: `${readiness.studyConsistencyScore}%`,
                    background: 'linear-gradient(90deg, #7c3aed, #a855f7)',
                  }}
                />
              </div>
            </div>

            <div className={styles.pillarItem}>
              <div className={styles.pillarLabelRow}>
                <span>Material Coverage</span>
                <span className={styles.pillarScore}>{readiness.materialCoverageScore}%</span>
              </div>
              <div className={styles.pillarBar}>
                <div
                  className={styles.pillarFill}
                  style={{
                    width: `${readiness.materialCoverageScore}%`,
                    background: 'linear-gradient(90deg, #d97706, #f59e0b)',
                  }}
                />
              </div>
            </div>
          </div>

          {readiness.aiExplanation && (
            <div className={styles.aiExplanationBox}>
              <Sparkles size={16} className={styles.aiExplanationIcon} />
              <span>{readiness.aiExplanation}</span>
            </div>
          )}
        </div>
      )}

      {/* ── PHASE 4: AI PERFORMANCE ANALYSIS DIAGNOSTIC ── */}
      {showAnalysis && aiAnalysis && (
        <div className={styles.analysisCard}>
          <div className={styles.cardTitleWrap}>
            <Sparkles size={20} color="#7c3aed" />
            <h3 className={styles.cardTitle}>AI Performance Diagnostic & Action Plan</h3>
          </div>

          <p style={{ fontSize: '0.875rem', lineHeight: 1.6, margin: '0 0 1rem 0', color: 'hsl(var(--foreground))' }}>
            {aiAnalysis.aiDetailedSummary}
          </p>

          <div className={styles.analysisDetailsGrid}>
            <div className={styles.analysisBox}>
              <div className={styles.analysisBoxTitle}>Current Grade</div>
              <div className={styles.analysisBoxVal}>{aiAnalysis.performanceGrade} ({aiAnalysis.currentPerformance.toFixed(1)}%)</div>
            </div>

            <div className={styles.analysisBox}>
              <div className={styles.analysisBoxTitle}>Exam Urgency</div>
              <div className={styles.analysisBoxVal} style={{ fontSize: '0.875rem' }}>{aiAnalysis.examUrgency}</div>
            </div>

            <div className={styles.analysisBox}>
              <div className={styles.analysisBoxTitle}>Target Daily Study</div>
              <div className={styles.analysisBoxVal} style={{ color: 'hsl(var(--primary))' }}>{aiAnalysis.recommendedStudyDuration}</div>
            </div>
          </div>

          {aiAnalysis.weakAreas && aiAnalysis.weakAreas.length > 0 && (
            <div className={styles.weakAreasBox}>
              <span className={styles.weakAreasTitle}>Focus Areas (Weakest Subjects)</span>
              <ul className={styles.weakAreasList}>
                {aiAnalysis.weakAreas.map((w, idx) => (
                  <li key={idx}>{w}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {loadingReport ? (
        <div className={styles.skeletonGrid}>
          {[...Array(4)].map((_, i) => (
            <div key={i} className={styles.skeletonCard} style={{ animationDelay: `${i * 100}ms` }} />
          ))}
        </div>
      ) : (
        <>
          <div className={styles.grid}>
            
            {/* 1. OVERALL SCORE CARD */}
            <div className={styles.card}>
              <div className={styles.cardHeaderRow}>
                <div className={styles.cardTitleWrap}>
                  <Award size={18} className="text-sky-600 dark:text-sky-400" />
                  <h3 className={styles.cardTitle}>Overall Score</h3>
                </div>
                {report?.overallAverage != null && report.overallAverage > 0 && (
                  <span className={styles.cardHeaderBadge}>Active</span>
                )}
              </div>

              <div className={styles.scoreRingContainer}>
                {report?.overallAverage != null && report.overallAverage > 0 ? (
                  <>
                    <ResponsiveContainer width="100%" height="100%">
                      <RadialBarChart
                        cx="50%" cy="50%" innerRadius="70%" outerRadius="100%"
                        data={[
                          { name: 'Max', value: 100, fill: 'hsl(var(--muted))' },
                          { name: 'Score', value: report.overallAverage, fill: 'url(#scoreGradient)' }
                        ]}
                        startAngle={90} endAngle={-270}
                      >
                        <defs>
                          <linearGradient id="scoreGradient" x1="0" y1="0" x2="1" y2="1">
                            <stop offset="0%" stopColor="#0284c7" />
                            <stop offset="100%" stopColor="#0891b2" />
                          </linearGradient>
                        </defs>
                        <RadialBar dataKey="value" cornerRadius={10} background={{ fill: 'hsl(var(--muted))' }} />
                      </RadialBarChart>
                    </ResponsiveContainer>
                    <div className={styles.scoreValueWrap}>
                      <span className={styles.scoreValue}>{report.overallAverage.toFixed(0)}%</span>
                      <span className={styles.scoreLabel}>Average score</span>
                    </div>
                  </>
                ) : (
                  <div className={styles.emptyGaugeContainer}>
                    <div className={styles.ghostGaugeRing}>
                      <span className={styles.scoreValuePlaceholder}>--%</span>
                      <span className={styles.scoreLabelPlaceholder}>No Data Yet</span>
                    </div>
                    <p className={styles.emptyCardHint}>
                      Log marks in Subjects to calculate your overall average.
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* 2. SUBJECT BREAKDOWN CARD */}
            <div className={styles.card} style={{ animationDelay: '0.1s' }}>
              <div className={styles.cardHeaderRow}>
                <div className={styles.cardTitleWrap}>
                  <BarChart3 size={18} className="text-sky-600 dark:text-sky-400" />
                  <h3 className={styles.cardTitle}>Subject Breakdown</h3>
                </div>
                {hasSubjectData && (
                  <button type="button" aria-pressed={weakFirst} className={styles.cardHeaderBadge} onClick={()=>setWeakFirst(v=>!v)}>
                    {weakFirst?'Default order':'Weakest first'}
                  </button>
                )}
              </div>

              {hasSubjectData ? (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart
                    layout="vertical"
                    data={[...(report?.subjectBreakdown??[])].sort((a,b)=>weakFirst?(a.averageScore??101)-(b.averageScore??101):0).map((s: SubjectPerformance) => ({
                      name: s.subjectName,
                      score: s.averageScore ?? 0,
                    }))}
                    margin={{ top: 10, right: 20, left: 10, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" horizontal={false} opacity={0.6} />
                    <XAxis type="number" domain={[0, 100]} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} axisLine={{ stroke: 'hsl(var(--border))' }} tickLine={false} />
                    <YAxis type="category" dataKey="name" tick={{ fill: 'hsl(var(--foreground))', fontSize: 11 }} width={90} axisLine={false} tickLine={false} />
                    <Tooltip content={<CustomChartTooltip unit="%" />} cursor={{ fill: 'hsl(var(--muted) / 0.3)' }} />
                    <Bar dataKey="score" fill="url(#barGradient)" radius={[0, 6, 6, 0]} barSize={18}>
                      <defs>
                        <linearGradient id="barGradient" x1="0" y1="0" x2="1" y2="0">
                          <stop offset="0%" stopColor="#0284c7" />
                          <stop offset="100%" stopColor="#0891b2" />
                        </linearGradient>
                      </defs>
                      {[...(report?.subjectBreakdown??[])].sort((a,b)=>weakFirst?(a.averageScore??101)-(b.averageScore??101):0).map(subject=>
                        <Cell key={subject.subjectId} fill={subject.averageScore!=null&&subject.averageScore<65?'#d97706':'url(#barGradient)'}/>)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className={styles.emptyChartPlaceholder}>
                  <div className={styles.ghostBarList}>
                    <div className={styles.ghostBarItem} style={{ width: '75%' }} />
                    <div className={styles.ghostBarItem} style={{ width: '50%' }} />
                    <div className={styles.ghostBarItem} style={{ width: '65%' }} />
                  </div>
                  <div className={styles.emptyChartOverlay}>
                    <BarChart3 size={24} className={styles.emptyChartIcon} />
                    <span className={styles.emptyChartTitle}>No Subject Breakdown</span>
                    <span className={styles.emptyChartSubtitle}>Record marks in Subjects to compare score performance across courses.</span>
                  </div>
                </div>
              )}
            </div>

            {/* 3. SCORE TREND CARD */}
            <div className={styles.card} style={{ animationDelay: '0.2s' }}>
              <div className={styles.cardHeaderRow}>
                <div className={styles.cardTitleWrap}>
                  <TrendingUp size={18} className="text-sky-600 dark:text-sky-400" />
                  <h3 className={styles.cardTitle}>Score Trend</h3>
                </div>
                {trendData.length > 0 && (
                  <span className={styles.cardHeaderBadge}>Timeline</span>
                )}
              </div>

              {trendData.length > 0 ? (
                <ResponsiveContainer width="100%" height={220}>
                  <LineChart data={trendData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.6} />
                    <XAxis dataKey="date" tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }} axisLine={{ stroke: 'hsl(var(--border))' }} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} axisLine={{ stroke: 'hsl(var(--border))' }} tickLine={false} />
                    <Tooltip content={<CustomChartTooltip unit="%" />} />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                    {report?.subjectBreakdown?.map((sub: SubjectPerformance, i: number) => (
                      <Line
                        key={sub.subjectId}
                        type="monotone"
                        dataKey={sub.subjectName}
                        stroke={subjectColors[i % subjectColors.length]}
                        strokeWidth={2.5}
                        dot={{ r: 3, fill: 'hsl(var(--card))', strokeWidth: 2 }}
                        activeDot={{ r: 6 }}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className={styles.emptyChartPlaceholder}>
                  <svg className={styles.ghostTrendSvg} viewBox="0 0 300 80" fill="none">
                    <path
                      d="M0 60 C 60 70, 90 20, 150 40 C 210 60, 240 15, 300 25"
                      stroke="hsl(var(--border))"
                      strokeWidth="3"
                      strokeDasharray="4 4"
                      fill="none"
                    />
                  </svg>
                  <div className={styles.emptyChartOverlay}>
                    <TrendingUp size={24} className={styles.emptyChartIcon} />
                    <span className={styles.emptyChartTitle}>No Score Trend History</span>
                    <span className={styles.emptyChartSubtitle}>Test and quiz scores over time will plot your trajectory curve here.</span>
                  </div>
                </div>
              )}
            </div>

            <section className={styles.card} aria-label="Completed study time">
              <div className={styles.cardHeaderRow}>
                <h3 className={styles.cardTitle}><Activity size={18} style={{display:'inline'}}/> Completed study time</h3>
                <span className={styles.cardHeaderBadge}>Last 7 days</span>
              </div>
              {planError ? <p>Study time is unavailable.</p> : !plan?.slots?.length ? <p>Create a timetable to track completed sessions.</p> : <>
                <p className={styles.hourCount}><Counter value={minutes(thisWeek)/60} decimals={1}/> h</p>
                <p>{thisWeek.length} completed {thisWeek.length===1?'session':'sessions'} in the active plan</p>
                {start && start<=boundary(13) && <p className={styles.weekChange} key={change}>{change>0?'+':''}{change} min vs. previous 7 days</p>}
                {Array.from(hoursBySubject).sort((a,b)=>b[1]-a[1]).map(([name,total])=>
                  <div key={name} className={styles.hoursRow}><span>{name}</span><strong>{total} min</strong>
                    <progress value={total} max={minutes(thisWeek)} aria-label={name}/></div>)}
                {thisWeek.length>=5 && <p className={styles.weekChange}>★ Five sessions completed this week</p>}
                <small>Based on the scheduled length of completed sessions.</small>
              </>}
            </section>
          </div>

          <div style={{ marginTop: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            {report?.recommendations && report.recommendations.length > 0 && (
              <div className={styles.card} style={{ animationDelay: '0.4s' }}>
                <div className={styles.cardTitleWrap}>
                  <Lightbulb size={20} className="text-amber-500" />
                  <h3 className={styles.cardTitle}>AI Recommendations</h3>
                </div>
                <div className={styles.recGrid}>
                  {report.recommendations.map((rec: string, i: number) => (
                    <div key={i} className={styles.recItem}>
                      <span className={styles.recNumber}>{i + 1}</span>
                      <p className={styles.recText}>{rec}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Assessment Marks CRUD Log */}
            <div className={styles.card}>
              <div className={styles.cardHeaderRow}>
                <h3 className={styles.cardTitle}>Assessment Marks Log</h3>
                <span className={styles.cardHeaderBadge}>{marksLog.length} Recorded</span>
              </div>

              {subjects.length > 0 && (
                <form onSubmit={handleAddMark} className="grid grid-cols-2 sm:grid-cols-6 gap-2 my-3">
                  <select
                    value={newSubjectId || subjects[0]?.id || ''}
                    onChange={(e) => setNewSubjectId(e.target.value)}
                    aria-label="Mark subject"
                    className="col-span-2 sm:col-span-2 rounded-lg border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] px-2.5 py-1.5 text-xs text-foreground"
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                  <select
                    value={newExamType}
                    onChange={(e) => setNewExamType(e.target.value)}
                    aria-label="Exam type"
                    className="rounded-lg border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] px-2 py-1.5 text-xs text-foreground"
                  >
                    <option value="QUIZ">Quiz</option>
                    <option value="ASSIGNMENT">Assignment</option>
                    <option value="MIDTERM">Midterm</option>
                    <option value="FINAL">Final</option>
                  </select>
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    placeholder="Score"
                    value={newObtained}
                    onChange={(e) => setNewObtained(e.target.value)}
                    aria-label="Marks obtained"
                    className="rounded-lg border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] px-2.5 py-1.5 text-xs text-foreground"
                  />
                  <input
                    type="number"
                    min={1}
                    placeholder="Total"
                    value={newTotal}
                    onChange={(e) => setNewTotal(e.target.value)}
                    aria-label="Total marks"
                    className="rounded-lg border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] px-2.5 py-1.5 text-xs text-foreground"
                  />
                  <input
                    type="date"
                    value={newDate}
                    onChange={(e) => setNewDate(e.target.value)}
                    aria-label="Exam date"
                    className="rounded-lg border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] px-2 py-1.5 text-xs text-foreground"
                  />
                  <button
                    type="submit"
                    disabled={savingMark || !newObtained}
                    className="col-span-2 sm:col-span-6 inline-flex items-center justify-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50 cursor-pointer"
                  >
                    <Plus size={13} />
                    <span>{savingMark ? 'Saving...' : 'Add Mark'}</span>
                  </button>
                </form>
              )}

              {marksLog.length === 0 ? (
                <p className="text-xs text-muted-foreground">No assessment marks recorded yet.</p>
              ) : (
                <div className="space-y-2 mt-2">
                  {marksLog.map((m) => (
                    <div
                      key={m.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] px-3 py-2 text-xs"
                    >
                      {editingMarkId === m.id ? (
                        <div className="flex flex-wrap items-center gap-2 w-full">
                          <span className="font-semibold text-foreground">{m.subjectName}</span>
                          <select
                            value={editExamType}
                            onChange={(e) => setEditExamType(e.target.value)}
                            aria-label="Edit exam type"
                            className="rounded-md border border-[var(--glass-border)] bg-[var(--glass-bg)] px-2 py-1 text-xs text-foreground"
                          >
                            <option value="QUIZ">Quiz</option>
                            <option value="ASSIGNMENT">Assignment</option>
                            <option value="MIDTERM">Midterm</option>
                            <option value="FINAL">Final</option>
                          </select>
                          <input
                            type="number"
                            value={editObtained}
                            onChange={(e) => setEditObtained(e.target.value)}
                            aria-label="Edit marks obtained"
                            className="w-20 rounded-md border border-[var(--glass-border)] bg-[var(--glass-bg)] px-2 py-1 text-xs text-foreground"
                          />
                          <span>/</span>
                          <input
                            type="number"
                            value={editTotal}
                            onChange={(e) => setEditTotal(e.target.value)}
                            aria-label="Edit total marks"
                            className="w-20 rounded-md border border-[var(--glass-border)] bg-[var(--glass-bg)] px-2 py-1 text-xs text-foreground"
                          />
                          <button
                            type="button"
                            onClick={() => handleUpdateMark(m)}
                            className="ml-auto rounded-md bg-primary px-2.5 py-1 text-xs font-semibold text-white cursor-pointer"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingMarkId(null)}
                            className="rounded-md border border-[var(--glass-border)] px-2.5 py-1 text-xs text-muted-foreground cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <>
                          <div>
                            <div className="font-semibold text-foreground">
                              {m.subjectName} • <span className="text-primary">{m.examType}</span>
                            </div>
                            <div className="text-[11px] text-muted-foreground">
                              {m.marksObtained} / {m.totalMarks} ({Math.round(m.percentage)}%) {m.examDate ? `• ${m.examDate}` : ''}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMarkId(m.id);
                                setEditExamType(m.examType);
                                setEditObtained(String(m.marksObtained));
                                setEditTotal(String(m.totalMarks));
                              }}
                              aria-label={`Edit mark ${m.subjectName} ${m.examType}`}
                              className="p-1.5 rounded-md text-muted-foreground hover:text-primary cursor-pointer"
                            >
                              <Pencil size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteMark(m.id)}
                              aria-label={`Delete mark ${m.subjectName} ${m.examType}`}
                              className="p-1.5 rounded-md text-muted-foreground hover:text-red-500 cursor-pointer"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {!loadingPriority && priority && (
              <div className={styles.card} style={{ animationDelay: '0.5s' }}>
                <div className={styles.cardHeaderRow}>
                  <div className={styles.cardTitleWrap}>
                    <Medal size={20} className="text-sky-600 dark:text-sky-400" />
                    <h3 className={styles.cardTitle}>Subject Priority Ranking</h3>
                  </div>
                  <span className={styles.cardHeaderBadge}>AI Evaluated</span>
                </div>
                <div className={styles.priorityList}>
                  {(Array.isArray(priority) ? priority : []).map((item, idx) => {
                    let rankClass = styles.priorityRank;
                    if (idx === 0) rankClass += ` ${styles.rank1}`;
                    else if (idx === 1) rankClass += ` ${styles.rank2}`;
                    else if (idx === 2) rankClass += ` ${styles.rank3}`;
                    else if (idx === 3) rankClass += ` ${styles.rank4}`;
                    else if (idx === 4) rankClass += ` ${styles.rank5}`;
                    else rankClass += ` ${styles.rankOther}`;
                    
                    return (
                      <div key={item.id || idx} className={styles.priorityItem}>
                        <div className={styles.priorityLeft}>
                          <span className={rankClass}>#{idx + 1}</span>
                          <div>
                            <span className={styles.priorityName}>{item.subjectName}</span>
                            {item.reasons && item.reasons.length > 0 && (
                              <p className={styles.priorityReason}>{item.reasons[0]}</p>
                            )}
                          </div>
                        </div>
                        <span className={styles.priorityScorePill}>
                          {item.averagePercentage != null ? `${Math.round(item.averagePercentage)}% Avg` : `Priority Score: ${item.priorityScore}`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

