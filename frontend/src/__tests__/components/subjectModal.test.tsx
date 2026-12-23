import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SubjectModal } from '@/components/subjects/SubjectModal';
import { subjectsApi } from '@/api/subjects.api';
import { ToastProvider } from '@/components/ui/ToastProvider';

jest.mock('@/api/subjects.api', () => ({
  subjectsApi: {
    create: jest.fn(),
    update: jest.fn(),
  },
}));

describe('SubjectModal color, targetHours, and empty input handling', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    jest.clearAllMocks();
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    (subjectsApi.create as jest.Mock).mockResolvedValue({
      id: 'sub-new',
      name: 'Physics',
      color: '#3b82f6',
    });
    (subjectsApi.update as jest.Mock).mockResolvedValue({
      id: 'sub-1',
      name: 'Physics',
      color: '#14b8a6',
    });
  });

  test('clearing optional Target Hours input does not produce NaN or fail validation', async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <SubjectModal
            isOpen={true}
            onClose={jest.fn()}
            editSubject={{
              id: 'sub-1',
              name: 'Physics',
              color: '#3b82f6',
              targetHours: 20,
              studentId: 'stu-1',
            }}
          />
        </ToastProvider>
      </QueryClientProvider>
    );

    const hoursInput = screen.getByPlaceholderText('e.g. 40') as HTMLInputElement;
    expect(hoursInput.value).toBe('20');

    fireEvent.change(hoursInput, { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(subjectsApi.update).toHaveBeenCalledWith(
        'sub-1',
        expect.objectContaining({
          name: 'Physics',
          color: '#3b82f6',
          targetHours: undefined,
          clearTargetHours: true,
        })
      );
    });
  });

  test('submits selected color and numeric targetHours on create', async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <SubjectModal isOpen={true} onClose={jest.fn()} />
        </ToastProvider>
      </QueryClientProvider>
    );

    fireEvent.change(screen.getByPlaceholderText(/Mathematics/i), { target: { value: 'Chemistry' } });
    fireEvent.change(screen.getByPlaceholderText('e.g. 40'), { target: { value: '15' } });
    fireEvent.click(screen.getByRole('button', { name: /create subject/i }));

    await waitFor(() => {
      expect(subjectsApi.create).toHaveBeenCalled();
      expect((subjectsApi.create as jest.Mock).mock.calls[0][0]).toEqual(
        expect.objectContaining({
          name: 'Chemistry',
          color: '#3b82f6',
          targetHours: 15,
        })
      );
    });
  });
});
