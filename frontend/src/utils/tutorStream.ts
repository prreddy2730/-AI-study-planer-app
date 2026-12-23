/** Consume complete NDJSON frames only. Axios may split a UTF-8 reply between progress events. */
export function tutorStream(onText?: (text: string) => void) {
  let offset = 0;
  let reply = '';
  let finished = false;
  const config = {
    headers: {'X-Planner-Stream': '1'},
    onDownloadProgress: ({event}: {event?: {target?: unknown}}) => {
      if (!onText || finished) return;
      const xhr = event?.target as {responseText?: string} | undefined;
      const text = xhr?.responseText;
      if (!text || typeof text !== 'string') return;
      const end = text.lastIndexOf('\n') + 1;
      if (end <= offset) return;
      const frames = text.slice(offset, end).split('\n');
      offset = end;
      for (const line of frames) {
        if (!line.trim()) continue;
        try {
          const frame = JSON.parse(line);
          if (typeof frame?.delta === 'string') reply += frame.delta;
        } catch { /* A non-streaming server can also send formatted JSON. */ }
      }
      if (reply) onText(reply);
    },
  };
  function final<T>(raw: unknown): T {
    finished = true;
    const last = typeof raw === 'string' ? raw.trim().split('\n').pop() : raw;
    const envelope = typeof last === 'string' ? JSON.parse(last) : last;
    if (envelope?.error || envelope?.delta != null) {
      throw new Error('The reply was interrupted. Please try again.');
    }
    return (envelope?.data ?? envelope) as T;
  }
  return {config, final};
}
