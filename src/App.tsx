import React, { useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PublicSite } from './components/public/PublicSite';
import { StudioShell } from './components/studio/StudioShell';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import type { ProjectFormat } from './types/storyverse';

const StoryVerseRouter: React.FC = () => {
  const { firebaseUser, loading } = useAuth();
  const [viewMode, setViewMode] = useState<'public' | 'studio'>('public');
  const [studioPreset, setStudioPreset] = useState<{
    prompt?: string;
    format?: ProjectFormat;
  }>({});

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0B0F2D] text-white">
        <div className="text-center space-y-2">
          <div className="w-8 h-8 border-2 border-[#00E6FF] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs text-slate-300 font-medium">Loading Story Verse AI...</p>
        </div>
      </div>
    );
  }

  const showStudio = Boolean(firebaseUser && viewMode === 'studio');

  if (showStudio) {
    return (
      <StudioShell
        initialPrompt={studioPreset.prompt}
        initialFormat={studioPreset.format}
        onExitToPublic={() => setViewMode('public')}
      />
    );
  }

  return (
    <PublicSite
      onEnterStudio={(prompt, format) => {
        const validFormat: ProjectFormat | undefined =
          format === 'novel' ||
          format === 'comic' ||
          format === 'manga' ||
          format === 'childrens' ||
          format === 'illustrated'
            ? format
            : undefined;
        setStudioPreset({ prompt, format: validFormat });
        setViewMode('studio');
      }}
    />
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <StoryVerseRouter />
      </AuthProvider>
    </ErrorBoundary>
  );
}
