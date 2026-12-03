import { mount } from '@vue/test-utils';
import ChapterManager from '@/pages/ChapterManager';
import Chapter from '@/model/Chapter';

describe('ChapterManager pure methods', () => {
  const makeWrapper = (chapters = {}) => mount(ChapterManager, {
    props: {
      series: { title: 'T', chapters },
      name: 'file.json'
    },
    global: {
      config: {
        globalProperties: {
          $message: { warning: jest.fn(), error: jest.fn(), success: jest.fn() },
          $confirm: jest.fn().mockResolvedValue(true),
          $prompt: jest.fn().mockResolvedValue(null),
          $promptPair: jest.fn().mockResolvedValue(null)
        }
      }
    }
  });

  describe('compareChapterNames', () => {
    it('sorts numerically descending by default', () => {
      const w = makeWrapper();
      expect(w.vm.compareChapterNames('2', '10')).toBeGreaterThan(0);
      expect(w.vm.compareChapterNames('10', '2')).toBeLessThan(0);
      expect(w.vm.compareChapterNames('1', '1')).toBe(0);
    });

    it('sorts numerically ascending when isAsc=true', () => {
      const w = makeWrapper();
      expect(w.vm.compareChapterNames('2', '10', true)).toBeLessThan(0);
    });

    it('orders numeric chapters before non-numeric ones', () => {
      const w = makeWrapper();
      expect(w.vm.compareChapterNames('1', 'abc')).toBeLessThan(0);
      expect(w.vm.compareChapterNames('abc', '1')).toBeGreaterThan(0);
    });

    it('falls back to locale compare for non-numeric names (descending default)', () => {
      const w = makeWrapper();
      expect(w.vm.compareChapterNames('b', 'a')).toBeLessThan(0);
      expect(w.vm.compareChapterNames('a', 'b', true)).toBeLessThan(0);
    });
  });

  describe('batchCreateChapters', () => {
    it('returns early when promptPair is cancelled', async () => {
      const w = makeWrapper({ '1': new Chapter('1', '', null, {}) });
      await w.vm.batchCreateChapters();
      expect(w.vm.$message.success).not.toHaveBeenCalled();
    });
  });
});
