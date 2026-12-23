import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import ChatInput from '@/components/chat/ChatInput';

// Mock useUploadMaterial
jest.mock('@/hooks/useMaterials', () => ({
  useUploadMaterial: () => ({
    mutateAsync: jest.fn().mockResolvedValue({ id: '123', title: 'Calculus.pdf' }),
  }),
}));

describe('ChatInput Component', () => {
  it('renders textarea with question placeholder and send button', () => {
    const handleSend = jest.fn();
    const handleChange = jest.fn();
    const handleAttach = jest.fn();

    render(
      <ChatInput
        value=""
        onChange={handleChange}
        onSend={handleSend}
        isThinking={false}
        attachedMaterial={null}
        onAttachMaterial={handleAttach}
      />
    );

    const textarea = screen.getByLabelText('Chat input message');
    expect(textarea).toBeInTheDocument();
    expect(screen.getByLabelText('Attach PDF, notes, or image')).toBeInTheDocument();
    expect(screen.getByLabelText('Send message')).toBeInTheDocument();
  });

  it('triggers onSend when clicking send with text', () => {
    const handleSend = jest.fn();
    const handleChange = jest.fn();
    const handleAttach = jest.fn();

    render(
      <ChatInput
        value="Explain binary search"
        onChange={handleChange}
        onSend={handleSend}
        isThinking={false}
        attachedMaterial={null}
        onAttachMaterial={handleAttach}
      />
    );

    const sendBtn = screen.getByLabelText('Send message');
    expect(sendBtn).not.toBeDisabled();
    fireEvent.click(sendBtn);
    expect(handleSend).toHaveBeenCalled();
  });

  it('renders attached material card and quick actions', () => {
    const handleSend = jest.fn();
    const handleChange = jest.fn();
    const handleAttach = jest.fn();

    const sampleMaterial = {
      id: 'mat-1',
      title: 'Physics Mechanics Notes',
      fileName: 'mechanics.pdf',
      fileType: 'application/pdf',
      fileSizeBytes: 1024 * 1024 * 2,
      processingStatus: 'READY' as const,
    };

    render(
      <ChatInput
        value=""
        onChange={handleChange}
        onSend={handleSend}
        isThinking={false}
        attachedMaterial={sampleMaterial}
        onAttachMaterial={handleAttach}
      />
    );

    expect(screen.getByText('Physics Mechanics Notes')).toBeInTheDocument();
    expect(screen.queryByText('Summarize')).not.toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Study tools'));
    expect(screen.getByText('Summarize')).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Practice'));
    fireEvent.click(screen.getByText('Generate MCQs'));
    expect(handleChange).toHaveBeenCalledWith(expect.stringContaining('attached material'));
    expect(handleSend).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Remove attached document')).toBeInTheDocument();
  });
});
