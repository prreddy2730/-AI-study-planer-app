'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { recommendationsApi } from '@/api/recommendations.api';
import { VideoRecommendation } from '@/types/api.types';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Compass,
  PlayCircle,
  Search,
  Play,
  ExternalLink,
  BrainCircuit,
  Sparkles,
  Flame,
  ArrowRight,
  X,
  Loader2,
  BookOpen,
} from 'lucide-react';

export default function RecommendationsPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSearchLabel, setActiveSearchLabel] = useState('');
  const [customVideos, setCustomVideos] = useState<VideoRecommendation[] | null>(null);
  const [searchingVideos, setSearchingVideos] = useState(false);
  const [activeVideo, setActiveVideo] = useState<VideoRecommendation | null>(null);

  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['study-recommendations'],
    queryFn: recommendationsApi.getStudyRecommendations,
    staleTime: 60 * 1000,
  });

  const handleVideoSearch = async (queryText: string) => {
    const q = queryText.trim();
    if (!q) {
      setCustomVideos(null);
      setActiveSearchLabel('');
      return;
    }
    setSearchingVideos(true);
    setActiveSearchLabel(q);
    try {
      const results = await recommendationsApi.searchVideos(q);
      setCustomVideos(results);
    } finally {
      setSearchingVideos(false);
    }
  };

  const displayedVideos = customVideos ?? data?.youtubeRecommendations ?? [];

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/12 px-3 py-1 text-xs font-semibold text-primary mb-2">
            <Compass size={13} />
            <span>Personalized Study Hub</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
            Study &amp; YouTube Recommendations
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Curated YouTube video lectures for your weak areas &amp; upcoming exams, plus interactive quizzes from your uploaded notes.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setCustomVideos(null);
            setActiveSearchLabel('');
            setSearchQuery('');
            refetch();
          }}
          loading={isFetching}
        >
          Refresh Picks
        </Button>
      </div>

      {/* Live YouTube Topic Search + Focus Topic Chips */}
      <Card className="p-5 space-y-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleVideoSearch(searchQuery);
          }}
          className="flex flex-col sm:flex-row gap-3"
        >
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search any study topic for YouTube lectures (e.g., Dijkstra algorithm, React hooks, Thermodynamics)..."
              className="w-full h-11 rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary/60"
            />
          </div>
          <Button type="submit" loading={searchingVideos} className="h-11 px-5 shrink-0">
            <PlayCircle size={16} />
            <span>Find Lectures</span>
          </Button>
          {customVideos && (
            <Button
              type="button"
              variant="outline"
              className="h-11 shrink-0"
              onClick={() => {
                setCustomVideos(null);
                setActiveSearchLabel('');
                setSearchQuery('');
              }}
            >
              Reset
            </Button>
          )}
        </form>

        {data?.focusTopics && data.focusTopics.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-xs font-semibold text-muted-foreground mr-1 flex items-center gap-1">
              <Flame size={13} className="text-amber-500" />
              Your Focus Topics:
            </span>
            {data.focusTopics.map((ft, idx) => (
              <button
                key={`${ft.topic}-${idx}`}
                type="button"
                onClick={() => {
                  setSearchQuery(ft.searchQuery);
                  handleVideoSearch(ft.searchQuery);
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] hover:border-primary/50 hover:bg-sky-500/10 px-3 py-1 text-xs font-medium text-foreground transition-all cursor-pointer"
              >
                <span>{ft.topic}</span>
                <span className="text-[10px] font-semibold text-primary">• {ft.reason}</span>
              </button>
            ))}
          </div>
        )}
      </Card>

      {/* Recommended YouTube Video Lectures Grid */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-foreground flex items-center gap-2">
            <PlayCircle size={18} className="text-red-500" />
            <span>
              {activeSearchLabel
                ? `YouTube Results for "${activeSearchLabel}"`
                : 'Recommended YouTube Lectures For You'}
            </span>
          </h2>
          <Link
            href="/chat?prompt=Recommend%20YouTube%20videos%20for%20my%20weakest%20subject"
            className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1"
          >
            <span>Ask AI Tutor for more</span>
            <ArrowRight size={12} />
          </Link>
        </div>

        {isLoading || searchingVideos ? (
          <div className="flex items-center justify-center py-14">
            <Loader2 size={26} className="animate-spin text-primary" />
          </div>
        ) : displayedVideos.length === 0 ? (
          <Card className="p-8 text-center text-sm text-muted-foreground">
            Try searching any topic above to discover curated YouTube lectures.
          </Card>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {displayedVideos.map((vid, idx) => (
              <Card key={vid.videoId || `${vid.watchUrl}-${idx}`} interactive className="flex flex-col overflow-hidden p-0">
                {vid.thumbnailUrl ? (
                  <button
                    type="button"
                    onClick={() => vid.embedUrl ? setActiveVideo(vid) : window.open(vid.watchUrl, '_blank', 'noopener,noreferrer')}
                    className="relative aspect-video w-full bg-slate-900 overflow-hidden group cursor-pointer"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={vid.thumbnailUrl}
                      alt={vid.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <span className="absolute inset-0 flex items-center justify-center bg-black/25 group-hover:bg-black/35 transition-colors">
                      <span className="h-11 w-11 rounded-full bg-sky-600/95 text-white flex items-center justify-center shadow-lg">
                        <Play size={18} fill="currentColor" />
                      </span>
                    </span>
                    {vid.duration && (
                      <span className="absolute bottom-2 right-2 rounded-md bg-black/80 px-2 py-0.5 text-[11px] font-semibold text-white">
                        {vid.duration}
                      </span>
                    )}
                  </button>
                ) : (
                  <div className="h-32 bg-gradient-to-br from-sky-500/20 to-blue-500/15 flex items-center justify-center">
                    <PlayCircle size={36} className="text-red-500" />
                  </div>
                )}

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                      {vid.subjectName && (
                        <span className="rounded-full bg-sky-500/12 px-2 py-0.5 text-[10px] font-semibold text-primary">
                          {vid.subjectName}
                        </span>
                      )}
                      {vid.reason && (
                        <span className="rounded-full bg-amber-500/12 px-2 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-300">
                          {vid.reason}
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-semibold text-foreground line-clamp-2 leading-snug">
                      {vid.title}
                    </h3>
                    <p className="text-xs text-muted-foreground mt-1 truncate">
                      {vid.channelName}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--glass-border)]">
                    {vid.embedUrl && (
                      <button
                        type="button"
                        onClick={() => setActiveVideo(vid)}
                        className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Play size={12} />
                        <span>Watch Here</span>
                      </button>
                    )}
                    <a
                      href={vid.watchUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-medium text-muted-foreground hover:text-foreground inline-flex items-center gap-1 ml-auto"
                    >
                      <span>YouTube</span>
                      <ExternalLink size={12} />
                    </a>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Bottom Split: Material Quizzes & Smart Study Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-foreground flex items-center gap-2">
              <BrainCircuit size={18} className="text-primary" />
              <span>Interactive Material Quizzes</span>
            </h2>
            <Link href="/materials" className="text-xs font-semibold text-primary hover:underline">
              All Materials
            </Link>
          </div>

          {!data?.materialQuizRecommendations?.length ? (
            <div className="rounded-xl border border-dashed border-[var(--glass-border)] p-6 text-center space-y-2">
              <BookOpen size={24} className="mx-auto text-primary opacity-75" />
              <p className="text-sm font-medium text-foreground">No uploaded materials yet</p>
              <p className="text-xs text-muted-foreground">
                Upload lecture notes or PDFs to auto-generate interactive practice quizzes.
              </p>
              <Link href="/materials">
                <Button size="sm" className="mt-2">Upload Notes</Button>
              </Link>
            </div>
          ) : (
            <div className="space-y-2.5">
              {data.materialQuizRecommendations.map((item) => (
                <div
                  key={item.materialId}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] p-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-foreground truncate">
                      {item.materialTitle}
                    </div>
                    <div className="text-xs text-muted-foreground flex items-center gap-2 mt-0.5">
                      <span>{item.subjectName}</span>
                      {item.topicHint && <span>• {item.topicHint}</span>}
                      {item.lastScore != null && (
                        <span className="font-semibold text-primary">• Score: {item.lastScore}%</span>
                      )}
                    </div>
                  </div>
                  <Link
                    href={`/materials?quizMaterialId=${encodeURIComponent(item.materialId)}`}
                    className="shrink-0 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 no-underline"
                  >
                    {item.hasQuiz ? 'Take Quiz' : 'Create Quiz'}
                  </Link>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles size={18} className="text-primary" />
            <h2 className="font-display text-lg font-semibold text-foreground">
              Smart Next Steps
            </h2>
          </div>

          <div className="space-y-3">
            {(data?.smartStudyActions ?? []).map((act) => (
              <Link
                key={act.id}
                href={act.targetRoute}
                className="flex items-center justify-between gap-3 rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] hover:bg-[var(--glass-bg-elevated)] hover:border-primary/40 p-3.5 transition-all no-underline"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-foreground">{act.title}</span>
                    {act.badge && (
                      <span className="rounded-full bg-sky-500/12 px-2 py-0.5 text-[10px] font-semibold text-primary">
                        {act.badge}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">{act.description}</p>
                </div>
                <ArrowRight size={15} className="shrink-0 text-primary" />
              </Link>
            ))}
          </div>
        </Card>
      </div>

      {/* Inline Video Player Modal */}
      {activeVideo && activeVideo.embedUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center glass-scrim p-4"
          onClick={() => setActiveVideo(null)}
        >
          <div
            className="glass-popover w-full max-w-3xl rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--glass-border)]">
              <div className="min-w-0 pr-3">
                <h3 className="text-sm font-semibold text-foreground truncate">{activeVideo.title}</h3>
                <p className="text-xs text-muted-foreground">{activeVideo.channelName}</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveVideo(null)}
                aria-label="Close video player"
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <div className="aspect-video w-full bg-black">
              <iframe
                src={`${activeVideo.embedUrl}?autoplay=1`}
                title={activeVideo.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="w-full h-full border-0"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
