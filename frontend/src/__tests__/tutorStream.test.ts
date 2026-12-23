import {tutorStream} from '../utils/tutorStream';

it('publishes only complete frames and accepts the final saved message', () => {
  const update = jest.fn();
  const stream = tutorStream(update);
  const progress = (responseText: string) => stream.config.onDownloadProgress({event:{target:{responseText}}});
  const first = '{"delta":"π "}\n';
  progress(first + '{"del');
  expect(update).toHaveBeenCalledWith('π ');
  progress(first + '{"delta":"≈ 3.14"}\n');
  expect(update).toHaveBeenLastCalledWith('π ≈ 3.14');
  expect(stream.final(first + '{"data":{"reply":"done"}}\n')).toEqual({reply:'done'});
  progress(first + '{"delta":"late"}\n{"delta":"!"}\n');
  expect(update).toHaveBeenCalledTimes(2);
});

it('handles non-streaming deployments and rejects truncated answers', () => {
  expect(tutorStream().final({data:{reply:'ok'}})).toEqual({reply:'ok'});
  expect(() => tutorStream().final('{"delta":"half"}\n')).toThrow(/interrupted/);
});
