import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import UploadZone from '@/components/materials/UploadZone';
import { useUploadMaterial } from '@/hooks/useMaterials';

jest.mock('@/hooks/useMaterials', () => ({
  useUploadMaterial: jest.fn(),
}));

jest.mock('@/components/ui/ToastProvider', () => ({
  useToast: () => ({
    toast: { success: jest.fn(), error: jest.fn() },
  }),
}));

describe('UploadZone error surfacing', () => {
  it('shows server validation message when upload fails', async () => {
    const mutateAsync = jest.fn().mockRejectedValue(
      new Error('File type not allowed. Supported formats: PDF, PPT, PPTX, DOCX, TXT')
    );
    (useUploadMaterial as jest.Mock).mockReturnValue({
      mutateAsync,
      isPending: false,
    });

    const { container } = render(
      <UploadZone subjects={[{ id: 'sub-1', name: 'Calculus', studentId: 'stu-1' }]} />
    );

    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'sub-1' } });

    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    const badFile = new File(['MZ'], 'bad.exe', { type: 'application/x-msdownload' });
    fireEvent.change(input, { target: { files: [badFile] } });

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        /Failed to upload bad\.exe: File type not allowed/i
      );
    });
  });
});
