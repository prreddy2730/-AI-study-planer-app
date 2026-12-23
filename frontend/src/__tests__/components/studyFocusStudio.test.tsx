import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { StudyFocusStudioModal } from '@/components/timetable/StudyFocusStudioModal';
import { TimetableSlot } from '@/types/api.types';
import * as ambientModule from '@/utils/ambientSoundscapes';

// Mock ambient soundscapes module while retaining SOUNDSCAPE_PRESETS
jest.mock('@/utils/ambientSoundscapes', () => {
  const actual = jest.requireActual('@/utils/ambientSoundscapes');
  return {
    ...actual,
    playAmbientSoundscape: jest.fn(),
    stopAmbientSoundscape: jest.fn(),
    setAmbientVolume: jest.fn(),
  };
});

const mockSlot: TimetableSlot = {
  id: 'slot-focus-1',
  timetableId: 'tt-1',
  subjectId: 'sub-1',
  dayOfWeek: 1,
  date: '2026-09-20',
  startTime: '10:00:00',
  endTime: '11:00:00',
  durationMinutes: 60,
  topic: 'Limits and Continuity',
  phase: 'LEARN',
  materialTitle: 'Calculus_Vol1.pdf',
  chapter: 'Chapter 2: Limits',
  sourcePage: 'Page 45',
  status: 'pending',
  isCompleted: false,
  selectionReason: 'Progressive mastery of differential calculus',
  subject: {
    id: 'sub-1',
    studentId: 'stud-1',
    name: 'Mathematics',
    color: '#0d9488',
  },
};

describe('StudyFocusStudioModal Component', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('renders nothing when isOpen is false', () => {
    const { container } = render(
      <StudyFocusStudioModal
        isOpen={false}
        slot={mockSlot}
        onClose={jest.fn()}
        onFinishSession={jest.fn()}
      />
    );
    expect(container.firstChild).toBeNull();
  });

  it('renders focus studio elements when isOpen is true', () => {
    render(
      <StudyFocusStudioModal
        isOpen={true}
        slot={mockSlot}
        onClose={jest.fn()}
        onFinishSession={jest.fn()}
      />
    );

    expect(screen.getByTestId('focus-studio-modal')).toBeInTheDocument();
    expect(screen.getByTestId('focus-studio-topic')).toHaveTextContent('Limits and Continuity');
    expect(screen.getByTestId('focus-studio-material')).toHaveTextContent('Calculus_Vol1.pdf');
    expect(screen.getByTestId('focus-studio-page')).toHaveTextContent('Page 45');
    expect(screen.getByTestId('focus-timer-display')).toHaveTextContent('60:00');
  });

  it('toggles start and pause when play button is clicked', () => {
    render(
      <StudyFocusStudioModal
        isOpen={true}
        slot={mockSlot}
        onClose={jest.fn()}
        onFinishSession={jest.fn()}
      />
    );

    const toggleBtn = screen.getByTestId('focus-timer-toggle');
    // Initially running
    expect(toggleBtn).toHaveTextContent('Pause');

    // Fast-forward 5 seconds
    act(() => {
      jest.advanceTimersByTime(5000);
    });

    expect(screen.getByTestId('focus-timer-display')).toHaveTextContent('59:55');

    // Click to pause
    fireEvent.click(toggleBtn);
    expect(toggleBtn).toHaveTextContent('Start Focus');

    // Click to resume
    fireEvent.click(toggleBtn);
    expect(toggleBtn).toHaveTextContent('Pause');
  });

  it('activates and stops ambient soundscapes upon button click', () => {
    render(
      <StudyFocusStudioModal
        isOpen={true}
        slot={mockSlot}
        onClose={jest.fn()}
        onFinishSession={jest.fn()}
      />
    );

    const rainBtn = screen.getByTestId('soundscape-rain_focus');
    fireEvent.click(rainBtn);

    expect(ambientModule.playAmbientSoundscape).toHaveBeenCalledWith('rain_focus', 0.5);

    // Clicking active soundscape turns it off
    fireEvent.click(rainBtn);
    expect(ambientModule.stopAmbientSoundscape).toHaveBeenCalled();
  });

  it('toggles checklist items when clicked', () => {
    render(
      <StudyFocusStudioModal
        isOpen={true}
        slot={mockSlot}
        onClose={jest.fn()}
        onFinishSession={jest.fn()}
      />
    );

    const checkItem = screen.getByTestId('focus-checklist-item-0');
    expect(checkItem).toBeInTheDocument();
    expect(checkItem.className).not.toMatch(/checklistItemDone/);

    fireEvent.click(checkItem);
    expect(checkItem.className).toMatch(/checklistItemDone/);
  });

  it('calls onFinishSession when Finish button is clicked', () => {
    const onFinish = jest.fn();
    render(
      <StudyFocusStudioModal
        isOpen={true}
        slot={mockSlot}
        onClose={jest.fn()}
        onFinishSession={onFinish}
      />
    );

    const finishBtn = screen.getByTestId('focus-studio-finish-btn');
    fireEvent.click(finishBtn);

    expect(onFinish).toHaveBeenCalledWith(mockSlot);
    expect(ambientModule.stopAmbientSoundscape).toHaveBeenCalled();
  });

  it('stops soundscapes and calls onClose when modal is closed', () => {
    const onClose = jest.fn();
    render(
      <StudyFocusStudioModal
        isOpen={true}
        slot={mockSlot}
        onClose={onClose}
        onFinishSession={jest.fn()}
      />
    );

    const closeBtn = screen.getByTestId('focus-studio-close-btn');
    fireEvent.click(closeBtn);

    expect(onClose).toHaveBeenCalled();
    expect(ambientModule.stopAmbientSoundscape).toHaveBeenCalled();
  });
});
