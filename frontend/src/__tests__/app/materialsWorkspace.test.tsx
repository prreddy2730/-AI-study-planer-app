/* eslint-disable @typescript-eslint/no-explicit-any */
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import MaterialsPage from '@/app/(dashboard)/materials/page';
import * as materialsHooks from '@/hooks/useMaterials';
import * as subjectHooks from '@/hooks/useSubjects';
import { StudyMaterial } from '@/types/api.types';

// Mock Firebase
jest.mock('firebase/auth');
jest.mock('@/lib/firebase', () => ({
  auth: {},
  googleProvider: {},
}));

// Mock Next.js Link
jest.mock('next/link', () => {
  const MockLink = ({ children, href, ...rest }: any) => (
    <a href={href} {...rest}>
      {children}
    </a>
  );
  MockLink.displayName = 'MockLink';
  return MockLink;
});

// Mock Lucide icons
jest.mock('lucide-react', () => {
  const actual = jest.requireActual('lucide-react');
  return {
    ...actual,
  };
});

// Mock hooks
jest.mock('@/hooks/useMaterials');
jest.mock('@/hooks/useSubjects');

// Mock toast
jest.mock('@/components/ui/ToastProvider', () => ({
  useToast: () => ({
    toast: { success: jest.fn(), error: jest.fn() },
  }),
}));

// Mock Query Client
jest.mock('@tanstack/react-query', () => {
  const actual = jest.requireActual('@tanstack/react-query');
  return {
    ...actual,
    useQueryClient: () => ({
      invalidateQueries: jest.fn(),
    }),
  };
});

const mockSubjects = [
  { id: 'sub-math-1', name: 'Mathematics', studentId: 'student-1' },
  { id: 'sub-cs-2', name: 'Computer Networks', studentId: 'student-1' },
];

const mockPdfMaterials: StudyMaterial[] = [
  {
    id: 'mat-1',
    title: 'Linear_Algebra_Notes.pdf',
    fileName: 'Linear_Algebra_Notes.pdf',
    fileUrl: 'https://storage.example.com/materials/linear_algebra.pdf',
    fileType: 'application/pdf',
    subjectId: 'sub-math-1',
    subjectName: 'Mathematics',
    uploadedAt: '2026-09-17T10:00:00Z',
    aiSummary: 'Comprehensive overview of vector spaces and matrices.',
    processingStatus: 'COMPLETED',
    overallDifficulty: 'MEDIUM',
    difficultyScore: 55,
  },
  {
    id: 'mat-2',
    title: 'OSI_Model_Reference_Guide.pdf',
    fileName: 'OSI_Model_Reference_Guide.pdf',
    fileUrl: 'https://storage.example.com/materials/osi_model.pdf',
    fileType: 'application/pdf',
    subjectId: 'sub-cs-2',
    subjectName: 'Computer Networks',
    uploadedAt: '2026-09-17T11:30:00Z',
    aiSummary: 'Deep breakdown of OSI 7 layers and TCP/IP stack.',
    processingStatus: 'COMPLETED',
    overallDifficulty: 'HARD',
    difficultyScore: 78,
  },
];

describe('MaterialsPage — Type Filter & PDF Recognition (BUG-036)', () => {
  beforeEach(() => {
    jest.clearAllMocks();

    (subjectHooks.useSubjects as jest.Mock).mockReturnValue({
      data: mockSubjects,
      isLoading: false,
    });

    (materialsHooks.useDeleteMaterial as jest.Mock).mockReturnValue({
      mutate: jest.fn(),
      isPending: false,
    });
  });

  it('correctly calculates dynamic type counts for raw application/pdf materials', () => {
    (materialsHooks.useMaterials as jest.Mock).mockReturnValue({
      data: mockPdfMaterials,
      isLoading: false,
    });

    render(<MaterialsPage />);

    // Header count
    expect(screen.getByText(/2 items in library/i)).toBeInTheDocument();

    // Type filter pill counts
    // All Types: 2
    expect(screen.getByRole('button', { name: /all types/i })).toHaveTextContent('2');
    // PDF: 2
    expect(screen.getByRole('button', { name: /pdf/i })).toHaveTextContent('2');
    // Images: 0
    expect(screen.getByRole('button', { name: /images/i })).toHaveTextContent('0');
    // Videos: 0
    expect(screen.getByRole('button', { name: /videos/i })).toHaveTextContent('0');
    // Documents: 0
    expect(screen.getByRole('button', { name: /documents/i })).toHaveTextContent('0');
  });

  it('filters and displays PDF materials when PDF pill is clicked', async () => {
    (materialsHooks.useMaterials as jest.Mock).mockReturnValue({
      data: mockPdfMaterials,
      isLoading: false,
    });

    render(<MaterialsPage />);

    // Both cards visible in 'All Types'
    expect(screen.getByText('Linear Algebra Notes.pdf')).toBeInTheDocument();
    expect(screen.getByText('OSI Model Reference Guide.pdf')).toBeInTheDocument();

    // Click PDF filter pill
    const pdfPill = screen.getByRole('button', { name: /pdf/i });
    fireEvent.click(pdfPill);

    // Both PDF cards must remain visible
    expect(screen.getByText('Linear Algebra Notes.pdf')).toBeInTheDocument();
    expect(screen.getByText('OSI Model Reference Guide.pdf')).toBeInTheDocument();
    expect(screen.queryByText(/no matching materials/i)).not.toBeInTheDocument();
  });

  it('displays empty state when filtering for a category with 0 items and resets cleanly', () => {
    (materialsHooks.useMaterials as jest.Mock).mockReturnValue({
      data: mockPdfMaterials,
      isLoading: false,
    });

    render(<MaterialsPage />);

    // Click Images filter pill (0 images)
    const imagesPill = screen.getByRole('button', { name: /images/i });
    fireEvent.click(imagesPill);

    // Empty state should be visible
    expect(screen.getByText(/no matching materials/i)).toBeInTheDocument();
    expect(screen.queryByText('Linear Algebra Notes.pdf')).not.toBeInTheDocument();

    // Click Reset All Filters
    const resetBtn = screen.getByRole('button', { name: /reset all filters/i });
    fireEvent.click(resetBtn);

    // Materials should be restored
    expect(screen.getByText('Linear Algebra Notes.pdf')).toBeInTheDocument();
    expect(screen.getByText('OSI Model Reference Guide.pdf')).toBeInTheDocument();
  });

  it('renders clean normalized PDF badge on material cards rather than raw technical MIME string', () => {
    (materialsHooks.useMaterials as jest.Mock).mockReturnValue({
      data: mockPdfMaterials,
      isLoading: false,
    });

    render(<MaterialsPage />);

    const badges = screen.getAllByText('PDF');
    // Header filter pill + 2 cards = at least 3
    expect(badges.length).toBeGreaterThanOrEqual(3);
    // Raw mime string should not be displayed
    expect(screen.queryByText('application/pdf')).not.toBeInTheDocument();
  });
});
